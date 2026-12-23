/**
 * The rules the search screen is held to, read from its source
 * (app/mission-control). The screen was rebuilt from a blank page on
 * 2026-12-23; CLAUDE.md, "Mission Control tells each person what to do",
 * says what it must do, and the older rules below it still bind.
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

  test('it is one column of words and one map, with the owner\'s column for whoever runs the search and the helper\'s for everyone else', () => {
    const shell = code('Search.js');
    expect(shell).toMatch(/const runs = Boolean\(picture\.viewer\?\.seesNames\);/);
    expect(shell).toMatch(/\{runs \? \(\s*<Owner /);
    expect(shell).toMatch(/<Helper /);
    expect(shell.match(/<SearchMap\b/g)).toHaveLength(1);
  });

  test('the map is centered on where the pet was last seen', () => {
    const shell = code('Search.js');
    expect(shell).toMatch(/lastSeenOf\(picture, board\)/);
    expect(shell).toMatch(/const near = areas\.filter\(\(a\) => !a\.earlier\);/);
    expect(code('SearchMap.js')).toMatch(/last\.title \|\| `Last seen \$\{agoShort\(last\.at, now\)\}`/);
  });
});

describe('one place to look and one main action', () => {
  test('a card has one yellow button: the first ready-made file, or the button that finishes the step', () => {
    for (const name of ['Owner.js', 'Helper.js']) {
      expect(code(name)).toMatch(/\{hasGear \? [\s\S]{0,120}<Plain onClick=\{[^}]+\}[\s\S]{0,160}<Main onClick=/);
    }
    // In the list of ready-made files only the first can be the yellow one.
    expect(code('ui.js')).toMatch(/const first = main && i === 0 && !calls\.length;/);
    // A step that is a list of numbers to call has the calls as its action, and no yellow file beside them.
    expect(code('ui.js')).toMatch(/export const leadsWithGear = \(gear = \[\]\) => gear\.length > 0 && !gear\.some\(\(g\) => g\.type === 'call'\);/);
  });

  test('no colour but the site\'s navy and yellow, and green for ground that was searched', () => {
    for (const name of files) {
      expect(code(name)).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke|accent)-(?:orange|amber|red|rose|pink|coral|salmon|fuchsia|purple|violet|indigo|blue|sky|cyan|teal|lime)-\d/);
    }
    const map = code('SearchMap.js');
    expect(map.match(/'#[0-9a-fA-F]{6}'/g).sort()).toEqual(["'#059669'", "'#0f172a'", "'#fde047'"]);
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
    expect(owner).toMatch(/<Finding finding=\{step\.finding\} \/>/);
    expect(owner).toMatch(/<Gear gear=\{step\.gear\} main>/);
    expect(owner).toMatch(/Your steps are worked out from what you told us/);
  });

  test('nothing on it gives a person a task or an area', () => {
    expect(owner).not.toMatch(/action: '(?:ask|unask|claim|first|again|againAll|widen)'/);
    expect(owner).not.toMatch(/\bassign|\bdelegat/i);
    expect(code('AreaRecord.js')).not.toMatch(/action: '(?:ask|claim|first)'/);
  });

  test('the link in the message to send is this pet\'s search', () => {
    expect(owner).toMatch(/\/mission-control\?mission=\$\{encodeURIComponent\(picture\.caseNumber \|\| ''\)\}/);
  });
});

describe('a helper is told what to do, and picks their own ground', () => {
  const helper = code('Helper.js');
  const part = (from, to) => helper.slice(helper.indexOf(from), helper.indexOf(to));

  test('the steps come from the rules and "I\'ve seen" is always in reach', () => {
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
    const before = part("if (mode === 'before')", "if (mode === 'pick')");
    expect(before).toMatch(/Before you go out/);
    expect(before).toMatch(/searchTraining\(name\)/);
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
    expect(pick).toMatch(/pickList|list\.now\.map\(row\)/);
  });

  test('after the pick the card carries the one sentence of caution, once, and names no obstacle', () => {
    expect(helper.match(/\{OWN_DECISION\}/g)).toHaveLength(1);
    for (const name of files) {
      expect(code(name)).not.toMatch(/hazard|main road|rail line|highway|is safe\b|safe to\b/i);
    }
  });

  test('the debrief is asked on the card that says thank you', () => {
    const debrief = part("if (mode === 'debrief'", '// The steps.');
    expect(debrief).toMatch(/Thank you for searching/);
    expect(debrief).toMatch(/action: 'debrief'|onClick=\{debrief\}/);
  });
});

describe('a search is a record, and it fades', () => {
  test('the green of an area is drawn from what its searches still count for, and the estimate is never shown', () => {
    const map = code('SearchMap.js');
    expect(map).toMatch(/const strength = searchStrength\(area, now\);/);
    expect(map).toMatch(/fillOpacity: [^\n]*strength > 0 \? 0\.08 \+ 0\.4 \* strength : 0\.001/);
    for (const name of files.filter((n) => n !== 'SearchMap.js')) expect(code(name)).not.toMatch(/searchStrength/);
    for (const name of files) expect(code(name)).not.toMatch(/Math\.round\(\s*(?:strength|searchStrength)|strength \* 100|probab/i);
  });

  test('an area is never said to be searched without its age: every state comes from the record', () => {
    for (const name of files) {
      expect(code(name)).not.toMatch(/>\s*Searched\s*</);
    }
    expect(code('SearchMap.js')).toMatch(/areaStatus\(area, now\)/);
    expect(code('AreaRecord.js')).toMatch(/searchLog\(area, \{ timeZone, now \}\)/);
  });

  test('labels on the map are built as text, never as markup from what people typed', () => {
    const map = code('SearchMap.js');
    expect(map).toMatch(/b\.textContent = title;/);
    expect(map).toMatch(/span\.textContent = line;/);
    expect(map).not.toMatch(/innerHTML|bindTooltip\(`|bindPopup\(`/);
  });
});
