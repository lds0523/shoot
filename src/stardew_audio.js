// Lightweight 16-bit Stardew-flavored WebAudio synth accents (swish chime, cat meow, celebratory fanfare).
// Layers cleanly on top of the existing sound.pack without modifying audio manifests or packs.

let ctx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

export function unlockStardewAudio() {
  const c = getCtx();
  if (!c) return;
  try {
    const buf = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
  } catch { /* ignore */ }
}

function tone(c, freq, start, dur, vol = 0.22, type = 'triangle', freqEnd = null) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (freqEnd !== null) o.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(vol, start + Math.min(0.015, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

export function playSwishChime(enabled) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.01;
  // Sparkling Stardew harp-like major-9th arpeggio
  const notes = [659.25, 830.61, 987.77, 1318.5, 1661.2];
  notes.forEach((f, i) => tone(c, f, t + i * 0.045, 0.28, 0.22, 'triangle'));
}

export function playCatMeow(enabled) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.08;
  // Soft cute 16-bit "mew!" glide up then gently down
  tone(c, 580, t, 0.09, 0.18, 'triangle', 840);
  tone(c, 840, t + 0.085, 0.14, 0.16, 'sine', 640);
}

export function playCheerFanfare(enabled, tier = 1) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + 0.04;
  if (tier >= 3) {
    // Grand festival fanfare (3 badges stacked!)
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
    melody.forEach((f, i) => {
      tone(c, f, t + i * 0.075, 0.22, 0.18, 'square');
      tone(c, f * 0.5, t + i * 0.075, 0.24, 0.16, 'triangle');
    });
  } else if (tier === 2) {
    // Double-badge bright victory chime
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((f, i) => tone(c, f, t + i * 0.07, 0.24, 0.2, 'triangle'));
  } else if (tier === 1) {
    // Single special badge cheerful chime
    const melody = [587.33, 739.99, 880, 1174.66];
    melody.forEach((f, i) => tone(c, f, t + i * 0.07, 0.22, 0.19, 'triangle'));
  } else {
    // Warm village hop-cheer triad
    const melody = [523.25, 659.25, 783.99];
    melody.forEach((f, i) => tone(c, f, t + i * 0.065, 0.18, 0.17, 'triangle'));
  }
}

export function playStarChime(enabled, idx = 0) {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const base = idx ? 1046.5 : 880;
  tone(c, base, t, 0.14, 0.19, 'triangle');
  tone(c, base * 1.25, t + 0.05, 0.2, 0.17, 'sine');
}
