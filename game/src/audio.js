// Procedural sound: engine hum, wind, chimes. Starts only after a keypress
// or click (browser autoplay rules), M toggles mute.
let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(ctx.destination);
    engine.start();
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(bp).connect(windGain).connect(ctx.destination);
    noise.start();
  } catch { ctx = null; }
}

export function updateAudio(plane, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + plane.throttle * 74, t, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.016 + plane.throttle * 0.05 : 0, t, 0.1);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.05, plane.speed / 4200) : 0, t, 0.15);
}

export function chime(kind) {
  if (!ctx || muted) return;
  const notes = { ring: [880, 1318], drop: [520, 392], land: [659, 880, 1174], bad: [196, 147], win: [659, 880, 1046, 1318] }[kind] || [880];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    const t = ctx.currentTime + i * 0.13;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.45);
  });
}

export function toggleMute() {
  muted = !muted;
  if (ctx && muted) { engineGain.gain.value = 0; windGain.gain.value = 0; }
  return muted;
}
