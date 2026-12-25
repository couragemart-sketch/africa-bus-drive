// Sakubva -> Christmas Pass. u = game metres from Harare (compressed, about 1:9).
const sm = (a, b, u) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
export const LANE = 3.6, MEDIAN = 2, DUAL_FROM = 120, ROUNDABOUT = 5215, ROUNDABOUT2 = 4740;
export const SEGMENTS = [
  { id: 'sakubva_rank', u: [5300, 5235], lanes: 2, kph: 30, type: 'terminus' },
  { id: 'dublin_rd_roundabout', u: [5235, 5195], lanes: 2, kph: 30, type: 'roundabout' },
  { id: 'a9_flyover', u: [5180, 4960], lanes: 2, kph: 60, type: 'bridge', rise: 6 },
  { id: 'cbd', u: [4940, 4760], lanes: 2, kph: 60, type: 'signals', nodes: [4900, 4820] },
  { id: 'a3_outskirts', u: [4760, 4680], lanes: 2, kph: 80, type: 't_junctions', nodes: [4735, 4700] },
  { id: 'christmas_pass', u: [4680, 4350], lanes: 2, kph: 60, type: 'climb', rise: 20 },
  { id: 'a3_merge', u: [4350, 3950], lanes: 1, kph: 80, type: 'highway' }
];
export const flyover = u => 6 * (1 - sm(5090, 5180, u)) * sm(4960, 5050, u);
export const height = (u, hill) => hill * (1 - sm(3950, 4300, u)) + 20 * sm(3950, 4350, u) * (1 - sm(4350, 4680, u)) + flyover(u);
const bump = (u, c) => Math.max(0, 1 - ((u - c) / 26) ** 2) ** 2;
export const bulge = u => Math.max(bump(u, ROUNDABOUT), bump(u, ROUNDABOUT2));
// Lane centre from the spline; + is the left side when heading to Mutare. Trucks use the slow lane.
export const laneOffset = (u, dir, slow) => u > DUAL_FROM ? dir * (MEDIAN / 2 + LANE * (slow ? 1.5 : .5) + 6 * bulge(u)) : dir * 3.5;
