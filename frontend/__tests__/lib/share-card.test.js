/**
 * A mission's link preview uses the kit's link-preview image once the cascade
 * has drawn it (app/lib/shareMetadata.js), and the pet's photo until then.
 */

jest.mock('@/app/lib/config', () => ({ __esModule: true, getBaseUrl: () => 'https://www.reunitepets.org' }));

import { missionShareMetadata, missionShareSelect, missionShareCard, missionPlace } from '@/app/lib/shareMetadata';

const MISSION = {
  caseNumber: 'AUS-2026-HF27J2',
  reportType: 'LOST',
  petName: 'Max',
  petSpecies: 'DOG',
  petBreed: 'Golden Retriever',
  petPhotoUrl: 'https://petrescue.b-cdn.net/pets/max.jpg',
  petDescription: 'Red collar, a tag with our number.',
  lastSeenAddress: '12 Oak St, Austin, TX',
  lastSeenAt: new Date(Date.now() - 86400000),
  status: 'ACTIVE',
};
const CARD = 'https://petrescue.b-cdn.net/cases/abc/social_og.jpg?v=f8ad58aa';

describe('the mission share card image', () => {
  test('the select brings only the ready link-preview image, one at most', () => {
    expect(missionShareSelect.activation).toEqual({
      select: { assets: { where: { kind: 'SOCIAL_OG', status: 'ready' }, select: { url: true, meta: true }, take: 1 } },
    });
  });

  test('with the kit drawn, the card is the og:image and the twitter image', () => {
    const m = missionShareMetadata({ ...MISSION, activation: { assets: [{ url: CARD }] } }, { canonicalPath: '/cases/AUS-2026-HF27J2', index: true });
    expect(missionShareCard({ activation: { assets: [{ url: CARD }] } })).toBe(CARD);
    expect(m.openGraph.images[0]).toMatchObject({ url: CARD, width: 1200, height: 630 });
    expect(m.openGraph.images[0].alt).toContain('Max');
    expect(m.twitter.images).toEqual([CARD]);
    expect(m.twitter.card).toBe('summary_large_image');
  });

  test('until then, the pet\'s photo; and an asset without a url does not count', () => {
    for (const activation of [undefined, null, { assets: [] }, { assets: [{ url: null }] }]) {
      const m = missionShareMetadata({ ...MISSION, activation }, { canonicalPath: '/cases/AUS-2026-HF27J2' });
      expect(m.openGraph.images[0].url).toBe(MISSION.petPhotoUrl);
      expect(m.openGraph.images[0].alt).toBe('Max - Lost dog');
    }
    expect(missionShareCard({})).toBeNull();
  });

  // Founder, 2026-12-30: "the link preview is terrible". It read "LOST: Tiffany" over "brown, white DOG. Last seen
  // 176 days ago. Help bring Tiffany home!".
  test('the words under the picture say what, where, what it looks like and when', () => {
    const tiffany = {
      ...MISSION, petName: 'Tiffany', petBreed: 'Unknown', petColor: 'brown, white', petSize: 'TINY', petDescription: 'brown, white DOG',
      lastSeenAddress: '700, Sleepy Hollow Road, Carpentersville, Kane County, Illinois, 60110, United States',
      lastSeenLatitude: 42.1297, lastSeenLongitude: -88.3244, lastSeenAt: new Date('2026-07-06T18:00:00Z'), createdAt: new Date('2026-07-06T18:31:00Z'),
    };
    const m = missionShareMetadata(tiffany, {});
    expect(m.openGraph.title).toBe('Lost dog in Carpentersville: Tiffany');
    expect(m.openGraph.description).toBe('Brown and white, tiny. Last seen July 6 near Sleepy Hollow Road.');
    expect(m.twitter.title).toBe(m.openGraph.title);
    expect(m.twitter.description).toBe(m.openGraph.description);
    // A report that has only a point: two numbers are never the place, and the kit's lookup is, once it has drawn.
    const point = { ...tiffany, lastSeenAddress: '42.1297, -88.3244' };
    expect(missionShareMetadata(point, {}).openGraph).toMatchObject({ title: 'Lost dog: Tiffany', description: 'Brown and white, tiny. Last seen July 6.' });
    const drawn = { ...point, activation: { assets: [{ url: CARD, meta: { place: 'Sleepy Hollow Road, Carpentersville, Illinois' } }] } };
    expect(missionShareMetadata(drawn, {}).openGraph).toMatchObject({ title: m.openGraph.title, description: m.openGraph.description });
    // The street, never the house number.
    expect(JSON.stringify(m)).not.toContain('700');
    // A long report keeps whole sentences.
    const long = missionShareMetadata({ ...tiffany, details: { collar: 'COLLAR', collarColor: 'red', tag: 'PHONE', leash: true, marks: ['white_chest', 'one_ear_up'], marksNote: 'A scar over the left eye and one white back foot, and a very long tail', sex: 'MALE' } }, {});
    expect(long.openGraph.description.length).toBeLessThan(220);
    expect(long.openGraph.description).toMatch(/^Brown and white, tiny\. .*\. Last seen July 6 near Sleepy Hollow Road\.$/);
    // What the words need is asked of the database.
    for (const field of ['petColor', 'petSize', 'details', 'createdAt', 'lastSeenLatitude', 'lastSeenLongitude']) expect(missionShareSelect[field]).toBe(true);
  });

  test('the words are the same with or without the card', () => {
    const a = missionShareMetadata({ ...MISSION, activation: { assets: [{ url: CARD }] } }, {});
    const b = missionShareMetadata(MISSION, {});
    expect(a.title).toBe(b.title);
    expect(a.openGraph.title).toBe(b.openGraph.title);
    expect(a.description).toBe(b.description);
  });
});

describe('a pet that is home, or a search that has closed, is not shared as a pet to look for', () => {
  // Until 2026-12-27 the link of a pet that had been home for weeks still read "Help Find Biscuit" in a chat,
  // over the kit's card with LOST and the family's phone number on it.
  const HOME = { ...MISSION, status: 'REUNITED', activation: { assets: [{ url: CARD }] } };

  test('home: the words say so, and the picture is the pet, not the LOST card', () => {
    const m = missionShareMetadata(HOME, { canonicalPath: '/cases/AUS-2026-HF27J2' });
    expect(m.title).toBe('Max is back home in Austin, TX');
    expect(m.openGraph.title).toBe('HOME: Max - Austin, TX');
    expect(m.description).toBe('Max is back home. Thank you to everyone who shared.');
    expect(m.twitter.title).toBe('HOME: Max - Austin, TX');
    expect(m.openGraph.images[0].url).toBe(MISSION.petPhotoUrl);
    expect(m.openGraph.images[0].alt).toBe('Max - Dog');
    expect(JSON.stringify(m)).not.toMatch(/Help Find|Lost|LOST|Last seen|Please share/);
  });

  test('home by its reason too: a search closed because the pet came home', () => {
    for (const resolution of ['REUNITED', 'FOUND_BY_OWNER', 'FOUND_AT_SHELTER', 'CAME_HOME']) {
      expect(missionShareMetadata({ ...MISSION, status: 'CLOSED_OTHER', resolution }, {}).title).toBe('Max is back home in Austin, TX');
    }
  });

  test('the link to join the search says the same once the pet is home', () => {
    const m = missionShareMetadata(HOME, { variant: 'join' });
    expect(m.title).toBe('Max is back home in Austin, TX');
    expect(JSON.stringify(m)).not.toMatch(/Join the search|Volunteer/);
  });

  test('closed for any other reason: closed, with no reason given and nothing to go and do', () => {
    const m = missionShareMetadata({ ...MISSION, status: 'CLOSED_OTHER', activation: { assets: [{ url: CARD }] } }, {});
    expect(m.title).toBe('The search for Max in Austin, TX has closed');
    expect(m.description).toBe('This search has closed. Thank you to everyone who shared.');
    expect(m.openGraph.images[0].url).toBe(MISSION.petPhotoUrl);
    expect(JSON.stringify(m)).not.toMatch(/Help Find|LOST|home|Please share/);
  });

  test('a found pet whose family came for it, and a found report that closed', () => {
    const found = { ...MISSION, reportType: 'FOUND', petName: 'Unknown' };
    const home = missionShareMetadata({ ...found, status: 'REUNITED' }, {});
    expect(home.title).toBe('This dog is back home in Austin, TX');
    expect(home.openGraph.title).toBe('HOME: Golden Retriever dog in Austin, TX');
    expect(JSON.stringify(home)).not.toMatch(/Is This Your Pet|Is this your pet|FOUND:/);
    expect(missionShareMetadata({ ...found, status: 'CLOSED_OTHER' }, {}).title).toBe('The report of a found dog in Austin, TX has closed');
  });

  test('a pet still being looked for reads as before, and the select asks for the reason a search closed', () => {
    for (const status of ['ACTIVE', 'IN_PROGRESS', 'SIGHTING_REPORTED']) {
      expect(missionShareMetadata({ ...MISSION, status }, {}).title).toBe('Help Find Max - Lost Golden Retriever dog in Austin, TX');
    }
    expect(missionShareSelect.resolution).toBe(true);
    expect(missionShareSelect.status).toBe(true);
  });
});

describe('the place and the kind of animal in the words', () => {
  // What "Use my location" stores: the geocoder's whole address, ending in the postcode and the country.
  const FROM_MY_LOCATION = 'Congress Avenue, Downtown, Austin, Travis County, Texas, 78701, United States';
  const MEXICO = 'Calle de Durango 200, Roma Norte, Cuauhtémoc, Ciudad de México, 06700, México';
  const all = (m) =>
    [m.title, m.description, m.openGraph.title, m.openGraph.description, m.twitter.title, m.twitter.description, m.openGraph.images[0].alt].join(' | ');

  test('a report made with "Use my location" names the town, never the postcode', () => {
    const mia = { ...MISSION, petName: 'Mia', petSpecies: 'CAT', petBreed: 'Unknown', lastSeenAddress: FROM_MY_LOCATION };
    const lost = missionShareMetadata(mia, {});
    expect(lost.openGraph.title).toBe('Lost cat in Austin: Mia');
    const join = missionShareMetadata(mia, { variant: 'join' });
    expect(join.title).toBe('Join the search for Mia in Austin, TX | ReunitePets');
    for (const m of [lost, join]) expect(all(m)).not.toMatch(/78701/);
  });

  test('outside the US the card names the city the address ends in, and no postcode or street is a place', () => {
    const m = missionShareMetadata({ ...MISSION, petBreed: 'Unknown', lastSeenAddress: MEXICO }, {});
    expect(m.title).toBe('Help Find Max - Lost dog in Ciudad de México');
    expect(all(m)).not.toMatch(/06700|Durango 200/);
    expect(m.openGraph.title).toBe('Lost dog in Ciudad de México: Max');
    // Apple's shape for the same city, with no country: the city, not the street before it.
    const typed = 'Jardín Centenario, Calle Felipe Carrillo Puerto, Mexico City, Mexico City';
    expect(missionShareMetadata({ ...MISSION, petBreed: 'Unknown', lastSeenAddress: typed }, {}).title).toBe('Help Find Max - Lost dog in Mexico City');
    expect(missionPlace('Unter den Linden 1, Mitte, Berlin, 10117, Deutschland')).toBe('Berlin');
  });

  test('a US address without a state still gives the town, not the postcode or the county', () => {
    expect(missionPlace('Congress Avenue, Downtown, Austin, Travis County, 78701, United States')).toBe('Austin');
    expect(missionPlace('12 Oak St, Austin')).toBe('Austin');
    expect(missionPlace('E 6th St, Austin, TX 78701')).toBe('Austin, TX');
  });

  test('a breed stored as Unknown is never shown, in any variant', () => {
    for (const reportType of ['LOST', 'FOUND']) {
      for (const variant of [undefined, 'join']) {
        const m = missionShareMetadata({ ...MISSION, reportType, petSpecies: 'CAT', petBreed: 'Unknown', petDescription: null }, { variant });
        expect(all(m)).not.toMatch(/unknown/i);
      }
    }
    const cat = missionShareMetadata({ ...MISSION, petSpecies: 'CAT', petBreed: 'Unknown', petDescription: null }, {});
    expect(cat.description).toMatch(/^Last seen [A-Z][a-z]+ \d+ near Oak St\.$/);
  });

  test('a breed the report names is kept', () => {
    expect(missionShareMetadata(MISSION, {}).title).toBe('Help Find Max - Lost Golden Retriever dog in Austin, TX');
  });

  test('an address that names no town gives a card with no place, not a guess', () => {
    for (const lastSeenAddress of ['30.2672, -97.7431', '78701', '', null]) {
      const m = missionShareMetadata({ ...MISSION, lastSeenAddress }, {});
      expect(m.openGraph.title).toBe('Lost dog: Max');
      expect(m.title).toBe('Help Find Max - Lost Golden Retriever dog');
      expect(all(m)).not.toMatch(/Unknown Location| in \.|\d{5}/);
    }
  });

  test('a found report with no date, no place and no name still reads as a sentence', () => {
    const m = missionShareMetadata(
      { ...MISSION, reportType: 'FOUND', petName: 'Unknown', petBreed: 'Unknown', petDescription: '', lastSeenAt: null, lastSeenAddress: null },
      {}
    );
    expect(m.description).toBe('A dog was found. Is this your pet?');
    expect(m.openGraph.title).toBe('FOUND: dog');
    expect(m.openGraph.images[0].alt).toBe('Found dog');
  });
});
