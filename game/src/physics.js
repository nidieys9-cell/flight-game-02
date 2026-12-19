// Flight model: throttle / pitch / bank / rudder with stall, fuel and damage.
// Pure module (no DOM) — unit-tested headlessly in Node.
import { CFG, clamp, wrapAngle } from './config.js';
import { terrainHeight, onRunway } from './world.js';

export function newPlane(x, y, z, heading, speed) {
  return {
    x, y, z, heading, pitch: 0, bank: 0, speed,
    throttle: 0.72, fuel: 100, damage: 0, vspeed: 0,
    onGround: false, crashed: false, stall: false, propAngle: 0,
  };
}

// input: {throttleDelta, pitch (-1..1), bank (-1..1), rudder, brake}
export function stepPlane(p, input, dt) {
  if (p.crashed) return p;
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - CFG.fuelBurn * p.throttle * dt);
  const power = p.fuel > 0 ? p.throttle : 0;

  // Attitude: controls ease toward commanded pitch/bank; bank turns the nose.
  const targetPitch = clamp((input.pitch || 0) * 0.42, -0.5, 0.45);
  const targetBank = clamp((input.bank || 0) * 0.95, -1.05, 1.05);
  const ease = 1 - Math.exp(-dt * 2.6);
  p.pitch += (targetPitch - p.pitch) * ease;
  p.bank += (targetBank - p.bank) * ease;
  const turnRate = Math.tan(p.bank) * 9.8 / Math.max(28, p.speed * 0.514);
  p.heading = wrapAngle(p.heading + (turnRate * 0.55 + (input.rudder || 0) * 0.22) * dt);

  // Energy: thrust vs drag vs climbing. Diving buys speed, climbing spends it.
  const thrust = power * 46;
  const drag = 0.0016 * p.speed * p.speed + Math.abs(p.bank) * 3.2;
  const gravityAlong = -Math.sin(p.pitch) * 38;
  p.speed = clamp(p.speed + (thrust - drag + gravityAlong) * dt, 0, CFG.maxSpeed);
  if (input.brake && p.onGround) p.speed = Math.max(0, p.speed - 26 * dt);
  if (input.brake && !p.onGround) p.speed = Math.max(20, p.speed - 14 * dt); // air brake

  p.stall = !p.onGround && p.speed < CFG.stallSpeed;
  if (p.stall) p.pitch += (-0.34 - p.pitch) * (1 - Math.exp(-dt * 1.8)); // nose drops, speed returns
  const liftPitch = p.pitch;
  const v = p.speed * 0.514; // knots -> m/s-ish world units
  p.vspeed = Math.sin(liftPitch) * v;
  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * v * dt;
  p.z += -Math.cos(p.heading) * Math.cos(p.pitch) * v * dt;
  p.y += p.vspeed * dt;
  p.propAngle += dt * (4 + power * 46);

  // Ground contact: gentle on the runway is a landing, anything else hurts.
  const ground = Math.max(terrainHeight(p.x, p.z), CFG.seaLevel) + 2.2;
  // Stay planted while rolling slowly; rotate to lift off again.
  if (p.onGround && p.speed < 58 && p.pitch < 0.14) p.y = Math.min(p.y, ground);
  if (p.y <= ground + 1.2 && p.vspeed < 2.5 && p.speed < 72) p.y = Math.min(p.y, ground); // settle, no porpoising
  if (p.y <= ground) {
    const sink = -p.vspeed;
    const rough = !onRunway(p.x, p.z);
    if (sink > 16 || (rough && p.speed > 62) || Math.abs(p.bank) > 0.55) {
      p.damage = Math.min(100, p.damage + (sink > 16 ? 100 : 34));
      if (p.damage >= 100) { p.crashed = true; p.y = ground; return p; }
    } else if (sink > 7) {
      p.damage = Math.min(100, p.damage + 9); // firm arrival
    }
    p.y = ground;
    p.onGround = true;
    p.pitch *= 0.6; p.bank *= 0.6;
    if (power < 0.25) p.speed = Math.max(0, p.speed - 7 * dt); // rolling friction
  } else {
    p.onGround = false;
  }
  p.y = Math.min(p.y, 1400);
  return p;
}

// A dropped crate: inherits velocity, falls under gravity, slight drag.
export function stepCrate(c, dt) {
  c.vy -= CFG.gravity * 2.4 * dt;
  c.vx *= 1 - 0.12 * dt; c.vz *= 1 - 0.12 * dt;
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  c.spin += dt * 2.2;
  const ground = Math.max(terrainHeight(c.x, c.z), CFG.seaLevel);
  if (c.y <= ground + 2) { c.y = ground + 2; c.landed = true; }
  return c;
}
