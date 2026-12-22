// Compressed game metres. The return leg is the same road turned 180 degrees.
export const END = 5300;
const towns = [['Harare', 20, 14], ['Ruwa', 600, 4], ['Marondera', 1500, 4], ['Rusape', 3400, 3], ['Mutare', 5280, 0]];
const wait = [14, 4, 4, 3, 0];
const bend = z => 30 * Math.sin(z / 220) + 12 * Math.sin(z / 90);
const hill = z => 3 * (1 - Math.cos(z / 140)) + 1.2 * (1 - Math.cos(z / 55));
export let leg = 0, stops = [];
export function setLeg(n) {
  leg = n;
  const order = n ? [...towns].reverse() : towns;
  stops = order.map((t, i) => ({ name: t[0], z: n ? END - t[1] : t[1], waiting: wait[i] }));
}
export const roadX = z => (leg ? -bend(END - z) : bend(z));
export const roadY = z => hill(leg ? END - z : z);
setLeg(0);
