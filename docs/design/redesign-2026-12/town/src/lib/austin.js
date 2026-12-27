// A stylised central Austin for the mockups, authored in grid space (miles,
// origin at W 43rd St and Shoalwood Ave in Rosedale). Street names are real
// and roughly where they are; nothing here is survey data.
const { G } = require('./geo');

// cls: hwy (limited access), art (arterial), col (collector)
const roads = [
  { name: 'MoPac Expy', cls: 'hwy', pts: [[-1.08, -4.2], [-1.04, -3.0], [-1.0, -2.0], [-0.98, -1.0], [-0.95, 0], [-0.9, 1.0], [-0.86, 2.0], [-0.9, 3.4]], labels: [0.36, 0.72] },
  { name: 'I-35', cls: 'hwy', pts: [[2.5, -4.4], [2.44, -3.0], [2.4, -2.0], [2.36, -1.0], [2.3, 0], [2.26, 1.0], [2.32, 2.0], [2.5, 3.4]], labels: [0.3, 0.62] },
  { name: 'US 183', cls: 'hwy', pts: [[-3.2, 3.1], [-1.0, 2.85], [0.5, 2.75], [2.0, 2.45], [4.4, 1.7]], labels: [0.5] },
  { name: 'N Lamar Blvd', cls: 'art', pts: [[0.6, -3.6], [0.62, -2.2], [0.66, -1.2], [0.72, -0.4], [0.8, 0.3], [0.9, 1.2], [1.0, 2.2], [1.05, 3.4]], labels: [0.33, 0.52, 0.78] },
  { name: 'Guadalupe St', cls: 'art', pts: [[1.02, -3.1], [1.02, -1.0], [1.0, 0.25], [0.93, 0.95]], labels: [0.45] },
  { name: 'Burnet Rd', cls: 'art', pts: [[0.42, 0.25], [0.44, 1.0], [0.46, 2.0], [0.5, 3.4]], labels: [0.16, 0.45] },
  { name: 'Medical Pkwy', cls: 'col', pts: [[0.36, -0.5], [0.39, 0.0], [0.42, 0.25]], labels: [0.45] },
  { name: 'W 45th St', cls: 'art', pts: [[-0.95, 0.25], [0.0, 0.25], [1.0, 0.25], [2.0, 0.27], [2.3, 0.3]], labels: [0.2, 0.62] },
  { name: 'W 38th St', cls: 'art', pts: [[-0.3, -0.5], [0.4, -0.5], [1.02, -0.5], [2.36, -0.48]], labels: [0.2, 0.6] },
  { name: 'W 35th St', cls: 'art', pts: [[-0.3, -0.5], [-0.6, -0.6], [-0.98, -0.66], [-1.9, -0.7], [-2.3, -0.8]], labels: [0.35] },
  { name: 'Koenig Ln', cls: 'art', pts: [[-2.4, 1.25], [-0.9, 1.1], [0.45, 1.05], [1.0, 1.05], [2.28, 1.0]], labels: [0.33, 0.8] },
  { name: 'North Loop Blvd', cls: 'col', pts: [[0.44, 0.68], [1.0, 0.68], [1.9, 0.66]], labels: [0.6] },
  { name: 'Airport Blvd', cls: 'art', pts: [[0.98, 1.75], [1.6, 1.2], [2.1, 0.6], [2.6, -0.3], [2.95, -1.3], [3.3, -2.4]], labels: [0.3, 0.62] },
  { name: 'Duval St', cls: 'col', pts: [[1.57, -1.15], [1.57, 0.25], [1.57, 0.68]], labels: [0.5] },
  { name: 'Red River St', cls: 'col', pts: [[2.05, -2.2], [2.05, 0.27]], labels: [0.5] },
  { name: 'W 29th St', cls: 'col', pts: [[-0.1, -1.12], [0.3, -1.1], [0.66, -1.12], [1.02, -1.1]], labels: [0.6] },
  { name: 'MLK Jr Blvd', cls: 'art', pts: [[0.25, -1.75], [1.02, -1.74], [2.4, -1.72], [3.6, -1.6]], labels: [0.25, 0.7] },
  { name: 'W 15th St', cls: 'art', pts: [[-0.98, -2.05], [0.6, -2.15], [2.42, -2.15]], labels: [0.3] },
  { name: 'Enfield Rd', cls: 'art', pts: [[-2.25, -1.9], [-1.5, -2.0], [-0.98, -2.05]], labels: [0.5] },
  { name: 'W 6th St', cls: 'art', pts: [[-1.02, -2.72], [0.6, -2.76], [2.45, -2.78], [3.8, -2.7]], labels: [0.3] },
  { name: 'Cesar Chavez St', cls: 'art', pts: [[-0.95, -3.0], [0.6, -3.02], [2.45, -3.02], [3.8, -3.05]], labels: [0.55] },
  { name: 'Exposition Blvd', cls: 'col', pts: [[-1.75, -2.7], [-1.72, -0.69]], labels: [0.5] },
  { name: 'Windsor Rd', cls: 'col', pts: [[-1.72, -1.5], [-0.98, -1.45], [-0.2, -1.4], [0.3, -1.46]], labels: [0.3] },
  { name: 'Shoal Creek Blvd', cls: 'col', pts: [[-0.2, -0.5], [-0.2, -0.1], [-0.18, 0.25], [-0.15, 1.1], [-0.1, 2.0], [-0.05, 3.2]], labels: [0.1, 0.5] },
  { name: 'E 51st St', cls: 'col', pts: [[1.57, 0.98], [2.28, 0.98], [3.0, 0.95], [3.9, 0.9]], labels: [0.6] },
  { name: 'Manor Rd', cls: 'art', pts: [[2.36, -1.35], [3.0, -1.1], [3.9, -0.8]], labels: [0.5] },
  { name: 'E 38th 1/2 St', cls: 'col', pts: [[2.36, -0.48], [3.0, -0.45], [3.9, -0.4]], labels: [] },
  { name: 'Anderson Ln', cls: 'art', pts: [[-0.86, 2.15], [0.46, 2.2], [1.0, 2.2], [2.3, 2.1]], labels: [0.3] },
  { name: 'Congress Ave', cls: 'art', pts: [[1.32, -4.4], [1.32, -3.02], [1.32, -2.4]], labels: [] },
  { name: 'S Lamar Blvd', cls: 'art', pts: [[0.6, -3.6], [0.4, -4.4]], labels: [] },
  { name: 'Barton Springs Rd', cls: 'col', pts: [[-0.9, -3.62], [0.5, -3.55], [1.32, -3.5]], labels: [] },
  { name: 'Lake Austin Blvd', cls: 'col', pts: [[-2.2, -2.45], [-1.5, -2.62], [-1.02, -2.72]], labels: [] },
  { name: 'Far West Blvd', cls: 'col', pts: [[-2.6, 2.0], [-1.6, 1.9], [-0.86, 2.0]], labels: [] },
  { name: 'Balcones Dr', cls: 'col', pts: [[-1.5, 0.9], [-1.45, 1.5], [-1.6, 1.9]], labels: [] },
];

// the Colorado: Lake Austin down the west, Lady Bird Lake along the south
const river = { name: 'Lady Bird Lake', pts: [[-3.2, 2.9], [-2.75, 1.4], [-2.6, 0.2], [-2.5, -1.0], [-2.32, -2.1], [-1.75, -2.95], [-0.9, -3.26], [0.3, -3.3], [1.3, -3.24], [2.3, -3.34], [3.3, -3.55], [4.5, -3.7]], width: 0.15 };
const creeks = [
  { name: 'Shoal Creek', pts: [[-0.32, 3.2], [-0.3, 2.4], [-0.33, 1.7], [-0.27, 1.1], [-0.3, 0.6], [-0.27, 0.25], [-0.29, -0.1], [-0.25, -0.5], [-0.16, -0.9], [-0.05, -1.3], [0.08, -1.8], [0.2, -2.3], [0.34, -2.8], [0.38, -3.25]] },
  { name: 'Waller Creek', pts: [[1.5, 0.7], [1.62, 0.1], [1.66, -0.5], [1.85, -1.3], [1.98, -2.2], [2.08, -3.3]] },
  { name: 'Boggy Creek', pts: [[3.4, 0.6], [3.1, -0.6], [3.3, -1.8], [3.6, -2.8]] },
];

// kind: park (green), inst (campus, hospital: a paler block), mil (Camp Mabry)
const areas = [
  { name: 'Shoal Creek Greenbelt', kind: 'park', poly: [[-0.36, 1.1], [-0.22, 1.1], [-0.215, 0.25], [-0.22, -0.5], [-0.3, -0.52], [-0.35, -0.1], [-0.33, 0.6]] },
  { name: 'Seiders Springs', kind: 'park', poly: [[-0.3, -0.52], [-0.12, -0.52], [-0.02, -1.0], [-0.16, -1.02]] },
  { name: 'Pease Park', kind: 'park', poly: [[-0.16, -1.2], [0.06, -1.18], [0.28, -2.0], [0.34, -2.4], [0.12, -2.4], [0.0, -1.85]], label: [0.08, -1.78] },
  { name: 'Ramsey Park', kind: 'park', poly: [[0.17, -0.005], [0.265, -0.005], [0.265, -0.095], [0.17, -0.095]], label: [0.2175, -0.05] },
  { name: 'Northwest Park', kind: 'park', poly: [[-0.6, 1.4], [-0.38, 1.42], [-0.36, 1.75], [-0.6, 1.72]] },
  { name: 'Hancock Golf Course', kind: 'park', poly: [[1.8, -0.42], [2.02, -0.42], [2.02, -0.02], [1.8, -0.04]], label: [1.91, -0.23] },
  { name: 'Shipe Park', kind: 'park', poly: [[1.6, 0.04], [1.68, 0.04], [1.68, 0.16], [1.6, 0.16]] },
  { name: 'Camp Mabry', kind: 'mil', poly: [[-1.95, 0.0], [-1.0, -0.02], [-0.97, 0.85], [-1.7, 0.95], [-2.0, 0.6]], label: [-1.5, 0.45] },
  { name: 'Memorial Park', kind: 'park', poly: [[-1.38, 1.3], [-1.02, 1.28], [-1.0, 1.75], [-1.36, 1.78]] },
  { name: 'Mueller Lake Park', kind: 'park', poly: [[3.0, -0.1], [3.3, -0.1], [3.32, 0.3], [3.02, 0.32]] },
  { name: 'Zilker Park', kind: 'park', poly: [[-1.7, -3.5], [-0.5, -3.42], [-0.45, -4.0], [-1.7, -4.2]], label: [-1.1, -3.75] },
  { name: 'Auditorium Shores', kind: 'park', poly: [[0.45, -3.42], [1.25, -3.38], [1.25, -3.5], [0.45, -3.55]] },
  { name: 'Reed Park', kind: 'park', poly: [[-2.2, -1.2], [-1.95, -1.2], [-1.95, -0.95], [-2.2, -0.95]] },
  { name: 'Lions Golf Course', kind: 'park', poly: [[-2.2, -2.42], [-1.78, -2.6], [-1.78, -2.1], [-2.15, -2.05]] },
  { name: 'Patterson Park', kind: 'park', poly: [[2.55, -0.9], [2.8, -0.9], [2.8, -0.68], [2.55, -0.68]] },
  { name: 'Austin State Hospital', kind: 'inst', poly: [[0.74, -0.44], [0.99, -0.44], [0.98, 0.2], [0.8, 0.2]], label: [0.87, -0.12] },
  { name: 'UT Austin', kind: 'inst', poly: [[1.06, -1.7], [1.82, -1.68], [1.84, -1.2], [1.06, -1.16]], label: [1.44, -1.44] },
  { name: 'State Capitol', kind: 'inst', poly: [[1.18, -2.5], [1.46, -2.5], [1.46, -2.2], [1.18, -2.2]] },
  { name: 'Seton Medical Center', kind: 'inst', poly: [[0.3, -0.485], [0.355, -0.485], [0.37, -0.3], [0.3, -0.3]] },
  { name: 'Mueller', kind: 'inst', poly: [[2.5, 0.05], [2.9, 0.05], [2.9, 0.4], [2.5, 0.4]] },
];

// Blocks of local streets. Explicit lists (xs, ys) carry names; the rest are
// spaced lines with a seed, so two renders are the same map.
const districts = [
  { id: 'rosedale', x0: -0.2, x1: 0.38, y0: -0.5, y1: 0.25, xs: [[-0.08, 'Shoalwood Ave'], [0.04, 'Ramsey Ave'], [0.16, 'Rosedale Ave'], [0.27, 'Bellvue Ave']], ys: [[-0.4, 'W 39th St'], [-0.3, 'W 40th St'], [-0.2, 'W 41st St'], [-0.1, 'W 42nd St'], [0.0, 'W 43rd St'], [0.12, 'W 44th St']], holes: [[0.17, 0.265, -0.095, -0.005], [0.3, 0.38, -0.5, -0.3]] },
  { id: 'rosedale-n', x0: -0.17, x1: 0.42, y0: 0.25, y1: 1.05, xs: [[-0.08, 'Shoalwood Ave'], [0.04, 'Ramsey Ave'], [0.16, 'Rosedale Ave'], [0.29, 'Woodview Ave']], ys: [[0.37, 'W 46th St'], [0.49, 'W 47th St'], [0.61, 'W 49th St'], [0.74, 'Hancock Dr'], [0.88, 'Burnet Ln']] },
  { id: 'oakmont', x0: -0.95, x1: -0.36, y0: -0.62, y1: 0.25, xs: [[-0.45, 'Jefferson St'], [-0.57, 'Oakmont Blvd'], [-0.7, 'Bull Creek Rd'], [-0.83, 'Glenview Ave']], ys: [[-0.52, ''], [-0.42, 'W 39th St'], [-0.31, 'W 40th St'], [-0.2, 'W 41st St'], [-0.09, 'W 42nd St'], [0.02, 'W 43rd St'], [0.13, 'W 44th St']] },
  { id: 'hyde', x0: 1.02, x1: 1.57, y0: -0.5, y1: 0.68, xs: [[1.09, 'Avenue A'], [1.15, 'Avenue B'], [1.21, 'Avenue C'], [1.27, 'Avenue D'], [1.33, 'Speedway'], [1.39, 'Avenue F'], [1.45, 'Avenue G'], [1.51, 'Avenue H']], ys: [[-0.4, 'W 39th St'], [-0.3, 'W 40th St'], [-0.2, 'W 41st St'], [-0.1, 'W 42nd St'], [0.0, 'W 43rd St'], [0.12, 'W 44th St'], [0.25, ''], [0.36, 'W 46th St'], [0.47, 'W 47th St'], [0.58, 'W 49th St']] },
  { id: 'hyde-e', x0: 1.57, x1: 2.05, y0: -0.02, y1: 0.66, dx: 0.085, dy: 0.11, seed: 11, skip: 0.06, holes: [[1.6, 1.68, 0.04, 0.16]] },
  { id: 'hancock', x0: 1.57, x1: 1.8, y0: -1.12, y1: -0.02, dx: 0.075, dy: 0.1, seed: 12, skip: 0.05 },
  { id: 'hancock-e', x0: 2.05, x1: 2.3, y0: -1.15, y1: 0.27, dx: 0.085, dy: 0.1, seed: 13, skip: 0.08 },
  { id: 'eastwoods', x0: 1.8, x1: 2.05, y0: -1.15, y1: -0.42, dx: 0.085, dy: 0.1, seed: 14, skip: 0.1 },
  { id: 'heritage', x0: 0.4, x1: 0.72, y0: -1.1, y1: -0.5, dx: 0.08, dy: 0.1, seed: 15, skip: 0.08 },
  { id: 'north-univ', x0: 0.7, x1: 1.02, y0: -1.1, y1: -0.5, dx: 0.065, dy: 0.1, seed: 16, skip: 0.04 },
  { id: 'west-campus', x0: 0.64, x1: 1.02, y0: -1.74, y1: -1.12, dx: 0.065, dy: 0.088, seed: 17, skip: 0.03 },
  { id: 'bryker', x0: -0.95, x1: -0.2, y0: -1.42, y1: -0.66, dx: 0.105, dy: 0.095, seed: 18, skip: 0.12, rot: -5 },
  { id: 'pemberton', x0: -0.95, x1: -0.1, y0: -2.03, y1: -1.45, dx: 0.12, dy: 0.1, seed: 19, skip: 0.16, rot: 6 },
  { id: 'old-west', x0: 0.3, x1: 0.6, y0: -2.14, y1: -1.2, dx: 0.075, dy: 0.09, seed: 20, skip: 0.1 },
  { id: 'clarksville', x0: -0.95, x1: 0.58, y0: -2.74, y1: -2.08, dx: 0.085, dy: 0.082, seed: 21, skip: 0.07 },
  { id: 'downtown', x0: 0.64, x1: 2.4, y0: -3.0, y1: -2.17, dx: 0.066, dy: 0.064, seed: 22, skip: 0.02, holes: [[1.18, 1.46, -2.5, -2.2]] },
  { id: 'capitol-n', x0: 1.04, x1: 2.38, y0: -2.14, y1: -1.74, dx: 0.066, dy: 0.068, seed: 23, skip: 0.05 },
  { id: 'tarrytown', x0: -2.25, x1: -1.06, y0: -2.6, y1: -0.74, dx: 0.11, dy: 0.1, seed: 24, skip: 0.14, rot: -4, holes: [[-2.2, -1.95, -1.2, -0.95], [-2.2, -1.78, -2.6, -2.05]] },
  { id: 'west-n', x0: -2.45, x1: -1.02, y0: 0.98, y1: 2.7, dx: 0.13, dy: 0.12, seed: 25, skip: 0.2, rot: 14, holes: [[-1.38, -1.0, 1.28, 1.78]] },
  { id: 'highland-w', x0: -2.4, x1: -2.0, y0: -0.7, y1: 0.0, dx: 0.12, dy: 0.11, seed: 26, skip: 0.2 },
  { id: 'allandale-w', x0: -0.86, x1: -0.36, y0: 1.12, y1: 2.14, dx: 0.1, dy: 0.1, seed: 27, skip: 0.1, holes: [[-0.6, -0.36, 1.4, 1.75]] },
  { id: 'allandale', x0: -0.14, x1: 0.44, y0: 1.08, y1: 2.18, dx: 0.1, dy: 0.092, seed: 28, skip: 0.07 },
  { id: 'brentwood', x0: 0.46, x1: 0.92, y0: 0.3, y1: 1.02, dx: 0.085, dy: 0.09, seed: 29, skip: 0.06 },
  { id: 'crestview', x0: 0.48, x1: 0.98, y0: 1.08, y1: 2.18, dx: 0.09, dy: 0.092, seed: 30, skip: 0.06 },
  { id: 'north-loop', x0: 1.0, x1: 2.24, y0: 0.7, y1: 1.0, dx: 0.085, dy: 0.1, seed: 31, skip: 0.05 },
  { id: 'highland', x0: 1.04, x1: 2.24, y0: 1.06, y1: 2.1, dx: 0.11, dy: 0.1, seed: 32, skip: 0.12, rot: -8 },
  { id: 'cherrywood', x0: 2.42, x1: 3.9, y0: -1.3, y1: -0.02, dx: 0.1, dy: 0.092, seed: 33, skip: 0.08, rot: 9, holes: [[2.55, 2.8, -0.9, -0.68]] },
  { id: 'mueller', x0: 2.42, x1: 3.9, y0: 0.42, y1: 0.92, dx: 0.1, dy: 0.1, seed: 34, skip: 0.1 },
  { id: 'mueller-s', x0: 2.9, x1: 3.9, y0: 0.0, y1: 0.4, dx: 0.1, dy: 0.1, seed: 44, skip: 0.1, holes: [[3.0, 3.32, -0.1, 0.32]] },
  { id: 'windsor', x0: 2.36, x1: 3.9, y0: 1.02, y1: 2.3, dx: 0.12, dy: 0.1, seed: 35, skip: 0.14, rot: -10 },
  { id: 'east', x0: 2.5, x1: 3.9, y0: -3.0, y1: -1.42, dx: 0.085, dy: 0.08, seed: 36, skip: 0.05, rot: 3 },
  { id: 'south', x0: -0.4, x1: 3.9, y0: -4.4, y1: -3.6, dx: 0.09, dy: 0.085, seed: 37, skip: 0.08, rot: -6 },
  { id: 'north-far', x0: -0.84, x1: 2.3, y0: 2.24, y1: 2.72, dx: 0.11, dy: 0.1, seed: 38, skip: 0.12 },
  { id: 'north-183', x0: -2.4, x1: 3.9, y0: 2.95, y1: 3.6, dx: 0.12, dy: 0.11, seed: 39, skip: 0.15 },
  { id: 'west-mid', x0: -2.4, x1: -1.98, y0: 0.0, y1: 0.95, dx: 0.12, dy: 0.11, seed: 40, skip: 0.2 },
  { id: 'rollingwood', x0: -3.4, x1: -2.75, y0: -3.2, y1: 0.6, dx: 0.14, dy: 0.13, seed: 41, skip: 0.3, rot: 18 },
  { id: 'westlake', x0: -2.9, x1: -1.85, y0: -4.2, y1: -3.15, dx: 0.14, dy: 0.13, seed: 42, skip: 0.3, rot: -14 },
  { id: 'ne', x0: 2.4, x1: 3.9, y0: 2.3, y1: 3.4, dx: 0.12, dy: 0.11, seed: 43, skip: 0.15 },
];

const hoods = [
  ['Rosedale', 0.13, 0.33, 1], ['Hyde Park', 1.3, 0.31, 1], ['Allandale', 0.12, 1.62, 2], ['Crestview', 0.74, 1.66, 2],
  ['Tarrytown', -1.6, -1.55, 1], ['Bryker Woods', -0.58, -1.02, 2], ['North Loop', 1.6, 0.86, 3], ['Hancock', 1.84, -0.72, 3],
  ['Downtown', 1.5, -2.6, 1], ['Clarksville', -0.2, -2.42, 2], ['Cherrywood', 3.0, -0.6, 2], ['Mueller', 3.05, 0.62, 2],
  ['Brentwood', 0.69, 0.66, 3], ['Highland', 1.62, 1.55, 2], ['West Campus', 0.83, -1.44, 3], ['Windsor Park', 3.1, 1.6, 2], ['Zilker', -0.3, -3.9, 2],
];

// The people and pets in the mockups, in true space (miles east and north).
const at = (x, y) => G(x, y);
const places = {
  you: at(-0.45, -0.42),            // Jefferson St at W 39th St
  biscuit: at(-0.05, 0.0),          // W 43rd St near Shoalwood Ave
  biscuitSeen: at(0.04, -0.2),      // Ramsey Ave at W 41st St
  mochi: at(1.15, 0.0),             // Avenue B at W 43rd St
  poodle: at(0.43, 0.62),           // Burnet Rd near W 49th St
  pepper: at(-0.62, -0.86),         // a garage on W 34th St
  apa: at(0.12, -3.02),             // Austin Pets Alive
};

module.exports = { roads, river, creeks, areas, districts, hoods, places };
