/**
 * What published studies found about where lost pets were when they were
 * recovered. Each entry is one sentence that says what the study counted
 * and where, with its source. A screen shows the sentence as it is here
 * and never turns a share into a claim about one pet: nobody knows where
 * this pet is.
 *
 * Add a finding only with the paper it comes from, and only after reading
 * the figure in the paper itself.
 */
export const FINDINGS = Object.freeze({
  DOG: Object.freeze({
    text: 'In Dallas shelter records for the 2019 fiscal year, of 5,228 stray dogs picked up away from home and returned to their owners, 42% were within 400 feet of home and 70% within a mile.',
    source: 'Kremer, Frontiers in Veterinary Science, 2021',
    href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8185155/',
    // Measured from the dog's home, which is not always where it was lost.
    from: 'home',
  }),
  CAT: Object.freeze({
    text: 'In a study of missing cats, half of the cats found alive were within 50 metres of where they went missing, and 3 in 4 within 500 metres.',
    source: 'Huang and others, Animals, 2018',
    href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5789300/',
    from: 'lost',
  }),
});

/** The finding for a species, or null where the site cites none (a rabbit, a bird). */
export function findingFor(species) {
  const key = String(species || '').toUpperCase();
  return FINDINGS[key] || null;
}
