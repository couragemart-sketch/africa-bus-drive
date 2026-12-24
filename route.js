import A3 from '../a3_route.json';
import { height as profile, flyover } from './mutare.js';
// Compressed game metres. The return leg is the same road turned 180 degrees.
export const END = 5300;
const towns = [['Harare', 20, 14], ['Ruwa', 600, 4], ['Marondera', 1500, 4], ['Rusape', 3400, 3], ['Mutare', 5280, 0]];
const wait = [14, 4, 4, 3, 0];
const hill = z => 3 * (1 - Math.cos(z / 140)) + 1.2 * (1 - Math.cos(z / 55));
const pass = u => (u > 4300 && u < 4680 ? Math.sin(Math.PI * (u - 4300) / 380) ** 2 : 0);
export const zoneAt = z => { const u = leg ? END - z : z; return u < 450 ? 'harare' : u > 500 && u < 800 ? 'ruwa' : u > 1300 && u < 1750 ? 'marondera' : u > 1950 && u < 2150 ? 'macheke' : u > 2350 && u < 2650 ? 'headlands' : u > 3850 && u < 4150 ? 'nyazura' : u > 3200 && u < 3600 ? 'rusape' : u > 4680 ? 'mutare' : u > 4300 ? 'pass' : u > 1750 ? 'kopje' : 'wood'; };
export let leg = 0, stops = [];

const hasRoute = A3 && Array.isArray(A3.points) && A3.points.length > 1 && Array.isArray(A3.towns) && A3.length > 0;
const FALLBACK_KM = { Ruwa: 24, Marondera: 74, Macheke: 108, Headlands: 135, Rusape: 170, Nyazura: 195, 'Christmas Pass': 255 };
const at = name => {
  if (!hasRoute) return FALLBACK_KM[name] ?? 0;
  const found = A3.towns.find(t => t.name === name);
  return found ? (found.km * 263) / A3.length : (FALLBACK_KM[name] ?? 0);
};
const KM = [[0, 0], [20, 0], [600, at('Ruwa')], [1500, at('Marondera')], [2050, at('Macheke')], [2500, at('Headlands')], [3400, at('Rusape')], [4000, at('Nyazura')], [4700, at('Christmas Pass')], [5280, 263], [5300, 263]];
export function kmFromHarare(u) { const i = Math.max(1, KM.findIndex(p => p[0] >= u)), [a, x] = KM[i - 1], [c, y] = KM[i]; return x + (y - x) * Math.min(1, Math.max(0, (u - a) / (c - a))); }
export const kmLeft = z => (leg ? kmFromHarare(END - z) : 263 - kmFromHarare(z));
export function setLeg(n) {
  leg = n;
  const order = n ? [...towns].reverse() : towns;
  stops = order.map((t, i) => ({ name: t[0], z: n ? END - t[1] : t[1], waiting: wait[i] }));
}

function heading(from, to) {
  if (!hasRoute) return 0;
  const p = k => A3.points[Math.max(0, Math.min(A3.points.length - 1, Math.round(k / 0.075)))];
  const a = p(from), b = p(to);
  return Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]);
}
const FIRST = -400, BENDS = [0];
for (let u = FIRST + 10; u <= END + 800; u += 10) {
  const k = hasRoute ? (kmFromHarare(u) * A3.length) / 263 : u * 0.05;
  const d = heading(k - .5, k + .5) - heading(k - 4, k + 4);
  const turn = Math.atan2(Math.sin(d), Math.cos(d));
  BENDS.push(BENDS[BENDS.length - 1] - Math.max(-.3, Math.min(.3, turn * .6)) * 10);
}
function bend(u) {
  const i = Math.max(0, Math.min(BENDS.length - 1.001, (u - FIRST) / 10)), n = Math.floor(i);
  return BENDS[n] + (BENDS[n + 1] - BENDS[n]) * (i - n);
}
const curve = u => bend(u) + 16 * Math.sin(u / 70) * pass(u);
export const roadX = z => (leg ? -curve(END - z) : curve(z));
const height = u => profile(u, hill(u));
export const flyAt = z => flyover(leg ? END - z : z);
export const roadY = z => height(leg ? END - z : z);
setLeg(0);
