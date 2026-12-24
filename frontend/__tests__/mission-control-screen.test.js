/**
 * The rules the search screen is held to, read from its source
 * (app/mission-control). The screen was rebuilt from a blank page on
 * 2026-12-23, and rebuilt again the same day after the founder saw the
 * first one: "Your definition of a mission control is a shit ton of text
 * ... Should feel like a video game. And the information should be clear.
 * It should be extremely intentional in every moment." CLAUDE.md,
 * "Mission Control tells each person what to do", says what it must do,
 * and the older rules below it still bind.
 */
const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '../app/mission-control');
const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
const files = fs.readdirSync(dir).filter((name) => name.endsWith('.js'));
const all = Object.fromEntries(files.map((name) => [name, read(name)]));
/** A file without its comments: the rules are about what the screen does and says. */
const code = (name) => all[name].replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

describe('the screen is built from a blank page', () => {
  test('nothing of the interface deleted on 2026-12-23 is back', () => {
    for (const gone of ['SearchScreen.js', 'steps', 'desktop', 'components', 'hooks', 'lib']) {
      expect(fs.existsSync(path.join(dir, gone))).toBe(false);
    }
    expect(fs.existsSync(path.resolve(dir, '../components/missionControl'))).toBe(false);
  });

  test('the screen is one map with cards on it: the owner\'s for whoever runs the search, the helper\'s for everyone else', () => {
    const shell = code('Search.js');
    // Whoever runs the search: the owner, and the one person the owner handed it to (app/lib/searcher.js, `leads`).
    expect(shell).toMatch(/const runs = Boolean\(picture\.viewer\?\.leads\);/);
    expect(shell).toMatch(/\{runs \? \(\s*<Owner /);
    expect(shell).toMatch(/<Helper /);
    expect(shell.match(/<SearchMap\b/g)).toHaveLength(1);
    // The map is the whole screen, not a pane beside a column of words.
    expect(shell).toMatch(/<section className="absolute inset-0" aria-label="Map">/);
    expect(shell).not.toMatch(/data-search-column/);
  });

  test('the map is centered on where the pet was last seen, and the ground is fitted beside the cards', () => {
    const shell = code('Search.js');
    expect(shell).toMatch(/lastSeenOf\(picture, board\)/);
    expect(shell).toMatch(/const near = areas\.filter\(\(a\) => !a\.earlier\);/);
    expect(shell).toMatch(/pad=\{played \? ROOM_PLAYED : ROOM\}/);
    const map = code('SearchMap.js');
    expect(map).toMatch(/last\.title \|\| `Last seen \$\{agoShort\(last\.at, now\)\}`/);
    // The one mark that beats is where the pet was last seen.
    expect(map).toMatch(/L\.marker\(\[last\.lat, last\.lng\], \{ icon: mark\(L, \{ size: 22, className: 'mc-beacon' \}\)/);
  });

  test('there is a way back out of it to the pet\'s page', () => {
    expect(code('Search.js')).toMatch(/<Link href=\{back\} aria-label=\{backWords\}/);
  });
});

describe('the one line of a card', () => {
  const { wordsOf, firstSentence } = require('@/app/mission-control/ui');

  test('a short sentence of the step is the line, whole', () => {
    const step = { why: 'Max was seen there 50 minutes ago. The person who saw it was sure.', body: ['Go now.'] };
    expect(wordsOf(step)).toEqual({ line: step.why, rest: ['Go now.'] });
  });

  test('a long one is cut to its first sentence, and nothing of it is dropped', () => {
    const first = 'Max was last seen 50 minutes ago near Barton Springs Pool, and the areas round that spot are listed first.';
    const after = '2 of 4 areas were searched in the last 12 hours or are being searched now.';
    expect(wordsOf({ why: `${first} ${after}`, body: ['More.'] })).toEqual({ line: first, rest: [after, 'More.'] });
    // One long sentence stays one sentence.
    const long = `${'word '.repeat(40).trim()}.`;
    expect(wordsOf({ why: long, body: [] })).toEqual({ line: long, rest: [] });
  });

  test('with no sentence of its own, the first of a step\'s words is the line if it is short', () => {
    expect(wordsOf({ why: '', body: ['Short words.', 'More.'] })).toEqual({ line: 'Short words.', rest: ['More.'] });
    expect(wordsOf({ why: '', body: ['x'.repeat(151)] })).toEqual({ line: '', rest: ['x'.repeat(151)] });
    expect(wordsOf(null)).toEqual({ line: '', rest: [] });
  });

  test('a sentence ends at its full stop, not at one inside a number or a time', () => {
    expect(firstSentence('Seen at 1.5 miles out. Then lost.')).toEqual({ first: 'Seen at 1.5 miles out.', after: 'Then lost.' });
    expect(firstSentence('No stop here')).toEqual({ first: 'No stop here', after: '' });
  });
});

describe('a card is a title, one line and one yellow button', () => {
  test('the long words of a step are one press away, never on the card', () => {
    const ui = code('ui.js');
    // The line is the step's own sentence from this search, or the first of its words if that is short.
    expect(ui).toMatch(/if \(step\.why\.length <= LINE_MOST\) return \{ line: step\.why, rest: body \};/);
    // A line that would run to a paragraph is cut to its first sentence, and the rest is kept for "Why this".
    expect(ui).toMatch(/return \{ line: first, rest: \[after, \.\.\.body\]\.filter\(Boolean\) \};/);
    expect(Number(ui.match(/const LINE_MOST = (\d+);/)[1])).toBeLessThanOrEqual(120);
    expect(ui).toMatch(/if \(body\[0\] && body\[0\]\.length <= 150\) return \{ line: body\[0\], rest: body\.slice\(1\) \};/);
    for (const name of ['Owner.js', 'Helper.js']) {
      const card = code(name);
      expect(card).toMatch(/const \{ line, rest \} = wordsOf\(step\);/);
      expect(card).toMatch(/<Line>\{line\}<\/Line>/);
      expect(card).toMatch(/\{why \? <Why /);
      expect(card).toMatch(/const \[why, setWhy\] = useState\(false\);/);
      // Nothing draws a step's words straight onto the card.
      expect(card).not.toMatch(/step\.body/);
    }
  });

  test('a card has one yellow button: the first ready-made file, or the button that finishes the step', () => {
    for (const name of ['Owner.js', 'Helper.js']) {
      expect(code(name)).toMatch(/\{led \? [\s\S]{0,120}<Plain onClick=\{[^}]+\}[\s\S]{0,200}<Main onClick=/);
    }
    // In the list of ready-made files only the first can be the yellow one.
    expect(code('ui.js')).toMatch(/const first = main && i === 0 && !calls\.length;/);
    // A step that is a list of numbers to call has the calls as its action, and no yellow file beside them.
    expect(code('ui.js')).toMatch(/export const leadsWithGear = \(gear = \[\]\) => gear\.length > 0 && !gear\.some\(\(g\) => g\.type === 'call'\);/);
    // "I've seen" is in reach at every moment and is white, so the yellow button stays the only one.
    expect(code('Helper.js')).toMatch(/onClick=\{toSeen\} className="[^"]*bg-white [^"]*"/);
  });

  test('the whole list is the marks along the top of the card, and each opens its step', () => {
    const ui = code('ui.js');
    expect(ui).toMatch(/export function Pips\(\{ done = \[\], todo = \[\], open = null, onOpen \}\)/);
    expect(ui).toMatch(/title=\{s\.title\} aria-label=\{s\.title\}/);
    expect(code('Owner.js')).toMatch(/<Pips done=\{done\} todo=\{steps\} open=\{step\.id\} onOpen=\{open\} \/>/);
    expect(code('Helper.js')).toMatch(/<Pips done=\{done\} todo=\{todo\} open=\{step\.id\}/);
  });

  test('no colour but the site\'s navy and yellow, white, and green for ground that was searched', () => {
    for (const name of files) {
      expect(code(name)).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|accent)-(?:orange|amber|red|rose|pink|coral|salmon|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|lime)-\d/);
    }
    const map = code('SearchMap.js');
    expect([...new Set(map.match(/'#[0-9a-fA-F]{6}'/g))].sort()).toEqual(["'#020617'", "'#34d399'", "'#fde047'", "'#ffffff'"]);
  });

  test('no em dash in the screen', () => {
    for (const name of files) expect(all[name]).not.toMatch(/\u2014/);
  });
});

describe('the owner is told what to do and hands out nothing', () => {
  const owner = code('Owner.js');

  test('the steps come from the rules, with what the owner entered, the finding and the ready-made files', () => {
    expect(owner).toMatch(/ownerSteps\(\{ picture, plan, board, link, now \}\)/);
    expect(owner).toMatch(/From your report/);
    // To the person the search was handed to, the report is the owner's, by name.
    expect(owner).toMatch(/<Why from=\{shown\} words=\{more\} finding=\{step\.finding\} fromTitle=\{isOwner \? 'From your report' : `From \$\{ownerName\}'s report`\} \/>/);
    expect(owner).toMatch(/<Gear gear=\{step\.gear\} main=\{led\}>/);
    // The finding is the study's own count, set large, and what was counted, with the paper.
    const ui = code('ui.js');
    expect(ui).toMatch(/\{finding\.figure \? finding\.counted : finding\.text\}/);
    expect(ui).toMatch(/\{finding\.source\}/);
  });

  test('one press gets people looking: the message is copied from any moment', () => {
    expect(owner).toMatch(/const rally = steps\.find\(\(s\) => s\.type === 'RALLY'\) \|\| done\.find\(\(s\) => s\.type === 'RALLY'\);/);
    expect(owner).toMatch(/navigator\.clipboard\.writeText\(text\)/);
    expect(owner).toMatch(/<Plain onClick=\{invite\}>Invite people<\/Plain>/);
  });

  test('nothing on it gives a person a task or an area', () => {
    expect(owner).not.toMatch(/action: '(?:ask|unask|claim|first|again|againAll|widen)'/);
    expect(owner).not.toMatch(/\bassign|\bdelegat/i);
    expect(code('AreaRecord.js')).not.toMatch(/action: '(?:ask|claim|first)'/);
  });

  test('nothing on the owner\'s side cheers: the game is the helpers\'', () => {
    expect(owner).not.toMatch(/Paw\b|trail|rank|paw print/i);
  });

  test('the link in the message to send is this pet\'s search', () => {
    expect(owner).toMatch(/\/mission-control\?mission=\$\{encodeURIComponent\(picture\.caseNumber \|\| ''\)\}/);
  });
});

describe('a helper is told what to do, and picks their own ground', () => {
  const helper = code('Helper.js');
  const part = (from, to) => helper.slice(helper.indexOf(from), helper.indexOf(to));

  test('the first moment says who is missing, and "I\'ve seen" is in reach from it and from every moment after', () => {
    expect(helper).toMatch(/setMode\(begun \? 'steps' : 'brief'\);/);
    const brief = part("if (mode === 'brief')", "if (mode === 'join')");
    expect(brief).toMatch(/\{picture\.approach\}/);
    expect(brief).toMatch(/<Main onClick=\{\(\) => go\('steps'\)\}>Help find \{name\}<\/Main>/);
    expect(brief).toMatch(/<Plain onClick=\{toSeen\}>I&apos;ve seen \{name\}<\/Plain>/);
    expect(helper).toMatch(/helperSteps\(\{ picture, board, plan, did, now \}\)/);
    expect(helper).toMatch(/I&apos;ve seen \{name\}/);
  });

  test('joining is the tick beside the agreement, with the rules and the waiver one tap away and never printed on the card', () => {
    const join = part("if (mode === 'join')", "if (mode === 'before')");
    expect(join).toMatch(/type="checkbox" checked=\{agreed\}/);
    expect(join).toMatch(/\{SAFETY_AGREEMENT\}/);
    expect(join).toMatch(/Read the safety rules and the waiver/);
    expect(join).toMatch(/disabled=\{!agreed \|\| !waiver/);
    expect(join).not.toMatch(/legalBlocks|waiver\.content|SAFETY_RULES\.map/);
    // The version sent is the one that was shown.
    expect(helper).toMatch(/search\.join\(\{ name: first, waiverVersion: waiver\?\.version \|\| null/);
  });

  test('"Before you go out" follows as a step everyone passes through, and is never called optional', () => {
    const before = part("if (mode === 'before')", "if (mode === 'seen')");
    expect(before).toMatch(/Before you go out/);
    expect(before).toMatch(/searchTraining\(name\)/);
    // Every point is on the card with its words: none of it is behind a press.
    expect(before).toMatch(/\{point\.title\}/);
    expect(before).toMatch(/\{point\.text\}/);
    expect(before).not.toMatch(/optional|skip|later|not now/i);
    expect(helper).toMatch(/go\('before'\);/);
    // Nothing waits on it being recorded.
    expect(helper).toMatch(/await search\.trained\(\);\s*setBusy\(false\);\s*go\('pick'\);/);
  });

  test('nothing in the list of areas is picked for anyone, and the yellow button is there only after the pick', () => {
    expect(code('Search.js')).toMatch(/const \[picked, setPicked\] = useState\(null\);/);
    expect(helper).toMatch(/setPicked\(null\);\s*if \(!joined\)/);
    const pick = part("if (mode === 'pick')", "if (mode === 'debrief'");
    expect(pick).toMatch(/\{pickedArea \? \(\s*<Main onClick=\{take\}/);
    expect(pick).toMatch(/areaStatus\(area, now\)/);
    // Every area is in the list, the ground from earlier in the search too.
    expect(pick).toMatch(/list\.now\.map\(row\)/);
    expect(pick).toMatch(/list\.earlier\.map\(row\)/);
    expect(helper).toMatch(/const list = useMemo\(\(\) => pickList\(board\?\.areas \|\| \[\]\), \[board\]\);/);
  });

  test('after the pick the card carries the one sentence of caution, once, and names no obstacle', () => {
    expect(helper.match(/\{OWN_DECISION\}/g)).toHaveLength(1);
    for (const name of files) {
      expect(code(name)).not.toMatch(/hazard|main road|rail line|highway|is safe\b|safe to\b/i);
    }
  });

  test('how to search is the brief\'s own words: the first sentence of each line, and all of it one press away', () => {
    expect(helper).toMatch(/briefOnPage\(briefFor\(\{ way: 'foot', pet: \{ petName: pet\.name, petSpecies: pet\.species, temperament: pet\.temperament \} \}\), \{ unit: 'area' \}\)/);
    expect(helper).toMatch(/<span>\{all \? line : firstSentence\(line\)\.first\}<\/span>/);
    expect(helper).toMatch(/\{all \? 'Show less' : 'Read all of it'\}/);
  });

  test('the debrief is asked on the card that says thank you', () => {
    const debrief = part("if (mode === 'debrief'", '// Someone on an area');
    expect(debrief).toMatch(/Thank you for searching/);
    expect(debrief).toMatch(/action: 'debrief'|onClick=\{debrief\}/);
  });

  test('the game counts only what helps a search: the team\'s areas, a person\'s own prints, and no board of who has the most', () => {
    expect(helper).toMatch(/const team = freshAreas\(board\?\.areas \|\| \[\], now\);/);
    expect(helper).toMatch(/const mine = board\?\.trail\?\.mine \|\| null;/);
    // A person sees their own prints and nobody else's.
    expect(helper).not.toMatch(/board\?\.people|trail\?\.(?:helpers|paws)\b|leaderboard|fastest|per hour/i);
  });
});

describe('what people did is on the map', () => {
  // Founder, 2026-12-24: "should we not see where the flyers have been posted?"
  test('flyers and homes asked are marks, and whoever did it clicks the map for each', () => {
    const map = code('SearchMap.js');
    expect(map).toMatch(/for \(const pin of pins\)/);
    expect(map).toMatch(/for \(const pin of pins\)[\s\S]*\.addTo\(onTop\)/);
    for (const name of ['Owner.js', 'Helper.js']) {
      expect(code(name)).toMatch(/<MarkPlaces kind=\{marking\} marks=\{marks\}/);
      expect(code(name)).toMatch(/onMarking\(step\.kind\)/);
    }
    // One yellow button on that card too, and it says how many.
    expect(code('MarkPlaces.js').match(/<Main\b/g)).toHaveLength(1);
    expect(code('MarkPlaces.js')).toMatch(/`Save \$\{placesWords\(kind, marks\.length\)\}`/);
  });

  test('the counts along the bottom each leave their own kind on the map, and none of them is yellow', () => {
    const tally = code('Tally.js');
    expect(tally).toMatch(/onShow\(pressed === key \? 'all' : key\)/);
    expect(tally).toMatch(/\.filter\(\(\[, n\]\) => n > 0\)/);
    expect(tally).not.toMatch(/bg-flash/);
  });

  test('the search can be played back, with a way back to now', () => {
    expect(code('Search.js')).toMatch(/momentOf\(replay\.rows, timeAt\(replay\.pace, share\)\)/);
    expect(code('Replay.js')).toMatch(/Back to now/);
    // While the view is moving nothing new is drawn: it would land beside its place.
    expect(code('SearchMap.js')).toMatch(/if \(m\.flying\) \{\s*m\.waiting = draw;\s*return;/);
  });
});

describe('a search is a record, and it fades', () => {
  test('ground is lit from what its searches still count for, the light goes out as they fade, and the estimate is never shown', () => {
    const map = code('SearchMap.js');
    expect(map).toMatch(/const strength = searchStrength\(area, now\);/);
    // Dark where nobody has searched; the dark lifts by what the searches still count for.
    expect(map).toMatch(/else if \(strength > 0\) look = \{ color: GREEN, weight: 2, opacity: 0\.4 \+ 0\.6 \* strength, fillColor: NAVY, fillOpacity: DARK \* \(1 - strength\) \};/);
    expect(map).toMatch(/else look = \{ color: WHITE, weight: 1\.25, opacity: 0\.5, fillColor: NAVY, fillOpacity: DARK \};/);
    for (const name of files.filter((n) => n !== 'SearchMap.js')) expect(code(name)).not.toMatch(/searchStrength/);
    for (const name of files) expect(code(name)).not.toMatch(/Math\.round\(\s*(?:strength|searchStrength)|strength \* 100|probab/i);
  });

  test('an area is never said to be searched without its age: every state comes from the record', () => {
    for (const name of files) {
      expect(code(name)).not.toMatch(/>\s*Searched\s*</);
    }
    expect(code('SearchMap.js')).toMatch(/areaStatus\(area, now\)/);
    expect(code('AreaRecord.js')).toMatch(/searchLog\(area, \{ timeZone, now \}\)/);
    // The count in the helper's corner says over how long, and that an area someone is on is in it.
    expect(code('Helper.js')).toMatch(/searched in \{FRESH_HOURS\} h or being searched/);
  });

  test('labels on the map are built as text, never as markup from what people typed', () => {
    const map = code('SearchMap.js');
    expect(map).toMatch(/b\.textContent = title;/);
    expect(map).toMatch(/span\.textContent = line;/);
    expect(map).not.toMatch(/innerHTML|bindTooltip\(`|bindPopup\(`/);
  });
});
