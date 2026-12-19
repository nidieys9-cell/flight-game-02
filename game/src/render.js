// Software-3D renderer: golden-hour island, sea, runway, rings and dressing.
// Everything is drawn with Canvas 2D paths — no images, no network.
import { CFG, clamp, lerp } from './config.js';
import { terrainHeight, RINGS, TARGETS } from './world.js';
import { hash2 } from './random.js';

export function makeCamera(plane, W, H) {
  const pitch = plane.pitch * 0.55;
  const fwd = [Math.sin(plane.heading) * Math.cos(pitch), Math.sin(pitch), -Math.cos(plane.heading) * Math.cos(pitch)];
  const right = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  const back = 46, rise = 15;
  const cam = {
    x: plane.x - fwd[0] * back, y: plane.y - fwd[1] * back + rise, z: plane.z - fwd[2] * back,
    fwd, right, up, focal: H * 1.02, W, H,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
    if (cz < 4) return null;
    const cx = dx * right[0] + dy * right[1] + dz * right[2];
    const cy = dx * up[0] + dy * up[1] + dz * up[2];
    return { x: W / 2 + (cx / cz) * cam.focal, y: H / 2 - (cy / cz) * cam.focal, z: cz, s: cam.focal / cz };
  };
  return cam;
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Height/shade palette, precomputed once (warm late-afternoon light).
const PALETTE = [];
for (let hb = 0; hb < 24; hb++) {
  PALETTE.push([]);
  for (let sb = 0; sb < 8; sb++) {
    const h = hb * 12, sh = 0.62 + sb * 0.075;
    let r, g, b;
    if (h < 4) { r = 38; g = 105; b = 128; }                    // sea shallows
    else if (h < 12) { r = 222; g = 196; b = 140; }             // sand
    else if (h < 70) { r = 104; g = 158; b = 74; }              // meadow
    else if (h < 140) { r = 66; g = 124; b = 62; }              // forest green
    else if (h < 205) { r = 96; g = 110; b = 70; }              // high scrub
    else { r = 138; g = 116; b = 98; }                          // bare rock
    PALETTE[hb].push(`rgb(${(r * sh + 28) | 0},${(g * sh + 14) | 0},${(b * sh) | 0})`);
  }
}
function groundColor(h, shade, x, z) {
  if (h < 3) { // open water with sun glitter variation
    const gl = hash2(Math.round(x / 140), Math.round(z / 140));
    return gl > 0.86 ? '#7fb6c4' : gl > 0.5 ? '#2e7d99' : '#256b87';
  }
  // Patchwork fields in the lowlands, forest speckle on the hills.
  const cell = hash2(Math.round(x / 330), Math.round(z / 330));
  if (h > 12 && h < 78 && Math.abs(x) > 120) {
    if (cell > 0.82) return shade > 0.62 ? '#c9a856' : '#a98c44'; // wheat
    if (cell > 0.68) return shade > 0.62 ? '#8fae4e' : '#75923f'; // young crop
    if (cell < 0.14) return shade > 0.62 ? '#5d9450' : '#4a7a42'; // pasture
  }
  if (h >= 78 && hash2(Math.round(x / 105), Math.round(z / 105)) > 0.72) {
    return shade > 0.6 ? '#3f7a46' : '#2f6138'; // dense copse
  }
  const hb = clamp((h / 12) | 0, 0, 23);
  const sb = clamp((shade * 8) | 0, 0, 7);
  return PALETTE[hb][sb];
}

export function drawSky(ctx, cam, plane, time) {
  const { W, H } = cam;
  const g = ctx.createLinearGradient(0, -H * 0.25, 0, H * 0.72);
  g.addColorStop(0, '#2c4a7c'); g.addColorStop(0.38, '#7d9fc4');
  g.addColorStop(0.62, '#e8b07e'); g.addColorStop(0.8, '#f7cf9a'); g.addColorStop(1, '#f2d8ae');
  ctx.fillStyle = g;
  ctx.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6);
  // Sun low over the western sea.
  const sun = cam.project(plane.x - 3900, 640, plane.z - 4300);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, H * 0.42);
    glow.addColorStop(0, 'rgba(255,236,190,0.95)');
    glow.addColorStop(0.12, 'rgba(255,205,130,0.55)');
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - H * 0.42, sun.y - H * 0.42, H * 0.84, H * 0.84);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, H * 0.035, 0, 6.29);
    ctx.fillStyle = '#fff3d0'; ctx.fill();
  }
  // Far headland silhouettes with heading parallax.
  for (const [amp, base, col, par] of [[46, 0.545, 'rgba(84,96,128,0.55)', 90], [30, 0.575, 'rgba(66,84,104,0.7)', 150]]) {
    ctx.beginPath();
    ctx.moveTo(-W * 0.3, H * base + amp);
    for (let sx = -W * 0.3; sx <= W * 1.3; sx += 26) {
      const a = plane.heading + (sx - W / 2) / cam.focal;
      const y = H * base - Math.abs(Math.sin(a * 3.1 + par)) * amp - Math.sin(a * 7.3 + par * 2) * amp * 0.35;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W * 1.3, H * base + amp + 4); ctx.lineTo(-W * 0.3, H * base + amp + 4);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
}

function drawTerrainGrid(ctx, cam, plane, step, extent, skipInner) {
  const cx = Math.round(plane.x / step) * step, cz = Math.round(plane.z / step) * step;
  const quads = [];
  for (let gx = cx - extent; gx < cx + extent; gx += step) {
    for (let gz = cz - extent; gz < cz + extent; gz += step) {
      if (skipInner && Math.abs(gx - plane.x) < skipInner && Math.abs(gz - plane.z) < skipInner) continue;
      const h00 = terrainHeight(gx, gz), h10 = terrainHeight(gx + step, gz);
      const h11 = terrainHeight(gx + step, gz + step), h01 = terrainHeight(gx, gz + step);
      const mx = gx + step / 2, mz = gz + step / 2, mh = (h00 + h10 + h11 + h01) / 4;
      const dx = mx - cam.x, dz = mz - cam.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > (extent * 1.45) ** 2) continue;
      quads.push({ gx, gz, h00, h10, h11, h01, mh, dist2 });
    }
  }
  quads.sort((a, b) => b.dist2 - a.dist2);
  for (const q of quads) {
    const p = [
      cam.project(q.gx, Math.max(q.h00, 0), q.gz),
      cam.project(q.gx + step, Math.max(q.h10, 0), q.gz),
      cam.project(q.gx + step, Math.max(q.h11, 0), q.gz + step),
      cam.project(q.gx, Math.max(q.h01, 0), q.gz + step),
    ];
    if (p.some((v) => !v)) continue;
    if (p.every((v) => v.x < -80 || v.x > cam.W + 80) || p.every((v) => v.y < -80 || v.y > cam.H + 80)) continue;
    // Cheap sun shading: west-facing slopes catch the light.
    const shade = clamp(0.58 + ((q.h00 - q.h10) + (q.h01 - q.h11)) / (step * 1.15), 0.08, 0.99);
    const col = groundColor(q.mh, shade, q.gx, q.gz);
    poly(ctx, p, col);
    ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.stroke(); // hide quad seams
  }
}

export function drawRunway(ctx, cam, time) {
  const r = CFG.runway;
  const c = [
    cam.project(r.x - r.halfWidth, r.height + 0.4, r.z - r.halfLength),
    cam.project(r.x + r.halfWidth, r.height + 0.4, r.z - r.halfLength),
    cam.project(r.x + r.halfWidth, r.height + 0.4, r.z + r.halfLength),
    cam.project(r.x - r.halfWidth, r.height + 0.4, r.z + r.halfLength),
  ];
  if (c.some((v) => !v)) return;
  poly(ctx, c, '#3c4148');
  // Apron + taxiway stub.
  const ap = [cam.project(24, r.height + 0.3, 120), cam.project(150, r.height + 0.3, 120),
              cam.project(150, r.height + 0.3, 300), cam.project(24, r.height + 0.3, 300)];
  if (!ap.some((v) => !v)) poly(ctx, ap, '#4a4f57');
  ctx.lineCap = 'butt';
  for (let z = -r.halfLength + 26; z < r.halfLength - 20; z += 52) { // centreline
    const a = cam.project(0, r.height + 0.7, z), b = cam.project(0, r.height + 0.7, z + 26);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(245,245,240,0.92)'; ctx.lineWidth = Math.max(1, 1.6 * a.s);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (const end of [-1, 1]) { // threshold piano keys + touchdown zone
    for (let i = -3; i <= 3; i++) {
      const a = cam.project(i * 5, r.height + 0.7, end * (r.halfLength - 34));
      const b = cam.project(i * 5, r.height + 0.7, end * (r.halfLength - 6));
      if (!a || !b) continue;
      ctx.strokeStyle = 'rgba(250,250,246,0.95)'; ctx.lineWidth = Math.max(1, 2.2 * a.s);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    const tz = [cam.project(-9, r.height + 0.6, end * 250), cam.project(9, r.height + 0.6, end * 250),
                cam.project(9, r.height + 0.6, end * 330), cam.project(-9, r.height + 0.6, end * 330)];
    if (!tz.some((v) => !v)) { ctx.globalAlpha = 0.28; poly(ctx, tz, '#ffffff'); ctx.globalAlpha = 1; }
  }
  for (let z = -r.halfLength; z <= r.halfLength; z += 62) { // edge lights
    for (const sx of [-1, 1]) {
      const p = cam.project(sx * (r.halfWidth + 3), r.height + 1.6, z);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.1, 1.5 * p.s), 0, 6.29);
      ctx.fillStyle = Math.sin(time * 2.4 + z) > 0 ? '#ffe9a8' : '#c9a94e'; ctx.fill();
    }
  }
  // Hangar + windsock beside the apron.
  const hg = cam.project(112, r.height, 210);
  if (hg && hg.z < 2600) {
    const w = 58 * hg.s, h = 26 * hg.s;
    ctx.fillStyle = '#7a4a38'; ctx.fillRect(hg.x - w / 2, hg.y - h, w, h);
    ctx.fillStyle = '#93593f';
    ctx.beginPath(); ctx.moveTo(hg.x - w / 2 - 4 * hg.s, hg.y - h); ctx.lineTo(hg.x, hg.y - h - 15 * hg.s);
    ctx.lineTo(hg.x + w / 2 + 4 * hg.s, hg.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e3138'; ctx.fillRect(hg.x - w * 0.32, hg.y - h * 0.82, w * 0.64, h * 0.82);
  }
}

export function drawRings(ctx, cam, activeIdx, time, done) {
  const order = RINGS.map((r, i) => ({ r, i, d: 0 })).sort((a, b) => {
    const pa = cam.project(a.r.x, a.r.y, a.r.z), pb = cam.project(b.r.x, b.r.y, b.r.z);
    return (pb ? pb.z : 0) - (pa ? pa.z : 0);
  });
  for (const { r, i } of order) {
    const prev = RINGS[(i + RINGS.length - 1) % RINGS.length];
    let nx = r.x - prev.x, nz = r.z - prev.z;
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const ux = -nz, uz = nx; // ring plane axes
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const p = cam.project(r.x + ux * Math.cos(a) * r.r, r.y + Math.sin(a) * r.r, r.z + uz * Math.cos(a) * r.r);
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (!pts.length) continue;
    const isNext = i === activeIdx, isDone = done && done[i];
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    if (isNext) { ctx.fillStyle = 'rgba(255,196,64,0.13)'; ctx.fill(); }
    ctx.strokeStyle = isDone ? 'rgba(120,220,150,0.5)' : isNext ? '#ffc440' : 'rgba(94,220,220,0.75)';
    ctx.lineWidth = Math.max(2, (isNext ? 5.5 : 3.4) * pts[0].s);
    ctx.shadowColor = isNext ? 'rgba(255,180,40,0.9)' : 'rgba(60,200,210,0.6)';
    ctx.shadowBlur = isNext ? 22 + Math.sin(time * 4) * 7 : 10;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Chevrons pointing through the next ring.
    if (isNext) {
      const c = cam.project(r.x, r.y, r.z);
      if (c) {
        ctx.fillStyle = 'rgba(255,214,110,0.95)';
        const s = clamp(16 * c.s, 5, 30), bob = Math.sin(time * 3.2) * s * 0.22;
        for (let k = 0; k < 2; k++) {
          const y = c.y - s * 1.9 + bob + k * s * 0.85;
          ctx.beginPath();
          ctx.moveTo(c.x - s, y); ctx.lineTo(c.x, y + s * 0.62); ctx.lineTo(c.x + s, y);
          ctx.lineTo(c.x + s, y + s * 0.34); ctx.lineTo(c.x, y + s * 0.96); ctx.lineTo(c.x - s, y + s * 0.34);
          ctx.closePath(); ctx.fill();
        }
      }
    }
  }
}

export function drawTargets(ctx, cam, activeIdx, time) {
  TARGETS.forEach((t, i) => {
    const pts = [];
    for (let k = 0; k <= 30; k++) {
      const a = (k / 30) * Math.PI * 2;
      const x = t.x + Math.cos(a) * t.r, z = t.z + Math.sin(a) * t.r;
      const p = cam.project(x, Math.max(terrainHeight(x, z), 0) + 1.5, z);
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (pts.length) {
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fillStyle = i === activeIdx ? 'rgba(255,120,90,0.20)' : 'rgba(255,170,120,0.10)';
      ctx.fill();
      ctx.strokeStyle = i === activeIdx ? '#ff7a5c' : 'rgba(255,170,120,0.7)';
      ctx.lineWidth = Math.max(2, 4 * pts[0].s);
      ctx.shadowColor = 'rgba(255,110,70,0.8)'; ctx.shadowBlur = i === activeIdx ? 18 : 6;
      ctx.stroke(); ctx.shadowBlur = 0;
    }
    const base = cam.project(t.x, t.y + 2, t.z), top = cam.project(t.x, t.y + 260, t.z);
    if (base && top) { // light beacon so the zone reads from altitude
      const g = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
      g.addColorStop(0, 'rgba(255,140,90,0.5)'); g.addColorStop(1, 'rgba(255,140,90,0)');
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(2, 7 * base.s);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    }
  });
}

export function drawDressing(ctx, cam, plane, dress, time) {
  const items = [];
  for (const t of dress.trees) {
    const d2 = (t.x - plane.x) ** 2 + (t.z - plane.z) ** 2;
    if (d2 < 1900 ** 2) items.push({ kind: 'tree', ...t, d2 });
  }
  for (const h of dress.houses) items.push({ kind: 'house', ...h, d2: (h.x - plane.x) ** 2 + (h.z - plane.z) ** 2 });
  for (const r of dress.rocks) {
    const d2 = (r.x - plane.x) ** 2 + (r.z - plane.z) ** 2;
    if (d2 < 1500 ** 2) items.push({ kind: 'rock', ...r, d2 });
  }
  items.sort((a, b) => b.d2 - a.d2);
  for (const it of items) {
    const p = cam.project(it.x, it.y, it.z);
    if (!p || p.x < -60 || p.x > cam.W + 60 || p.y < -60 || p.y > cam.H + 60) continue;
    if (it.kind === 'tree') {
      const h = 26 * it.s * p.s, w = 11 * it.s * p.s;
      if (h < 2.5) continue;
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(p.x - w * 0.08, p.y - h * 0.22, w * 0.16, h * 0.22);
      const greens = ['#2e6b3e', '#38784a', '#478a4e', '#5d9450'];
      ctx.fillStyle = greens[(it.tone * 4) | 0];
      for (let tier = 0; tier < 3; tier++) {
        const tw = w * (1 - tier * 0.26), ty = p.y - h * (0.18 + tier * 0.27);
        ctx.beginPath();
        ctx.moveTo(p.x - tw / 2, ty); ctx.lineTo(p.x + tw / 2, ty); ctx.lineTo(p.x, ty - h * 0.42);
        ctx.closePath(); ctx.fill();
      }
    } else if (it.kind === 'house') {
      const w = 34 * it.s * p.s, h = 17 * it.s * p.s;
      if (w < 3) continue;
      ctx.fillStyle = ['#e8dcc4', '#dfc9a8', '#e4e0d2', '#d8b898'][(it.hue * 4) | 0];
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = ['#a24a34', '#8c4230', '#b05a3a'][(it.hue * 3) | 0];
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2 - 2 * p.s, p.y - h); ctx.lineTo(p.x, p.y - h - h * 0.62);
      ctx.lineTo(p.x + w / 2 + 2 * p.s, p.y - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,140,0.95)'; // lit windows at dusk
      ctx.fillRect(p.x - w * 0.3, p.y - h * 0.62, w * 0.16, h * 0.3);
      ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, w * 0.16, h * 0.3);
    } else {
      const w = 15 * it.s * p.s, h = 9 * it.s * p.s;
      if (w < 2.5) continue;
      ctx.fillStyle = '#8d8578';
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.2, p.y - h);
      ctx.lineTo(p.x + w * 0.28, p.y - h * 0.8); ctx.lineTo(p.x + w / 2, p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

export function drawClouds(ctx, cam, dress, time) {
  const sorted = [...dress.clouds].sort((a, b) => {
    const pa = cam.project(a.x, a.y, a.z), pb = cam.project(b.x, b.y, b.z);
    return (pb ? pb.z : 0) - (pa ? pa.z : 0);
  });
  for (const c of sorted) {
    const p = cam.project(c.x + Math.sin(time * 0.02 + c.tone * 9) * 60, c.y, c.z);
    if (!p || p.z > 9000) continue;
    const w = c.s * p.s * 0.82, h = w * 0.34;
    if (w < 24) continue;
    // Puffy cluster of overlapping lobes, warm underneath, lit on top.
    const lobes = [
      [0, 0.16, 0.52, 'rgba(238,205,186,0.62)'], [-0.3, 0.2, 0.4, 'rgba(242,214,196,0.6)'],
      [0.32, 0.18, 0.42, 'rgba(242,214,196,0.6)'], [-0.16, -0.08, 0.42, 'rgba(253,240,226,0.85)'],
      [0.14, -0.14, 0.48, 'rgba(255,246,232,0.88)'], [0.42, 0.02, 0.3, 'rgba(252,238,224,0.8)'],
      [-0.44, 0.04, 0.3, 'rgba(250,234,218,0.78)'],
    ];
    for (const [ox, oy, ow, col] of lobes) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * h, (w * ow) / 2, (h * ow) / 1.15, 0, 0, 6.29);
      ctx.fillStyle = col; ctx.fill();
    }
  }
}

// Landmarks: striped lighthouse at the point, coast road to the village.
export function drawLandmarks(ctx, cam, time) {
  const t = TARGETS[0];
  const base = cam.project(t.x + 70, Math.max(terrainHeight(t.x + 70, t.z - 40), 2), t.z - 40);
  if (base && base.z < 4200) {
    const h = 92 * base.s, w = 17 * base.s;
    if (h > 8) {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#c6503a' : '#f4ead6';
        const y0 = base.y - (h / 4) * (i + 1), ww = w * (1 - i * 0.13);
        ctx.fillRect(base.x - ww / 2, y0, ww, h / 4 + 1);
      }
      ctx.fillStyle = '#2e3138';
      ctx.fillRect(base.x - w * 0.34, base.y - h - 11 * base.s, w * 0.68, 11 * base.s);
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.44, base.y - h - 11 * base.s);
      ctx.lineTo(base.x, base.y - h - 24 * base.s);
      ctx.lineTo(base.x + w * 0.44, base.y - h - 11 * base.s);
      ctx.closePath(); ctx.fillStyle = '#8c3a2c'; ctx.fill();
      const beam = 0.5 + 0.5 * Math.sin(time * 1.4);
      ctx.beginPath(); ctx.arc(base.x, base.y - h - 5 * base.s, Math.max(2, 4.6 * base.s), 0, 6.29);
      ctx.fillStyle = `rgba(255,232,160,${0.55 + beam * 0.45})`;
      ctx.shadowColor = 'rgba(255,220,140,0.95)'; ctx.shadowBlur = 16 + beam * 16;
      ctx.fill(); ctx.shadowBlur = 0;
    }
  }
  // Coast road: runway apron curving south-east to the harbour village.
  ctx.lineCap = 'round';
  let prev = null;
  for (let k = 0; k <= 40; k++) {
    const t2 = k / 40;
    const x = 150 + t2 * 820 + Math.sin(t2 * 5.2) * 90;
    const z = 300 + t2 * 880;
    const p = cam.project(x, Math.max(terrainHeight(x, z), 0) + 1.2, z);
    if (p && prev) {
      ctx.strokeStyle = 'rgba(216,204,178,0.55)';
      ctx.lineWidth = Math.max(1, 3.6 * p.s);
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    prev = p;
  }
}

export function drawShadow(ctx, cam, plane) {
  const gy = Math.max(terrainHeight(plane.x, plane.z), 0);
  const p = cam.project(plane.x + 14, gy + 1, plane.z + 8);
  if (!p) return;
  const agl = plane.y - gy;
  const alpha = clamp(0.42 - agl / 900, 0, 0.42);
  if (alpha <= 0.01) return;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, Math.max(6, 30 * p.s), Math.max(2.5, 9 * p.s), 0, 0, 6.29);
  ctx.fillStyle = `rgba(20,30,26,${alpha})`;
  ctx.fill();
}

export function drawWorld(ctx, cam, plane, dress, time, opts) {
  drawSky(ctx, cam, plane, time);
  drawClouds(ctx, cam, dress, time);
  drawTerrainGrid(ctx, cam, plane, 420, 6300, 2350);
  drawTerrainGrid(ctx, cam, plane, 105, 2310, 0);
  drawRunway(ctx, cam, time);
  if (opts.showTargets) drawTargets(ctx, cam, opts.activeTarget, time);
  drawLandmarks(ctx, cam, time);
  drawDressing(ctx, cam, plane, dress, time);
  drawShadow(ctx, cam, plane);
  if (opts.showRings) drawRings(ctx, cam, opts.activeRing, time, opts.ringsDone);
}
