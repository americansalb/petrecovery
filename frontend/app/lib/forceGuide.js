/**
 * What Sarama says on a Rescue Force's page, under the pet that needs
 * people: the one thing a member deciding where to help does not see on
 * the card itself. Her lines for the search screen are in
 * app/mission-control/lib/sarama.js; these are the force page's, kept here
 * so that file stays the search screen's own.
 *
 * The same rules hold (CLAUDE.md, "Sarama guides"): short, plain, as "I",
 * no promise that a search works, nobody hurried, and nothing a heading
 * already says. How to behave near a pet is the brief's own words
 * (app/lib/brief.js), never rewritten here. Nothing says where a person
 * is: the site knows who took an area and when, not where anyone stands.
 */

import { briefFor, temperamentOf } from '@/app/lib/brief';
import { inWords } from '@/app/lib/searchCircle';
import { FRESH_HOURS } from '@/app/lib/trail';
import { partyWhen } from '@/app/lib/partyWhen';

const WARY = ['SHY', 'SCARED', 'DEFENSIVE'];
const isDog = (pet) => String(pet?.petSpecies || '').toUpperCase() === 'DOG';

/** "the north side", "the north side or the east side", "the north side, the east side or the middle". */
function orList(names) {
  const words = names.map((n) => inWords(n));
  if (words.length <= 1) return words[0] || '';
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

/**
 * { pose, say } for a lost pet, or null where she has nothing to add.
 * `pet`: the report's row ({ petName, petSpecies, details }).
 * `search`: its ground from app/lib/forceGround.js, or null.
 * `party`: the next search party for this pet ({ at, going }), or null.
 */
export function forceGuide({ pet, search = null, party = null } = {}) {
  if (!pet) return null;
  const name = pet.petName || 'this pet';

  // A dog the owner said is wary of people: the brief's line on calling comes before anything else.
  if (isDog(pet) && WARY.includes(temperamentOf(pet))) {
    const line = briefFor({ way: 'foot', pet }).find((l) => /^Do not call/.test(l));
    if (line) return { pose: 'sniff', say: line };
  }

  if (party?.at) {
    const going = party.going === 1 ? '1 person is going so far.' : party.going > 1 ? `${party.going} people are going so far.` : 'Nobody has said they are going yet.';
    return { pose: 'sit', say: `A search party meets ${partyWhen(party.at)}. ${going}` };
  }

  if (!search || !search.started || search.total === 0) {
    return { pose: 'ask', say: `Nobody has searched for ${name} on the site yet. The first search sets out the areas.` };
  }

  const quiet = search.quiet || [];
  if (quiet.length === 0) {
    return { pose: 'sit', say: `Every area was searched in the last ${FRESH_HOURS} hours or is taken. A second look at an area still counts.` };
  }
  if (quiet.length === search.total) {
    return { pose: 'point', say: `Nobody has searched for ${name} in the last ${FRESH_HOURS} hours. Any one area helps.` };
  }
  if (quiet.length > 3) {
    return { pose: 'point', say: `Most of the ground has not been searched in the last ${FRESH_HOURS} hours. Any one area helps.` };
  }
  return { pose: 'point', say: `Nobody has searched ${orList(quiet)} in the last ${FRESH_HOURS} hours. That is where I would go next.` };
}
