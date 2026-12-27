'use strict';
/* One story for every screen: Austin, Texas, Saturday December 26, 12:06 pm.
   Max ran out of a front door in Rosedale at 9:06 am. Olive has been missing since Thursday night. */
const A = '/tmp/claude-0/s/133163079455/scratchpad/mock-assets';

const MAX = {
  key: 'max', name: 'Max', caseNo: 'AUS-2026-0001', photo: `${A}/dog-retriever-golden.jpg`,
  desc: 'Golden retriever, male, 4 years', owner: 'Avery', phone: '(512) 555-0100',
  at: [-0.32, 2.54], hood: 'Rosedale', place: 'W 43rd St and Shoalwood Ave',
  aria: "Max's search: 2 of 5 areas searched, 1 being searched now, 1 sighting",
  next: 's',
  areas: {
    mid: { state: 'done', strength: 0.96 },
    n: { state: 'done', strength: 0.6 },
    e: { state: 'on' },
    s: { state: 'none' },
    w: { state: 'none' },
  },
  sightings: [{ bearing: 171, dist: 0.82, n: 1 }],
};

const OLIVE = {
  key: 'olive', name: 'Olive', caseNo: 'AUS-2026-0002', photo: `${A}/cat-4.jpg`,
  desc: 'Gray and white cat, female, 2 years', owner: 'Renee',
  at: [-1.0, -1.7], hood: 'Bouldin Creek', place: 'S 3rd St and W Annie St',
  aria: "Olive's search: last searched over a day ago, nobody searching now",
  next: 'mid',
  areas: {
    mid: { state: 'done', strength: 0 },
    n: { state: 'none' }, e: { state: 'none' }, s: { state: 'none' }, w: { state: 'none' },
  },
  sightings: [],
};

const BEAGLE = { key: 'beagle', photo: `${A}/dog-beagle.jpg`, at: [1.25, -0.1], place: 'E 12th St at Chicon St' };
const PEPPER = { name: 'Pepper', photo: `${A}/dog-terrier-border.jpg` };
const LUNA = { name: 'Luna', photo: `${A}/dog-husky.jpg` };
const BISCUIT = { name: 'Biscuit', photo: `${A}/dog-poodle-miniature.jpg` };

// The person looking, on the volunteer and member screens: Brentwood, 78756.
const YOU = { at: [0.05, 3.12], zip: '78756' };

// A search with nothing on it yet, for the legend and the system sheet.
const blank = (next = 'mid') => ({ aria: 'A search nobody has started', next, areas: { mid: { state: 'none' }, n: { state: 'none' }, e: { state: 'none' }, s: { state: 'none' }, w: { state: 'none' } }, sightings: [] });

module.exports = { A, MAX, OLIVE, BEAGLE, PEPPER, LUNA, BISCUIT, YOU, blank };
