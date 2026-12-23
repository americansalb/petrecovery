/**
 * What published studies found about lost pets: where they were when they
 * were recovered, and how they were recovered.
 *
 * Founder, 2026-12-23: an owner must "be told what to do ... Based on
 * statistics, based on data, based on their current situation, not just
 * generic advice". So a step of a search can carry the finding behind it.
 *
 * Each entry is one sentence that says what the study counted and where,
 * with its source. A screen shows the sentence as it is here and never
 * turns a share into a claim about one pet: nobody knows where this pet
 * is, and no step is said to work.
 *
 * Add a finding only with the paper it comes from, and only after reading
 * the figure in the paper itself. Read on 2026-12-23:
 *  - Weiss, Slater and Lord 2012, Table 1: of 101 recovered dogs, 49 by
 *    searching the neighborhood, 20 returned on their own; of 54 recovered cats, 32
 *    returned on their own, 16 by searching the neighborhood.
 *  - Lord and others 2007, abstract: 132 of 187 lost dogs recovered; 46 by
 *    a call or visit to an animal agency, 24 by a dog license tag, 20 by
 *    neighborhood signs; median 2 days.
 *  - Huang and others 2018: 1,210 cats; 34% found alive within 7 days; a
 *    physical search raised the chance of finding the cat alive; 75% of
 *    the cats found were within 500 m.
 *  - Kremer 2021 was read on 2026-11-13, when the search circle was sized
 *    from it (app/lib/searchCircle.js).
 */
const WEISS = { source: 'Weiss, Slater and Lord, Animals, 2012', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4494319/' };
const LORD = { source: 'Lord and others, Journal of the American Veterinary Medical Association, 2007', href: 'https://pubmed.ncbi.nlm.nih.gov/17223753/' };
const HUANG = { source: 'Huang and others, Animals, 2018', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5789300/' };
const KREMER = { source: 'Kremer, Frontiers in Veterinary Science, 2021', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8185155/' };

export const FINDINGS = Object.freeze({
  // Where they were. The dog figure is measured from the dog's home, which is not always where it was lost.
  DOG_WHERE: Object.freeze({
    text: 'In Dallas shelter records for the 2019 fiscal year, of 5,228 stray dogs picked up away from home and returned to their owners, 42% were within 400 feet of home and 70% within a mile.',
    ...KREMER,
  }),
  CAT_WHERE: Object.freeze({
    text: 'In a study of missing cats, half of the cats found alive were within 50 metres of where they went missing, and 3 in 4 within 500 metres.',
    ...HUANG,
  }),
  // How they were recovered.
  DOG_SEARCH: Object.freeze({
    text: 'In a survey of 1,015 U.S. households, 49 of the 101 lost dogs that were recovered were found by searching the neighborhood, and 20 came back on their own.',
    ...WEISS,
  }),
  DOG_AGENCY: Object.freeze({
    text: 'Of 132 lost dogs recovered in Montgomery County, Ohio, in the summer of 2005, 46 were found through a call or a visit to an animal agency, 24 by a dog license tag and 20 by neighborhood signs.',
    ...LORD,
  }),
  CAT_SEARCH: Object.freeze({
    text: 'In a study of 1,210 missing cats, 34% were found alive within 7 days, and a physical search raised the chance of finding the cat alive.',
    ...HUANG,
  }),
  CAT_HOME: Object.freeze({
    text: 'In a survey of 1,015 U.S. households, 32 of the 54 lost cats that were recovered came back on their own, and 16 were found by searching the neighborhood.',
    ...WEISS,
  }),
});

/**
 * Which finding stands behind which kind of step, by species. A step with
 * no entry here carries none: the site cites nothing it has not read.
 * WHERE is where to look; SEARCH is going out to look; the rest are the
 * task kinds of app/lib/searchPlan.js.
 */
const BEHIND = {
  DOG: { WHERE: 'DOG_WHERE', SEARCH: 'DOG_SEARCH', CALLS: 'DOG_AGENCY', FLYERS: 'DOG_AGENCY' },
  CAT: { WHERE: 'CAT_WHERE', SEARCH: 'CAT_SEARCH', DOORS: 'CAT_WHERE', SCENT: 'CAT_HOME' },
};

/** The finding behind a kind of step for a species: { text, source, href }, or null. */
export function findingFor(species, kind = 'WHERE') {
  const key = BEHIND[String(species || '').toUpperCase()]?.[kind];
  return key ? FINDINGS[key] : null;
}
