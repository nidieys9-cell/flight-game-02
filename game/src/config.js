// Solmere Skies — shared tuning constants.
export const CFG = {
  seaLevel: 0,
  runway: { x: 0, z: 0, halfWidth: 27, halfLength: 480, height: 14, heading: 0 },
  stallSpeed: 34,          // knots-ish units used on the HUD
  maxSpeed: 190,
  cruiseSpeed: 118,
  gravity: 9.8,
  fuelBurn: 0.55,          // % per second at full throttle
  worldRadius: 5200,
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;
