// The island of Solmere: analytic heightfield, runway, rings, cargo targets.
// Pure module (no DOM) so physics tests can import it in Node.
import { CFG, clamp, lerp } from './config.js';
import { mulberry32 } from './random.js';

// Layered sine ridges give a recognisable coastal valley without stored data.
function ridge(x, z) {
  return (
    Math.sin(x * 0.0016 + z * 0.0007) * 90 +
    Math.sin(x * 0.0042 - z * 0.0028 + 1.7) * 46 +
    Math.sin((x + z) * 0.009 + 0.6) * 16 +
    Math.cos(z * 0.006 - x * 0.0019) * 28
  );
}

export function terrainHeight(x, z) {
  const d = Math.hypot(x, z * 0.82);
  // Island dome falling into the sea, with a high spine to the east.
  let h = 235 * Math.exp(-(d * d) / (2 * 1900 * 1900));
  h += 150 * Math.exp(-(((x - 1500) ** 2) / (2 * 800 * 800) + ((z + 600) ** 2) / (2 * 1500 * 1500)));
  h += 95 * Math.exp(-(((x + 1450) ** 2) / (2 * 700 * 700) + ((z - 900) ** 2) / (2 * 1100 * 1100)));
  h += ridge(x, z) * clamp(h / 160, 0, 1);
  // Carve a gentle valley the runway and ring course run through.
  const valley = Math.exp(-(x * x) / (2 * 560 * 560));
  h = lerp(h, 19 + Math.max(0, Math.abs(z) - 950) * 0.016, valley * 0.86);
  // Fall away into open sea beyond the island shelf.
  const shelf = clamp((d - 2500) / 1100, 0, 1);
  h = lerp(h, -26, shelf * shelf);
  // Flatten the airfield pad exactly to runway height.
  const r = CFG.runway;
  const pad = clamp(1 - Math.max(0, Math.abs(x - r.x) - 90) / 260, 0, 1) *
              clamp(1 - Math.max(0, Math.abs(z - r.z) - 520) / 340, 0, 1);
  h = lerp(h, r.height, pad * pad);
  return h;
}

export function onRunway(x, z) {
  const r = CFG.runway;
  return Math.abs(x - r.x) <= r.halfWidth && Math.abs(z - r.z) <= r.halfLength;
}

// Ring course: a sweeping circuit out over the bay and back down the valley.
export const RINGS = [
  { x: 0,    y: 150, z: -950,  r: 62 },
  { x: -430, y: 205, z: -1500, r: 58 },
  { x: -980, y: 260, z: -1750, r: 56 },
  { x: -1350, y: 215, z: -1050, r: 54 },
  { x: -1150, y: 300, z: -300,  r: 54 },
  { x: -560, y: 240, z: 420,   r: 56 },
  { x: 240,  y: 185, z: 900,   r: 58 },
  { x: 90,   y: 140, z: 250,   r: 60 },
];

// Cargo drop zones: lighthouse point, harbour, hill farm.
export const TARGETS = [
  { x: -1250, z: -1550, name: 'Lighthouse Point', r: 95 },
  { x: 1050,  z: 1250,  name: 'Harbour Quay',     r: 95 },
  { x: 820,   z: -820,  name: 'Hill Farm',        r: 95 },
].map((t) => ({ ...t, y: Math.max(terrainHeight(t.x, t.z), 4) }));

export const MISSIONS = [
  { id: 'rings',   name: '1 · Ring Run',        brief: 'Thread all 8 sky rings. Gold ring is next — clean passes score more.' },
  { id: 'cargo',   name: '2 · Cargo Drop',      brief: 'Drop crates (SPACE) into the 3 glowing zones. Lead your target!' },
  { id: 'landing', name: '3 · Precision Landing', brief: 'Land on runway 36, touch down in the white zone, stop before the end.' },
];

// Scattered dressing, generated once from a fixed seed.
export function scatter(seed = 7) {
  const rnd = mulberry32(seed);
  const trees = [], rocks = [], houses = [], clouds = [];
  for (let i = 0; i < 900 && trees.length < 420; i++) {
    const x = (rnd() - 0.5) * 6400, z = (rnd() - 0.5) * 6400;
    const h = terrainHeight(x, z);
    if (h > 18 && h < 210 && !onRunway(x, z) && Math.abs(x) > 70) trees.push({ x, z, y: h, s: 0.7 + rnd() * 0.9, tone: rnd() });
  }
  for (let i = 0; i < 160; i++) {
    const x = (rnd() - 0.5) * 7000, z = (rnd() - 0.5) * 7000;
    const h = terrainHeight(x, z);
    if (h > 2) rocks.push({ x, z, y: h, s: 0.6 + rnd() * 1.6, rot: rnd() * 6.28 });
  }
  // A little harbour village on the south-east shore.
  for (let i = 0; i < 26; i++) {
    const x = 900 + rnd() * 420, z = 1080 + rnd() * 380;
    const h = terrainHeight(x, z);
    if (h > 6 && h < 90) houses.push({ x, z, y: h, s: 0.8 + rnd() * 0.7, hue: rnd(), rot: rnd() * 6.28 });
  }
  for (let i = 0; i < 46; i++) {
    clouds.push({ x: (rnd() - 0.5) * 9000, y: 520 + rnd() * 420, z: (rnd() - 0.5) * 9000, s: 180 + rnd() * 320, tone: rnd() });
  }
  return { trees, rocks, houses, clouds };
}
