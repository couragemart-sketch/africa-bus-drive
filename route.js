// Distances are compressed game metres, not real kilometres.
export const stops = [
  { name: 'Harare', z: 20, waiting: 14 },
  { name: 'Marondera', z: 1500, waiting: 10 },
  { name: 'Rusape', z: 3400, waiting: 8 },
  { name: 'Mutare', z: 5300, waiting: 0 }
];
export const chunks = [
  { to: 1500, ground: 0xb59355, trees: 14, rocks: 2 },
  { to: 3400, ground: 0xa89050, trees: 10, rocks: 9 },
  { to: 6000, ground: 0x76874a, trees: 26, rocks: 7 }
];
export const END = stops[stops.length - 1].z;
export const roadX = z => 30 * Math.sin(z / 220) + 12 * Math.sin(z / 90);
export const roadY = () => 0;
