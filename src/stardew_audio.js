// Complete iOS-safe Stardew 16-bit WebAudio engine:
// - Handles iOS Safari AudioSession + synchronous touchstart/touchend unlock
// - Plays decoded bgm_doodle.m4a via WebAudio AudioBufferSourceNode (immune to iOS <audio> MediaElementSource silence)
//   with a cozy 16-bit Stardew village harp fallback if m4a decoding fails
// - Provides rising charge tone, crisp net swish, townsfolk crowd cheer + clapping, cat meow, swish harp,
//   tiered victory fanfare, star chime, and full WebAudio fallbacks for every gameplay SFX when @makeplay/sound is locked.

let ctx = null;
let master = null;
let bgmGain = null;
let noiseBuf = null;

// BGM state
let bgmEnabled = true;
let bgmWanted = false;
let bgmBuffer = null;
let bgmLoading = false;
let bgmFailed = false;
let bgmSource = null;
let fallbackBgmTimer = null;
let fallbackBgmStep = 0;

// Active charge tone state
let chargeOsc1 = null;
let chargeOsc2 = null;
let chargeGain = null;
let chargeTickAccum = 0;
let chargeLastT = 0;

function ensureAudioSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch { /* ignore */ }
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      master = ctx.createGain();
      master.gain.value = 0.92;
      master.connect(comp);
      comp.connect(ctx.destination);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = bgmEnabled ? 0.28 : 0.0001;
      bgmGain.connect(master);
    } catch {
      ctx = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(c) {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 1.5);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // Slight warm pink-ish blend so cheers & swishes sound organic, not harsh static
    last = 0.72 * last + 0.28 * white;
    data[i] = white * 0.55 + last * 0.85;
  }
  noiseBuf = buf;
  return buf;
}

export function unlockStardewAudio() {
  ensureAudioSession();
  const c = getCtx();
  if (!c) return false;
  if (c.state === 'suspended') {
    void c.resume().catch(() => {});
  }
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch { /* ignore */ }
  if (bgmWanted && bgmEnabled) {
    startBgmPlayback();
  }
  return c.state === 'running';
}

function tone(c, freq, start, dur, vol = 0.22, type = 'triangle', freqEnd = null) {
  if (!master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(30, freq), start);
  if (freqEnd !== null) {
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + dur);
  }
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + Math.min(0.015, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(master);
  o.start(start);
  o.stop(start + dur + 0.03);
}

function noiseBurst(c, start, dur, vol, freqStart, freqEnd, q = 1.6, filterType = 'bandpass') {
  if (!master) return;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const flt = c.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(Math.max(80, freqStart), start);
  if (freqEnd && freqEnd !== freqStart) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + dur);
  }
  flt.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + Math.min(0.025, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(master);
  src.start(start, Math.random() * 0.4);
  src.stop(start + dur + 0.03);
}

// ───────────────────────── BGM (decoded m4a via WebAudio + 16-bit fallback) ─────────────────────────
function stopFallbackBgm() {
  if (fallbackBgmTimer !== null) {
    clearInterval(fallbackBgmTimer);
    fallbackBgmTimer = null;
  }
}

function startFallbackBgm() {
  if (fallbackBgmTimer !== null || !bgmEnabled) return;
  const c = getCtx();
  if (!c || !bgmGain) return;
  // Gentle Stardew Valley Spring-style plucked acoustic/harp loop (G major pentatonic)
  const melody = [
    392.00, 493.88, 587.33, 659.25, 587.33, 493.88, 440.00, 392.00,
    329.63, 392.00, 493.88, 587.33, 493.88, 440.00, 392.00, 0,
    587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 523.25, 493.88,
    440.00, 493.88, 587.33, 440.00, 392.00, 0, 392.00, 0,
  ];
  const bass = [196.00, 196.00, 164.81, 164.81, 130.81, 130.81, 146.83, 196.00];
  fallbackBgmTimer = setInterval(() => {
    if (!bgmEnabled || !bgmWanted || !ctx || ctx.state !== 'running' || (typeof document !== 'undefined' && document.hidden)) return;
    const t = ctx.currentTime + 0.02;
    const n = melody[fallbackBgmStep % melody.length];
    if (n > 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g);
      g.connect(bgmGain);
      o.start(t);
      o.stop(t + 0.36);
    }
    if (fallbackBgmStep % 4 === 0) {
      const b = bass[Math.floor(fallbackBgmStep / 4) % bass.length];
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(b, t);
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      o2.connect(g2);
      g2.connect(bgmGain);
      o2.start(t);
      o2.stop(t + 0.76);
    }
    fallbackBgmStep++;
  }, 310);
}

function startBgmPlayback() {
  const c = getCtx();
  if (!c || !bgmGain || !bgmEnabled || !bgmWanted) return;
  if (bgmSource) return;

  if (bgmBuffer) {
    stopFallbackBgm();
    try {
      const src = c.createBufferSource();
      src.buffer = bgmBuffer;
      src.loop = true;
      src.connect(bgmGain);
      src.start(0);
      bgmSource = src;
      src.onended = () => { if (bgmSource === src) bgmSource = null; };
    } catch {
      bgmSource = null;
      startFallbackBgm();
    }
    return;
  }

  if (bgmFailed) {
    startFallbackBgm();
    return;
  }

  if (!bgmLoading && typeof fetch === 'function') {
    bgmLoading = true;
    fetch('./assets/audio/bgm_doodle.m4a')
      .then((res) => {
        if (!res.ok) throw new Error('bgm fetch failed');
        return res.arrayBuffer();
      })
      .then((ab) => {
        const c2 = getCtx();
        if (!c2) throw new Error('no ctx');
        return c2.decodeAudioData(ab);
      })
      .then((decoded) => {
        bgmBuffer = decoded;
        bgmLoading = false;
        if (bgmWanted && bgmEnabled) startBgmPlayback();
      })
      .catch(() => {
        bgmLoading = false;
        bgmFailed = true;
        if (bgmWanted && bgmEnabled) startFallbackBgm();
      });
  }
}

export function ensureStardewBgm(enabled) {
  bgmWanted = true;
  bgmEnabled = !!enabled;
  if (bgmGain && ctx) {
    bgmGain.gain.setTargetAtTime(bgmEnabled ? 0.28 : 0.0001, ctx.currentTime, 0.05);
  }
  if (bgmEnabled) {
    startBgmPlayback();
  } else {
    stopFallbackBgm();
  }
}

export function setStardewBgmEnabled(enabled) {
  bgmEnabled = !!enabled;
  if (bgmGain && ctx) {
    bgmGain.gain.setTargetAtTime(bgmEnabled ? 0.28 : 0.0001, ctx.currentTime, 0.05);
  }
  if (bgmEnabled && bgmWanted) {
    startBgmPlayback();
  } else {
    stopFallbackBgm();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      if (ctx.state === 'running') void ctx.suspend().catch(() => {});
    } else if (bgmEnabled && bgmWanted) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    }
  });
}

// ───────────────────────── Charge tone (rising pitch + rhythmic tick) ─────────────────────────
export function startStardewCharge(enabled) {
  stopStardewCharge();
  if (!enabled) return;
  const c = getCtx();
  if (!c || !master) return;
  const t = c.currentTime;
  const o1 = c.createOscillator();
  const o2 = c.createOscillator();
  const g = c.createGain();
  o1.type = 'triangle';
  o2.type = 'sine';
  o1.frequency.setValueAtTime(220, t);
  o2.frequency.setValueAtTime(330, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14, t + 0.04);
  o1.connect(g);
  o2.connect(g);
  g.connect(master);
  o1.start(t);
  o2.start(t);
  chargeOsc1 = o1;
  chargeOsc2 = o2;
  chargeGain = g;
  chargeTickAccum = 0;
  chargeLastT = t;
}

export function updateStardewCharge(power, enabled = true) {
  if (!enabled || !chargeOsc1 || !chargeOsc2 || !ctx) return;
  const p = Math.max(0, Math.min(1, power));
  const t = ctx.currentTime;
  const f1 = 210 + p * 470; // 210 Hz -> 680 Hz
  const f2 = f1 * 1.5;      // warm fifth harmonic
  chargeOsc1.frequency.setTargetAtTime(f1, t, 0.025);
  chargeOsc2.frequency.setTargetAtTime(f2, t, 0.025);
  if (chargeGain) {
    chargeGain.gain.setTargetAtTime(0.11 + p * 0.11, t, 0.03);
  }
  // Subtle crisp wooden meter tick every ~0.16s
  const dt = Math.max(0, t - chargeLastT);
  chargeLastT = t;
  chargeTickAccum += dt;
  if (chargeTickAccum >= 0.15) {
    chargeTickAccum = 0;
    tone(ctx, 420 + p * 540, t, 0.035, 0.09, 'triangle', 320 + p * 400);
  }
}

export function stopStardewCharge() {
  if (chargeGain && ctx) {
    try {
      const t = ctx.currentTime;
      chargeGain.gain.cancelScheduledValues(t);
      chargeGain.gain.setValueAtTime(Math.max(0.0001, chargeGain.gain.value), t);
      chargeGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    } catch { /* ignore */ }
  }
  const o1 = chargeOsc1, o2 = chargeOsc2;
  chargeOsc1 = null;
  chargeOsc2 = null;
  chargeGain = null;
  if (ctx) {
    const stopAt = ctx.currentTime + 0.05;
    try { o1?.stop(stopAt); } catch { /* ignore */ }
    try { o2?.stop(stopAt); } catch { /* ignore */ }
  }
}

// ───────────────────────── Special Stardew Celebration Audio ─────────────────────────
export function playSwishChime(enabled) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.02;
  // Sparkling Stardew harp-like major-9th arpeggio
  const notes = [659.25, 830.61, 987.77, 1318.5, 1661.2];
  notes.forEach((f, i) => tone(c, f, t + i * 0.045, 0.3, 0.24, 'triangle'));
}

export function playCatMeow(enabled) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.09;
  // Cute clear 16-bit "mew!" glide up then gently down
  tone(c, 640, t, 0.09, 0.22, 'triangle', 940);
  tone(c, 940, t + 0.085, 0.15, 0.19, 'sine', 690);
}

export function playScoreAndCheer(enabled, { tier = 0, isSwish = false, isFirst = false, isFull = false } = {}) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;

  // 1. Crisp basketball net swish swoosh + basket drop thump (unmistakable "刷!"进球声)
  noiseBurst(c, t, 0.24, isSwish ? 0.36 : 0.28, 2200, 750, 1.4, 'bandpass');
  tone(c, 340, t + 0.01, 0.11, 0.24, 'triangle', 175);
  tone(c, 587.33, t + 0.02, 0.16, 0.22, 'triangle', 880);

  // 2. Townspeople crowd cheer swell ("哇—！耶—！") + rhythmic clapping!
  const cheerDur = 0.85 + Math.min(3, tier) * 0.22;
  noiseBurst(c, t + 0.06, cheerDur, 0.22 + tier * 0.03, 850, 1450, 1.9, 'bandpass');
  noiseBurst(c, t + 0.14, cheerDur * 0.85, 0.16 + tier * 0.02, 1350, 1900, 2.2, 'bandpass');

  // Staggered rhythmic villager hand-claps
  const claps = 5 + tier * 2;
  for (let i = 0; i < claps; i++) {
    const ct = t + 0.14 + i * 0.115 + (i % 2) * 0.02;
    noiseBurst(c, ct, 0.055, 0.18, 1700 + (i % 3) * 260, 1100, 2.5, 'bandpass');
  }

  // Cheerful pixel villager "Yay!" chirps
  const chirps = isFull ? [520, 610, 700, 820] : [540, 660, 780];
  chirps.forEach((base, i) => {
    const vt = t + 0.08 + i * 0.09;
    tone(c, base, vt, 0.11, 0.15, 'triangle', base * 1.38);
  });

  // 3. Backboard cat happy meow
  playCatMeow(enabled);

  // 4. Sparkling swish harp for 空心入网
  if (isSwish) playSwishChime(enabled);

  // 5. Joyful 16-bit Stardew Victory Fanfare (escalates with tier)
  playCheerFanfare(enabled, tier + (isFirst || isFull ? 0 : 0));
}

export function playCheerFanfare(enabled, tier = 1) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.12;
  if (tier >= 3) {
    // Grand festival fanfare (3 badges stacked!)
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
    melody.forEach((f, i) => {
      tone(c, f, t + i * 0.075, 0.24, 0.22, 'square');
      tone(c, f * 0.5, t + i * 0.075, 0.26, 0.2, 'triangle');
    });
  } else if (tier === 2) {
    // Double-badge bright victory chime
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((f, i) => {
      tone(c, f, t + i * 0.07, 0.26, 0.24, 'triangle');
      tone(c, f * 0.5, t + i * 0.07, 0.22, 0.12, 'sine');
    });
  } else if (tier === 1) {
    // Single special badge cheerful chime
    const melody = [587.33, 739.99, 880, 1174.66];
    melody.forEach((f, i) => tone(c, f, t + i * 0.07, 0.24, 0.24, 'triangle'));
  } else {
    // Warm village hop-cheer triad (bright and unmistakable!)
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((f, i) => tone(c, f, t + i * 0.068, 0.22, 0.23, 'triangle'));
  }
}

export function playStarChime(enabled, idx = 0) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const base = idx ? 1046.5 : 880;
  tone(c, base, t, 0.14, 0.21, 'triangle');
  tone(c, base * 1.25, t + 0.05, 0.2, 0.19, 'sine');
}

// ───────────────────────── Full WebAudio SFX fallbacks (for iOS / when sound.pack is locked) ─────────────────────────
export function playStardewSfx(id, pitchSemitones = 0, enabled = true) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const mult = Math.pow(2, (pitchSemitones || 0) / 12);

  switch (id) {
    case 'sfx.click':
      tone(c, 640 * mult, t, 0.045, 0.16, 'triangle', 460 * mult);
      break;
    case 'sfx.throw':
      noiseBurst(c, t, 0.11, 0.19, 650, 1500, 1.4, 'bandpass');
      tone(c, 260 * mult, t, 0.1, 0.2, 'triangle', 520 * mult);
      break;
    case 'sfx.bounce':
      tone(c, 190 * mult, t, 0.09, 0.22, 'triangle', 82 * mult);
      break;
    case 'sfx.sponge':
      tone(c, 150 * mult, t, 0.12, 0.18, 'sine', 95 * mult);
      break;
    case 'sfx.ice':
      tone(c, 1280 * mult, t, 0.08, 0.16, 'sine', 1640 * mult);
      break;
    case 'sfx.spring':
      tone(c, 220 * mult, t, 0.18, 0.24, 'triangle', 680 * mult);
      tone(c, 330 * mult, t + 0.04, 0.16, 0.14, 'sine', 820 * mult);
      break;
    case 'sfx.pop':
      tone(c, 480 * mult, t, 0.075, 0.19, 'sine', 840 * mult);
      break;
    case 'sfx.bomb':
      noiseBurst(c, t, 0.34, 0.34, 420, 90, 0.9, 'lowpass');
      tone(c, 140, t, 0.26, 0.28, 'sawtooth', 42);
      break;
    case 'sfx.portal':
    case 'sfx.warp':
      tone(c, 440 * mult, t, 0.2, 0.2, 'sine', 1046 * mult);
      tone(c, 660 * mult, t + 0.05, 0.18, 0.16, 'triangle', 1320 * mult);
      break;
    case 'sfx.boost':
    case 'sfx.arrow':
      tone(c, 360 * mult, t, 0.14, 0.2, 'triangle', 760 * mult);
      break;
    case 'sfx.slow':
    case 'sfx.glue':
    case 'sfx.slurp':
      tone(c, 320 * mult, t, 0.14, 0.18, 'sine', 160 * mult);
      break;
    case 'sfx.clank':
    case 'sfx.bumper':
      tone(c, 880 * mult, t, 0.09, 0.18, 'triangle', 620 * mult);
      tone(c, 1340 * mult, t, 0.07, 0.12, 'sine', 1120 * mult);
      break;
    case 'sfx.glass':
    case 'sfx.crumble':
      noiseBurst(c, t, 0.14, 0.22, 2600, 1200, 2.0, 'highpass');
      tone(c, 1420 * mult, t, 0.09, 0.15, 'triangle', 820 * mult);
      break;
    case 'sfx.splash':
      noiseBurst(c, t, 0.2, 0.22, 1100, 480, 1.5, 'bandpass');
      break;
    case 'sfx.zap':
      tone(c, 920 * mult, t, 0.11, 0.18, 'sawtooth', 320 * mult);
      break;
    case 'sfx.cannon':
      noiseBurst(c, t, 0.22, 0.28, 600, 160, 1.0, 'lowpass');
      tone(c, 180, t, 0.16, 0.26, 'triangle', 62);
      break;
    case 'sfx.button':
    case 'sfx.flip':
    case 'sfx.repel':
      tone(c, 520 * mult, t, 0.08, 0.18, 'triangle', 740 * mult);
      break;
    case 'sfx.bonk':
      tone(c, 260 * mult, t, 0.11, 0.22, 'triangle', 120 * mult);
      break;
    case 'sfx.miss':
      tone(c, 392, t, 0.14, 0.2, 'triangle', 330);
      tone(c, 311, t + 0.12, 0.22, 0.18, 'triangle', 246);
      break;
    case 'sfx.score':
      // Handled richly by playScoreAndCheer in onScore()
      break;
    default:
      tone(c, 440 * mult, t, 0.07, 0.14, 'triangle', 520 * mult);
      break;
  }
}
