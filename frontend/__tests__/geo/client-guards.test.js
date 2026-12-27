/**
 * Source guards for client defects that no node-environment test could
 * have caught, because the game's screens are never rendered here.
 *
 * Each one shipped or nearly shipped, and each one was silent: Apple
 * rooms with no way to guess, a scored guess relabelled "time ran out",
 * a script round recorded twice, a script map replaced by its own
 * fallback seconds after it drew. The guards are deliberately narrow -
 * they check the one expression that was wrong, not the shape of the
 * file around it.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('account and replay regression guards', () => {
  test('room polling cannot restart the sign-in interval through a new callback', () => {
    const src = read('app/geo/components/SignInCard.js');
    expect(src).toContain('authenticatedRef.current = onAuthenticated');
    expect(src).toContain('authenticatedRef.current?.()');
    expect(src).not.toContain('[state, onAuthenticated]');
    expect(src).toContain("document.addEventListener('visibilitychange', check)");
  });
  test('a different game URL remounts the game rather than keeping the previous result', () => {
    expect(read('app/geo/components/PlayClient.js')).toContain('<StreetPlayGame key={params.toString()}');
    expect(read('app/geo/components/script/ScriptPlayClient.js')).toContain('<ScriptPlayGame key={params.toString()}');
  });
  test.each(['PlayClient.js', 'RoomClient.js'])('closing the mobile map in %s preserves its layout size', (component) => {
    const src = read(`app/geo/components/${component}`);
    expect(src).not.toContain('hidden sm:flex absolute');
    expect(src).toContain('invisible pointer-events-none absolute -left-[9999px]');
    expect(src).toContain('sm:visible');
    expect(src).toContain('top-0 flex h-64 w-64 flex-col');
    expect(src).not.toContain('setMapHover');
  });
});

describe('RoomClient: the guess map is gated on the SDK the room is on', () => {
  const src = read('app/geo/components/RoomClient.js');

  test('the map block is gated on imageryReady, not on the Google handle', () => {
    // `api` is only ever set by the Google branch of the SDK effect, so
    // gating the shared map block on it left Apple rooms with no map and
    // no Guess button: every round timed out at zero for everyone.
    // It stays mounted for the whole match (off screen between rounds),
    // so MapKit builds it once, before any Look Around.
    expect(src).toContain("{!isScript && imageryReady && joined && (status === 'playing' || phase === 'guessing' || phase === 'reveal') ? (");
    expect(src).not.toContain('{api && joined ? (');
  });

  test('a poll does not hand the map a new result list', () => {
    // The room is polled every few seconds and each poll is a new state
    // object. Memoised on it, the results were a new (empty) array every
    // poll, and the map took each one as a reason to go back to the
    // whole world: a player zoomed in to place a pin was thrown out
    // again every three seconds. They are keyed on what they show.
    expect(src).not.toContain('}, [state, phase]);');
    expect(src).toContain('return NO_RESULTS;');
    expect(src).toContain('}, [revealKey]);');
  });

  test('imageryReady is the handle the room actually draws with', () => {
    // It used to read the Google handle, which an Apple room never
    // sets. There is one imagery now, so there is one handle, and
    // nothing here may reach for a second.
    expect(src).toMatch(/const imageryReady = isScript \|\| Boolean\(mapkit\);/);
    expect(src).not.toMatch(/Boolean\(api\)/);
  });

  test('the map block still holds the map and the submit button', () => {
    const block = src.slice(src.indexOf('{!isScript && imageryReady && joined &&'));
    const end = block.indexOf('{/* Screens */}');
    const map = block.slice(0, end);
    expect(map).toContain('<AppleGuessMap');
    // The player's own guess, only with real coordinates: worked out
    // above the block (kept the same object between polls) and passed in.
    expect(src).toContain('Number.isFinite(g.lat) && Number.isFinite(g.lng)');
    expect(map).toContain('pin={shownPin}');
    // A language round is played on the Earth behind the room, with the
    // same pin and the same button.
    const earth = src.slice(src.indexOf('<Earth\n'), src.indexOf('/>', src.indexOf('<Earth\n')));
    expect(earth).toContain('pin={shownPin}');
    expect(earth).toContain('onPin={inRound && !iGuessed ? setPin : undefined}');
    expect(map).toContain('{lockIn}');
    expect(src).toMatch(/className="pe-foot" data-covers>[\s\S]{0,260}\{inRound && !iGuessed \? lockIn : null\}/);
    const button = src.slice(src.indexOf('const lockIn = '), src.indexOf('const lockIn = ') + 400);
    expect(button).toContain('onClick={submitGuess}');
    // The harness clicks this rather than the label, which now changes
    // with the pin ("Guess" / "Sending") while the hook does not.
    expect(button).toContain('data-geo-guess');
  });
});

describe('PlayClient: the server decides whether a round timed out', () => {
  const src = read('app/geo/components/PlayClient.js');

  test('the guess target does not move away when the pointer enters the small map', () => {
    // Real MapKit browser run: hovering the small card enlarged it and moved
    // Guess before the click landed. Map sizing must be an explicit action.
    expect(src).not.toContain('setMapHover');
    expect(src).toContain('onClick={() => setMapSize(size)}');
  });

  test('a generic imagery timeout cannot cover the actionable SDK error', () => {
    expect(src).toContain("state.status === 'error' && !autoRetrying && !sdkError && !serverError");
    expect(src).toContain("!saveReady || !configured || sdkError || state.status !== 'idle'");
  });

  test('the stored round takes timedOut from the response, not from the caller', () => {
    // Retrying a failed send passed timedOut:true purely to allow an
    // empty guess, and that flag then overwrote the server's answer: a
    // guess that was placed, sent and scored was shown as "Time ran out
    // before a guess", with the real score next to it.
    expect(src).toContain('timedOut: data.result?.timedOut ?? !guess');
    expect(src).not.toMatch(/timedOut: timedOut/);
  });

  test('the clock and the retry ask for an empty guess, not for a timeout label', () => {
    expect(src).toContain('{ allowEmpty: true }');
    expect(src).not.toMatch(/submitGuess\(undefined, \{ timedOut: true \}\)/);
  });
});

describe('ScriptPlayClient: the clock submits once, outside the state updater', () => {
  const src = read('app/geo/components/script/ScriptPlayClient.js');

  test('no submit happens inside a setSecondsLeft updater', () => {
    // React 18 Strict Mode double-invokes updaters, and both invocations
    // saw the same unblocked guard, so the round was posted and appended
    // to history twice: double score, and a five-round game that ended
    // after four.
    expect(src).not.toMatch(/setSecondsLeft\(\([^)]*\) => \{[\s\S]*?submitRef\.current/);
  });

  test('the timeout submit is fired once per round, keyed off the round token', () => {
    expect(src).toContain('firedRef.current === round.token');
    expect(src).toContain('firedRef.current = round.token;');
  });
});

describe('a language round always has a map it can be played on', () => {
  const earth = read('app/geo/components/earth/Earth.js');
  const borders = read('app/geo/components/earth/borders.js');
  const CLIENTS = ['app/geo/components/script/ScriptPlayClient.js', 'app/geo/components/RoomClient.js'];

  test("it is the game's own Earth, alone and in a room, which needs no key and has no bill", () => {
    for (const rel of CLIENTS) {
      const client = read(rel);
      expect({ rel, earth: client.includes('<Earth') }).toEqual({ rel, earth: true });
      // A map billed per load would cost real money on every round.
      expect({ rel, billed: /GoogleScriptMap|AppleScriptMap/.test(client) }).toEqual({ rel, billed: false });
    }
    expect(earth).not.toMatch(/mapkit/i);
  });

  test('a browser that cannot draw it gets the flat map, in the same place', () => {
    expect(earth).toMatch(/dynamic\(\(\) => import\(.*script\/LeafletScriptMap/);
    expect(earth).toContain("if (!earth) return props.pose === 'map' ? <Flat {...props} />");
  });

  test('the names on it are country names and nothing smaller', () => {
    // The round asks which language, and in South Asia the state is the
    // answer: Tamil Nadu, Punjab, Gujarat, Karnataka, West Bengal. A
    // map that names them hands the round over before the guess.
    expect(borders).toContain("import('@/app/lib/geo/data/country-labels.json')");
    expect(borders.match(/import\('[^']+'\)/g).sort()).toEqual([
      "import('@/app/lib/geo/data/country-labels.json')",
      "import('topojson-client')",
      "import('world-atlas/countries-110m.json')",
      "import('world-atlas/countries-50m.json')",
    ]);
  });

  test('every picture of the ground and the sky comes from this site', () => {
    const engine = read('app/geo/components/earth/engine.js');
    const heavens = read('app/geo/components/earth/heavens.js');
    expect(engine).toContain('/geo/earth/');
    expect(heavens).toContain('/geo/sky/');
    expect(`${engine}${heavens}${earth}${borders}`).not.toMatch(/https?:\/\//);
  });

  test('the photograph of the sky is credited, as its licence asks', () => {
    // ESO's pictures are CC BY 4.0: the credit is the price of using it.
    const footer = read('app/geo/components/GeoFooter.js');
    expect(footer).toMatch(/ESO\/S\. Brunier/);
    expect(footer).toMatch(/CC BY 4\.0/);
  });
});

describe('RoomClient: only players load billed imagery', () => {
  const src = read('app/geo/components/RoomClient.js');

  test('the panorama panes are gated on having joined', () => {
    // The joined check was applied to the cheap component (the guess
    // map) and missed on the expensive one, so anyone who opened the
    // room link mounted a Street View pane and loaded a panorama for
    // every round, charged to nobody.
    expect(src).toMatch(/const showApple = !isScript && mapkit && joined &&/);
  });
});

describe('the compass over Look Around', () => {
  test('the game draws no compass of its own', () => {
    // It was drawn with a heading that nothing ever set, so it said north
    // whichever way the player faced, beside Apple's, which works.
    expect(read('app/geo/components/GameHud.js')).not.toContain('function Compass');
    expect(read('app/geo/components/PlayClient.js')).not.toContain('setHeading');
    expect(read('app/geo/components/RoomClient.js')).not.toContain('setHeading');
  });

  test("the game's controls stand clear of Apple's compass", () => {
    // Look Around puts its compass in the top right corner and cannot be
    // told not to; the way out of the game sat on top of it. The controls
    // move instead, so nothing changes Apple's view mid-round to move the
    // compass.
    expect(read('app/geo/components/GameHud.js')).toContain('absolute right-14 top-3 z-30 flex items-center gap-2 sm:top-4');
    expect(read('app/geo/match.css')).toMatch(/\.pe-match-clock \{[^}]*margin-right: 44px;/);
    expect(read('app/geo/components/AppleLookAroundPane.js')).not.toContain('padding');
  });
});
