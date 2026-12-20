// Synthesized WebAudio: engine, wind, heater hiss, ring chime, warnings.
// No audio files, nothing loaded. Starts on first key/click (autoplay law).
let ctx = null, engine, engineGain, wind, windGain, hiss, hissGain, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const mkNoise = (type, freq) => {
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(ctx.destination); src.start();
    return g;
  };
  windGain = mkNoise('bandpass', 700);
  hissGain = mkNoise('highpass', 3800);
  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
  const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engine.connect(ef).connect(engineGain).connect(ctx.destination); engine.start();
  void wind; void hiss;
}
export function updateAudio(s) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(48 + s.throttle * 74 + s.speed * 0.22, t, 0.08);
  engineGain.gain.setTargetAtTime(s.mode === 'fly' ? 0.035 + s.throttle * 0.05 : 0.012, t, 0.1);
  windGain.gain.setTargetAtTime(clamp(s.speed / 900, 0, 0.09) + s.whiteout * 0.03, t, 0.15);
  hissGain.gain.setTargetAtTime(s.heater * 0.028, t, 0.1);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function chime() {
  if (!ctx || muted) return;
  for (const [f, dt] of [[880, 0], [1318, 0.09]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.12, ctx.currentTime + dt);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dt + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + dt); o.stop(ctx.currentTime + dt + 0.55);
  }
}
export function thud() {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(120, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.4);
  g.gain.setValueAtTime(0.25, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.5);
}
export function toggleMute() {
  muted = !muted;
  if (ctx && muted) { engineGain.gain.value = 0; windGain.gain.value = 0; hissGain.gain.value = 0; }
  return muted;
}
