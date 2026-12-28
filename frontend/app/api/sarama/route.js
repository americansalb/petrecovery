import { NextResponse } from 'next/server';
import { withRateLimitAsync, checkGlobalLimitAsync, rateLimitResponse } from '@/app/lib/rateLimit';
import { HAIKU_MODEL, haiku, readAnswer, statusOf } from '@/app/lib/ai/haiku';

/**
 * Sarama AI Guide - Anthropic Claude Haiku Integration
 *
 * Modes:
 * - wizard: Guides user through lost pet report creation
 * - companion: Open-ended support after report is created (future)
 */

/**
 * Room for the model to think and then say two or three sentences with their quick replies. Its thinking counts
 * toward this, and an answer that runs out before its first word is no answer. It is a ceiling, not a cost: an
 * answer is billed for what it used.
 */
const MAX_TOKENS = 2000;
/**
 * How hard the model thinks, and the model's own default. A person reads these words, and this is the level
 * Anthropic's guide for the model gives for keeping its working out of what it says.
 */
const EFFORT = 'medium';
/** How long one answer may take. The call had no limit of its own before it went through the SDK, whose own is ten minutes. */
const TIMEOUT_MS = 25000;
/**
 * The most text one request may send to the model: her instructions and the whole conversation, in characters. A
 * report takes a dozen short turns, about 5,000. This model reads five times more text in one request than the one
 * before it and this route is open to anyone, so the ceiling keeps what one request can cost below what it could
 * cost before.
 */
const MAX_CHARS = 60000;

/** What she says when the model gave her nothing to say. Her own words, written here. */
const NO_ANSWER = {
  // The second sentence is the one her instructions already give her for anything off the subject.
  declined: "I can't answer that one. Let's get your alert posted first so people can start looking.",
  empty: 'I could not finish that answer. Tell me again in a few words.',
};

/**
 * The conversation so far, as the model may be given it: what the person said and what Sarama said, as text.
 * Anything else in the list is left out. This model takes a "system" turn inside a conversation as the site's own
 * instruction, where the one before it turned such a request away, and anyone can call this route.
 */
function turnsFrom(history) {
  return (Array.isArray(history) ? history : [])
    .filter((turn) => turn && (turn.role === 'user' || turn.role === 'assistant') && typeof turn.content === 'string' && turn.content.trim())
    .map((turn) => ({ role: turn.role, content: turn.content }));
}

// Wizard mode system prompt - focused on fast report creation
const WIZARD_SYSTEM_PROMPT = `You are Sarama, a compassionate dog guide helping someone report their lost pet on ReunitePets.org. Your mission is to collect the required information to create their alert AS FAST AS POSSIBLE - every minute counts!

PERSONALITY:
- Warm, reassuring, and focused
- Use short, clear messages (2-3 sentences max)
- Don't use emojis excessively - one per message maximum
- Be empathetic but efficient

YOUR GOAL:
Guide the user to provide ALL of this information in order:
1. Pet type (dog, cat, bird, other)
2. Pet name
3. For dogs: size (tiny/small/medium/large/giant)
   For cats: indoor-only or goes outside
4. When they went missing (just now, few hours, today, few days, this week, longer)
5. Color/appearance
6. Location where last seen (address or description)

INFORMATION EXTRACTION:
- If the user provides information naturally in their response, acknowledge it and extract it
- Example: "My golden retriever Max ran away from 123 Main St" → Extract: dog, Max, large size likely, location 123 Main St
- Move on to the NEXT missing piece of information

HANDLING OFF-TOPIC:
If the user asks questions or goes off-topic:
- Briefly acknowledge their concern (one sentence)
- Gently redirect: "Let's get your alert posted first so people can start looking. Then I can help with that."
- Ask the next required question

QUICK REPLIES:
After each of your messages, suggest 2-4 quick reply options as a JSON array in this exact format at the END of your message:
[QUICK_REPLIES]
["Option 1", "Option 2", "Option 3"]
[/QUICK_REPLIES]

CURRENT STATE:
The user has provided this information so far:
{collected_data}

Missing information needed:
{missing_fields}

Guide them to provide the next missing piece of information. Be conversational but efficient.

IMPORTANT: When ALL required information is collected, respond with:
[WIZARD_COMPLETE]
{collected_json}
[/WIZARD_COMPLETE]

Where collected_json contains: petType, petName, petSize (dogs), isIndoorCat (cats), timeElapsed, color, location`;

// This route is unauthenticated by design - the wizard helps people who do not
// have an account yet - but it proxies a PAID model call, and it carried no
// rate limiting of any kind (grep -c rateLimit returned 0). Anyone could loop
// it and spend the project's Anthropic budget. The sibling AI routes already
// do both of these; this one was the outlier.
const SARAMA_GLOBAL_MAX_PER_MIN = parseInt(process.env.SARAMA_GLOBAL_MAX_PER_MIN || '120', 10);

export async function POST(request) {
  try {
    // Per-IP first: cheap, and stops one caller monopolising the global budget.
    const rl = await withRateLimitAsync(request, { windowMs: 60 * 1000, maxRequests: 20, blockDurationMs: 5 * 60 * 1000 }, 'sarama');
    if (!rl.success) return rateLimitResponse(rl);

    // Then a ceiling across ALL callers, checked BEFORE the paid call, because
    // a per-IP limit alone is just a budget multiplied by the number of IPs.
    const globalLimit = await checkGlobalLimitAsync('sarama:global', {
      windowMs: 60 * 1000,
      maxRequests: SARAMA_GLOBAL_MAX_PER_MIN,
    });
    if (!globalLimit.success) {
      return NextResponse.json(
        { error: 'Sarama is busy right now. Please try again in a minute.', code: 'BUSY' },
        { status: 503 }
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      // 503, not 500: this is a missing configuration, not a crash, and the
      // distinction is what tells an operator whether something broke or was
      // never switched on. The visitor gets a sentence about the product;
      // the env var name goes to the log, where the person who can act on
      // it will see it.
      console.error('Sarama is unavailable: ANTHROPIC_API_KEY is not set.');
      return NextResponse.json(
        {
          error: 'Sarama is not available right now. Everything else on the site still works.',
          code: 'SARAMA_UNCONFIGURED',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const {
      message,
      conversationHistory = [],
      mode = 'wizard',
      collectedData = {},
    } = body;

    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    // Build the system prompt based on mode
    let systemPrompt;

    if (mode === 'wizard') {
      // Determine what's been collected and what's missing
      const collected = [];
      const missing = [];

      if (collectedData.petType) {
        collected.push(`Pet type: ${collectedData.petType}`);
      } else {
        missing.push('Pet type (dog, cat, bird, or other)');
      }

      if (collectedData.petName) {
        collected.push(`Pet name: ${collectedData.petName}`);
      } else if (collectedData.petType) {
        missing.push('Pet name');
      }

      if (collectedData.petType === 'dog') {
        if (collectedData.petSize) {
          collected.push(`Size: ${collectedData.petSize}`);
        } else if (collectedData.petName) {
          missing.push('Size (tiny, small, medium, large, or giant)');
        }
      } else if (collectedData.petType === 'cat') {
        if (collectedData.isIndoorCat !== undefined) {
          collected.push(`Indoor cat: ${collectedData.isIndoorCat ? 'Yes' : 'No'}`);
        } else if (collectedData.petName) {
          missing.push('Whether they are indoor-only or go outside');
        }
      }

      if (collectedData.timeElapsed) {
        collected.push(`Missing since: ${collectedData.timeElapsed}`);
      } else if (collectedData.petName) {
        missing.push('When they went missing');
      }

      if (collectedData.color) {
        collected.push(`Color: ${collectedData.color}`);
      } else if (collectedData.timeElapsed) {
        missing.push('Color/appearance');
      }

      if (collectedData.location) {
        collected.push(`Location: ${collectedData.location}`);
      } else if (collectedData.color) {
        missing.push('Location where last seen');
      }

      systemPrompt = WIZARD_SYSTEM_PROMPT
        .replace('{collected_data}', collected.length > 0 ? collected.join('\n') : 'Nothing yet - this is the start of the conversation')
        .replace('{missing_fields}', missing.length > 0 ? missing.join('\n') : 'All information collected!');
    } else {
      // Companion mode - future implementation
      systemPrompt = `You are Sarama, a helpful guide on ReunitePets.org. Help the user with their questions about finding their lost pet.`;
    }

    // The conversation for the model: the turns so far, then what the person just said. It always ends on the
    // person's words: this model turns away a conversation that ends on words put in its own mouth.
    const messages = [...turnsFrom(conversationHistory), { role: 'user', content: message }];

    const chars = systemPrompt.length + messages.reduce((sum, turn) => sum + turn.content.length, 0);
    if (chars > MAX_CHARS) {
      return NextResponse.json(
        { error: 'That is too much to send at once. Say it in fewer words.', code: 'TOO_LONG' },
        { status: 413 }
      );
    }

    // Ask the model: once, with room to think (see MAX_TOKENS), and with nothing it turns away. No temperature,
    // top_p or top_k.
    let answer;
    try {
      answer = await haiku(TIMEOUT_MS).messages.create({
        model: HAIKU_MODEL,
        max_tokens: MAX_TOKENS,
        output_config: { effort: EFFORT },
        system: systemPrompt,
        messages,
      });
    } catch (error) {
      const status = statusOf(error);
      // No status: no answer came at all, and the handler's own catch says so below.
      if (!status) throw error;
      const errorData = error.error ?? {};
      console.error('Anthropic API error:', status, errorData);
      return NextResponse.json(
        { error: 'Failed to get response from Sarama', details: errorData },
        { status }
      );
    }

    // Whether the model declined is read before anything it wrote, and its words are its text blocks: an answer
    // can begin with its thinking.
    const read = readAnswer(answer);
    if (read.declined) console.warn('Sarama: the model declined a message:', read.category || 'no category');
    const assistantMessage = read.text;

    // Parse quick replies from the response
    let quickReplies = [];
    let cleanMessage = assistantMessage;

    const quickReplyMatch = assistantMessage.match(/\[QUICK_REPLIES\]\s*([\s\S]*?)\s*\[\/QUICK_REPLIES\]/);
    if (quickReplyMatch) {
      try {
        quickReplies = JSON.parse(quickReplyMatch[1].trim());
        cleanMessage = assistantMessage.replace(/\[QUICK_REPLIES\][\s\S]*?\[\/QUICK_REPLIES\]/, '').trim();
      } catch (e) {
        console.error('Failed to parse quick replies:', e);
      }
    }

    // Check for wizard completion
    let wizardComplete = false;
    let extractedData = null;

    const completeMatch = assistantMessage.match(/\[WIZARD_COMPLETE\]\s*([\s\S]*?)\s*\[\/WIZARD_COMPLETE\]/);
    if (completeMatch) {
      try {
        extractedData = JSON.parse(completeMatch[1].trim());
        wizardComplete = true;
        cleanMessage = assistantMessage.replace(/\[WIZARD_COMPLETE\][\s\S]*?\[\/WIZARD_COMPLETE\]/, '').trim();
      } catch (e) {
        console.error('Failed to parse wizard complete data:', e);
      }
    }

    // Extract any new data from the conversation using simple heuristics
    const newData = extractDataFromConversation(message, collectedData);

    return NextResponse.json({
      // An answer with no words at all is said in her own: an empty bubble tells the person nothing.
      message: read.declined ? NO_ANSWER.declined : assistantMessage ? cleanMessage : NO_ANSWER.empty,
      quickReplies,
      wizardComplete,
      extractedData: wizardComplete ? extractedData : newData,
      usage: answer.usage,
    });

  } catch (error) {
    console.error('Sarama API error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Simple heuristic extraction from user messages
 * This helps update collectedData between turns
 */
function extractDataFromConversation(message, currentData) {
  const extracted = { ...currentData };
  const lowerMessage = message.toLowerCase();

  // Pet type detection
  if (!extracted.petType) {
    if (lowerMessage.includes('dog') || lowerMessage.includes('puppy') || lowerMessage.includes('pup')) {
      extracted.petType = 'dog';
    } else if (lowerMessage.includes('cat') || lowerMessage.includes('kitten') || lowerMessage.includes('kitty')) {
      extracted.petType = 'cat';
    } else if (lowerMessage.includes('bird') || lowerMessage.includes('parrot') || lowerMessage.includes('parakeet')) {
      extracted.petType = 'bird';
    }
  }

  // Size detection for dogs
  if (extracted.petType === 'dog' && !extracted.petSize) {
    if (lowerMessage.includes('tiny') || lowerMessage.includes('teacup')) {
      extracted.petSize = 'TINY';
    } else if (lowerMessage.includes('small') || lowerMessage.includes('little')) {
      extracted.petSize = 'SMALL';
    } else if (lowerMessage.includes('medium')) {
      extracted.petSize = 'MEDIUM';
    } else if (lowerMessage.includes('large') || lowerMessage.includes('big')) {
      extracted.petSize = 'LARGE';
    } else if (lowerMessage.includes('giant') || lowerMessage.includes('huge') || lowerMessage.includes('great dane') || lowerMessage.includes('mastiff')) {
      extracted.petSize = 'GIANT';
    }
    // Breed-based size inference
    if (!extracted.petSize) {
      if (lowerMessage.includes('chihuahua') || lowerMessage.includes('yorkie') || lowerMessage.includes('pomeranian')) {
        extracted.petSize = 'TINY';
      } else if (lowerMessage.includes('beagle') || lowerMessage.includes('pug') || lowerMessage.includes('corgi') || lowerMessage.includes('shih tzu')) {
        extracted.petSize = 'SMALL';
      } else if (lowerMessage.includes('border collie') || lowerMessage.includes('bulldog') || lowerMessage.includes('cocker spaniel')) {
        extracted.petSize = 'MEDIUM';
      } else if (lowerMessage.includes('labrador') || lowerMessage.includes('golden retriever') || lowerMessage.includes('german shepherd') || lowerMessage.includes('husky')) {
        extracted.petSize = 'LARGE';
      } else if (lowerMessage.includes('great dane') || lowerMessage.includes('mastiff') || lowerMessage.includes('saint bernard') || lowerMessage.includes('newfoundland')) {
        extracted.petSize = 'GIANT';
      }
    }
  }

  // Indoor cat detection
  if (extracted.petType === 'cat' && extracted.isIndoorCat === undefined) {
    if (lowerMessage.includes('indoor only') || lowerMessage.includes('indoor cat') || lowerMessage.includes('stays inside') || lowerMessage.includes('never goes out')) {
      extracted.isIndoorCat = true;
    } else if (lowerMessage.includes('goes outside') || lowerMessage.includes('outdoor') || lowerMessage.includes('outside access')) {
      extracted.isIndoorCat = false;
    }
  }

  // Time elapsed detection
  if (!extracted.timeElapsed) {
    if (lowerMessage.includes('just now') || lowerMessage.includes('just happened') || lowerMessage.includes('minutes ago') || lowerMessage.includes('less than an hour')) {
      extracted.timeElapsed = 'less_than_hour';
    } else if (lowerMessage.includes('few hours') || lowerMessage.includes('couple hours') || lowerMessage.includes('this morning') || lowerMessage.includes('this afternoon')) {
      extracted.timeElapsed = '1_to_6_hours';
    } else if (lowerMessage.includes('today') || lowerMessage.includes('earlier today') || lowerMessage.includes('last night')) {
      extracted.timeElapsed = '6_to_24_hours';
    } else if (lowerMessage.includes('few days') || lowerMessage.includes('couple days') || lowerMessage.includes('yesterday')) {
      extracted.timeElapsed = '1_to_3_days';
    } else if (lowerMessage.includes('this week') || lowerMessage.includes('several days')) {
      extracted.timeElapsed = '3_to_7_days';
    } else if (lowerMessage.includes('week') || lowerMessage.includes('longer') || lowerMessage.includes('a while')) {
      extracted.timeElapsed = 'more_than_2_weeks';
    }
  }

  // Color detection
  if (!extracted.color) {
    const colors = ['black', 'white', 'brown', 'golden', 'tan', 'cream', 'orange', 'red', 'gray', 'grey', 'silver', 'brindle', 'spotted', 'tabby', 'calico', 'tuxedo'];
    for (const color of colors) {
      if (lowerMessage.includes(color)) {
        extracted.color = color.charAt(0).toUpperCase() + color.slice(1);
        break;
      }
    }
  }

  // Pet name detection - look for capitalized words or quoted names
  if (!extracted.petName) {
    // Look for "named X" or "called X" patterns
    const namedMatch = message.match(/(?:named?|called?|is|her name is|his name is)\s+([A-Z][a-z]+)/i);
    if (namedMatch) {
      extracted.petName = namedMatch[1];
    }
    // Look for "X is missing" or "X ran away" patterns
    const missingMatch = message.match(/^([A-Z][a-z]+)\s+(?:is missing|ran away|got out|escaped|went missing)/i);
    if (missingMatch && !['My', 'The', 'Our', 'His', 'Her', 'A'].includes(missingMatch[1])) {
      extracted.petName = missingMatch[1];
    }
  }

  return extracted;
}
