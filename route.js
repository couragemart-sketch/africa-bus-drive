// Compressed game metres. The return leg is the same road turned 180 degrees.
export const END = 5300;
const towns = [['Harare', 20, 14], ['Ruwa', 600, 4], ['Marondera', 1500, 4], ['Rusape', 3400, 3], ['Mutare', 5280, 0]];
const wait = [14, 4, 4, 3, 0];
const bend = z => 30 * Math.sin(z / 220) + 12 * Math.sin(z / 90);
const hill = z => 3 * (1 - Math.cos(z / 140)) + 1.2 * (1 - Math.cos(z / 55));
const pass = u => (u > 4300 && u < 5200 ? Math.sin(Math.PI * (u - 4300) / 900) ** 2 : 0);
export const zoneAt = z => { const u = leg ? END - z : z; return u < 450 ? 'harare' : u > 500 && u < 800 ? 'ruwa' : u > 1300 && u < 1750 ? 'marondera' : u > 1950 && u < 2150 ? 'macheke' : u > 2350 && u < 2650 ? 'headlands' : u > 3850 && u < 4150 ? 'nyazura' : u > 3200 && u < 3600 ? 'rusape' : u > 5150 ? 'mutare' : u > 4300 ? 'pass' : u > 1750 ? 'kopje' : 'wood'; };
export let leg = 0, stops = [];
// Real A3 kilometres from Harare at each game position (outbound).
const KM = [[0, 0], [20, 0], [600, 22], [1500, 72], [2050, 105], [2500, 135], [3400, 170], [4000, 195], [4700, 252], [5280, 263], [5300, 263]];
export function kmFromHarare(u) { const i = Math.max(1, KM.findIndex(p => p[0] >= u)), [a, x] = KM[i - 1], [c, y] = KM[i]; return x + (y - x) * Math.min(1, Math.max(0, (u - a) / (c - a))); }
export const kmLeft = z => (leg ? kmFromHarare(END - z) : 263 - kmFromHarare(z));
export function setLeg(n) {
  leg = n;
  const order = n ? [...towns].reverse() : towns;
  stops = order.map((t, i) => ({ name: t[0], z: n ? END - t[1] : t[1], waiting: wait[i] }));
}
const curve = u => bend(u) + 16 * Math.sin(u / 70) * pass(u);
export const roadX = z => (leg ? -curve(END - z) : curve(z));
const height = u => hill(u) + 22 * pass(u);
export const roadY = z => height(leg ? END - z : z);
setLeg(0);
