/**
 * White or near-black, whichever can be read on a colour. Players' colours
 * are deep enamel now, but a room opened before the change keeps its bright
 * ones, and a colour bought in the shop can be anything.
 */
const channel = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function inkOn(hex) {
  const n = /^#[0-9a-f]{6}$/i.test(hex || '') ? parseInt(hex.slice(1), 16) : 0;
  const light = 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
  // Contrast with white is 1.05 / (light + 0.05): 4.5 is AA.
  return 1.05 / (light + 0.05) >= 4.5 ? '#ffffff' : '#14211c';
}
