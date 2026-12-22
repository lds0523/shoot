// 星谷投篮物语 (Valley Hoops) — Stardew-style pixel physics basketball. 8 stations × 5 worlds × 5 levels = 200 levels.
// Preserves 100% of original levels.js layouts and physics.js deterministic simulation.
import * as PIXI from 'pixi.js';
import { mountDisplay } from '@makeplay/display';
import { loadSoundSystem } from '@makeplay/sound';
import { LEVELS, WORLDS, NLEVELS, WORLD_ELEMENT } from './levels.js';
import { Sim, DT, BALL_R, RIM_HALF, RIM_R, launchPoint } from './physics.js';
import { THEMES, STATIONS, stationOfWorld, boilTick, drawWoodPanel, drawWoodButton, mulberry } from './doodle.js?v=4';
import { preloadStardewAssets, getLoadedBackdrop, getBackdropTexture, createAmbientLayer, createVillagerCrowd, createBackboardCat, getValleyMapTexture } from './stardew_bg.js?v=4';
import {
  createJunimoView, createBallSprite, createPixelStar, getPixelIconTexture, createHoopViews,
  createBoxView, createCircView, createCannonView, createZoneView, createWarpView, createPortalView,
  pixelCrackOverlay,
} from './stardew_sprites.js';
import {
  unlockStardewAudio, ensureStardewBgm, setStardewBgmEnabled,
  startStardewCharge, updateStardewCharge, stopStardewCharge,
  playScoreAndCheer, playStarChime, playStardewSfx,
} from './stardew_audio.js?v=4';
import { t, setLang, getLang, pickLang, LANGS, elName, elDesc, stationName } from './i18n.js?v=4';
import { keepBestStars, totalStars, syncStars, openLeaderboard, closeLeaderboard, leaderboardOpen } from './leaderboard.js';
import { createPixiFx } from '@makeplay/fx';

const C = 40, W = 1280, H = 720;
const SAVE_KEY = 'sneaky-hoops-in-class.save.v1';
let FONT = '"SmileySans", "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif';

// ───────────────────────── save & unlock helpers ─────────────────────────
function freshSave() { return { v: 1, unlocked: 0, stars: new Array(NLEVELS).fill(0), sound: true, seen: [], lang: '' }; }
let save = freshSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s && s.v === 1 && Array.isArray(s.stars)) {
      save = { ...freshSave(), ...s };
      save.stars = save.stars.slice(0, NLEVELS).map(n => {
        const v = Number(n);
        return Number.isFinite(v) ? Math.max(0, Math.min(3, Math.floor(v))) : 0;
      });
      while (save.stars.length < NLEVELS) save.stars.push(0);
      save.unlocked = Math.max(0, Math.min(NLEVELS - 1, Number.isFinite(Number(save.unlocked)) ? Math.floor(Number(save.unlocked)) : 0));
      save.sound = save.sound !== false;
      save.seen = Array.isArray(save.seen) ? save.seen : [];
      save.lang = LANGS.includes(save.lang) ? save.lang : '';
    }
  } catch { /* keep fresh */ }
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage unavailable */ }
}
function worldOf(i) { return Math.floor(i / 5); }
function prosperityLevel() {
  const st = totalStars(save.stars);
  return st >= 45 ? 2 : st >= 12 ? 1 : 0;
}
function isStationUnlocked(stIdx) {
  const st = STATIONS[stIdx];
  if (!st) return false;
  const firstLv = st.startWorld * 5;
  return firstLv <= save.unlocked || totalStars(save.stars) >= st.starGate || save.stars[firstLv] > 0;
}
function isLevelUnlocked(idx) {
  if (idx <= 0) return true;
  if (idx <= save.unlocked) return true;
  if (save.stars[idx] > 0) return true;
  if (idx > 0 && save.stars[idx - 1] > 0) return true;
  const w = worldOf(idx);
  const st = stationOfWorld(w);
  if (idx === st.startWorld * 5 && totalStars(save.stars) >= st.starGate) return true;
  return false;
}

// ───────────────────────── sound ─────────────────────────
let sound = null;
let audioUnlocked = false;
let soundUnlocking = false;
let chargeVoice = null;
async function initSound() {
  try {
    sound = await loadSoundSystem({ manifestUrl: './sound.manifest.json' });
    sound.settings.setMuted(!save.sound);
  } catch { sound = null; }
}
const IS_IOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/i.test(navigator.userAgent || '');
function onGesture() {
  unlockStardewAudio();
  ensureStardewBgm(save.sound, true);
  if (!sound || sound.unlocked() || soundUnlocking) {
    if (sound && sound.unlocked()) audioUnlocked = true;
    return;
  }
  soundUnlocking = true;
  sound.unlock().then(() => {
    soundUnlocking = false;
    audioUnlocked = Boolean(sound && sound.unlocked());
  }).catch(() => {
    soundUnlocking = false;
    audioUnlocked = false;
  });
}
for (const ev of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'click', 'keydown']) {
  window.addEventListener(ev, onGesture, { capture: true, passive: true });
}
let sfxN = 0;
function sfx(id, pitch = 0) {
  if (!save.sound) return;
  if (!IS_IOS && sound && (audioUnlocked || sound.unlocked())) {
    audioUnlocked = true;
    const eventId = id + ':' + (sfxN++);
    void sound.playCue(id, { eventId, seed: eventId, pitchSemitones: pitch }).then((r) => {
      if (!r || (r.status !== 'playing' && r.status !== 'scheduled')) {
        playStardewSfx(id, pitch, save.sound);
      }
    }).catch(() => {
      playStardewSfx(id, pitch, save.sound);
    });
    return;
  }
  playStardewSfx(id, pitch, save.sound);
}
function startChargeSfx() {
  if (!save.sound) return;
  unlockStardewAudio();
  ensureStardewBgm(true, true);
  startStardewCharge(save.sound);
}
function stopChargeSfx() {
  stopStardewCharge();
  if (sound && chargeVoice) { try { void sound.stop(chargeVoice); } catch { /* ignore */ } }
  chargeVoice = null;
}
window.addEventListener('pagehide', () => { stopStardewCharge(); if (sound) void sound.dispose(); }, { once: true });

// ───────────────────────── app / display ─────────────────────────
const host = document.getElementById('app');
const app = new PIXI.Application();
const dpr = Math.min(window.devicePixelRatio || 1, 3);
await app.init({ resizeTo: host, resolution: dpr, autoDensity: true, antialias: true, roundPixels: true, background: 0x5caee6 });
host.appendChild(app.canvas);
const root = new PIXI.Container();
app.stage.addChild(root);

const portraitChrome = new PIXI.Container();
app.stage.addChild(portraitChrome);
let portraitControls = null;
let portraitBottomHint = null;
let portraitHud = null;
let activeCard = null;
let onLayoutChange = null;

const bgBleedG = new PIXI.Graphics();
const bgLayer = new PIXI.Container();
const sceneLayer = new PIXI.Container();
const fxLayer = new PIXI.Container();
const hudLayer = new PIXI.Container();
const overlayLayer = new PIXI.Container();
root.addChild(bgBleedG, bgLayer, sceneLayer, fxLayer, hudLayer, overlayLayer);

let viewW = W, viewH = H, scaleS = 1, offX = 0, offY = 0;
let isPortrait = false;
let currentBgTheme = THEMES[0];
let currentAmbient = null;

function relayout(w, h) {
  viewW = w; viewH = h;
  isPortrait = viewH > viewW;
  scaleS = Math.min(w / W, h / H) || 1;
  offX = (w - W * scaleS) / 2; offY = (h - H * scaleS) / 2;
  root.scale.set(scaleS);
  root.position.set(offX, offY);
  document.documentElement.style.setProperty('--mp-gap-y', Math.max(0, Math.round(offY)) + 'px');
  document.documentElement.classList.toggle('mp-portrait', isPortrait);
  drawBleed();
  if (onLayoutChange) onLayoutChange();
}

function drawBleed() {
  bgBleedG.clear();
  const x = -offX / scaleS - 4, y = -offY / scaleS - 4;
  const w = viewW / scaleS + 8, h = viewH / scaleS + 8;
  // Upper margin sky, lower margin rich Stardew soil
  bgBleedG.rect(x, y, w, Math.max(0, H * 0.88 - y)).fill(currentBgTheme.skyTop ?? currentBgTheme.bg);
  bgBleedG.rect(x, H * 0.88, w, Math.max(0, y + h - H * 0.88)).fill(currentBgTheme.groundSoil ?? 0x7a4e28);
}

// Override @makeplay/display's default PHONE_MAX_PIXEL_RATIO=1 cap so Retina phones stay razor-sharp!
window.__mpPhoneMaxRatio = 3;
const display = mountDisplay({
  orientation: 'both',
  maxPixelRatio: 3,
  maxPixels: 8_000_000,
  onResize: ({ width, height }) => relayout(width, height),
});
display.attachPixi(app);
app.renderer.on('resize', (w, h) => relayout(w, h));
relayout(app.screen.width, app.screen.height);

const rankingFxScreen = new PIXI.Container();
const rankingFxWorld = new PIXI.Container();
root.addChild(rankingFxWorld);
app.stage.addChild(rankingFxScreen);
const fx = await createPixiFx({ PIXI, app, world: rankingFxWorld, screen: rankingFxScreen });
window.addEventListener('pagehide', () => fx.dispose(), { once: true });

function setBackdrop(th, mode = 'biome') {
  currentBgTheme = th;
  app.renderer.background.color = th.skyTop ?? th.bg;
  drawBleed();
  bgLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  currentAmbient = null;
  if (mode === 'map') {
    const art = getLoadedBackdrop('valley_map');
    const sp = new PIXI.Sprite(art || getValleyMapTexture());
    sp.width = W;
    sp.height = H;
    bgLayer.addChild(sp);
  } else {
    const art = getLoadedBackdrop(th.station);
    const sp = new PIXI.Sprite(art || getBackdropTexture(th, prosperityLevel()));
    sp.width = W;
    sp.height = H;
    bgLayer.addChild(sp);
    // Subtle time-of-day / weather tint per sub-world (0..4) so all 40 worlds feel alive & distinct
    if (art) {
      const wash = new PIXI.Graphics();
      if (th.night && th.station !== 'summit' && th.station !== 'wizard' && th.station !== 'mines') {
        wash.rect(0, 0, W, H).fill({ color: 0x161b42, alpha: 0.34 });
      } else if (th.sub === 3 && th.station !== 'farm' && th.station !== 'mines' && th.station !== 'wizard') {
        wash.rect(0, 0, W, H).fill({ color: 0xf29338, alpha: 0.16 });
      } else if (th.sub === 2) {
        wash.rect(0, 0, W, H).fill({ color: 0xfff4d6, alpha: 0.08 });
      }
      // Very gentle contrast cushion so foreground gameplay gadgets & stars always read crisply
      wash.rect(0, 0, W, H).fill({ color: th.night ? 0x0d1226 : 0xfffbf0, alpha: 0.08 });
      bgLayer.addChild(wash);
    }
    if (!art || th.night || th.station === 'woods' || th.station === 'wizard' || th.station === 'summit') {
      currentAmbient = createAmbientLayer(th);
      if (art) {
        // Keep fireflies/motes only over real WebP art (avoid crude clouds/windmill over rich art)
        currentAmbient.container.children.forEach(ch => { if (ch instanceof PIXI.Sprite || ch instanceof PIXI.Container && ch.children.length === 1 && ch.children[0] instanceof PIXI.Sprite) ch.visible = false; });
      }
      bgLayer.addChild(currentAmbient.container);
    }
  }
}

// ───────────────────────── small utils & Stardew UI widgets ─────────────────────────
let tweens = [];
function tween(d, f, done) { const tw = { t: 0, d, f, done }; tweens.push(tw); f(0); return tw; }
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const easeBack = (k) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
let timers = [];
function after(s, f) { timers.push({ t: s, f }); }

function txt(s, size, color = 0x3b2110, opts = {}) {
  const tx = new PIXI.Text({
    text: s,
    resolution: Math.max(2, app.renderer.resolution || 1),
    style: { fontFamily: FONT, fontSize: size, fill: color, align: 'center', ...opts },
  });
  tx.anchor.set(0.5);
  return tx;
}
function fitText(tx, maxW) { if (tx.width > maxW) tx.scale.set(maxW / tx.width); }

function woodButton(label, w, h, onTap, fill = 0xf7e1b5, ink = 0x3b2110, size = 30) {
  const c = new PIXI.Container();
  const bg = new PIXI.Graphics();
  drawWoodButton(bg, w, h, fill, false);
  const tx = txt(label, size, ink, { fontWeight: 'bold' });
  fitText(tx, w - 28);
  c.addChild(bg, tx);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = new PIXI.Rectangle(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
  c.on('pointerdown', (e) => {
    e.stopPropagation();
    bg.clear(); drawWoodButton(bg, w, h, fill, true);
    tx.y = 2;
  });
  const reset = () => {
    if (c.destroyed) return;
    bg.clear(); drawWoodButton(bg, w, h, fill, false);
    tx.y = 0;
  };
  c.on('pointerupoutside', reset);
  c.on('pointerup', (e) => { e.stopPropagation(); reset(); sfx('sfx.click'); onTap(); });
  return c;
}

function iconButton(kind, onTap, size = 50) {
  const c = new PIXI.Container();
  const bg = new PIXI.Graphics();
  drawWoodPanel(bg, -size / 2, -size / 2, size, size, { px: 3, fill: 0xf7e1b5, fillInner: 0xfaeac7, rivets: false });
  const sp = new PIXI.Sprite(getPixelIconTexture(kind, 0x45210e));
  sp.anchor.set(0.5);
  sp.scale.set((size - 20) / 16);
  c.addChild(bg, sp);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = new PIXI.Rectangle(-size / 2 - 4, -size / 2 - 4, size + 8, size + 8);
  c.on('pointerdown', (e) => { e.stopPropagation(); c.scale.set(0.92); });
  c.on('pointerupoutside', () => { if (!c.destroyed) c.scale.set(1); });
  c.on('pointerup', (e) => { e.stopPropagation(); c.scale.set(1); sfx('sfx.click'); onTap(); });
  return c;
}

function retryTextButton(w, h, onTap, fontSize = 18) {
  const c = new PIXI.Container();
  const bg = new PIXI.Graphics();
  drawWoodPanel(bg, -w / 2, -h / 2, w, h, { px: 3, fill: 0xffd76e, fillInner: 0xffe89e, rivets: false });
  const iconSz = Math.round(h * 0.44);
  const sp = new PIXI.Sprite(getPixelIconTexture('restart', 0x45210e));
  sp.anchor.set(0.5);
  sp.scale.set(iconSz / 16);
  sp.position.set(-w / 2 + iconSz * 0.72 + 8, 0);
  const tx = txt(t('retry'), fontSize, 0x3b2110, { fontWeight: 'bold' });
  fitText(tx, w - iconSz - 24);
  tx.position.set(iconSz * 0.42 + 4, 0);
  c.addChild(bg, sp, tx);
  c.eventMode = 'static';
  c.cursor = 'pointer';
  c.hitArea = new PIXI.Rectangle(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
  c.on('pointerdown', (e) => { e.stopPropagation(); c.scale.set(0.92); });
  c.on('pointerupoutside', () => { if (!c.destroyed) c.scale.set(1); });
  c.on('pointerup', (e) => { e.stopPropagation(); c.scale.set(1); sfx('sfx.click'); onTap(); });
  return c;
}

// ───────────────────────── pixel particles & fireworks ─────────────────────────
let parts = [];
const CONFETTI = [0xe84a5f, 0xffcf48, 0x4fb5e6, 0x6ed446, 0xb882ff, 0xf28d3d];
function burst(x, y, n, colors, speed = 260, grav = 500, size = 10) {
  for (let i = 0; i < n; i++) {
    const g = new PIXI.Graphics();
    const col = colors[i % colors.length];
    const sz = Math.max(4, Math.round((size * (0.55 + Math.random() * 0.7)) / 2) * 2);
    g.rect(-sz / 2, -sz / 2, sz, Math.max(4, sz * 0.65)).fill(col);
    g.position.set(x, y);
    g.rotation = Math.random() * 6.28;
    const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random() * 0.85);
    parts.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.32, life: 0, max: 0.75 + Math.random() * 0.65, vr: (Math.random() - 0.5) * 12, grav });
    fxLayer.addChild(g);
  }
}
function puff(x, y, n, color, speed = 140) {
  for (let i = 0; i < n; i++) {
    const g = new PIXI.Graphics();
    const sz = 8 + Math.floor(Math.random() * 8);
    g.rect(-sz / 2, -sz / 2, sz, sz).fill({ color, alpha: 0.85 });
    g.position.set(x, y);
    const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random());
    parts.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.45 + Math.random() * 0.35, vr: 0, grav: -50 });
    fxLayer.addChild(g);
  }
}
function firework(x, y) {
  const cols = [0xffcf48, 0xff6b81, 0x5ce8ff, 0x8cf573, 0xd9a8ff];
  const baseCol = cols[Math.floor(Math.random() * cols.length)];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const sp = 140 + (i % 2 ? 75 : 25);
    const g = new PIXI.Graphics();
    g.rect(-4, -4, 8, 8).fill(i % 3 === 0 ? 0xffffff : baseCol);
    g.position.set(x, y);
    parts.push({ g, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.85 + Math.random() * 0.35, vr: 0, grav: 160 });
    fxLayer.addChild(g);
  }
}
function swishRing(x, y) {
  const g = new PIXI.Graphics();
  g.position.set(x, y);
  fxLayer.addChild(g);
  tween(0.55, k => {
    if (g.destroyed) return;
    g.clear();
    const r = 24 + k * 70;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + k * 1.4;
      const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.55;
      g.rect(px - 4, py - 4, 8, 8).fill({ color: i % 2 ? 0xffe46b : 0xffffff, alpha: 1 - k });
    }
  }, () => g.destroy());
}
let shake = 0;

function showCelebrationBanner(badges, stars = 1) {
  const c = new PIXI.Container();
  c.position.set(W / 2, 200);
  const isPerfect = badges.length >= 2;
  const heading = isPerfect ? t('perfectTitle') : (badges.length === 1 ? badges[0] + '!' : t('nice'));
  const bw = isPerfect ? 460 : 340;
  const bh = badges.length > 0 ? 124 : 84;
  const bg = new PIXI.Graphics();
  drawWoodPanel(bg, -bw / 2, -bh / 2, bw, bh, {
    px: 4,
    fill: isPerfect ? 0xffe694 : 0xf7e1b5,
    fillInner: isPerfect ? 0xfff1bf : 0xfaeac7,
  });
  c.addChild(bg);
  // Decorative golden stars on top of banner matching actual earned stars
  for (let i = 0; i < 3; i++) {
    const st = createPixelStar(i === 1 ? 18 : 13, i < stars);
    st.position.set((i - 1) * 40, -bh / 2 - 4);
    c.addChild(st);
  }
  const title = txt(heading, isPerfect ? 46 : 42, isPerfect ? 0xc93622 : 0x4a2410, { fontWeight: 'bold', stroke: { color: 0xfff8e0, width: 6 } });
  fitText(title, bw - 48);
  title.position.set(0, badges.length > 0 ? -18 : 2);
  c.addChild(title);

  if (badges.length > 0) {
    const gap = 12;
    const pillW = Math.min(132, Math.floor((bw - 44 - gap * (badges.length - 1)) / badges.length));
    const totalW = badges.length * pillW + (badges.length - 1) * gap;
    badges.forEach((bText, i) => {
      const px0 = -totalW / 2 + i * (pillW + gap) + pillW / 2;
      const pg = new PIXI.Graphics();
      drawWoodPanel(pg, px0 - pillW / 2, 16, pillW, 34, { px: 2, fill: 0xffcf56, fillInner: 0xffe082, rivets: false, shadow: false });
      const bt = txt(bText, 18, 0x3b2110, { fontWeight: 'bold' });
      fitText(bt, pillW - 14);
      bt.position.set(px0, 33);
      c.addChild(pg, bt);
    });
  }
  fxLayer.addChild(c);
  tween(0.35, k => { if (!c.destroyed) { c.scale.set(0.4 + 0.6 * easeBack(k)); c.alpha = Math.min(1, k * 3); } });
  after(1.35, () => tween(0.3, k => { if (!c.destroyed) c.alpha = 1 - k; }, () => c.destroy({ children: true })));
}

function shockMark(x, y) {
  const c = new PIXI.Container();
  c.position.set(x, y);
  const bg = new PIXI.Graphics();
  drawWoodPanel(bg, -38, -28, 76, 56, { px: 3, fill: 0xffd166, fillInner: 0xffe694, rivets: false });
  const tx = txt('!?', 34, 0xd9382e, { fontWeight: 'bold' });
  c.addChild(bg, tx);
  fxLayer.addChild(c);
  tween(0.32, k => { if (!c.destroyed) { c.scale.set(1.6 - 0.6 * easeBack(k)); c.alpha = Math.min(1, k * 3); } });
  after(1.0, () => tween(0.3, k => { if (!c.destroyed) c.alpha = 1 - k; }, () => c.destroy({ children: true })));
}

// ───────────────────────── game state ─────────────────────────
let scene = 'boot';
let phase = 'aim';
let time = 0;

let cur = 0;
let lv = LEVELS[0];
let sim = new Sim(lv);
let th = THEMES[0];
let shots = 0;
let shotHitRim = false;
let shotHitBoard = false;
let power = 0, chargeT = 0;
let restartBtn = null;
let restartBtnBaseY = 46;
let restartNag = false;
let acc = 0, flyT = 0, endT = 0;
let ballRot = 0;
let levelLayer = new PIXI.Container();
const boxViews = new Map();
const circViews = new Map();
let ballView = null;
let junimo = null;
let villagers = null;
let catPet = null;
let trailG = null;
let trailPts = [];

// Knocked-out Junimo animation
let koSim = null;
let koStars = null;
let koSpin = 0, koDone = false, koAge = 0, koDoneT = 0, koSlow = 0;
function knockBlob(ivx, ivy) {
  if (!junimo || koSim) return;
  const s = new Sim(lv);
  for (const c of s.circs) if (c.kind === 'blob') c.alive = false;
  s.t = sim.t;
  s.bx = lv.p[0]; s.by = lv.p[1] - 0.65;
  s.vx = ivx * 0.7 + lv.f * -0.5; s.vy = Math.min(-5, ivy * 0.4 - 6);
  s.state = 'fly'; s.blobArmed = true; s.ax = s.bx; s.ay = s.by; s.stall = 0;
  koSim = s; koSpin = s.vx * 0.9; koDone = false; koAge = 0; koDoneT = 0; koSlow = 0;
  const rt = junimo.root;
  rt.pivot.set(0, -26); rt.position.set(s.bx * C, s.by * C);
  junimo.setMood('ouch');
  sfx('sfx.bonk');
  burst(s.bx * C, s.by * C - 20, 10, [0xffd166, 0xffffff, 0x6ed446], 260, 300, 10);
  shockMark(s.bx * C, s.by * C - 86);
  shake = Math.max(shake, 8);
  koStars = new PIXI.Container();
  for (let i = 0; i < 3; i++) koStars.addChild(createPixelStar(9, true));
  koStars.visible = false;
  levelLayer.addChild(koStars);
}
function tickKo(dt) {
  if (!koSim || !junimo || junimo.root.destroyed) return;
  const s = koSim, rt = junimo.root;
  koAge += dt;
  if (koDone) koDoneT += dt;
  if (phase === 'miss' && scene === 'play' && ((koDone && koDoneT > 0.75) || koAge > 2.2)) { buildLevel(); return; }
  if (!koDone) {
    let n = Math.round(dt / DT);
    let touch = false;
    while (n-- > 0 && s.state === 'fly') { s.events.length = 0; s.step(); if (s.hitThisStep) touch = true; }
    s.events.length = 0;
    rt.position.set(s.bx * C, s.by * C);
    rt.rotation += koSpin * dt;
    koSpin *= Math.exp(-0.8 * dt);
    koSlow = touch && Math.hypot(s.vx, s.vy) < 2 ? koSlow + dt : 0;
    if (s.state !== 'fly' || koSlow > 0.12 || koAge > 1.3) {
      koDone = true;
      junimo.setMood('ko');
      sfx('sfx.bounce', -4);
      const r0 = rt.rotation, side = Math.sign(Math.sin(r0) || lv.f);
      const target = Math.round((r0 - side * Math.PI / 2) / (Math.PI * 2)) * Math.PI * 2 + side * Math.PI / 2;
      tween(0.35, k => { if (!rt.destroyed) rt.rotation = r0 + (target - r0) * easeBack(k); });
    }
  }
  if (koStars && !koStars.destroyed) {
    koStars.visible = koDone;
    if (koDone) {
      const cx = rt.x, cy = rt.y - 30;
      koStars.children.forEach((s, i) => {
        const a = time * 4 + (i * Math.PI * 2) / 3;
        s.position.set(cx + Math.cos(a) * 30, cy + Math.sin(a) * 9);
      });
    }
  }
}

let hoopBack = null, hoopFront = null, netG = null;
let aimG = null, barG = null, beltG = null, dynG = null;
let zoneViews = [], cannonViews = [], starViews = [];
let hudStars = null, hudShots = null;
let bubbleOnBall = null, paintOnBall = null, paintCoat = -1;
let lastBounceSfx = 0;

function refreshStarHud() {
  if (!hudStars || hudStars.destroyed) return;
  hudStars.removeChildren().forEach(c => c.destroy({ children: true }));
  for (let k = 0; k < sim.stars.length; k++) {
    const s = createPixelStar(13, sim.stars[k].got);
    s.position.set(k * 32, 0);
    hudStars.addChild(s);
  }
  const scored = sim.state === 'score';
  const s3 = createPixelStar(13, scored);
  s3.position.set(sim.stars.length * 32, 0);
  s3.alpha = scored ? 1 : 0.45;
  hudStars.addChild(s3);
  updatePortraitHud();
}

// ── Verlet rope net (visual only, crisp pixel rope lines) ──
let netN = [], netL = [];
const NC = 7, NR = 6;
function initNet(hx, hy) {
  netN = []; netL = [];
  const top = RIM_HALF * C - 2, bot = 20, HH = 52;
  for (let j = 0; j < NR; j++) {
    const k = j / (NR - 1), half = top + (bot - top) * k, y = 4 + HH * k;
    for (let i = 0; i < NC; i++) {
      const x = -half + (2 * half * i) / (NC - 1);
      netN.push({ x: hx + x, y: hy + y, px: hx + x, py: hy + y, pin: j === 0, ox: x, oy: y });
    }
  }
  const id = (i, j) => j * NC + i;
  const link = (a, b) => netL.push([a, b, Math.hypot(netN[a].x - netN[b].x, netN[a].y - netN[b].y)]);
  for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC - 1; i++) { link(id(i, j), id(i + 1, j + 1)); link(id(i + 1, j), id(i, j + 1)); }
  for (let i = 0; i < NC - 1; i++) link(id(i, NR - 1), id(i + 1, NR - 1));
  for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC; i++) link(id(i, j), id(i, j + 1));
}
function kickNet(x, y, s) {
  for (const n of netN) if (!n.pin) {
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < 70) { n.px -= (Math.random() - 0.5) * s; n.py -= Math.random() * s * 0.6; }
  }
}
let netGrav = 1, netGravTarget = 1;
function stepNet(dt, hx, hy, ball) {
  const h = dt / 2;
  netGrav += (netGravTarget - netGrav) * Math.min(1, dt * 5);
  for (let sub = 0; sub < 2; sub++) {
    for (const n of netN) {
      if (n.pin) { n.x = n.px = hx + n.ox; n.y = n.py = hy + n.oy; continue; }
      const vx = (n.x - n.px) * 0.975, vy = (n.y - n.py) * 0.975;
      n.px = n.x; n.py = n.y;
      n.x += vx; n.y += vy + 1400 * h * h * netGrav;
      n.x += (hx + n.ox - n.x) * 0.012;
      n.y += (hy + n.oy * Math.sign(netGrav || 1) - n.y) * 0.006 * Math.abs(netGrav);
    }
    for (let it = 0; it < 6; it++) {
      for (const [a, b, rest] of netL) {
        const A = netN[a], B = netN[b];
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-4;
        let diff = (d - rest) / d;
        if (diff < 0) diff *= 0.25;
        const wa = A.pin ? 0 : B.pin ? 1 : 0.5, wb = B.pin ? 0 : A.pin ? 1 : 0.5;
        A.x += dx * diff * wa; A.y += dy * diff * wa;
        B.x -= dx * diff * wb; B.y -= dy * diff * wb;
      }
      if (ball) {
        const [bx, by, br] = ball;
        for (const n of netN) {
          if (n.pin) continue;
          const dx = n.x - bx, dy = n.y - by, d = Math.hypot(dx, dy);
          if (d < br && d > 1e-4) { n.x = bx + (dx / d) * br; n.y = by + (dy / d) * br; }
        }
      }
    }
  }
}
function drawNet(g, hx, hy) {
  g.clear();
  if (!netN.length) return;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC - 1; i++) {
      const a = netN[j * NC + i], b = netN[(j + 1) * NC + i + 1], c = netN[j * NC + i + 1], d = netN[(j + 1) * NC + i];
      g.moveTo(a.x - hx, a.y - hy).lineTo(b.x - hx, b.y - hy);
      g.moveTo(c.x - hx, c.y - hy).lineTo(d.x - hx, d.y - hy);
    }
    const last = (NR - 1) * NC;
    g.moveTo(netN[last].x - hx, netN[last].y - hy);
    for (let i = 1; i < NC; i++) g.lineTo(netN[last + i].x - hx, netN[last + i].y - hy);
    g.stroke(pass === 0 ? { color: 0x3b2110, width: 5, alpha: 0.85 } : { color: 0xfff8e6, width: 2.5 });
  }
}

// ───────────────────────── level build ─────────────────────────
function clearScene() {
  fx.clear();
  closeLeaderboard();
  portraitChrome.removeChildren().forEach(c => c.destroy({ children: true }));
  portraitControls = null; portraitBottomHint = null; portraitHud = null; activeCard = null;
  sceneLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  hudLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  overlayLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  fxLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  parts = []; tweens = []; timers = [];
  titleTick = null; mapTick = null;
  boxViews.clear(); circViews.clear();
  ballView = null; junimo = null; villagers = null; catPet = null;
  hoopBack = hoopFront = null; netG = null; aimG = barG = dynG = beltG = trailG = null;
  hudShots = null; hudStars = null; trailPts = [];
}

function buildLevel() {
  if (levelLayer.parent) levelLayer.parent.removeChild(levelLayer);
  levelLayer.destroy({ children: true });
  levelLayer = new PIXI.Container();
  sceneLayer.addChildAt(levelLayer, 0);
  boxViews.clear(); circViews.clear(); zoneViews = []; cannonViews = []; starViews = [];
  trailPts = [];
  sim = new Sim(lv);

  // Cheering village crowd behind the court obstacles
  villagers = createVillagerCrowd(lv, cur + 1);
  levelLayer.addChild(villagers.container);

  const under = new PIXI.Graphics();
  levelLayer.addChild(under);
  for (const b of sim.boxes) if (b.m && b.kind !== 'board') {
    const x1 = b.bx * C, y1 = b.by * C, x2 = (b.bx + b.m[0]) * C, y2 = (b.by + b.m[1]) * C;
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 0; d < len; d += 14) under.rect(x1 + (x2 - x1) * d / len - 3, y1 + (y2 - y1) * d / len - 3, 6, 6);
    under.fill({ color: 0xfff0c2, alpha: 0.72 });
  }
  if (lv.hm) {
    const x1 = lv.h[0] * C, y1 = lv.h[1] * C, x2 = (lv.h[0] + lv.hm[0]) * C, y2 = (lv.h[1] + lv.hm[1]) * C;
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 0; d < len; d += 14) under.rect(x1 + (x2 - x1) * d / len - 3, y1 + (y2 - y1) * d / len - 3, 6, 6);
    under.fill({ color: 0xff6b6b, alpha: 0.75 });
  }

  for (const z of sim.zones) if (z.kind !== 'fan') { const v = createZoneView(z); zoneViews.push(v); levelLayer.addChild(v); }
  dynG = new PIXI.Graphics();
  levelLayer.addChild(dynG);
  beltG = new PIXI.Graphics();
  for (const p of sim.portals) levelLayer.addChild(createPortalView(p));
  for (const wp of sim.warps) levelLayer.addChild(createWarpView(wp));

  const hv = createHoopViews(lv);
  hoopBack = hv.back; hoopFront = hv.front; netG = hv.net;
  levelLayer.addChild(hoopBack);

  for (const b of sim.boxes) {
    const v = createBoxView(b, th, cur);
    boxViews.set(b.id, v);
    levelLayer.addChild(v);
  }
  levelLayer.addChild(beltG);

  for (const o of sim.circs) {
    const v = createCircView(o, th);
    if (v) { circViews.set(o.id, v); levelLayer.addChild(v); }
  }
  cannonViews = sim.cannons.map(cn => { const v = createCannonView(cn); levelLayer.addChild(v); return v; });

  // Decorative reactive pixel cat perched on top of the backboard (pure visual, zero hitbox!)
  const hb = lv.hb === undefined ? lv.f : lv.hb;
  catPet = createBackboardCat(th.cat || 'tabby');
  if (hb) {
    catPet.container.position.set(sim.hoop.x * C + hb * (RIM_HALF + 0.25) * C, sim.hoop.y * C - 2.0 * C);
    catPet.onBoard = true;
    catPet.hb = hb;
  } else {
    catPet.container.position.set(Math.max(120, Math.min(1160, sim.hoop.x * C + 76)), 638);
    catPet.onBoard = false;
  }
  levelLayer.addChild(catPet.container);

  // Golden trajectory stars with pixel glow halo
  starViews = sim.stars.map((s, k) => {
    const v = new PIXI.Container();
    const glow = new PIXI.Graphics();
    glow.circle(0, 0, 26).fill({ color: 0xffe46b, alpha: 0.24 });
    glow.rect(-24, -2, 48, 4).fill({ color: 0xfff6c2, alpha: 0.4 });
    glow.rect(-2, -24, 4, 48).fill({ color: 0xfff6c2, alpha: 0.4 });
    v.addChild(glow, createPixelStar(19, true));
    v.position.set(s.x * C, s.y * C);
    levelLayer.addChild(v);
    return v;
  });
  refreshStarHud();

  // Junimo shooter!
  junimo = createJunimoView(th.junimo || 0x6ed446);
  junimo.root.position.set(lv.p[0] * C, lv.p[1] * C);
  junimo.root.scale.x = lv.f;
  levelLayer.addChild(junimo.root);
  koSim = null; koStars = null; koSpin = 0; koDone = false;
  junimo.setMood('happy');

  barG = new PIXI.Graphics(); levelLayer.addChild(barG);
  aimG = new PIXI.Graphics(); levelLayer.addChild(aimG);
  trailG = new PIXI.Graphics(); levelLayer.addChild(trailG);

  // Classic orange pixel basketball
  ballView = new PIXI.Container();
  ballView.addChild(createBallSprite());
  bubbleOnBall = new PIXI.Graphics();
  bubbleOnBall.circle(0, 0, 26).fill({ color: 0x99e2ff, alpha: 0.35 }).stroke({ color: 0x3aa6d9, width: 3 });
  bubbleOnBall.rect(-12, -14, 7, 5).fill(0xffffff);
  bubbleOnBall.visible = false;
  paintOnBall = new PIXI.Graphics();
  paintOnBall.visible = false;
  paintCoat = -1;
  ballView.addChild(paintOnBall, bubbleOnBall);
  levelLayer.addChild(ballView);
  levelLayer.addChild(hoopFront);

  const [lx, ly] = launchPoint(lv);
  ballView.position.set(lx * C, ly * C);
  ballView.alpha = 0;
  tween(0.25, k => { if (ballView) { ballView.alpha = k; ballView.scale.set(0.5 + 0.5 * easeBack(k)); } });
  initNet(sim.hoop.x * C, sim.hoop.y * C);
  phase = 'aim'; power = 0; acc = 0; flyT = 0; endT = 0;
  shotHitRim = false; shotHitBoard = false;
  syncViews();
}

function startLevel(i, fresh = true, intro = true) {
  cur = Math.max(0, Math.min(NLEVELS - 1, i));
  lv = LEVELS[cur];
  th = THEMES[worldOf(cur)];
  clearScene();
  scene = 'play';
  setBackdrop(th, 'biome');
  if (fresh) shots = 0;
  levelLayer = new PIXI.Container();
  const catcher = new PIXI.Graphics();
  catcher.rect(-2000, -2000, 5280, 4720).fill({ color: 0xffffff, alpha: 0.001 });
  catcher.eventMode = 'static';
  catcher.on('pointerdown', () => beginCharge());
  sceneLayer.addChild(catcher);
  buildLevel();
  buildHud();
  const w = worldOf(cur);
  if (cur % 5 === 0 && intro) showTutorial(w);
}

function buildHud() {
  hudLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  const w = worldOf(cur);
  const st = stationOfWorld(w);
  restartBtn = null; restartNag = false;
  if (isPortrait) {
    hudShots = new PIXI.Container();
    hudStars = new PIXI.Container();
    refreshStarHud();
    drawPortraitChrome();
    return;
  }

  // Left wooden HUD plaque: shots + 3 star slots
  const leftBg = new PIXI.Graphics();
  drawWoodPanel(leftBg, 18, 12, 232, 74, { px: 3, rivets: true });
  hudLayer.addChild(leftBg);
  hudShots = txt(t('shots', { n: shots }), 22, 0x3b2110, { fontWeight: 'bold' });
  hudShots.anchor.set(0, 0.5);
  hudShots.position.set(36, 36);
  hudLayer.addChild(hudShots);
  hudStars = new PIXI.Container();
  hudStars.position.set(52, 66);
  hudLayer.addChild(hudStars);
  refreshStarHud();

  // Center wooden station & world plaque + 5 stage pips
  const midBg = new PIXI.Graphics();
  drawWoodPanel(midBg, W / 2 - 150, 12, 300, 74, { px: 3, rivets: true });
  hudLayer.addChild(midBg);
  const title = txt(t('world', { s: stationName(st.index), n: w + 1 }), 28, 0x3b2110, { fontWeight: 'bold' });
  fitText(title, 260);
  title.position.set(W / 2, 37);
  hudLayer.addChild(title);
  const dots = new PIXI.Graphics();
  for (let k = 0; k < 5; k++) {
    const idx = w * 5 + k;
    const done = save.stars[idx] > 0;
    const dx = W / 2 + (k - 2) * 32, dy = 66;
    dots.rect(dx - 9, dy - 7, 18, 14).fill(0x45210e);
    dots.rect(dx - 6, dy - 4, 12, 8).fill(idx === cur ? 0x6ed446 : done ? 0xffcf48 : 0x9e7144);
  }
  hudLayer.addChild(dots);

  // Right crisp Stardew wooden buttons (labeled Retry/重来 + Sound, Map, Home)
  const retryB = retryTextButton(112, 54, () => {
    if (phase === 'tutorial') return;
    stopChargeSfx();
    startLevel(cur, true, false);
  }, 22);
  retryB.position.set(W - 284, 46);
  hudLayer.addChild(retryB);
  restartBtn = retryB;
  restartBtnBaseY = 46;

  const icons = [
    [save.sound ? 'sound' : 'mute', () => { toggleSound(); buildHud(); }],
    ['grid', () => { stopChargeSfx(); showLevels(worldOf(cur)); }],
    ['home', () => { stopChargeSfx(); showTitle(); }],
  ];
  icons.forEach(([k, f], n) => {
    const b = iconButton(k, f, 54);
    b.position.set(W - 180 + n * 64, 46);
    hudLayer.addChild(b);
  });
}
function updateShotsHud() { if (hudShots && 'text' in hudShots) hudShots.text = t('shots', { n: shots }); updatePortraitHud(); }

function toggleSound() {
  save.sound = !save.sound;
  unlockStardewAudio();
  setStardewBgmEnabled(save.sound);
  if (save.sound) ensureStardewBgm(true, true);
  else stopChargeSfx();
  if (sound) {
    sound.settings.setMuted(!save.sound);
  }
  persist();
}

// ───────────────────────── play loop ─────────────────────────
function beginCharge() {
  if (scene !== 'play' || phase !== 'aim') return;
  phase = 'charge';
  chargeT = 0; power = 0;
  junimo?.setMood('focus');
  startChargeSfx();
}
function release() {
  if (phase !== 'charge') return;
  stopChargeSfx();
  sim.launch(power);
  shots++;
  shotHitRim = false;
  shotHitBoard = false;
  trailPts = [];
  updateShotsHud();
  phase = 'fly';
  flyT = 0; acc = 0;
  sfx('sfx.throw');
  junimo?.setMood('happy');
  catPet?.setMode('watch');
  if (junimo) {
    const body = junimo.body;
    tween(0.3, k => { const e = easeOut(k); body.scale.set(1 - 0.15 * Math.sin(e * Math.PI), 1 + 0.25 * Math.sin(e * Math.PI)); }, () => body.scale.set(1));
  }
  if (aimG) aimG.clear();
}
window.addEventListener('pointerup', () => release());
window.addEventListener('pointercancel', () => release());
window.addEventListener('keydown', (e) => {
  if (leaderboardOpen()) { if (e.code === 'Escape') closeLeaderboard(); return; }
  if (e.repeat) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (scene === 'play') {
      if (phase === 'tutorial') { closeOverlay(); return; }
      beginCharge();
    }
  } else if (e.code === 'KeyR' && scene === 'play') { stopChargeSfx(); startLevel(cur, true, false); }
  else if (e.code === 'Escape' && scene === 'play') { stopChargeSfx(); showLevels(worldOf(cur)); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') release(); });

// Read-only swish detector: checks whether a collision step touched either rim circle or the backboard box.
function checkRimOrBoardTouch() {
  if (!sim.hitThisStep || phase !== 'fly') return;
  for (const c of sim.circs) {
    if (c.kind === 'rim' && Math.hypot(sim.bx - c.x, sim.by - c.y) <= BALL_R + RIM_R + 0.09) {
      shotHitRim = true;
    }
  }
  for (const b of sim.boxes) {
    if (b.kind !== 'board' || !b.alive) continue;
    const dx = sim.bx - b.cx, dy = sim.by - b.cy;
    const qx = Math.max(-b.hw, Math.min(b.hw, dx)), qy = Math.max(-b.hh, Math.min(b.hh, dy));
    if (Math.hypot(dx - qx, dy - qy) <= BALL_R + 0.09) shotHitBoard = true;
  }
}

function handleEvents() {
  for (const ev of sim.events) {
    const x = ev.x * C, y = ev.y * C;
    switch (ev.type) {
      case 'bounce':
        { const bk = ev.id !== undefined ? sim.boxes.find(q => q.id === ev.id)?.kind : undefined;
          if (bk === 'sponge') { if (time - lastBounceSfx > 0.06) { lastBounceSfx = time; sfx('sfx.sponge'); } }
          else if (bk === 'ice') { if (time - lastBounceSfx > 0.06 && (ev.s || 0) > 2.5) { lastBounceSfx = time; sfx('sfx.ice'); sfx('sfx.bounce', Math.min(4, (ev.s || 0) / 5) - 1); } }
          else if (time - lastBounceSfx > 0.06 && (ev.s || 0) > 2.5) { lastBounceSfx = time; sfx('sfx.bounce', Math.min(4, (ev.s || 0) / 5) - 2); } }
        if ((ev.s || 0) > 6) puff(x, y, 4, 0xf2dfc0, 80);
        if (Math.hypot(ev.x - sim.hoop.x, ev.y - sim.hoop.y) < 1.6) kickNet(x, y + 10, Math.min(8, (ev.s || 0) * 0.6));
        break;
      case 'spring': {
        sfx('sfx.spring');
        const v = boxViews.get(ev.id);
        const inner = v && v.inner;
        if (inner) tween(0.35, k => { inner.scale.y = k < 0.25 ? 1 - k * 2 : 0.5 + 0.9 * easeBack((k - 0.25) / 0.75) * 0.555; }, () => inner.scale.y = 1);
        break;
      }
      case 'pop': {
        sfx('sfx.pop', (Math.random() - 0.5) * 3);
        const v = circViews.get(ev.id);
        if (v) v.visible = false;
        burst(x, y, 10, [0xe84a5f, 0xffcf48, 0xffffff], 220, 300, 10);
        break;
      }
      case 'bomb': {
        sfx('sfx.bomb');
        const v = circViews.get(ev.id);
        if (v) v.visible = false;
        puff(x, y, 12, 0x5c5552, 260);
        burst(x, y, 18, [0xffcf48, 0xe8423a, 0xf28d3d], 380, 400, 12);
        shake = 12;
        break;
      }
      case 'crate': {
        const v = boxViews.get(ev.id);
        if (v) { const vv = v; tween(0.25, k => { vv.alpha = 1 - k; vv.scale.set(1 + 0.3 * k); }, () => { vv.visible = false; }); }
        burst(x, y, 12, [0xc98b49, 0x9e5e2b, 0xf2dfc0], 300, 600, 10);
        break;
      }
      case 'eaten':
        sfx('sfx.slurp');
        burst(x, y, 16, [0x9b59d0, 0x161224, 0xffffff], 180, -120, 9);
        if (ballView) { const bv = ballView; tween(0.35, k => { if (!bv.destroyed) { bv.scale.set(Math.max(0.01, 1 - k)); bv.rotation = k * 8; } }); }
        break;
      case 'warp':
        sfx('sfx.warp');
        burst(x, y, 8, [0x1fc4b3, 0xffffff], 140, 0, 8);
        burst(ev.x2 * C, ev.y2 * C, 8, [0x1fc4b3, 0xffffff], 140, 0, 8);
        break;
      case 'ring': {
        const boost = (sim.circs.find(q => q.id === ev.id)?.k || 1) > 1;
        sfx(boost ? 'sfx.boost' : 'sfx.slow');
        burst(x, y, 10, boost ? [0xf29329, 0xffd166] : [0x3b9ad9, 0xbfe9ff], boost ? 260 : 120, 0, 8);
        const v = circViews.get(ev.id); const inner = v && v.pulse;
        if (inner) tween(0.3, k => { if (!inner.destroyed) inner.scale.set(1 + 0.4 * Math.sin(k * Math.PI)); });
        break;
      }
      case 'arrow':
        sfx('sfx.arrow');
        burst(x, y, 8, [0xd9382e, 0xf2d7a0], 160, 0, 8);
        break;
      case 'flip':
        sfx('sfx.flip');
        burst(x, y, 14, [0xa375ff, 0xdcc2ff, 0xffffff], 240, 0, 9);
        shake = Math.max(shake, 5);
        break;
      case 'zap':
        sfx('sfx.zap');
        burst(x, y, 14, [0xff2442, 0xffcf48, 0xffffff], 260, 0, 8);
        shake = Math.max(shake, 6);
        break;
      case 'glue':
        sfx('sfx.glue');
        burst(x, y, 7, [0x75d448, 0x4a9e28], 90, 200, 8);
        break;
      case 'crumble': {
        sfx('sfx.crumble');
        const v = boxViews.get(ev.id);
        if (v) { const vv = v; tween(0.22, k => { vv.alpha = 1 - k; vv.scale.set(1 + 0.25 * k); }, () => { vv.visible = false; }); }
        burst(x, y, 16, [0xd4b992, 0xa58b68, 0x523b24], 240, 700, 10);
        shake = Math.max(shake, 4);
        break;
      }
      case 'hit': {
        sfx('sfx.clank', (Math.random() - 0.5) * 2);
        const b = sim.boxes.find(q => q.id === ev.id), v = boxViews.get(ev.id);
        if (b && v) {
          if (v.hpText) v.hpText.text = String(b.hp);
          if (v.cracks) {
            const n = ((b.hp0 || 2) - (b.hp || 0)) * 3;
            v.cracks.removeChildren().forEach(ch => ch.destroy({ children: true }));
            v.cracks.addChild(pixelCrackOverlay(b.hw * 2 * C, b.hh * 2 * C, n, b.id * 17 + n));
          }
          const v0 = v; tween(0.2, k => { if (!v0.destroyed) v0.scale.set(1 + 0.05 * Math.sin(k * Math.PI)); });
        }
        burst(x, y, 6, [0xb8c3d4, 0x6b7280], 160, 400, 7);
        break;
      }
      case 'paint': {
        sfx('sfx.splash', 4);
        const col = PAINT_COLS[ev.s || 0];
        burst(x, y, 14, [col, col, 0xffffff], 220, 300, 9);
        if (ballView) { const bv = ballView; tween(0.25, k => { if (!bv.destroyed) bv.scale.set(1 + 0.3 * Math.sin(k * Math.PI)); }); }
        break;
      }
      case 'white':
        if (time - lastBounceSfx > 0.06) { lastBounceSfx = time; sfx('sfx.repel'); }
        burst(x, y, 6, [0xffcf48, 0xffffff], 160, 0, 7);
        break;
      case 'portal':
        sfx('sfx.portal');
        burst(x, y, 8, [0x9b59d0, 0xf29329, 0xffffff], 150, 0, 10);
        burst(ev.x2 * C, ev.y2 * C, 8, [0x9b59d0, 0xf29329, 0xffffff], 150, 0, 10);
        break;
      case 'glass':
        sfx('sfx.glass', (Math.random() - 0.5) * 2);
        burst(x, y, 18, [0x9ee8ff, 0xffffff, 0x2c8bb0], 320, 700, 10);
        shake = Math.max(shake, 5);
        break;
      case 'button': {
        sfx('sfx.button');
        const v = boxViews.get(ev.id);
        const cap = v && v.cap;
        if (cap) tween(0.15, k => { cap.y = 8 * k; cap.scale.y = 1 - 0.4 * k; });
        burst(x, y - 10, 8, [0xe8423a, 0xffcf48], 160, 200, 9);
        break;
      }
      case 'bumper': {
        if (time - lastBounceSfx > 0.05) { lastBounceSfx = time; sfx('sfx.bumper', (Math.random() - 0.5) * 2); }
        const v = circViews.get(ev.id);
        const inner = v && v.inner;
        if (inner) tween(0.3, k => inner.scale.set(1 + 0.35 * Math.sin(k * Math.PI)));
        else { const bv = boxViews.get(ev.id); if (bv) { const b0 = bv; tween(0.25, k => b0.scale.set(1 + 0.08 * Math.sin(k * Math.PI), 1 - 0.12 * Math.sin(k * Math.PI))); } }
        burst(x, y, 6, [0xffcf48, 0xf25ca2, 0xffffff], 180, 100, 8);
        break;
      }
      case 'load': {
        const cv = cannonViews[sim.cannons.findIndex(c => c.id === ev.id)];
        if (cv) tween(0.3, k => cv.scale.set(1 + 0.12 * Math.sin(k * Math.PI)));
        if (ballView) ballView.visible = false;
        break;
      }
      case 'cannon': {
        sfx('sfx.cannon');
        const cn = sim.cannons.find(c => c.id === ev.id);
        const cv = cannonViews[sim.cannons.findIndex(c => c.id === ev.id)];
        if (ballView) ballView.visible = true;
        if (cn) puff(x + cn.dx * 50, y + cn.dy * 50, 7, 0x999999, 160);
        if (cv) tween(0.25, k => cv.scale.set(1 + 0.25 * (1 - k)));
        shake = Math.max(shake, 6);
        break;
      }
      case 'splash':
        sfx('sfx.splash', (Math.random() - 0.5) * 2);
        burst(x, y, 10, [0x45b8eb, 0x99e2ff, 0xffffff], 200, 500, 8);
        break;
      case 'bubble': {
        sfx('sfx.pop', 5);
        const v = circViews.get(ev.id);
        if (v) v.visible = false;
        if (bubbleOnBall) { const bb = bubbleOnBall; bb.visible = true; tween(0.2, k => bb.scale.set(0.6 + 0.4 * easeBack(k))); }
        break;
      }
      case 'bubblepop':
        sfx('sfx.pop', 3);
        if (bubbleOnBall) bubbleOnBall.visible = false;
        burst(x, y, 10, [0x99e2ff, 0xffffff, 0x3aa6d9], 200, 100, 8);
        break;
      case 'score':
        onScore();
        refreshStarHud();
        break;
      case 'star': {
        const idx = (ev.id || 1000) - 1000;
        const v = starViews[idx];
        sfx('sfx.pop', 7 + idx * 2);
        playStarChime(save.sound, idx);
        burst(x, y, 14, [0xffe46b, 0xffffff, 0xf29329], 260, 200, 10);
        if (v && !v.destroyed) { const vv = v; tween(0.3, k => { vv.scale.set(1 + 0.8 * k); vv.alpha = 1 - k; vv.rotation = k * 2; }, () => { vv.visible = false; }); }
        refreshStarHud();
        break;
      }
      case 'blobbump':
        if (junimo && !koSim) {
          const body = junimo.body, j0 = junimo;
          sfx('sfx.bonk', 4);
          junimo.setMood('ouch');
          tween(0.3, k => { const q = Math.sin(k * Math.PI); body.scale.set(1 + 0.12 * q, 1 - 0.14 * q); });
          after(0.5, () => { if (junimo === j0 && !koSim && phase === 'fly') junimo.setMood('happy'); });
        }
        break;
      case 'blobhit':
        knockBlob(ev.x2 || 0, ev.y2 || 0);
        break;
      case 'miss':
        onMiss();
        break;
    }
  }
}

function onScore() {
  phase = 'score';
  endT = 0;
  sfx('sfx.score');
  const hx = sim.hoop.x * C, hy = sim.hoop.y * C;
  kickNet(hx, hy + 20, 6);

  // Determine the 3 special shot achievements (stackable!)
  const isFirst = shots === 1;
  const isSwish = !shotHitRim && !shotHitBoard;
  const isFull = sim.stars.length > 0 && sim.starsGot >= sim.stars.length;
  const badges = [];
  if (isFirst) badges.push(t('badgeFirst'));
  if (isSwish) badges.push(t('badgeSwish'));
  if (isFull) badges.push(t('badgeFull'));
  const tier = badges.length;

  // Townspeople & cat & Junimo friends cheer!
  villagers?.cheer(tier, isFull);
  catPet?.setMode('cheer');
  if (isSwish) swishRing(hx, hy + 10);
  playScoreAndCheer(save.sound, { tier, isSwish, isFirst, isFull });

  // Pixel confetti & tiered sky fireworks!
  burst(hx, hy + 16, 26 + tier * 10, CONFETTI, 340 + tier * 40, 480, 12);
  if (isFirst || isFull) {
    after(0.12, () => firework(W * 0.25, 165));
    after(0.28, () => firework(W * 0.75, 155));
  }
  if (tier >= 2) {
    after(0.45, () => firework(W * 0.5, 130));
    after(0.65, () => firework(W * 0.35, 200));
    after(0.75, () => firework(W * 0.65, 195));
  }

  const stars = 1 + Math.min(2, sim.starsGot);
  showCelebrationBanner(badges, stars);
  if (junimo && !koSim) {
    junimo.setMood('cheer');
    const b = junimo.body;
    tween(0.45, k => { b.y = -Math.sin(k * Math.PI) * 26; }, () => { b.y = 0; });
    after(0.48, () => tween(0.42, k => { b.y = -Math.sin(k * Math.PI) * 18; }, () => { b.y = 0; }));
  }

  const prevDone = save.stars[cur] > 0;
  keepBestStars(save.stars, cur, stars);
  if (cur <= save.unlocked) {
    save.unlocked = Math.max(save.unlocked, Math.min(NLEVELS - 1, cur + 1));
  }
  persist();
  if (!prevDone) after(0.3, () => buildHud());
  after(1.65, () => showResult(stars, badges));
}

function onMiss() {
  phase = 'miss';
  sfx('sfx.miss');
  if (!koSim) junimo?.setMood('sad');
  catPet?.setMode('nap');
  const bv = ballView;
  if (bv) {
    const x0 = bv.x, y0 = bv.y;
    tween(0.45, k => { bv.alpha = 1 - k; bv.x = x0 + Math.sin(k * 30) * 6 * (1 - k); bv.scale.set(1 - 0.4 * k); });
    puff(Math.max(20, Math.min(W - 20, x0)), Math.max(20, Math.min(H - 20, y0)), 5, 0xf2dfc0, 60);
  }
  if (!koSim) after(0.6, () => { if (scene === 'play' && phase === 'miss') buildLevel(); });
}

function syncViews() {
  if (paintOnBall && !paintOnBall.destroyed && sim.ballCol !== paintCoat) {
    paintCoat = sim.ballCol;
    paintOnBall.clear();
    if (paintCoat >= 0) {
      const col = PAINT_COLS[paintCoat];
      paintOnBall.circle(0, 0, BALL_R * C - 1).fill({ color: col, alpha: 0.58 });
      paintOnBall.circle(0, 0, BALL_R * C).stroke({ color: col, width: 3 });
    }
    paintOnBall.visible = paintCoat >= 0;
  }
  for (const b of sim.boxes) {
    const v = boxViews.get(b.id);
    if (!v) continue;
    if (b.kind === 'gate') v.alpha = b.col === sim.ballCol ? 0.3 : 1;
    if (b.m || b.kind === 'crate') v.position.set(b.cx * C, b.cy * C);
    if (b.rot) v.rotation = (b.ang * Math.PI) / 180;
    if (!b.alive && v.visible && b.kind !== 'brick' && b.kind !== 'crate' && b.kind !== 'door') v.visible = false;
    if (b.bl) { const on = sim.blinkOn(b); for (const ch of v.solid || []) ch.alpha = on ? 1 : 0.14; }
  }
  for (const o of sim.circs) {
    const v = circViews.get(o.id);
    if (!v) continue;
    if (o.kind === 'pend') {
      const bx = (o.x - o.px) * C, by = (o.y - o.py) * C;
      v.bob.position.set(bx, by);
      v.rope.clear().moveTo(0, 0).lineTo(bx, by).stroke({ color: 0x3b2110, width: 4 });
    }
    if (v.swirl) v.swirl.rotation = time * v.swirlDir;
    if (v.pulse) v.pulse.scale.set(1 + Math.sin(time * 5 * v.pulseK) * 0.06);
    if (o.kind === 'flip' && !o.alive && v.visible) v.visible = false;
    if (v && o.kind === 'balloon' && o.alive) v.y = o.y * C + Math.sin(time * 2 + o.id) * 2.5;
    if (v && o.kind === 'bubble' && o.alive) v.y = o.y * C + Math.sin(time * 2.4 + o.id) * 3;
  }
  for (let k = 0; k < starViews.length; k++) {
    const sv = starViews[k], s = sim.stars[k];
    if (!sv || sv.destroyed || !s || s.got) continue;
    sv.y = s.y * C + Math.sin(time * 3 + k * 2) * 3.5;
    sv.children[0].alpha = 0.2 + 0.16 * Math.sin(time * 4 + k);
  }
  if (zoneViews.some(z => z.destroyed)) zoneViews = zoneViews.filter(z => !z.destroyed);
  for (const zv of zoneViews) {
    const wv = zv.waves, uv = zv.ups, w = zv.ww, h = zv.wh;
    if (wv) {
      wv.clear();
      for (let row = 0; row < 3; row++) {
        const yy = -h / 2 + 12 + row * Math.max(18, (h - 24) / 3);
        for (let x = -w / 2 + 10; x < w / 2 - 14; x += 22) {
          const ox = ((time * 28 + row * 11) % 22);
          wv.rect(x + ox * 0.4, yy + Math.sin(x * 0.1 + time * 3 + row) * 2, 10, 3).fill({ color: 0xe6fbff, alpha: 0.78 });
        }
      }
    }
    if (uv) {
      uv.clear();
      const cols = Math.max(2, Math.floor(w / 46));
      for (let i = 0; i < cols; i++) {
        const x = -w / 2 + (i + 0.5) * (w / cols);
        const y = h / 2 - (((time * 52 + i * 37) % Math.max(20, h - 20)) + 10);
        uv.rect(x - 2, y - 6, 4, 16).fill({ color: 0xa375ff, alpha: 0.85 });
        uv.rect(x - 6, y - 6, 12, 4).fill({ color: 0xdcc2ff, alpha: 0.85 });
        uv.rect(x - 3, y - 10, 6, 4).fill({ color: 0xffffff, alpha: 0.85 });
      }
    }
    const gv = zv.gzArrows;
    if (gv) {
      const a = zv.ga, m = zv.gm, dx = Math.cos(a), dy = Math.sin(a);
      gv.clear();
      const n = Math.max(2, Math.round((w * h) / 9000));
      for (let i = 0; i < n; i++) {
        const ph = ((time * (20 + 45 * m) + i * 71) % 120) / 120;
        const ox = (((i * 97) % 100) / 100 - 0.5) * (w - 50), oy = (((i * 53) % 100) / 100 - 0.5) * (h - 50);
        const x = ox + dx * (ph - 0.5) * 40, y = oy + dy * (ph - 0.5) * 40, L = 9 + 6 * Math.min(2, m);
        gv.moveTo(x - dx * L, y - dy * L).lineTo(x + dx * L, y + dy * L)
          .moveTo(x + dx * L - dx * 7 - dy * 6, y + dy * L - dy * 7 + dx * 6).lineTo(x + dx * L, y + dy * L).lineTo(x + dx * L - dx * 7 + dy * 6, y + dy * L - dy * 7 - dx * 6);
      }
      gv.stroke({ color: zv.gcol, width: m > 1.5 ? 4 : 3, alpha: 0.78 });
    }
  }
  const hx = sim.hoop.x * C, hy = sim.hoop.y * C;
  hoopBack?.position.set(hx, hy);
  hoopFront?.position.set(hx, hy);
  if (catPet?.onBoard) {
    catPet.container.position.set(hx + catPet.hb * (RIM_HALF + 0.25) * C, hy - 2.0 * C);
  }
  if (ballView && (phase === 'fly' || phase === 'score')) {
    ballView.position.set(sim.bx * C, sim.by * C);
  }
}

function drawAim() {
  if (!aimG || !barG) return;
  aimG.clear(); barG.clear();
  if (phase !== 'aim' && phase !== 'charge' && phase !== 'tutorial') return;
  const [lx, ly] = launchPoint(lv);
  const a = (lv.a * Math.PI) / 180;
  const dx = Math.cos(a) * lv.f, dy = -Math.sin(a);
  const x0 = lx * C + dx * 26, y0 = ly * C + dy * 26;
  const len = 36 + 112 * power;
  // Crisp pixel dotted aim arrow
  for (let d = 0; d < len - 6; d += 14) {
    const px = Math.round(x0 + dx * d), py = Math.round(y0 + dy * d);
    aimG.rect(px - 4, py - 4, 8, 8).fill(0x3b2110);
    aimG.rect(px - 2, py - 2, 4, 4).fill(0xfff5d6);
  }
  const tx = x0 + dx * len, ty = y0 + dy * len;
  aimG.moveTo(tx - dx * 14 - dy * 9, ty - dy * 14 + dx * 9).lineTo(tx, ty).lineTo(tx - dx * 14 + dy * 9, ty - dy * 14 - dx * 9)
    .stroke({ color: 0x3b2110, width: 7 });
  aimG.moveTo(tx - dx * 14 - dy * 9, ty - dy * 14 + dx * 9).lineTo(tx, ty).lineTo(tx - dx * 14 + dy * 9, ty - dy * 14 - dx * 9)
    .stroke({ color: 0xffe46b, width: 3.5 });

  // Stardew oak-framed vertical pixel power bar behind the Junimo
  const bx = Math.round(lv.p[0] * C - lv.f * 48 - 10);
  const by = Math.round(lv.p[1] * C - 92);
  const bw = 20, bh = 84;
  barG.rect(bx - 3, by - 3, bw + 6, bh + 6).fill(0x3b2110);
  barG.rect(bx - 1, by - 1, bw + 2, bh + 2).fill(0xa65d29);
  barG.rect(bx + 2, by + 2, bw - 4, bh - 4).fill(0x4a2914);
  const segs = 12;
  const lit = Math.round(power * segs);
  for (let i = 0; i < lit; i++) {
    const sy = by + bh - 4 - (i + 1) * ((bh - 8) / segs);
    const col = i < 6 ? 0x6ed446 : i < 9 ? 0xffcf48 : 0xe8423a;
    barG.rect(bx + 4, sy + 1, bw - 8, (bh - 8) / segs - 2).fill(col);
  }
}

function drawDyn() {
  if (!dynG) return;
  const g = dynG;
  g.clear();

  // Belts: moving golden pixel chevrons
  if (beltG) {
    const bg = beltG;
    bg.clear();
    for (let pass = 0; pass < 2; pass++) {
      for (const b of sim.boxes) {
        if (b.kind !== 'belt' || !b.alive) continue;
        const w = b.hw * 2 * C;
        const off = ((time * 50 * b.dir) % 24 + 24) % 24;
        const cx = b.cx * C, cy = b.cy * C, cs = b.cos, sn = b.sin;
        const d = b.dir;
        const p = (lx, ly) => [cx + lx * cs - ly * sn, cy + lx * sn + ly * cs];
        for (let s = -w / 2 + 16 + off; s < w / 2 - 16; s += 24) {
          const [a1, a2] = p(s - 5 * d, -6), [b1, b2] = p(s + 4 * d, 0), [c1, c2] = p(s - 5 * d, 6);
          bg.moveTo(a1, a2).lineTo(b1, b2).lineTo(c1, c2);
        }
      }
      bg.stroke(pass === 0 ? { color: 0x3b2110, width: 6 } : { color: 0xffcf48, width: 3 });
    }
  }

  // Fan zones: upward fans -> sparkling Town Fountain Water Column! Sideways -> Windmill gust + leaves!
  for (const z of sim.zones) {
    if (z.kind !== 'fan') continue;
    const L = z.hw * 2 * C, Wd = z.hh * 2 * C;
    const cx = z.cx * C, cy = z.cy * C;
    const isFountain = z.fy < -5 && Math.abs(z.fy) > Math.abs(z.fx);
    const corners = [[-L / 2, -Wd / 2], [L / 2, -Wd / 2], [L / 2, Wd / 2], [-L / 2, Wd / 2]]
      .map(([lx, lyy]) => [cx + lx * z.cos - lyy * z.sin, cy + lx * z.sin + lyy * z.cos]);
    g.poly(corners.flat()).fill({ color: isFountain ? 0x58c4f0 : 0xd4f2e8, alpha: isFountain ? 0.22 : 0.14 });

    const n = Math.max(4, Math.round(Wd / 16));
    for (let i = 0; i < n; i++) {
      const ly = -Wd / 2 + (i + 0.5) * (Wd / n);
      const ph = ((time * (isFountain ? 260 : 210) + i * 97) % (L + 40)) - 20;
      const s0 = Math.max(-L / 2, -L / 2 + ph - 26), s1 = Math.min(L / 2, -L / 2 + ph + 8);
      if (s1 <= s0) continue;
      const p = (lx, lyy) => [cx + lx * z.cos - lyy * z.sin, cy + lx * z.sin + lyy * z.cos];
      const [x1, y1] = p(s0, ly), [x2, y2] = p(s1, ly);
      if (isFountain) {
        // Sparkling pixel water droplets & fountain column
        g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: i % 2 ? 0xffffff : 0x7be0ff, width: 4, alpha: 0.78 });
        g.rect(x2 - 3, y2 - 3, 6, 6).fill({ color: 0xffffff, alpha: 0.9 });
      } else {
        g.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xe6f7ff, width: 3, alpha: 0.65 });
        if (i % 2 === 0) g.rect(x2 - 3, y2 - 3, 6, 4).fill({ color: 0x7bc24a, alpha: 0.85 });
      }
    }
  }

  // Sparkling pixel trail behind the flying basketball
  if (trailG) {
    trailG.clear();
    for (let i = 0; i < trailPts.length; i++) {
      const tp = trailPts[i];
      const k = i / Math.max(1, trailPts.length);
      const sz = Math.max(3, Math.round(k * 8));
      trailG.rect(tp.x - sz / 2, tp.y - sz / 2, sz, sz).fill({ color: phase === 'score' ? 0xffe46b : 0xfff5d6, alpha: k * 0.65 });
    }
  }
}

function animateObjects(dt) {
  for (const [, v] of boxViews) { if (v.blades) v.blades.scale.y = Math.sin(time * 28); }
  for (const [, v] of circViews) { if (v.ring) v.ring.rotation += dt * 0.3; }
  for (const c of levelLayer.children) {
    if (c.spin) c.spin.rotation -= dt * 3;
    if (c.stars) for (const s of c.stars.children) { s.scale.set(0.6 + 0.4 * Math.abs(Math.sin(time * 2.2 + s.ph))); }
  }
}

function tickPlay(dt) {
  if (phase === 'charge') {
    chargeT += dt;
    const k = (chargeT / 1.4) % 2;
    power = k < 1 ? k : 2 - k;
    updateStardewCharge(power, save.sound);
  }
  tickKo(dt);
  villagers?.tick(dt, time);
  catPet?.tick(dt, time);

  if (junimo && !koSim) {
    const q = phase === 'charge' ? power : 0;
    if (phase === 'charge') {
      junimo.body.scale.set(1 + 0.16 * q, 1 - 0.2 * q);
      junimo.body.x = (Math.random() - 0.5) * 2.4 * q;
    } else if (phase === 'aim') {
      junimo.body.scale.set(1 + Math.sin(time * 3.5) * 0.03, 1 - Math.sin(time * 3.5) * 0.03);
      junimo.body.x = 0;
    }
  }
  if (ballView && (phase === 'aim' || phase === 'charge')) {
    const [lx, ly] = launchPoint(lv);
    const q = phase === 'charge' ? power : 0;
    ballView.position.set(lx * C - lv.f * 3 * q, ly * C + 9 * q + Math.sin(time * 3.5) * 1.5);
  }
  if (phase === 'fly' || phase === 'score') {
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 10) {
      acc -= DT; n++;
      sim.step();
      checkRimOrBoardTouch();
      handleEvents();
      if (phase !== 'fly' && phase !== 'score') break;
    }
    if (acc > DT * 4) acc = 0;
    flyT += dt;
    if (ballView && ballView.visible) {
      ballRot += (sim.vx * dt) / BALL_R;
      ballView.rotation = ballRot;
      trailPts.push({ x: sim.bx * C, y: sim.by * C });
      if (trailPts.length > 18) trailPts.shift();
    }
    if (phase === 'score') endT += dt;
  }
  if (restartBtn && !restartBtn.destroyed) {
    const nag = phase === 'fly' && flyT > 5;
    if (nag) {
      const k = (flyT - 5) * 2.2;
      const amp = isPortrait ? 7 : 12;
      restartBtn.y = restartBtnBaseY - Math.abs(Math.sin(k * Math.PI)) * amp;
      restartBtn.scale.set(1 + 0.1 * Math.abs(Math.sin(k * Math.PI)));
      restartNag = true;
    } else if (restartNag) {
      restartBtn.y = restartBtnBaseY; restartBtn.scale.set(1); restartNag = false;
    }
  }
  const hx = sim.hoop.x * C, hy = sim.hoop.y * C;
  const ballOn = (phase === 'fly' || phase === 'score') && ballView && ballView.alpha > 0.5;
  netGravTarget = sim.gsign;
  stepNet(dt, hx, hy, ballOn ? [sim.bx * C, sim.by * C, BALL_R * C + 3] : null);
  if (netG) drawNet(netG, hx, hy);
  syncViews();
  drawAim();
  drawDyn();
  animateObjects(dt);
}

// ───────────────────────── Stardew Wooden Overlay Cards ─────────────────────────
function card(w, h) {
  const c = new PIXI.Container();
  const dim = new PIXI.Graphics();
  dim.eventMode = 'static';
  overlayLayer.addChild(dim);
  const frame = new PIXI.Graphics();
  drawWoodPanel(frame, -w / 2, -h / 2, w, h, { px: 4, rivets: true });
  c.addChild(frame);
  overlayLayer.addChild(c);
  let baseScale = 1, animScale = 1;
  const layout = () => {
    if (c.destroyed || dim.destroyed) return;
    dim.clear();
    if (isPortrait) {
      const gapLogical = offY / scaleS;
      const satLogical = safeTopInset() / scaleS;
      const availH = Math.max(120, gapLogical - satLogical);
      dim.rect(-3000, -3000, 7000, 7000).fill({ color: 0x241208, alpha: 0.001 });
      dim.rect(-3000, -gapLogical - 2, 7000, gapLogical + 2).fill({ color: 0x241208, alpha: 0.35 });
      baseScale = Math.max(0.56, Math.min((viewW / scaleS * 0.92) / w, (availH * 0.9) / h));
      c.position.set(W / 2, -(gapLogical - satLogical) / 2);
    } else {
      dim.rect(-3000, -3000, 7000, 7000).fill({ color: 0x1a0d06, alpha: 0.48 });
      baseScale = 1;
      c.position.set(W / 2, H / 2);
    }
    c.scale.set(baseScale * animScale);
  };
  layout();
  tween(0.28, k => {
    if (c.destroyed) return;
    animScale = 0.65 + 0.35 * easeBack(k);
    c.alpha = Math.min(1, k * 2.5);
    layout();
  });
  activeCard = { c, dim, layout };
  drawPortraitChrome();
  return { c, dim };
}

let overlayClose = null;
function closeOverlay() {
  const f = overlayClose; overlayClose = null;
  activeCard = null;
  overlayLayer.removeChildren().forEach(c => c.destroy({ children: true }));
  if (f) f();
  drawPortraitChrome();
}

function elementIllustration(w) {
  const c = new PIXI.Container();
  if (w === 0) {
    const j = createJunimoView(0x6ed446);
    j.root.position.set(-40, 26);
    j.root.scale.set(1.25);
    const b = createBallSprite();
    b.position.set(22, -16);
    b.scale.set(1.4);
    c.addChild(j.root, b);
    return c;
  }
  const fake = (kind, extra = {}) => ({ id: 3, alive: true, vx: 0, vy: 0, ...extra, kind });
  const t0 = THEMES[w];
  let v = null;
  if (w === 1) { v = createBoxView(fake('spring', { cx: 0, cy: 0, hw: 0.65, hh: 0.25, ang: 0 }), t0, w * 5); v.scale.set(1.9); }
  else if (w === 2) { v = createZoneView({ kind: 'vac', cx: 0, cy: 0, hw: 1.8, hh: 1.0, cos: 1, sin: 0, fx: 0, fy: 0, id: 1 }); }
  else if (w === 3) { v = createCircView(fake('balloon', { x: 0, y: -0.4, r: 0.6 }), t0); v.scale.set(1.5); }
  else if (w === 4) { v = createCircView(fake('bomb', { x: 0, y: 0, r: 0.55 }), t0); v.scale.set(1.4); }
  else if (w === 5) { v = createCircView(fake('magnet', { x: 0, y: 0, r: 0.55 }), t0); v.ring.scale.set(0.32); v.scale.set(1.8); }
  else if (w === 6) { v = createBoxView(fake('belt', { cx: 0, cy: 0, hw: 2, hh: 0.3, ang: 0, dir: 1 }), t0, w * 5); v.scale.set(1.4); }
  else if (w === 7) { v = new PIXI.Container(); v.addChild(createPortalView({ x: -1.5, y: 0, dx: 1, dy: 0, c: 0, id: 1, ang: 0 }), createPortalView({ x: 1.5, y: 0, dx: 1, dy: 0, c: 0, id: 2, ang: -45 })); v.scale.set(1.25); }
  else if (w === 8) { v = createBoxView(fake('fanbody', { cx: 0, cy: 0, hw: 0.35, hh: 0.75, ang: -90 }), t0, w * 5); v.scale.set(1.6); }
  else if (w === 9) { v = createBoxView(fake('wall', { cx: 0, cy: 0, hw: 1.6, hh: 0.45, ang: 0 }), t0, w * 5); v.scale.set(1.25); }
  else if (w === 10) { v = createBoxView(fake('rubber', { cx: 0, cy: 0, hw: 1.8, hh: 0.3, ang: 0 }), t0, w * 5); v.scale.set(1.3); }
  else if (w === 11 || w === 12) { v = createZoneView({ kind: w === 11 ? 'water' : 'anti', cx: 0, cy: 0, hw: 1.8, hh: 1.0, cos: 1, sin: 0, fx: 0, fy: 0, id: 1 }); zoneViews.push(v); }
  else if (w === 13) { v = new PIXI.Container(); v.addChild(createBoxView(fake('button', { cx: -1.4, cy: 0.5, hw: 0.6, hh: 0.2, ang: 0 }), t0, w * 5), createBoxView(fake('door', { cx: 1.2, cy: 0, hw: 0.3, hh: 1.1, ang: 0 }), t0, w * 5)); v.scale.set(1.35); }
  else if (w === 14) { v = createCircView(fake('bumper', { x: 0, y: 0, r: 0.55 }), t0); v.scale.set(1.8); }
  else if (w === 15) { v = createCannonView({ x: 0, y: 0, dx: 1, dy: 0, v: 17, ang: -35, id: 1 }); v.scale.set(1.6); }
  else if (w === 16) { v = createBoxView(fake('glass', { cx: 0, cy: 0, hw: 0.25, hh: 1.3, ang: 0 }), t0, w * 5); v.scale.set(1.3); }
  else if (w === 17) { v = createBoxView(fake('oneway', { cx: 0, cy: 0, hw: 2.2, hh: 0.25, ang: 0 }), t0, w * 5); v.scale.set(1.3); }
  else if (w === 18) { v = createBoxView(fake('paddle', { cx: 0, cy: 0, hw: 2, hh: 0.3, ang: 20 }), t0, w * 5); v.scale.set(1.25); }
  else if (w === 19) { v = createCircView(fake('bubble', { x: 0, y: 0, r: 0.6 }), t0); v.scale.set(1.9); }
  else {
    const W1 = { x: -1.8, y: -0.3, w: 3.6, h: 0.6 };
    const demo = {
      hole: { o: [{ t: 'hole', x: 0, y: 0, r: 2 }], s: 1.4 }, warp: { o: [{ t: 'warp', x: -1.5, y: 0, x2: 1.5, y2: 0, len: 2.5, a: 90 }], s: 1.25 },
      ice: { w: [{ ...W1, ic: 1 }] }, boost: { o: [{ t: 'ring', x: 0, y: 0, k: 1.6, a: -45 }], s: 1.8 }, laser: { w: [{ x: -0.15, y: -1.4, w: 0.3, h: 2.8, lz: 1 }], s: 1.2 },
      glue: { w: [{ ...W1, gu: 1 }] }, crumble: { w: [{ ...W1, cr: 1 }] }, white: { o: [{ t: 'white', x: 0, y: 0, r: 2 }], s: 1.4 },
      gz: { o: [{ t: 'gz', x: -1.8, y: -1.1, w: 3.6, h: 2.2, a: 0, m: 1 }] }, blink: { w: [{ x: -0.4, y: -1.3, w: 0.8, h: 2.6, bl: [1.2, 0.5, 0] }], s: 1.2 },
      slow: { o: [{ t: 'ring', x: 0, y: 0, k: 0.5 }], s: 1.8 }, flip: { o: [{ t: 'flip', x: 0, y: 0 }], s: 1.9 }, sponge: { w: [{ ...W1, sg: 1 }] },
      pend: { o: [{ t: 'pend', x: 0, y: -1.5, len: 2.2, amp: 35, per: 2 }], s: 1.1 }, arrow: { o: [{ t: 'arrow', x: 0, y: 0, a: -35 }], s: 1.9 },
      blinklaser: { w: [{ x: -0.15, y: -1.4, w: 0.3, h: 2.8, lz: 1, bl: [1.2, 0.5, 0] }], s: 1.2 }, hp: { w: [{ x: -1.2, y: -0.6, w: 2.4, h: 1.2, hp: 3 }], s: 1.3 },
      moon: { o: [{ t: 'gz', x: -1.8, y: -1.1, w: 3.6, h: 2.2, a: 90, m: 0.3 }] },
      paint: { w: [{ x: 0.9, y: -1.4, w: 0.7, h: 2.8, cg: 0 }], o: [{ t: 'paint', x: -1.2, y: 0, c: 0 }], s: 1.4 },
      vortex: { o: [{ t: 'vortex', x: 0, y: 0, r: 2, d: -1 }], s: 1.4 },
    };
    const d = demo[WORLD_ELEMENT[w]] || demo.hole;
    const ds = new Sim({ a: 45, f: 1, p: [-90, -90], h: [-80, -80], hb: 0, w: d.w || [], o: d.o || [] });
    const box = new PIXI.Container();
    for (const z of ds.zones) { const zv = createZoneView(z); zoneViews.push(zv); box.addChild(zv); }
    for (const wp of ds.warps) box.addChild(createWarpView(wp));
    for (const b of ds.boxes) box.addChild(createBoxView(b, t0, w * 5));
    for (const o of ds.circs) {
      if (o.kind === 'rim' || o.kind === 'blob') continue;
      const cv = createCircView(o, t0); if (!cv) continue;
      if (o.kind === 'pend') { cv.bob.position.set(32, o.len * C - 8); cv.rope.moveTo(0, 0).lineTo(32, o.len * C - 8).stroke({ color: 0x3b2110, width: 3 }); }
      box.addChild(cv);
    }
    box.scale.set(d.s || 1.3);
    v = box;
  }
  if (v) c.addChild(v);
  return c;
}

function showTutorial(w) {
  phase = 'tutorial';
  if (!save.seen.includes(w)) { save.seen.push(w); persist(); }
  const { c, dim } = card(630, 446);
  const head = txt(w === 0 ? t('holdTitle') : t('newEl', { e: elName(w) }), 36, 0x4a2410, { fontWeight: 'bold' });
  fitText(head, 560);
  head.position.set(0, -162);
  c.addChild(head);
  const ill = elementIllustration(w);
  ill.position.set(0, -24);
  c.addChild(ill);
  const desc = txt(w === 0 ? t('holdDesc') : elDesc(w), 24, 0x3b2110, { wordWrap: true, wordWrapWidth: 540, breakWords: true });
  desc.position.set(0, 108);
  fitText(desc, 560);
  c.addChild(desc);
  const tap = txt(t('tap') + (w === 0 ? '\n' + t('keysHint') : ''), 19, 0x7d4c26);
  tap.position.set(0, 180);
  fitText(tap, 560);
  c.addChild(tap);
  overlayClose = () => { phase = 'aim'; };
  dim.on('pointerdown', (e) => { e.stopPropagation(); closeOverlay(); });
  c.eventMode = 'static';
  c.on('pointerdown', (e) => { e.stopPropagation(); closeOverlay(); });
}

function showResult(stars, badges = []) {
  if (scene !== 'play') return;
  phase = 'card';
  void syncStars(save.stars);
  const last = cur === NLEVELS - 1;
  const { c } = card(590, badges.length > 0 ? 464 : 426);
  const headText = badges.length >= 2 ? t('perfectTitle') : t('nice');
  const head = txt(headText, 50, badges.length >= 2 ? 0xc93622 : 0x4a2410, { fontWeight: 'bold' });
  head.position.set(0, badges.length > 0 ? -168 : -146);
  c.addChild(head);

  const sg = new PIXI.Container();
  for (let k = 0; k < 3; k++) {
    const on = k < stars;
    const g = createPixelStar(k === 1 ? 42 : 32, on);
    g.position.set((k - 1) * 100, (badges.length > 0 ? -74 : -50) + (k === 1 ? -10 : 0));
    g.scale.set(0);
    sg.addChild(g);
    after(0.22 + k * 0.24, () => {
      if (g.destroyed) return;
      if (on) sfx('sfx.pop', 3 + k * 2);
      tween(0.4, q => { g.scale.set(easeBack(q)); });
    });
  }
  c.addChild(sg);

  if (badges.length > 0) {
    const gap = 10;
    const pillW = Math.min(156, Math.floor((510 - gap * (badges.length - 1)) / badges.length));
    const totalW = badges.length * pillW + (badges.length - 1) * gap;
    badges.forEach((bText, i) => {
      const px0 = -totalW / 2 + i * (pillW + gap) + pillW / 2;
      const pg = new PIXI.Graphics();
      drawWoodPanel(pg, px0 - pillW / 2, -16, pillW, 34, { px: 2, fill: 0xffcf56, fillInner: 0xffe082, rivets: false, shadow: false });
      const bt = txt(bText, 18, 0x3b2110, { fontWeight: 'bold' });
      fitText(bt, pillW - 14);
      bt.position.set(px0, 1);
      c.addChild(pg, bt);
    });
  }

  const sh = txt(`${t('shotsResult', { n: shots })} · ${t('starsGot', { n: Math.max(0, stars - 1) })}`, 24, 0x5c3416, { fontWeight: 'bold' });
  sh.position.set(0, badges.length > 0 ? 44 : 26);
  c.addChild(sh);

  const ranking = rankButton(240, 56, 24);
  ranking.position.set(0, badges.length > 0 ? 96 : 80);
  c.addChild(ranking);

  const bRe = woodButton(t('replay'), 156, 62, () => { closeOverlay(); startLevel(cur, true, false); }, 0xf7e1b5, 0x3b2110, 26);
  const bLv = woodButton(t('levels'), 156, 62, () => { closeOverlay(); showLevels(worldOf(cur)); }, 0xf7e1b5, 0x3b2110, 26);
  const bNx = woodButton(last ? t('levels') : t('next'), 176, 62, () => {
    closeOverlay();
    if (last) showAllClear(); else startLevel(cur + 1, true);
  }, 0xffcf56, 0x3b2110, 28);
  const btnY = badges.length > 0 ? 176 : 158;
  bRe.position.set(-182, btnY); bLv.position.set(0, btnY); bNx.position.set(182, btnY);
  c.addChild(bRe, bLv, bNx);
}

function showAllClear() {
  showLevels(WORLDS - 1);
  const { c, dim } = card(620, 360);
  const h1 = txt(t('clearTitle'), 40, 0xc93622, { fontWeight: 'bold' }); fitText(h1, 560); h1.position.set(0, -76); c.addChild(h1);
  const h2 = txt(t('clearDesc'), 26, 0x3b2110); fitText(h2, 560); h2.position.set(0, 6); c.addChild(h2);
  const tp = txt(t('tap'), 20, 0x7d4c26); tp.position.set(0, 118); c.addChild(tp);
  burst(W / 2, H / 2, 60, CONFETTI, 500, 500, 14);
  dim.on('pointerdown', () => closeOverlay());
  c.eventMode = 'static'; c.on('pointerdown', () => closeOverlay());
}

// ───────────────────────── Title Screen (Live Stardew Town Court + Junimo Demo) ─────────────────────────
function rankButton(w = 246, h = 76, size = 28) {
  return woodButton(t('ranking'), w, h, () => {
    openLeaderboard(save.stars, FONT, () => sfx('sfx.click'));
  }, 0xf7e1b5, 0x3b2110, size);
}
function firstUnbeaten() {
  for (let i = 0; i <= save.unlocked; i++) if (!save.stars[i]) return i;
  return Math.min(NLEVELS - 1, save.unlocked);
}
function safeTopInset() {
  try {
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch { return 0; }
}

let titleTick = null;
function setupTitleDemo(layer) {
  // Live town square court demo: Junimo shooting into wooden hoop with napping cat & cheering villagers!
  const FLOOR_Y = 596;
  const HX = 930, HY = 406, RX = RIM_HALF * C, RR = 5;
  const BR = BALL_R * C;
  const SX = 340, SY = FLOOR_Y - 80, ANG = (58 * Math.PI) / 180, GR = 1000;
  const dx0 = HX - SX, up0 = SY - HY;
  const V0 = Math.sqrt((GR * dx0 * dx0) / (2 * Math.cos(ANG) ** 2 * (dx0 * Math.tan(ANG) - up0)));

  const crowd = createVillagerCrowd({ p: [8, 16], h: [23, 11] }, 1);
  crowd.container.y = FLOOR_Y - 636;
  layer.addChild(crowd.container);

  // Wooden court floor strip & hoop pole (cleanly above bottom menu buttons)
  const fg = new PIXI.Graphics();
  fg.rect(0, FLOOR_Y, W, H - FLOOR_Y + 10).fill(0x9e6a3c);
  fg.rect(0, FLOOR_Y, W, 4).fill(0x2f1a0c);
  fg.rect(0, FLOOR_Y + 4, W, 12).fill(0x6ea844);
  fg.rect(HX - 14, HY + 60, 28, FLOOR_Y - (HY + 60)).fill(0x2f1a0c);
  fg.rect(HX - 10, HY + 62, 20, FLOOR_Y - (HY + 62)).fill(0x8c552b);
  // Oak backboard
  fg.rect(HX + RX + 4, HY - 76, 16, 98).fill(0x2f1a0c);
  fg.rect(HX + RX + 7, HY - 73, 10, 92).fill(0xd9a86c);
  layer.addChild(fg);

  const cat = createBackboardCat('tabby');
  cat.container.position.set(HX + RX + 12, HY - 76);
  layer.addChild(cat.container);

  const hv = createHoopViews({ f: 1, hb: 1 });
  hv.back.position.set(HX, HY);
  hv.front.position.set(HX, HY);
  layer.addChild(hv.back);

  const j = createJunimoView(0x6ed446);
  j.root.position.set(SX - 32, FLOOR_Y);
  layer.addChild(j.root);

  const ball = createBallSprite();
  layer.addChild(ball, hv.front);
  initNet(HX, HY);

  let st = 'charge', t0 = 0, acc0 = 0, bx = SX, by = SY, vx = 0, vy = 0, scored = false, fly = 0, prevY = SY;
  let fPow = 1, chargeDur = 0.55;
  const reset = () => {
    st = 'charge'; t0 = 0; bx = SX; by = SY; vx = vy = 0; scored = false; fly = 0; ball.alpha = 1;
    j.setMood('focus'); cat.setMode('nap');
    fPow = Math.random() < 0.72 ? 0.99 + Math.random() * 0.03 : 0.88 + Math.random() * 0.2;
    chargeDur = 0.4 + Math.random() * 0.35;
  };
  reset();

  const step = (h) => {
    vy += GR * h; bx += vx * h; by += vy * h;
    if (by > FLOOR_Y - BR) { by = FLOOR_Y - BR; if (vy > 0) vy = -vy * 0.5; vx *= 0.92; }
    for (const side of [-1, 1]) {
      const cx = HX + side * RX, cy = HY;
      const ddx = bx - cx, ddy = by - cy, d = Math.hypot(ddx, ddy), rr = RR + BR;
      if (d < rr && d > 1e-4) {
        const nx = ddx / d, ny = ddy / d;
        bx += nx * (rr - d); by += ny * (rr - d);
        const vn = vx * nx + vy * ny;
        if (vn < 0) { vx -= 1.55 * vn * nx; vy -= 1.55 * vn * ny; kickNet(cx, cy + 10, 4); }
      }
    }
    if (!scored && prevY < HY && by >= HY && Math.abs(bx - HX) < RX - RR && vy > 0) {
      scored = true;
      j.setMood('cheer');
      cat.setMode('cheer');
      crowd.cheer(1, false);
      kickNet(HX, HY + 20, 6);
      burst(HX, HY + 10, 18, CONFETTI, 260, 420, 10);
    }
    prevY = by;
  };

  titleTick = (dt) => {
    t0 += dt;
    crowd.tick(dt, time);
    cat.tick(dt, time);
    if (st === 'charge') {
      const q = Math.min(1, t0 / chargeDur);
      j.body.scale.set(1 + 0.14 * q, 1 - 0.18 * q);
      bx = SX - 3 * q; by = SY + 8 * q;
      if (t0 >= chargeDur) {
        const v = V0 * fPow;
        vx = Math.cos(ANG) * v; vy = -Math.sin(ANG) * v;
        bx = SX; by = SY; prevY = by;
        st = 'fly'; t0 = 0; fly = 0; j.setMood('happy'); cat.setMode('watch');
        j.body.scale.set(1);
      }
    } else if (st === 'fly') {
      fly += dt; acc0 += dt;
      while (acc0 >= 1 / 120) { acc0 -= 1 / 120; step(1 / 120); }
      ball.rotation += (vx / BR) * dt;
      if (fly > 3.2 || (scored && fly > 0.65 && by > HY + 70)) { st = 'fade'; t0 = 0; }
    } else {
      acc0 += dt;
      while (acc0 >= 1 / 120) { acc0 -= 1 / 120; step(1 / 120); }
      ball.alpha = Math.max(0, 1 - t0 / 0.35);
      if (t0 >= 0.85) reset();
    }
    ball.position.set(bx, by);
    netGravTarget = 1;
    stepNet(dt, HX, HY, st !== 'charge' ? [bx, by, BR + 3] : null);
    drawNet(hv.net, HX, HY);
  };
}

function showTitle() {
  clearScene();
  scene = 'title';
  th = THEMES[0];
  setBackdrop(THEMES[0], 'biome');
  const layer = new PIXI.Container();
  sceneLayer.addChild(layer);
  setupTitleDemo(layer);

  // Ornate Stardew oak-wood & parchment title plaque
  const sign = new PIXI.Container();
  sign.position.set(W / 2, isPortrait ? 196 : 156);
  const sg = new PIXI.Graphics();
  drawWoodPanel(sg, -310, -96, 620, 192, { px: 5, fill: 0xf7e1b5, fillInner: 0xfcf0d2, rivets: true });
  sign.addChild(sg);

  // Decorative stars flanking the title
  const stL = createPixelStar(22, true); stL.position.set(-258, -16);
  const stR = createPixelStar(22, true); stR.position.set(258, -16);
  sign.addChild(stL, stR);

  const title = txt(t('title'), 58, 0x4a2410, { fontWeight: 'bold', stroke: { color: 0xfff8e0, width: 6 } });
  fitText(title, 440);
  title.position.set(0, -24);
  const subBrand = txt(t('subtitleBrand'), 18, 0x9e5826, { fontWeight: 'bold', letterSpacing: 4 });
  subBrand.position.set(0, 26);
  const subT = txt(t('sub'), 22, 0x5c3416, { fontWeight: 'bold' });
  subT.position.set(0, 58);
  sign.addChild(title, subBrand, subT);
  layer.addChild(sign);

  if (!isPortrait) {
    const hasProgress = save.stars.some(s => s > 0);
    const startBtn = woodButton(hasProgress ? t('cont') : t('start'), 246, 74, () => startLevel(firstUnbeaten(), true), 0xffcf56, 0x3b2110, 36);
    startBtn.position.set(W / 2 - 274, H - 56);
    const lvBtn = woodButton(t('levels'), 232, 74, () => showLevels(worldOf(firstUnbeaten())), 0xf7e1b5, 0x3b2110, 32);
    lvBtn.position.set(W / 2, H - 56);
    const rank = rankButton(246, 74, 28);
    rank.position.set(W / 2 + 274, H - 56);
    layer.addChild(startBtn, lvBtn, rank);

    const lang = iconButton('lang', () => cycleLang(), 54);
    lang.position.set(W - 126, 48);
    const lname = txt(t('langName'), 16, 0xfff8e0, { fontWeight: 'bold', stroke: { color: 0x3b2110, width: 4 } });
    lname.position.set(W - 126, 86);
    const snd = iconButton(save.sound ? 'sound' : 'mute', () => { toggleSound(); showTitle(); }, 54);
    snd.position.set(W - 56, 48);
    hudLayer.addChild(lang, lname, snd);
  }
  drawPortraitChrome();
}

function cycleLang() {
  const i = LANGS.indexOf(getLang());
  const nl = LANGS[(i + 1) % LANGS.length];
  applyLang(nl);
  save.lang = nl; persist();
  refreshScene();
}
function refreshScene() {
  if (scene === 'title') showTitle();
  else if (scene === 'levels') showLevels(levelsWorld);
  else if (scene === 'play') buildHud();
}

// ───────────────────────── 8-Station Stardew Valley World Map (Level Select) ─────────────────────────
let levelsWorld = 0;
let mapTick = null;

function makeLevelMedallion(k, idx, r = 34) {
  const unlocked = isLevelUnlocked(idx);
  const st = save.stars[idx];
  const c = new PIXI.Container();
  const g = new PIXI.Graphics();
  g.circle(0, 3, r + 2).fill({ color: 0x241208, alpha: 0.35 });
  g.circle(0, 0, r + 2).fill(0x45210e);
  g.circle(0, 0, r - 2).fill(unlocked ? (st > 0 ? 0xffdf7d : 0xf7e1b5) : 0xa38b70);
  g.circle(0, 0, r - 6).stroke({ color: unlocked ? 0xc2813e : 0x6e5a47, width: 2 });
  c.addChild(g);

  if (unlocked) {
    const num = txt(String(k + 1), r * 0.92, 0x3b2110, { fontWeight: 'bold' });
    num.position.set(0, -2);
    c.addChild(num);
    for (let si = 0; si < 3; si++) {
      const sv = createPixelStar(r * 0.29, si < st);
      sv.position.set((si - 1) * (r * 0.62), r + 14);
      c.addChild(sv);
    }
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new PIXI.Circle(0, 4, r + 12);
    c.on('pointerdown', (e) => { e.stopPropagation(); c.scale.set(0.92); });
    c.on('pointerupoutside', () => { if (!c.destroyed) c.scale.set(1); });
    c.on('pointerup', (e) => { e.stopPropagation(); c.scale.set(1); sfx('sfx.click'); startLevel(idx, true); });
  } else {
    // Crisp pixel padlock
    const lk = new PIXI.Graphics();
    lk.rect(-10, -2, 20, 15).fill(0x45210e);
    lk.rect(-7, 1, 14, 9).fill(0x78624d);
    lk.rect(-6, -10, 12, 9).stroke({ color: 0x45210e, width: 3 });
    c.addChild(lk);
  }
  return c;
}

function showLevels(w) {
  clearScene();
  scene = 'levels';
  levelsWorld = w = Math.max(0, Math.min(WORLDS - 1, w));
  const curStation = stationOfWorld(w);
  th = THEMES[w];
  setBackdrop(th, 'map');

  // Outer wooden map frame only when procedural fallback is used (valley_map.webp has its own ornate vine frame)
  if (!getLoadedBackdrop('valley_map')) {
    const border = new PIXI.Graphics();
    border.rect(0, 0, W, 16).fill(0x45210e);
    border.rect(0, 4, W, 8).fill(0xa65d29);
    border.rect(0, H - 16, W, 16).fill(0x45210e);
    border.rect(0, H - 12, W, 8).fill(0xa65d29);
    border.rect(0, 0, 16, H).fill(0x45210e);
    border.rect(4, 0, 8, H).fill(0xa65d29);
    border.rect(W - 16, 0, 16, H).fill(0x45210e);
    border.rect(W - 12, 0, 8, H).fill(0xa65d29);
    hudLayer.addChild(border);
  }

  // Top header plaque + total stars
  const topPlaque = new PIXI.Graphics();
  drawWoodPanel(topPlaque, W / 2 - 220, 8, 440, 62, { px: 4, rivets: true });
  hudLayer.addChild(topPlaque);
  const mapHead = txt(t('mapTitle'), 30, 0x4a2410, { fontWeight: 'bold' });
  mapHead.position.set(W / 2, 39);
  hudLayer.addChild(mapHead);

  const starBox = new PIXI.Graphics();
  drawWoodPanel(starBox, W - 266, 12, 186, 52, { px: 3, fill: 0xffcf56, fillInner: 0xffe082, rivets: false });
  hudLayer.addChild(starBox);
  const stIcon = createPixelStar(13, true);
  stIcon.position.set(W - 242, 38);
  const stTxt = txt(`${totalStars(save.stars)} / 600`, 22, 0x3b2110, { fontWeight: 'bold' });
  stTxt.anchor.set(0, 0.5);
  stTxt.position.set(W - 222, 38);
  hudLayer.addChild(stIcon, stTxt);

  if (!isPortrait) {
    const home = iconButton('home', () => showTitle(), 52);
    home.position.set(54, 42);
    const snd = iconButton(save.sound ? 'sound' : 'mute', () => { toggleSound(); showLevels(w); }, 52);
    snd.position.set(W - 46, 42);
    hudLayer.addChild(home, snd);
  }

  // Interactive 8 Station Landmarks directly over the 8 label spots on valley_map.webp!
  let markerJunimo = null;
  let markerBaseY = 0;
  STATIONS.forEach((st) => {
    const unlocked = isStationUnlocked(st.index);
    const selected = st.index === curStation.index;
    const pin = new PIXI.Container();
    const px0 = st.mapX * 4;
    const py0 = st.mapY * 4;
    pin.position.set(px0, py0);

    const lbl = `${st.index + 1}. ${stationName(st.index)}`;
    const pw = Math.max(176, lbl.length * 14 + 44);
    const ph = unlocked ? 44 : 62;
    const bg = new PIXI.Graphics();
    drawWoodPanel(bg, -pw / 2, -ph / 2, pw, ph, {
      px: 3,
      fill: selected ? 0xffcf56 : unlocked ? 0xf7e1b5 : 0xc4b099,
      fillInner: selected ? 0xffe896 : unlocked ? 0xfcf0d2 : 0xb5a088,
      rivets: false,
    });
    pin.addChild(bg);
    const tx = txt(lbl, 16, 0x3b2110, { fontWeight: 'bold' });
    fitText(tx, pw - 16);
    tx.position.set(0, unlocked ? 0 : -10);
    pin.addChild(tx);

    if (!unlocked) {
      const need = txt(`🔒 ★${st.starGate}`, 13, 0x6b3518, { fontWeight: 'bold' });
      need.position.set(0, 13);
      pin.addChild(need);
    }

    pin.eventMode = 'static';
    pin.cursor = 'pointer';
    pin.hitArea = new PIXI.Rectangle(-pw / 2 - 4, -ph / 2 - 4, pw + 8, ph + 8);
    pin.on('pointerup', (e) => {
      e.stopPropagation();
      sfx('sfx.click');
      showLevels(st.startWorld);
    });
    sceneLayer.addChild(pin);

    if (selected) {
      const mj = createJunimoView(THEMES[w].junimo || 0x6ed446);
      mj.root.scale.set(0.85);
      mj.root.position.set(px0, py0 - ph / 2 - 4);
      sceneLayer.addChild(mj.root);
      markerJunimo = mj.root;
      markerBaseY = py0 - ph / 2 - 4;
    }
  });

  mapTick = () => {
    if (markerJunimo && !markerJunimo.destroyed) {
      markerJunimo.y = markerBaseY - Math.abs(Math.sin(time * 5.2)) * 10;
    }
  };

  // Top-center Station Sub-Plaque + Bottom-Center 5-Level Medallion Plaque (matches valley_map.webp cleanly!)
  if (!isPortrait) {
    const stUnlocked = isStationUnlocked(curStation.index);
    const worldUnlocked = isLevelUnlocked(w * 5);
    // Upper center sub-plaque (covers mockup's STATION 4 bar seamlessly)
    const subPlaque = new PIXI.Graphics();
    drawWoodPanel(subPlaque, W / 2 - 270, 68, 540, 56, { px: 3, rivets: false });
    hudLayer.addChild(subPlaque);
    const headStr = `${t('stageLabel', { n: curStation.index + 1 })} · ${stationName(curStation.index)} — ${worldUnlocked ? elName(w) : '？？？'}`;
    const subHead = txt(headStr, 21, 0x4a2410, { fontWeight: 'bold' });
    fitText(subHead, 504);
    subHead.position.set(W / 2, 96);
    hudLayer.addChild(subHead);

    // Bottom-center wooden medallion panel (covers mockup's bottom 1-5 box cleanly!)
    const medPanel = new PIXI.Graphics();
    drawWoodPanel(medPanel, W / 2 - 274, 546, 548, 162, { px: 4, rivets: true });
    hudLayer.addChild(medPanel);

    // 5 sub-world tabs across top of bottom panel
    for (let s = 0; s < 5; s++) {
      const ww = curStation.startWorld + s;
      const active = ww === w;
      const tab = woodButton(`${ww + 1}`, 58, 32, () => showLevels(ww), active ? 0xffcf56 : 0xf2d9a6, 0x3b2110, 16);
      tab.position.set(W / 2 + (s - 2) * 72, 578);
      hudLayer.addChild(tab);
    }

    // 5 level medallions for the active world
    for (let k = 0; k < 5; k++) {
      const m = makeLevelMedallion(k, w * 5 + k, 30);
      m.position.set(W / 2 + (k - 2) * 96, 642);
      hudLayer.addChild(m);
    }

    // Star-gate status hint + Leaderboard button on bottom-right corner
    if (!stUnlocked) {
      const hintBg = new PIXI.Graphics();
      drawWoodPanel(hintBg, W - 322, 580, 290, 44, { px: 2, fill: 0xffe6b3, rivets: false });
      const hint = txt(t('starGateHint', { n: curStation.starGate }), 14, 0x8c3b1e, { fontWeight: 'bold' });
      fitText(hint, 270);
      hint.position.set(W - 177, 602);
      hudLayer.addChild(hintBg, hint);
    } else if (curStation.starGate > 0 && totalStars(save.stars) >= curStation.starGate && curStation.startWorld * 5 > save.unlocked) {
      const okBg = new PIXI.Graphics();
      drawWoodPanel(okBg, W - 322, 580, 290, 44, { px: 2, fill: 0xdff7c6, rivets: false });
      const ok = txt(t('starGateReady'), 15, 0x2f7a24, { fontWeight: 'bold' });
      fitText(ok, 270);
      ok.position.set(W - 177, 602);
      hudLayer.addChild(okBg, ok);
    }
    const rank = rankButton(236, 56, 22);
    rank.position.set(W - 150, 662);
    hudLayer.addChild(rank);
  }
  drawPortraitChrome();
}

// ───────────────────────── Portrait-only Screen-Space Stardew Chrome ─────────────────────────
function drawPortraitChrome() {
  portraitChrome.removeChildren().forEach(c => c.destroy({ children: true }));
  portraitControls = null; portraitBottomHint = null; portraitHud = null;
  if (!isPortrait || scene === 'loading' || scene === 'boot') return;

  const ink = 0x3b2110;
  if (scene === 'title') {
    const iconY = 46 + safeTopInset();
    const lang = iconButton('lang', () => cycleLang(), 44);
    lang.position.set(viewW - 96, iconY);
    const snd = iconButton(save.sound ? 'sound' : 'mute', () => { toggleSound(); showTitle(); }, 44);
    snd.position.set(viewW - 40, iconY);
    portraitChrome.addChild(lang, snd);

    const hintY = Math.max(92, offY - 46);
    const hint = txt(t('portraitHint'), 20, 0xfff8e0, { fontWeight: 'bold', stroke: { color: ink, width: 4 } });
    fitText(hint, viewW - 40);
    hint.position.set(viewW / 2, hintY);
    portraitChrome.addChild(hint);

    const gapCss = offY, bottomTop = viewH - gapCss;
    const btnW = Math.min(viewW - 44, 330), primaryH = 58, subH = 50, gap = 12;
    const totalH = primaryH + gap + subH;
    const top = bottomTop + Math.max(16, (gapCss - totalH) / 2);
    const hasProgress = save.stars.some(s => s > 0);
    const start = woodButton(hasProgress ? t('cont') : t('start'), btnW, primaryH, () => startLevel(firstUnbeaten(), true), 0xffcf56, ink, 28);
    start.position.set(viewW / 2, top + primaryH / 2);
    const subW = (btnW - gap) / 2;
    const lvBtn = woodButton(t('levels'), subW, subH, () => showLevels(worldOf(firstUnbeaten())), 0xf7e1b5, ink, 18);
    lvBtn.position.set(viewW / 2 - (subW + gap) / 2, top + primaryH + gap + subH / 2);
    const rkBtn = woodButton(t('ranking'), subW, subH, () => openLeaderboard(save.stars, FONT, () => sfx('sfx.click')), 0xf7e1b5, ink, 18);
    rkBtn.position.set(viewW / 2 + (subW + gap) / 2, top + primaryH + gap + subH / 2);
    portraitChrome.addChild(start, lvBtn, rkBtn);
    return;
  }

  if (scene === 'levels') {
    const gapCss = offY, sat = safeTopInset();
    const iconY = sat + 34;
    const home = iconButton('home', () => showTitle(), 42);
    home.position.set(36, iconY);
    const snd = iconButton(save.sound ? 'sound' : 'mute', () => { toggleSound(); showLevels(levelsWorld); }, 42);
    snd.position.set(viewW - 36, iconY);
    portraitChrome.addChild(home, snd);

    const w = levelsWorld, st = stationOfWorld(w);
    const panelW = Math.min(viewW - 20, 380);
    const panelH = Math.max(142, Math.min(188, gapCss - sat - 68));
    const py = iconY + 28;
    const bg = new PIXI.Graphics();
    drawWoodPanel(bg, viewW / 2 - panelW / 2, py, panelW, panelH, { px: 3, rivets: false });
    portraitChrome.addChild(bg);

    const label = txt(`${stationName(st.index)} ${w + 1} · ${isLevelUnlocked(w * 5) ? elName(w) : '？？？'}`, 16, ink, { fontWeight: 'bold' });
    fitText(label, panelW - 88);
    label.position.set(viewW / 2, py + 24);
    portraitChrome.addChild(label);
    if (w > 0) {
      const l = iconButton('left', () => showLevels(w - 1), 32);
      l.position.set(viewW / 2 - panelW / 2 + 24, py + 24);
      portraitChrome.addChild(l);
    }
    if (w < WORLDS - 1) {
      const rgt = iconButton('right', () => showLevels(w + 1), 32);
      rgt.position.set(viewW / 2 + panelW / 2 - 24, py + 24);
      portraitChrome.addChild(rgt);
    }
    const r = Math.min(26, (panelW - 44) / 11);
    for (let k = 0; k < 5; k++) {
      const m = makeLevelMedallion(k, w * 5 + k, r);
      m.position.set(viewW / 2 + (k - 2) * (r * 2.35), py + 76);
      portraitChrome.addChild(m);
    }
    const rk = woodButton(t('ranking'), 180, 38, () => openLeaderboard(save.stars, FONT, () => sfx('sfx.click')), 0xffcf56, ink, 16);
    rk.position.set(viewW / 2, py + panelH - 24);
    portraitChrome.addChild(rk);
    return;
  }

  if (scene === 'play') {
    if (overlayLayer.children.length > 0) return;
    const gapCss = offY, sat = safeTopInset();
    const w = worldOf(cur), st = stationOfWorld(w);
    const panelW = Math.min(viewW - 20, 380);
    const panelH = Math.min(138, Math.max(106, gapCss - sat - 18));
    const py = sat + 10;
    const bg = new PIXI.Graphics();
    drawWoodPanel(bg, viewW / 2 - panelW / 2, py, panelW, panelH, { px: 3, rivets: false });
    portraitChrome.addChild(bg);

    const title = txt(t('world', { s: stationName(st.index), n: w + 1 }), 19, ink, { fontWeight: 'bold' });
    fitText(title, panelW - 28);
    title.position.set(viewW / 2, py + 22);
    portraitChrome.addChild(title);

    const stats = txt(t('portraitStats', { n: shots, k: Math.min(2, sim.starsGot || 0) }), 13, 0x6b3d1e, { fontWeight: 'bold' });
    stats.position.set(viewW / 2, py + 44);
    portraitChrome.addChild(stats);

    const controls = new PIXI.Container();
    const btnY = py + panelH - 30;
    const retryB = retryTextButton(90, 40, () => {
      if (phase === 'tutorial') return;
      stopChargeSfx();
      startLevel(cur, true, false);
    }, 16);
    retryB.position.set(viewW / 2 - 81, btnY);
    controls.addChild(retryB);
    restartBtn = retryB;
    restartBtnBaseY = btnY;

    const icons = [
      [save.sound ? 'sound' : 'mute', () => { toggleSound(); buildHud(); drawPortraitChrome(); }],
      ['grid', () => { stopChargeSfx(); showLevels(worldOf(cur)); }],
      ['home', () => { stopChargeSfx(); showTitle(); }],
    ];
    icons.forEach(([k, f], n) => {
      const b = iconButton(k, f, 40);
      b.position.set(viewW / 2 - 3 + n * 54, btnY);
      controls.addChild(b);
    });
    portraitChrome.addChild(controls);
    portraitControls = controls;
    portraitHud = { stats };
    updatePortraitHud();
  }
}

function updatePortraitHud() {
  if (!portraitHud) return;
  if (portraitHud.stats && !portraitHud.stats.destroyed) {
    portraitHud.stats.text = t('portraitStats', { n: shots, k: Math.min(2, sim.starsGot || 0) });
  }
}

// ───────────────────────── language / fonts ─────────────────────────
const fontJobs = new Map();
function applyLang(l) {
  setLang(l);
  document.title = `${t('title')} · Valley Hoops`;
  const fam = l === 'ja' ? 'OpenHuninn' : 'SmileySans';
  const url = l === 'ja' ? './assets/fonts/OpenHuninn.woff2' : './assets/fonts/SmileySans-Oblique.woff2';
  let job = fontJobs.get(fam);
  if (!job) {
    job = new Promise(resolve => {
      try {
        const f = new FontFace(fam, `url("${url}")`);
        f.load().then(loaded => { document.fonts.add(loaded); resolve(fam); }, () => resolve(fam));
      } catch { resolve(fam); }
    });
    fontJobs.set(fam, job);
  }
  return job.then(name => {
    FONT = `"${name}", "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif`;
    refreshScene();
  });
}

// ───────────────────────── main ticker ─────────────────────────
let boilClock = 0;
app.ticker.add((tk) => {
  const realDt = Math.min(0.05, tk.deltaMS / 1000);
  const dt = realDt * fx.update(realDt);
  time += dt;
  boilClock += dt;
  boilTick(Math.floor(boilClock * 8));
  currentAmbient?.tick(dt, time);

  for (let i = timers.length - 1; i >= 0; i--) {
    timers[i].t -= dt;
    if (timers[i].t <= 0) { const f = timers[i].f; timers.splice(i, 1); f(); }
  }
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    if (!tw) continue;
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.d);
    tw.f(k);
    if (k >= 1) { tweens.splice(tweens.indexOf(tw), 1); tw.done?.(); }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    p.vy += p.grav * dt;
    p.g.x += p.vx * dt; p.g.y += p.vy * dt; p.g.rotation += p.vr * dt;
    p.g.alpha = Math.max(0, 1 - p.life / p.max);
    if (p.life >= p.max) { p.g.destroy(); parts.splice(i, 1); }
  }
  if (scene === 'play' && !leaderboardOpen()) tickPlay(dt);
  if (scene === 'loading' && loadTick) loadTick(Math.min(dt, 1 / 30));
  if (scene === 'title' && titleTick) titleTick(Math.min(dt, 1 / 30));
  if (scene === 'levels' && mapTick) mapTick(Math.min(dt, 1 / 30));
  if (shake > 0.2) {
    root.position.set(offX + (Math.random() - 0.5) * shake * scaleS, offY + (Math.random() - 0.5) * shake * scaleS);
    shake *= Math.pow(0.02, dt);
  } else if (shake > 0) {
    shake = 0; root.position.set(offX, offY);
  }
});

// ───────────────────────── Stardew Loading Screen ─────────────────────────
let loadTick = null;
function showLoading() {
  clearScene();
  scene = 'loading';
  setBackdrop(THEMES[0], 'biome');
  const frame = new PIXI.Graphics();
  drawWoodPanel(frame, W / 2 - 310, 140, 620, 440, { px: 5, rivets: true });
  hudLayer.addChild(frame);

  const title = txt(t('title'), 54, 0x4a2410, { fontWeight: 'bold' });
  title.position.set(W / 2, 224);
  fitText(title, 540);

  const j = createJunimoView(0x6ed446);
  j.root.position.set(W / 2 - 44, 410);
  j.root.scale.set(1.7);
  const ball = createBallSprite();
  ball.scale.set(1.5);
  const shadow = new PIXI.Graphics();

  const BX = W / 2 - 220, BY = 456, BW2 = 440, BH2 = 30;
  const barFrame = new PIXI.Graphics();
  barFrame.rect(BX - 4, BY - 4, BW2 + 8, BH2 + 8).fill(0x45210e);
  barFrame.rect(BX, BY, BW2, BH2).fill(0x5c3416);
  const fillG = new PIXI.Graphics();
  const pct = txt('0%', 22, 0x4a2410, { fontWeight: 'bold' });
  pct.position.set(W / 2, BY + BH2 + 28);
  const cap = txt(t('loading'), 20, 0x7d4c26);
  cap.position.set(W / 2, BY + BH2 + 56);
  hudLayer.addChild(title, shadow, j.root, ball, barFrame, fillG, pct, cap);

  let target = 0, shown = 0, clock = 0;
  let resolveDone = null;
  const done = new Promise(res => { resolveDone = res; });
  loadTick = (dt) => {
    clock += dt;
    const per = 0.62, k = (clock % per) / per;
    const h = 4 * k * (1 - k);
    ball.position.set(W / 2 + 40, 396 - h * 76);
    ball.rotation += dt * 5;
    shadow.clear().ellipse(W / 2 + 40, 414, 18 - h * 7, 5).fill({ color: 0x3b2110, alpha: 0.25 });
    const sq = Math.max(0, 1 - h * 4);
    j.body.scale.set(1 + 0.08 * sq, 1 - 0.1 * sq);
    j.setMood(shown > 0.98 ? 'cheer' : 'happy');

    shown += (target - shown) * Math.min(1, dt * 8);
    if (target - shown < 0.004) shown = target;
    fillG.clear();
    const fw = Math.max(0, (BW2 - 8) * shown);
    if (fw > 1) {
      fillG.rect(BX + 4, BY + 4, fw, BH2 - 8).fill(0x6ed446);
      fillG.rect(BX + 4, BY + 4, fw, 6).fill(0xa3f279);
    }
    pct.text = Math.round(shown * 100) + '%';
    if (title.style.fontFamily !== FONT) for (const tx of [title, pct, cap]) tx.style.fontFamily = FONT;
    if (target >= 1 && shown >= 1 && resolveDone) { const f = resolveDone; resolveDone = null; f(); }
  };
  return { set: (p) => { target = Math.max(target, Math.min(1, p)); }, finished: () => done };
}

onLayoutChange = () => {
  if (scene === 'title') showTitle();
  else if (scene === 'levels') showLevels(levelsWorld);
  else if (scene === 'play') {
    buildHud();
    if (activeCard && !activeCard.c.destroyed) activeCard.layout();
    drawPortraitChrome();
  }
};

loadSave();
const pl = window.gp?.player;
setLang(save.lang || pickLang(navigator.language || pl?.user?.locale));
const loader = showLoading();
loadTick?.(0);
app.render();
window.__gpReady = true;
const bootTasks = [
  preloadStardewAssets(),
  applyLang(getLang()),
  initSound(),
  pl?.ready ? Promise.race([pl.ready.catch(() => {}), new Promise(r => setTimeout(r, 3000))]) : Promise.resolve(),
];
let bootDone = 0;
for (const p of bootTasks) p.then(() => { bootDone++; loader.set(bootDone / bootTasks.length); }, () => { bootDone++; loader.set(bootDone / bootTasks.length); });
const bootCap = setTimeout(() => loader.set(1), 10000);
await loader.finished();
clearTimeout(bootCap);
loadTick = null;
showTitle();
window.__gpPlayable = true;
if (pl?.ready) {
  pl.ready.then((r) => {
    if (!save.lang && !navigator.language && r?.user?.locale) {
      const l = pickLang(r.user.locale);
      if (l !== getLang()) { applyLang(l); refreshScene(); }
    }
  }).catch(() => {});
}

window.__game = {
  app, startLevel, showLevels, showTitle,
  get sim() { return sim; }, get phase() { return phase; }, get scene() { return scene; },
  get stars() { return [...save.stars]; }, get totalStars() { return totalStars(save.stars); },
  get rankingOpen() { return leaderboardOpen(); }, get power() { return power; },
  get shots() { return shots; }, get unlocked() { return save.unlocked; },
  get net() { return netN.map(n => ({ x: n.x, y: n.y })); },
  get boilFrame() { return Math.floor(boilClock * 8); },
  beginCharge, release, setPower: (p) => { power = p; },
};
