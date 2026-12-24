// Saffron Vale world data: one hand-placed valley, deterministic scatter.
// Coordinates are world units; the vale runs coast (south-west) to snow peak (north-east).
export const WORLD = { w: 3600, h: 2600 };

export const LANDMARKS = [
  { id: 'port',    name: 'Port Saffron',   x: 520,  y: 2050, kind: 'village', blurb: 'Fishing roofs and parcel post' },
  { id: 'tower',   name: 'Lantern Tower',  x: 1500, y: 1420, kind: 'tower',   blurb: 'Its beam finds lost roads' },
  { id: 'mill',    name: 'Ember Mill',     x: 980,  y: 820,  kind: 'mill',    blurb: 'Grinds amber wheat day and night' },
  { id: 'pine',    name: 'Pinewatch',      x: 620,  y: 520,  kind: 'forest',  blurb: 'Old pines, older signposts' },
  { id: 'lake',    name: 'Mirror Lake',    x: 2380, y: 1500, kind: 'lake',    blurb: 'Still water, bright shrine' },
  { id: 'ruins',   name: 'Sunken Ruins',   x: 2980, y: 1980, kind: 'ruins',   blurb: 'Pillars of the first road-builders' },
  { id: 'peak',    name: 'Frostcap Peak',  x: 3050, y: 520,  kind: 'peak',    blurb: 'A beacon above the clouds' },
  { id: 'bridge',  name: 'Reed Bridge',    x: 2020, y: 1120, kind: 'bridge',  blurb: 'Crossing the Vale River' },
  { id: 'orchard', name: 'Cider Orchard',  x: 1250, y: 2050, kind: 'orchard', blurb: 'Rows of gold-apple trees' },
];
export const landmark = id => LANDMARKS.find(l => l.id === id);

// Road network: each road is a polyline; together they loop the whole vale so
// route choice matters (coast road is flat and long, hill road is short and steep).
export const ROADS = [
  [[520,2050],[860,1960],[1180,1780],[1420,1580],[1500,1420]],                 // port -> tower
  [[1500,1420],[1330,1180],[1120,980],[980,820],[760,660],[620,520]],          // tower -> mill -> pinewatch
  [[1500,1420],[1760,1300],[2020,1120],[2240,1300],[2380,1500]],               // tower -> bridge -> lake
  [[2380,1500],[2620,1720],[2980,1980]],                                       // lake -> ruins
  [[2380,1500],[2580,1120],[2820,800],[3050,520]],                             // lake -> peak switchbacks
  [[520,2050],[900,2180],[1250,2050],[1700,2140],[2250,2080],[2980,1980]],     // coast road
  [[1250,2050],[1380,1760],[1500,1420]],                                       // orchard lane
  [[980,820],[1500,760],[2020,1120]],                                          // high meadow track
  [[620,520],[1200,420],[2050,460],[2820,800]],                                // north ridge trail
];

export const RIVER = [[2350,120],[2280,520],[2120,860],[2020,1120],[2140,1360],[2380,1500],[2560,1820],[2620,2200],[2520,2600]];
export const LAKE = { x: 2380, y: 1500, rx: 430, ry: 300 };
export const PEAK = { x: 3050, y: 520, r: 520 };
export const COAST_Y = 2320; // sea below this line, curving with x in terrain code

// Small deterministic RNG so every visit (and every screenshot) sees the same vale.
export function makeRng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++)
    best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}
export function distToRiver(x, y) {
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++)
    best = Math.min(best, distToSegment(x, y, RIVER[i][0], RIVER[i][1], RIVER[i + 1][0], RIVER[i + 1][1]));
  return best;
}
export function inLake(x, y, pad = 0) {
  const dx = (x - LAKE.x) / (LAKE.rx + pad), dy = (y - LAKE.y) / (LAKE.ry + pad);
  return dx * dx + dy * dy < 1;
}
export const coastLineY = x => COAST_Y - 160 * Math.sin(x / 900) - (x > 2400 ? (x - 2400) * 0.12 : 0);
export const isSea = (x, y) => y > coastLineY(x) + 40;
export const isWater = (x, y) => isSea(x, y) || inLake(x, y, -30) || distToRiver(x, y) < 46;

// Elevation drives terrain colour, foot speed uphill, and where snow sits.
export function elevation(x, y) {
  const peak = Math.max(0, 1 - Math.hypot(x - PEAK.x, y - PEAK.y) / PEAK.r);
  const hill = Math.max(0, 1 - Math.hypot(x - 1500, y - 1420) / 620) * 0.45;
  const north = clamp((700 - y) / 700, 0, 1) * 0.35;
  const rolling = 0.08 * Math.sin(x / 340) * Math.cos(y / 290);
  return clamp(peak * peak * 1.15 + hill + north + rolling, 0, 1.2);
}

// Scattered dressing, kept off roads, water and landmark aprons.
export function scatterWorld(seed = 1) {
  const rng = makeRng(seed), trees = [], rocks = [], flowers = [], shards = [], houses = [];
  const clearOf = (x, y, roadGap) =>
    !isWater(x, y) && distToRoads(x, y) > roadGap &&
    LANDMARKS.every(l => Math.hypot(x - l.x, y - l.y) > (l.kind === 'village' ? 60 : 130));
  let guard = 0;
  while (trees.length < 620 && guard++ < 9000) {
    // Forest bias: dense at Pinewatch and the north ridge, sparse on the coast.
    const cx = rng() < 0.45 ? 620 + (rng() - 0.5) * 1100 : rng() * WORLD.w;
    const cy = rng() < 0.45 ? 520 + (rng() - 0.5) * 800 : rng() * WORLD.h;
    const x = clamp(cx, 40, WORLD.w - 40), y = clamp(cy, 40, WORLD.h - 40);
    if (!clearOf(x, y, 58) || elevation(x, y) > 0.82) continue;
    const orchard = Math.hypot(x - 1250, y - 2050) < 300;
    trees.push({ x, y, s: 0.75 + rng() * 0.7, hue: rng(), pine: y < 950 || rng() < 0.35, orchard, sway: rng() * 6.28 });
  }
  guard = 0;
  while (rocks.length < 130 && guard++ < 3000) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (clearOf(x, y, 46)) rocks.push({ x, y, s: 0.5 + rng() * 1.1, a: rng() * 6.28 });
  }
  guard = 0;
  while (flowers.length < 260 && guard++ < 4000) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!isWater(x, y) && elevation(x, y) < 0.6) flowers.push({ x, y, c: Math.floor(rng() * 4), s: 0.7 + rng() * 0.8 });
  }
  // Lantern shards: one near each landmark approach, the rest reward detours.
  const shardSpots = [[700,1880],[1320,1600],[1080,700],[760,420],[2020,1000],[2220,1720],[2820,1820],[2880,700],
    [420,1600],[1700,900],[2550,950],[3150,1250],[900,2280],[1650,2280],[2400,2250],[3300,2200],
    [350,900],[1450,350],[2150,350],[3350,420],[1150,1350],[1850,1650],[2750,1450],[600,2350]];
  for (const [x, y] of shardSpots) shards.push({ x, y, taken: false, phase: rng() * 6.28 });
  // Village + farm houses around Port Saffron and the orchard lane.
  const houseSpots = [[430,1980],[610,1960],[470,2140],[650,2130],[380,2070],[700,2050],[560,1900],
    [1180,1980],[1330,2120],[1080,2140],[2280,2000],[2420,2140],[900,900],[1060,760]];
  for (const [x, y] of houseSpots) houses.push({ x, y, w: 74 + rng() * 26, h: 56 + rng() * 18, roof: Math.floor(rng() * 3), flip: rng() < 0.5 });
  return { trees, rocks, flowers, shards, houses };
}
