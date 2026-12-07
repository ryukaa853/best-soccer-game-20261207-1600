// Kickoff Clash — sound, synthesized with WebAudio. No audio files: every
// whistle, kick and cheer is an oscillator or filtered noise built here, so
// the game ships no assets and loads nothing.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    cheerNodes: null,
  };
  return audio;
}

function ensureCtx(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio.ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

// Unlock audio on the first user gesture; browsers block sound before one.
export function unlockAudio(audio) {
  ensureCtx(audio);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted) stopCheer(audio);
  return audio.muted;
}

function tone(audio, freq, dur, type, gain, when = 0, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(audio, dur, gain, filterFreq) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
}

export function playKick(audio, hard) {
  noiseBurst(audio, 0.09, hard ? 0.5 : 0.3, 320);
  tone(audio, hard ? 130 : 100, 0.09, 'sine', hard ? 0.5 : 0.3, 0, 55);
}

export function playPass(audio) {
  noiseBurst(audio, 0.06, 0.22, 700);
}

export function playWhistle(audio, long) {
  tone(audio, 2350, long ? 0.55 : 0.18, 'square', 0.12);
  tone(audio, 2350, long ? 0.55 : 0.18, 'square', 0.12, long ? 0.65 : 0);
  if (long) tone(audio, 2350, 0.5, 'square', 0.12, 1.3);
}

export function playGoalHorn(audio) {
  tone(audio, 392, 0.7, 'sawtooth', 0.16, 0, 392);
  tone(audio, 523, 0.7, 'sawtooth', 0.14, 0.05, 523);
  tone(audio, 659, 0.7, 'sawtooth', 0.12, 0.1, 659);
}

// A looping crowd wash while excitement is high; the gain follows cheer.
export function startCheer(audio) {
  if (audio.muted || audio.cheerNodes) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.value = 0.0;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
  audio.cheerNodes = { src, gain: g };
}

export function setCheerLevel(audio, level) {
  if (!audio.cheerNodes) return;
  const target = audio.muted ? 0 : level * 0.14;
  audio.cheerNodes.gain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.2);
}

export function stopCheer(audio) {
  if (!audio.cheerNodes) return;
  try {
    audio.cheerNodes.src.stop();
  } catch {
    // Already stopped; nothing to do.
  }
  audio.cheerNodes = null;
}
