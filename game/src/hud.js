// Glass-cockpit HUD: compass ribbon, speed/altitude tapes, attitude ball,
// engine/fuel/damage bars, mission panel, minimap and target director.
import { CFG, clamp, deg, wrapAngle } from './config.js';
import { RINGS, TARGETS, terrainHeight } from './world.js';

const INK = '#eaf6ff', DIM = 'rgba(210,235,250,0.72)', GOLD = '#ffc440';
const PANEL = 'rgba(10,24,38,0.58)', EDGE = 'rgba(150,210,240,0.35)';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.2; ctx.stroke();
}
function text(ctx, s, x, y, size, col = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
}

function tape(ctx, x, y, w, h, value, step, label, unit, warnBelow) {
  panel(ctx, x, y, w, h);
  const cy = y + h / 2, pxPer = h / (step * 6);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  if (warnBelow !== undefined) { // red stall band
    const wy = cy + (value - warnBelow) * pxPer;
    ctx.fillStyle = 'rgba(230,60,50,0.4)';
    ctx.fillRect(x, wy, w, y + h - wy);
  }
  const first = Math.floor((value - step * 3.4) / step) * step;
  for (let v = first; v < value + step * 3.4; v += step) {
    if (v < 0) continue;
    const ty = cy + (value - v) * pxPer;
    ctx.strokeStyle = DIM; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + w - 16, ty); ctx.lineTo(x + w - 6, ty); ctx.stroke();
    text(ctx, String(Math.round(v)), x + w - 21, ty, 13, DIM, 'right', 600);
  }
  ctx.restore();
  // Current-value bug.
  ctx.beginPath();
  ctx.moveTo(x + 3, cy - 15); ctx.lineTo(x + w - 14, cy - 15); ctx.lineTo(x + w - 3, cy);
  ctx.lineTo(x + w - 14, cy + 15); ctx.lineTo(x + 3, cy + 15); ctx.closePath();
  ctx.fillStyle = 'rgba(8,20,32,0.92)'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, String(Math.round(value)), x + w / 2 - 4, cy, 19, '#fff', 'center', 800);
  text(ctx, label, x + w / 2, y - 13, 12, DIM, 'center', 700);
  text(ctx, unit, x + w / 2, y + h + 13, 11, DIM, 'center', 600);
}

function compass(ctx, W, plane, targetBearing) {
  const w = Math.min(460, W * 0.44), x = W / 2 - w / 2, y = 14, h = 40;
  panel(ctx, x, y, w, h);
  const hdg = ((deg(plane.heading) % 360) + 360) % 360;
  const pxPerDeg = w / 110;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const val = ((Math.round((hdg + d) / 5) * 5) % 360 + 360) % 360;
    const off = wrapAngle(((val - hdg) * Math.PI) / 180) * (180 / Math.PI);
    const tx = W / 2 + off * pxPerDeg;
    if (tx < x + 4 || tx > x + w - 4) continue;
    const major = val % 45 === 0;
    ctx.strokeStyle = major ? INK : DIM; ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath(); ctx.moveTo(tx, y + h - 6); ctx.lineTo(tx, y + h - (major ? 16 : 11)); ctx.stroke();
    if (major) text(ctx, names[val], tx, y + 13, 14, val === 0 ? GOLD : INK, 'center', 800);
    else if (val % 30 === 0) text(ctx, String(val / 10), tx, y + 12, 11, DIM, 'center', 600);
  }
  if (targetBearing !== null) { // gold bug toward the objective
    const off = deg(wrapAngle(targetBearing - plane.heading));
    const tx = clamp(W / 2 + off * pxPerDeg, x + 12, x + w - 12);
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 4); ctx.lineTo(tx - 7, y + h - 15); ctx.lineTo(tx + 7, y + h - 15);
    ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); // lubber line + digital heading
  ctx.moveTo(W / 2 - 8, y + 2); ctx.lineTo(W / 2 + 8, y + 2); ctx.lineTo(W / 2, y + 12);
  ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill();
  text(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + h + 15, 14, '#fff', 'center', 800);
}

function attitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  const py = plane.pitch * r * 1.9;
  ctx.fillStyle = '#3f7fb8'; ctx.fillRect(-r * 1.6, -r * 1.6 + py, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r * 1.6, py, r * 3.2, r * 1.6);
  ctx.fillStyle = '#fff'; ctx.fillRect(-r * 1.6, py - 1.4, r * 3.2, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (const d of [-20, -10, 10, 20]) {
    const ly = py - (d * Math.PI / 180) * r * 1.9, lw = d % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-lw, ly); ctx.lineTo(lw, ly); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29);
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + r * 0.14);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 6.29); ctx.fillStyle = GOLD; ctx.fill();
}

function bar(ctx, x, y, w, label, frac, col, valueText) {
  text(ctx, label, x, y, 11.5, DIM, 'left', 700);
  const bx = x + 62, bw = w - 62;
  ctx.beginPath(); ctx.roundRect(bx, y - 6, bw, 12, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(bx, y - 6, Math.max(0, bw * clamp(frac, 0, 1)), 12, 6);
  ctx.fillStyle = col; ctx.fill();
  text(ctx, valueText, bx + bw / 2, y, 11, '#fff', 'center', 800);
}

function minimap(ctx, x, y, size, plane, game) {
  panel(ctx, x, y, size, size + 20);
  text(ctx, 'SOLMERE', x + size / 2, y + 11, 11, DIM, 'center', 800);
  const mx = x + 8, my = y + 20, ms = size - 16, scale = ms / 5600;
  const toMap = (wx, wz) => [mx + ms / 2 + wx * scale, my + ms / 2 + wz * scale];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, ms, ms, 8); ctx.clip();
  ctx.fillStyle = '#1d5a74'; ctx.fillRect(mx, my, ms, ms);
  // Island blob sampled from the real heightfield.
  for (let gy = 0; gy < 22; gy++) for (let gx = 0; gx < 22; gx++) {
    const wx = (gx / 21 - 0.5) * 5600, wz = (gy / 21 - 0.5) * 5600;
    const h = terrainHeight(wx, wz);
    if (h < 3) continue;
    const [px, py] = toMap(wx, wz);
    ctx.fillStyle = h > 150 ? '#7d8a5e' : h > 60 ? '#4d8a52' : '#79a95e';
    ctx.fillRect(px - ms / 44, py - ms / 44, ms / 22 + 1, ms / 22 + 1);
  }
  const [rx, ry] = toMap(0, 0);
  ctx.fillStyle = '#e8e4da'; ctx.fillRect(rx - 2, ry - 16, 4, 32); // runway
  if (game.mission === 'rings') RINGS.forEach((r, i) => {
    const [px, py] = toMap(r.x, r.z);
    ctx.beginPath(); ctx.arc(px, py, i === game.ringIdx ? 5.5 : 3.6, 0, 6.29);
    ctx.fillStyle = game.ringsDone[i] ? '#5ad08a' : i === game.ringIdx ? GOLD : '#5edcdc';
    ctx.fill();
  });
  if (game.mission === 'cargo') TARGETS.forEach((t, i) => {
    const [px, py] = toMap(t.x, t.z);
    ctx.beginPath(); ctx.arc(px, py, 5, 0, 6.29);
    ctx.fillStyle = game.targetsDone[i] ? '#5ad08a' : '#ff7a5c'; ctx.fill();
  });
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
  ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = '#123'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 20, y + 11, 11, GOLD, 'center', 800);
}

export function drawHUD(ctx, W, H, plane, game, time) {
  const target = game.objective; // {x,y,z,label} or null
  const bearing = target ? Math.atan2(target.x - plane.x, -(target.z - plane.z)) : null;
  compass(ctx, W, plane, bearing);

  const tapeH = Math.min(300, H * 0.46), tapeY = H * 0.30;
  tape(ctx, 26, tapeY, 84, tapeH, plane.speed, 20, 'AIRSPEED', 'knots', CFG.stallSpeed);
  tape(ctx, W - 110, tapeY, 84, tapeH, Math.max(0, plane.y * 3.28), 200, 'ALTITUDE', 'feet');
  // Vertical-speed readout under the altimeter.
  const vs = Math.round(plane.vspeed * 196);
  text(ctx, `${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs)} fpm`, W - 68, tapeY + tapeH + 34, 13,
    Math.abs(vs) > 900 ? '#ff9a7a' : DIM, 'center', 700);
  const agl = Math.max(0, Math.round((plane.y - Math.max(terrainHeight(plane.x, plane.z), 0)) * 3.28));
  text(ctx, `AGL ${agl} ft`, W - 68, tapeY + tapeH + 54, 12, agl < 160 ? GOLD : DIM, 'center', 700);

  attitude(ctx, 96, H - 108, 54, plane);

  // Engine / fuel / damage cluster.
  const bx = 172, bw = 228;
  panel(ctx, bx - 12, H - 150, bw + 24, 128);
  text(ctx, 'ENGINE', bx, H - 132, 11.5, DIM, 'left', 800);
  bar(ctx, bx, H - 108, bw, 'THROTTLE', plane.throttle, '#57c785', `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, bx, H - 82, bw, 'FUEL', plane.fuel / 100, plane.fuel < 22 ? '#e8544a' : '#e8a33d', `${Math.round(plane.fuel)}%`);
  bar(ctx, bx, H - 56, bw, 'AIRFRAME', 1 - plane.damage / 100, plane.damage > 55 ? '#e8544a' : '#5eb8dc',
    `${Math.round(100 - plane.damage)}%`);

  // Mission panel, top-left.
  panel(ctx, 18, 14, 300, 108);
  text(ctx, game.missionName.toUpperCase(), 34, 36, 15, GOLD, 'left', 800);
  text(ctx, game.objectiveText, 34, 60, 13.5, INK, 'left', 600);
  text(ctx, game.progressText, 34, 82, 13, DIM, 'left', 600);
  const mm = String(Math.floor(game.elapsed / 60)), ss = String(Math.floor(game.elapsed % 60)).padStart(2, '0');
  text(ctx, `⏱ ${mm}:${ss}`, 34, 104, 13, DIM, 'left', 700);
  text(ctx, `SCORE ${game.score}`, 302, 104, 15, '#fff', 'right', 800);

  minimap(ctx, W - 178, 14, 160, plane, game);

  // Objective director: distance + off-screen arrow.
  if (target) {
    const dist = Math.hypot(target.x - plane.x, target.z - plane.z);
    const rel = wrapAngle(bearing - plane.heading);
    const ax = W / 2 + Math.sin(rel) * Math.min(W * 0.34, 430);
    const ay = 118;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 8); ctx.lineTo(0, 3); ctx.lineTo(-9, 8);
    ctx.closePath(); ctx.fillStyle = GOLD; ctx.shadowColor = 'rgba(255,190,60,0.8)'; ctx.shadowBlur = 10;
    ctx.fill(); ctx.restore();
    // Dark pill behind the label so it stays readable against bright cloud.
    const label = `${target.label} · ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`;
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    const lw = ctx.measureText(label).width;
    panel(ctx, ax - lw / 2 - 10, ay + 15, lw + 20, 22, 11);
    text(ctx, label, ax, ay + 26, 13, '#fff', 'center', 800);
  }

  // Centre flight-path marker.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.44, 9, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 26, H * 0.44); ctx.lineTo(W / 2 - 12, H * 0.44);
  ctx.moveTo(W / 2 + 12, H * 0.44); ctx.lineTo(W / 2 + 26, H * 0.44);
  ctx.stroke();

  // Warnings.
  const warn = plane.stall ? '⚠ STALL — nose down, add power'
    : plane.fuel <= 0 ? '⚠ FUEL EMPTY — glide to the runway'
    : plane.fuel < 18 ? '⚠ LOW FUEL'
    : plane.damage > 60 ? '⚠ AIRFRAME CRITICAL' : null;
  if (warn && Math.sin(time * 6) > -0.35) {
    panel(ctx, W / 2 - 190, H * 0.20, 380, 38);
    text(ctx, warn, W / 2, H * 0.20 + 19, 16, '#ff8a70', 'center', 800);
  }
  if (game.toast && time < game.toastUntil) {
    const a = clamp((game.toastUntil - time) / 0.5, 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, W / 2 - 230, H * 0.72, 460, 44);
    text(ctx, game.toast, W / 2, H * 0.72 + 22, 17, '#fff', 'center', 800);
    ctx.globalAlpha = 1;
  }
  // Shadow keeps the hint readable over pale sunlit grass.
  ctx.shadowColor = 'rgba(8,24,16,0.85)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1;
  text(ctx, 'W/S throttle · ←→ bank · ↑↓ pitch · A/D rudder · SPACE drop/brake · P pause · M sound',
    W / 2, H - 16, 12.5, 'rgba(245,250,255,0.92)', 'center', 600);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}
