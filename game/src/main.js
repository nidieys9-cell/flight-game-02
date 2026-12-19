// Solmere Skies — a golden-hour flight game over one small island.
// Missions: ring run, cargo drop, precision landing. Canvas 2D, no assets.
import { CFG, clamp, wrapAngle } from './config.js';
import { RINGS, TARGETS, MISSIONS, scatter, onRunway } from './world.js';
import { newPlane, stepPlane, stepCrate } from './physics.js';
import { makeCamera, drawWorld } from './render.js';
import { drawAircraft, drawCrates } from './aircraft.js';
import { drawHUD } from './hud.js';
import { Input } from './input.js';
import { ensureAudio, updateAudio, chime, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const dress = scatter(7);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const game = {
  state: 'title', mission: 'rings', missionName: MISSIONS[0].name,
  plane: newPlane(-420, 260, 760, 0.5, 116),
  ringIdx: 0, ringsDone: RINGS.map(() => false),
  targetIdx: 0, targetsDone: TARGETS.map(() => false),
  crates: [], cratesLeft: 6, dropCooldown: 0,
  score: 0, elapsed: 0, toast: '', toastUntil: 0,
  objective: null, objectiveText: '', progressText: '',
  touchdown: null, endTitle: '', endLines: [], muted: false, time: 0,
};
game.plane.throttle = 0.74;

function toast(msg, secs = 2.6) {
  game.toast = msg; game.toastUntil = game.time + secs;
  statusEl.textContent = msg;
}

function startMission(id) {
  game.mission = id;
  game.missionName = MISSIONS.find((m) => m.id === id).name;
  game.ringIdx = 0; game.ringsDone = RINGS.map(() => false);
  game.targetIdx = 0; game.targetsDone = TARGETS.map(() => false);
  game.crates = []; game.cratesLeft = 6; game.dropCooldown = 0;
  game.score = 0; game.elapsed = 0; game.touchdown = null;
  if (id === 'rings') game.plane = newPlane(0, 155, 720, 0, 116);
  if (id === 'cargo') game.plane = newPlane(0, 235, 760, 0, 112);
  if (id === 'landing') { game.plane = newPlane(0, 330, 1980, 0, 94); game.plane.throttle = 0.42; }
  game.state = 'flying';
  toast(MISSIONS.find((m) => m.id === id).brief, 4.2);
}

function finish(title, lines, sound = 'win') {
  game.state = 'done'; game.endTitle = title; game.endLines = lines;
  chime(sound);
  statusEl.textContent = title;
}

function updateObjective() {
  const p = game.plane;
  if (game.mission === 'rings' && game.ringIdx < RINGS.length) {
    const r = RINGS[game.ringIdx];
    game.objective = { x: r.x, y: r.y, z: r.z, label: `Ring ${game.ringIdx + 1}` };
    game.objectiveText = `Fly through ring ${game.ringIdx + 1} of ${RINGS.length}`;
    game.progressText = `Rings ${game.ringsDone.filter(Boolean).length}/${RINGS.length} · fuel ${Math.round(p.fuel)}%`;
  } else if (game.mission === 'cargo' && game.targetIdx < TARGETS.length) {
    const t = TARGETS[game.targetIdx];
    game.objective = { x: t.x, y: t.y, z: t.z, label: t.name };
    game.objectiveText = `Drop a crate on ${t.name} (SPACE)`;
    game.progressText = `Delivered ${game.targetsDone.filter(Boolean).length}/${TARGETS.length} · crates left ${game.cratesLeft}`;
  } else if (game.mission === 'landing') {
    game.objective = { x: 0, y: CFG.runway.height, z: 290, label: 'Runway 36' };
    game.objectiveText = p.onGround ? 'Brake (SPACE) and stop on the runway' : 'Land in the white zone, gently';
    game.progressText = `Approach speed ${Math.round(p.speed)} kt · sink ${Math.abs(Math.round(p.vspeed * 196))} fpm`;
  } else {
    game.objective = null; game.objectiveText = ''; game.progressText = '';
  }
}

function dropCrate() {
  const p = game.plane;
  if (game.mission !== 'cargo' || game.cratesLeft <= 0 || game.dropCooldown > 0 || p.onGround) return;
  game.cratesLeft--; game.dropCooldown = 1.1;
  const v = p.speed * 0.514;
  game.crates.push({
    x: p.x, y: p.y - 4, z: p.z,
    vx: Math.sin(p.heading) * v, vy: p.vspeed, vz: -Math.cos(p.heading) * v,
    spin: 0, landed: false, scored: false,
  });
  chime('drop');
  toast(`Crate away! ${game.cratesLeft} left`, 1.6);
}

function update(dt) {
  game.time += dt;
  const p = game.plane;
  if (game.state === 'title') {
    // Scenic autopilot orbit behind the title.
    p.heading = wrapAngle(p.heading + dt * 0.055);
    p.bank = 0.32; p.pitch = 0.02; p.speed = 112; p.throttle = 0.7;
    p.x += Math.sin(p.heading) * 58 * dt;
    p.z += -Math.cos(p.heading) * 58 * dt;
    p.y = 255 + Math.sin(game.time * 0.24) * 26;
    p.propAngle += dt * 38;
    return;
  }
  if (game.state !== 'flying') { updateAudio(p, false); return; }

  game.elapsed += dt;
  game.dropCooldown = Math.max(0, game.dropCooldown - dt);
  const wasAirborne = !p.onGround;
  const prevSink = -p.vspeed, prevSpeed = p.speed;
  stepPlane(p, input.read(), dt);
  updateAudio(p, true);

  if (p.crashed) {
    finish('💥 You bent the aeroplane', [
      `Mission: ${game.missionName}`, `Score: ${game.score}`,
      'The island keeps the wreck as a warning to others.',
      'Press R to try again · ESC for the menu',
    ], 'bad');
    return;
  }

  if (game.mission === 'rings' && game.ringIdx < RINGS.length) {
    const r = RINGS[game.ringIdx];
    const d = Math.hypot(p.x - r.x, p.y - r.y, p.z - r.z);
    if (d < r.r * 0.95) {
      const pts = Math.round(220 + 180 * (1 - d / r.r));
      game.score += pts; game.ringsDone[game.ringIdx] = true; game.ringIdx++;
      chime('ring');
      if (game.ringIdx >= RINGS.length) {
        const bonus = Math.max(0, Math.round(900 - game.elapsed * 4)) + Math.round(p.fuel * 3);
        game.score += bonus;
        finish('🏆 Ring Run complete!', [
          `All ${RINGS.length} rings threaded in ${game.elapsed.toFixed(0)}s`,
          `Time + fuel bonus: ${bonus}`, `Final score: ${game.score}`,
          'Press R to fly it again · ESC for the menu',
        ]);
      } else toast(`Ring ${game.ringIdx} clean! +${pts}`, 2);
    }
  }

  if (game.mission === 'cargo') {
    for (const c of game.crates) {
      if (!c.landed) stepCrate(c, dt);
      if (c.landed && !c.scored) {
        c.scored = true;
        const t = TARGETS[game.targetIdx];
        const d = t ? Math.hypot(c.x - t.x, c.z - t.z) : 1e9;
        if (t && d <= t.r) {
          const pts = Math.round(300 + 320 * (1 - d / t.r));
          game.score += pts; game.targetsDone[game.targetIdx] = true; game.targetIdx++;
          chime('ring');
          if (game.targetIdx >= TARGETS.length) {
            const bonus = Math.round(p.fuel * 3) + game.cratesLeft * 60;
            game.score += bonus;
            finish('📦 All cargo delivered!', [
              `Three zones supplied in ${game.elapsed.toFixed(0)}s`,
              `Fuel + spare-crate bonus: ${bonus}`, `Final score: ${game.score}`,
              'Press R to fly it again · ESC for the menu',
            ]);
          } else toast(`${t.name} supplied! +${pts}`, 2.4);
        } else {
          chime('bad');
          toast(game.cratesLeft > 0 ? `Missed by ${Math.round(d)} m — lead the target less` : 'That was the last crate…', 2.6);
          if (game.cratesLeft <= 0 && game.crates.every((k) => k.scored)) {
            finish('📦 Out of crates', [
              `Delivered ${game.targetsDone.filter(Boolean).length} of ${TARGETS.length} zones`,
              `Score: ${game.score}`, 'Press R to try again · ESC for the menu',
            ], 'bad');
          }
        }
      }
    }
  }

  if (game.mission === 'landing') {
    if (wasAirborne && p.onGround && !game.touchdown) {
      game.touchdown = { x: p.x, z: p.z, sink: prevSink, speed: prevSpeed, onRunway: onRunway(p.x, p.z) };
      if (game.touchdown.onRunway) { chime('land'); toast('Touchdown! Brake with SPACE', 2.4); }
      else toast('That is not the runway…', 2.4);
    }
    if (game.touchdown && p.onGround && p.speed < 6) {
      const td = game.touchdown;
      if (td.onRunway && onRunway(p.x, p.z)) {
        const zone = td.z >= 240 && td.z <= 340 ? 500 : td.z > 0 && td.z < 430 ? 260 : 120;
        const gentle = Math.max(0, Math.round(340 - td.sink * 42));
        const centred = Math.max(0, Math.round(220 - Math.abs(td.x) * 11));
        const speedPts = Math.max(0, Math.round(240 - Math.abs(td.speed - 62) * 6));
        game.score = zone + gentle + centred + speedPts + Math.round(p.fuel * 2);
        finish('🛬 Landing complete!', [
          `Touchdown zone ${zone} · gentleness ${gentle}`,
          `Centreline ${centred} · approach speed ${speedPts}`,
          `Final score: ${game.score}`,
          'Press R to fly it again · ESC for the menu',
        ], 'land');
      } else {
        finish('🛬 Stopped off the runway', [
          'The sheep are unimpressed.', `Score: ${game.score}`,
          'Press R to try again · ESC for the menu',
        ], 'bad');
      }
    }
  }
  updateObjective();
}

// ---- Screens -------------------------------------------------------------
const cards = [];
function drawTitle() {
  ctx.fillStyle = 'rgba(8,18,30,0.34)';
  ctx.fillRect(0, 0, W, H);
  const x = Math.max(36, W * 0.055), top = H * 0.10;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('✈  G O L D E N   H O U R   O V E R   S O L M E R E', x, top);
  ctx.font = '900 76px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#fff7e8';
  ctx.shadowColor = 'rgba(60,30,10,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3;
  ctx.fillText('Solmere Skies', x - 3, top + 58);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240,248,255,0.94)';
  ctx.fillText('One little tourer, one island, three ways to earn your sunset.', x, top + 108);

  cards.length = 0;
  MISSIONS.forEach((m, i) => {
    const cw = Math.min(430, W * 0.42), ch = 86;
    const cy = top + 148 + i * (ch + 14);
    cards.push({ x, y: cy, w: cw, h: ch, id: m.id });
    ctx.beginPath(); ctx.roundRect(x, cy, cw, ch, 14);
    ctx.fillStyle = 'rgba(10,26,42,0.72)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,64,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffc440';
    ctx.fillText(m.name, x + 20, cy + 26);
    ctx.font = '600 14.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(235,246,255,0.92)';
    wrapText(m.brief, x + 20, cy + 54, cw - 40, 19);
  });
  const fy = top + 148 + 3 * 100 + 16;
  ctx.font = '700 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240,248,255,0.95)';
  ctx.fillText('Press 1 / 2 / 3 or click a mission   ·   W/S throttle · arrows pitch & bank', x, fy);
  ctx.fillText('A/D rudder · SPACE drop / brake · X mouse-steer · P pause · M sound', x, fy + 24);
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,238,250,0.75)';
  ctx.fillText('Watch your speed — below 34 kt she stalls. Watch the fuel gauge, too.', x, fy + 52);
}

function wrapText(s, x, y, maxW, lh) {
  const words = s.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawDone() {
  ctx.fillStyle = 'rgba(8,18,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(560, W * 0.8), h = 92 + game.endLines.length * 34;
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(10,26,42,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,64,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 34px Georgia, serif'; ctx.fillStyle = '#fff7e8';
  ctx.fillText(game.endTitle, W / 2, y + 48);
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(235,246,255,0.94)';
  game.endLines.forEach((l, i) => ctx.fillText(l, W / 2, y + 96 + i * 34));
}

function drawPaused() {
  ctx.fillStyle = 'rgba(8,18,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 44px Georgia, serif'; ctx.fillStyle = '#fff7e8';
  ctx.fillText('Paused', W / 2, H / 2 - 30);
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(235,246,255,0.92)';
  ctx.fillText('P resume · R restart mission · ESC menu', W / 2, H / 2 + 22);
}

function render() {
  const p = game.plane;
  const cam = makeCamera(p, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-p.bank * 0.34);
  ctx.translate(-W / 2, -H / 2);
  drawWorld(ctx, cam, p, dress, game.time, {
    showRings: game.mission === 'rings' && game.state !== 'title',
    activeRing: game.ringIdx, ringsDone: game.ringsDone,
    showTargets: game.mission === 'cargo' && game.state !== 'title',
    activeTarget: game.targetIdx,
  });
  drawCrates(ctx, cam, game.crates);
  ctx.restore();
  drawAircraft(ctx, W, H, p, game.time);
  if (game.state === 'flying' || game.state === 'paused' || game.state === 'done') {
    updateObjective();
    drawHUD(ctx, W, H, p, game, game.time);
  }
  if (game.state === 'title') drawTitle();
  if (game.state === 'paused') drawPaused();
  if (game.state === 'done') drawDone();
}

// ---- Input wiring ----------------------------------------------------------
const input = new Input((code) => {
  ensureAudio();
  if (code === 'KeyM') { game.muted = toggleMute(); toast(game.muted ? 'Sound off' : 'Sound on', 1.4); return; }
  if (game.state === 'title') {
    if (code === 'Digit1') startMission('rings');
    if (code === 'Digit2') startMission('cargo');
    if (code === 'Digit3') startMission('landing');
    return;
  }
  if (code === 'Escape') { game.state = 'title'; game.plane = newPlane(-420, 260, 760, 0.5, 116); return; }
  if (code === 'KeyR' && game.state !== 'title') { startMission(game.mission); return; }
  if (code === 'KeyP' && (game.state === 'flying' || game.state === 'paused')) {
    game.state = game.state === 'flying' ? 'paused' : 'flying';
    return;
  }
  if (code === 'KeyX') { input.mouseSteer = !input.mouseSteer; toast(`Mouse steering ${input.mouseSteer ? 'on' : 'off'}`, 1.6); return; }
  if (code === 'Space' && game.state === 'flying') dropCrate();
});
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (game.state !== 'title') return;
  const card = cards.find((c) => e.clientX >= c.x && e.clientX <= c.x + c.w && e.clientY >= c.y && e.clientY <= c.y + c.h);
  if (card) startMission(card.id);
});

// ---- Screenshot poses (deterministic, real renders) ------------------------
function applyShot(name) {
  game.time = 12.4;
  if (name === 'title') {
    game.state = 'title';
    game.plane = newPlane(-520, 270, 620, 0.62, 112);
    game.plane.bank = 0.3; game.plane.throttle = 0.72; game.plane.propAngle = 0.7;
  } else if (name === 'cover' || name === 'rings') {
    startMission('rings');
    game.plane = newPlane(-185, 100, -585, 0.45, 124);
    game.plane.bank = 0.27; game.plane.pitch = 0.07; game.plane.throttle = 0.8;
    game.plane.fuel = 86; game.elapsed = 38; game.score = 0;
    toast('Ring 1 ahead — thread it clean!', 99);
  } else if (name === 'cargo') {
    startMission('cargo');
    game.plane = newPlane(-880, 330, -1120, -0.71, 108);
    game.plane.bank = 0.24; game.plane.pitch = -0.03; game.plane.throttle = 0.68;
    game.plane.fuel = 78; game.elapsed = 64; game.score = 0; game.cratesLeft = 5;
    game.crates = [{ x: -1035, y: 225, z: -1310, vx: -30, vy: -18, vz: -42, spin: 0.6, landed: false, scored: false }];
    toast('Crate away! Lighthouse Point below', 99);
  } else if (name === 'landing') {
    startMission('landing');
    game.plane = newPlane(52, 126, 765, -0.07, 69);
    game.plane.bank = 0.1; game.plane.pitch = -0.045; game.plane.throttle = 0.34;
    game.plane.fuel = 64; game.elapsed = 52;
    toast('Final approach — runway 36, white zone ahead', 99);
  }
  updateObjective();
}
if (shotMode) applyShot(shotMode);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotMode) update(dt);
  else game.time += dt * 0.25; // gentle life in posed shots
  render();
  if (shotMode && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
