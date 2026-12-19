// The player's aircraft: a hand-drawn rear three-quarter view of a little
// cream-and-teal tourer, banked and pitched with the flight model.
import { clamp } from './config.js';

export function drawAircraft(ctx, W, H, plane, time) {
  const bob = Math.sin(time * 2.1) * 2.2;
  const cx = W / 2, cy = H * 0.585 + bob - plane.pitch * H * 0.05;
  const S = Math.min(W, H) / 720; // scale unit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.72);
  ctx.scale(S, S);

  const wing = (dir) => {
    // Swept wing with aileron line, tip stripe and nav light.
    const g = ctx.createLinearGradient(0, 0, dir * 235, 0);
    g.addColorStop(0, '#f3ead6'); g.addColorStop(0.75, '#e7dcc0'); g.addColorStop(1, '#1f7a7d');
    ctx.beginPath();
    ctx.moveTo(dir * 16, -26);
    ctx.lineTo(dir * 228, 6);
    ctx.quadraticCurveTo(dir * 240, 12, dir * 232, 26);
    ctx.lineTo(dir * 30, 34);
    ctx.quadraticCurveTo(dir * 14, 30, dir * 16, -26);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(70,58,40,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); // aileron hinge
    ctx.moveTo(dir * 118, 20); ctx.lineTo(dir * 224, 16);
    ctx.strokeStyle = 'rgba(70,58,40,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); // flap hinge
    ctx.moveTo(dir * 34, 28); ctx.lineTo(dir * 112, 24); ctx.stroke();
    // Roundel-style sun badge on each wing.
    ctx.beginPath(); ctx.arc(dir * 168, 12, 15, 0, 6.29);
    ctx.fillStyle = '#e8873a'; ctx.fill();
    ctx.beginPath(); ctx.arc(dir * 168, 12, 8.5, 0, 6.29);
    ctx.fillStyle = '#f7cf9a'; ctx.fill();
    // Nav light: red port, green starboard, blinking strobe.
    const blink = Math.sin(time * 5.2) > 0.55;
    ctx.beginPath(); ctx.arc(dir * 234, 17, blink ? 5.5 : 3.6, 0, 6.29);
    ctx.fillStyle = dir < 0 ? '#ff4a3d' : '#35e07a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = blink ? 16 : 6;
    ctx.fill(); ctx.shadowBlur = 0;
  };
  wing(-1); wing(1);

  // Tailplane.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 8, 96);
    ctx.lineTo(dir * 86, 112);
    ctx.quadraticCurveTo(dir * 92, 118, dir * 84, 126);
    ctx.lineTo(dir * 12, 122);
    ctx.closePath();
    ctx.fillStyle = '#e9dec6'; ctx.fill();
    ctx.strokeStyle = 'rgba(70,58,40,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // Fuselage: tapered body from spinner (top) to tail (bottom).
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#cbbd9c'); body.addColorStop(0.32, '#f6efdc');
  body.addColorStop(0.55, '#fffaf0'); body.addColorStop(1, '#b8a888');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(27, -104, 33, -58, 30, -6);
  ctx.bezierCurveTo(27, 46, 17, 96, 7, 128);
  ctx.quadraticCurveTo(0, 136, -7, 128);
  ctx.bezierCurveTo(-17, 96, -27, 46, -30, -6);
  ctx.bezierCurveTo(-33, -58, -27, -104, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(70,58,40,0.4)'; ctx.lineWidth = 1.8; ctx.stroke();

  // Teal cheatline sweeping down the spine.
  ctx.beginPath();
  ctx.moveTo(-29, 6); ctx.quadraticCurveTo(0, 22, 29, 6);
  ctx.lineTo(24, 34); ctx.quadraticCurveTo(0, 48, -24, 34);
  ctx.closePath(); ctx.fillStyle = '#1f7a7d'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, 40); ctx.quadraticCurveTo(0, 54, 24, 40);
  ctx.lineTo(21, 50); ctx.quadraticCurveTo(0, 63, -21, 50);
  ctx.closePath(); ctx.fillStyle = '#e8873a'; ctx.fill();

  // Canopy with a warm glint and a hint of the pilot.
  const canopy = ctx.createLinearGradient(-20, -84, 20, -20);
  canopy.addColorStop(0, '#9fd4e8'); canopy.addColorStop(0.45, '#3d6f8f'); canopy.addColorStop(1, '#22455e');
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.bezierCurveTo(19, -82, 23, -52, 19, -24);
  ctx.quadraticCurveTo(0, -14, -19, -24);
  ctx.bezierCurveTo(-23, -52, -19, -82, 0, -88);
  ctx.closePath(); ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -46, 8.5, 0, 6.29); // pilot helmet
  ctx.fillStyle = '#f2e3c8'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -48, 8.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.strokeStyle = '#c65a30'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.beginPath(); // glint
  ctx.moveTo(-13, -78); ctx.quadraticCurveTo(-4, -60, -9, -34);
  ctx.strokeStyle = 'rgba(255,246,220,0.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); // canopy frame spine
  ctx.moveTo(0, -88); ctx.lineTo(0, -18);
  ctx.strokeStyle = 'rgba(30,40,50,0.45)'; ctx.lineWidth = 2; ctx.stroke();

  // Vertical fin with sun badge, rising toward the viewer at the tail.
  ctx.beginPath();
  ctx.moveTo(-3, 128);
  ctx.quadraticCurveTo(-6, 84, 2, 58);
  ctx.quadraticCurveTo(10, 82, 9, 128);
  ctx.closePath();
  const fin = ctx.createLinearGradient(0, 58, 0, 128);
  fin.addColorStop(0, '#24908f'); fin.addColorStop(1, '#166468');
  ctx.fillStyle = fin; ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,52,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(2, 92, 9, 0, 6.29);
  ctx.fillStyle = '#f2a54a'; ctx.fill();
  ctx.beginPath(); ctx.arc(2, 92, 4.6, 0, 6.29);
  ctx.fillStyle = '#fbe3ae'; ctx.fill();
  // Tail strobe.
  if (Math.sin(time * 5.2 + 2.4) > 0.72) {
    ctx.beginPath(); ctx.arc(0, 132, 4.6, 0, 6.29);
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
  }

  // Spinning propeller: translucent blur disc + two blade ghosts at the nose.
  ctx.save();
  ctx.translate(0, -112);
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 15, 0, 0, 6.29);
  ctx.fillStyle = `rgba(40,42,48,${0.10 + plane.throttle * 0.10})`; ctx.fill();
  ctx.strokeStyle = `rgba(40,42,48,${0.16 + plane.throttle * 0.14})`; ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 2; i++) {
    const a = plane.propAngle + i * Math.PI;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 52, Math.sin(a) * 7.5, 46, 5.2, Math.sin(a) * 0.12, 0, 6.29);
    ctx.fillStyle = 'rgba(52,46,40,0.5)'; ctx.fill();
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 92, Math.sin(a) * 13, 9, 4.6, 0, 0, 6.29);
    ctx.fillStyle = 'rgba(242,197,90,0.85)'; ctx.fill(); // yellow tips
  }
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29);
  ctx.fillStyle = '#c65a30'; ctx.fill();
  ctx.beginPath(); ctx.arc(-3, -3, 3.4, 0, 6.29);
  ctx.fillStyle = 'rgba(255,240,214,0.9)'; ctx.fill();
  ctx.restore();

  // Exhaust shimmer + gear hint when slow and low.
  if (plane.speed < 78 && !plane.onGround) {
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = 'rgba(60,58,54,0.75)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(dir * 44, 26); ctx.lineTo(dir * 52, 52); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(dir * 54, 58, 7, 11, 0, 0, 6.29);
      ctx.fillStyle = '#2c2e33'; ctx.fill();
      ctx.beginPath(); ctx.arc(dir * 54, 58, 3, 0, 6.29);
      ctx.fillStyle = '#9aa0a8'; ctx.fill();
    }
  }
  ctx.restore();
  return { x: cx, y: cy };
}

// Crates tumbling away after a cargo drop.
export function drawCrates(ctx, cam, crates) {
  for (const c of crates) {
    const p = cam.project(c.x, c.y, c.z);
    if (!p) continue;
    const s = clamp(9 * p.s, 2, 34);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(c.landed ? 0 : c.spin);
    ctx.fillStyle = '#b07a42';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#7c5527'; ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2);
    ctx.moveTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2);
    ctx.stroke();
    if (!c.landed) { // little parachute
      ctx.beginPath();
      ctx.arc(0, -s * 0.95, s * 0.85, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(240,120,70,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,40,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.95); ctx.lineTo(-s / 2, -s / 2);
      ctx.moveTo(s * 0.85, -s * 0.95); ctx.lineTo(s / 2, -s / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
