// Layered 16-bit Stardew Valley pixel-art backgrounds (8 stations × 5 moods),
// animated villagers, backboard cat, Junimo cheer friends, and the 8-station Valley World Map.
import * as PIXI from 'pixi.js';
import { STATIONS, mulberry, hexCss, makePixelCanvas, canvasToNearestTexture } from './doodle.js';

const BW = 320, BH = 180; // fallback procedural base resolution (scaled 4× -> 1280×720)
const SCALE = 4;

const ASSET_NAMES = ['square', 'river', 'beach', 'farm', 'woods', 'mines', 'wizard', 'summit', 'valley_map'];
const loadedArt = new Map();

export async function preloadStardewAssets() {
  await Promise.all(ASSET_NAMES.map(async (name) => {
    if (loadedArt.has(name)) return;
    try {
      const tex = await PIXI.Assets.load(`./assets/stardew/${name}.webp?v=4`);
      if (tex?.source) tex.source.scaleMode = 'nearest';
      loadedArt.set(name, tex);
    } catch { /* fallback to procedural if offline/missing */ }
  }));
}

export function getLoadedBackdrop(name) {
  return loadedArt.get(name) || null;
}

// Cache fallback procedural backdrop textures
const bgCache = new Map();

function fill(ctx, col) { ctx.fillStyle = typeof col === 'number' ? hexCss(col) : col; }
function px(ctx, x, y, w, h, col) {
  if (col !== undefined) fill(ctx, col);
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawDitherBand(ctx, y0, y1, colA, colB, w = BW) {
  const h = Math.max(1, y1 - y0);
  px(ctx, 0, y0, w, h, colA);
  fill(ctx, colB);
  // Crisp 16-bit horizontal Bayer dithering on the bottom 6 rows of each band
  const dH = Math.min(6, h);
  for (let dy = 0; dy < dH; dy++) {
    const y = y1 - dH + dy;
    const step = dy < 2 ? 4 : dy < 4 ? 2 : 2;
    const shift = dy % 2;
    for (let x = shift; x < w; x += step) {
      if (dy < 2 && ((x + dy) % 4 !== 0)) continue;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawSky(ctx, th, r) {
  drawDitherBand(ctx, 0, 48, th.skyTop, th.skyMid);
  drawDitherBand(ctx, 48, 102, th.skyMid, th.skyBot);
  px(ctx, 0, 102, BW, BH - 102, th.skyBot);

  // Sun or Moon
  const sx = th.station === 'farm' ? 242 : th.station === 'beach' ? 228 : 254;
  const sy = th.night ? 28 : 32;
  if (th.night) {
    // Twinkling star field
    for (let i = 0; i < 42; i++) {
      const x = Math.floor(r() * BW), y = Math.floor(r() * 88);
      const big = i % 7 === 0;
      px(ctx, x, y, 1, 1, i % 3 ? 0xfff8d6 : 0xc7e6ff);
      if (big) {
        px(ctx, x - 1, y, 3, 1, 'rgba(255,248,214,0.45)');
        px(ctx, x, y - 1, 1, 3, 'rgba(255,248,214,0.45)');
      }
    }
    // Crescent or full pixel moon
    px(ctx, sx - 6, sy - 6, 12, 12, 'rgba(255,245,190,0.2)');
    px(ctx, sx - 4, sy - 4, 8, 8, th.sunCol);
    px(ctx, sx - 3, sy - 5, 6, 10, th.sunCol);
    px(ctx, sx - 5, sy - 3, 10, 6, th.sunCol);
    px(ctx, sx - 1, sy - 3, 4, 4, th.skyTop);
  } else {
    px(ctx, sx - 9, sy - 9, 18, 18, 'rgba(255,244,175,0.22)');
    px(ctx, sx - 6, sy - 6, 12, 12, 'rgba(255,244,175,0.38)');
    px(ctx, sx - 4, sy - 4, 8, 8, th.sunCol);
    px(ctx, sx - 3, sy - 5, 6, 10, th.sunCol);
    px(ctx, sx - 5, sy - 3, 10, 6, th.sunCol);
  }

  // Aurora ribbons for Summit night
  if (th.kind === 'sum_aurora' || th.kind === 'sum_starry') {
    for (let x = 0; x < BW; x += 2) {
      const yy = 24 + Math.round(Math.sin(x * 0.045) * 9 + Math.cos(x * 0.02) * 5);
      px(ctx, x, yy, 2, 12, th.kind === 'sum_aurora' ? 'rgba(92,245,198,0.22)' : 'rgba(138,162,255,0.16)');
      px(ctx, x, yy + 3, 2, 5, th.kind === 'sum_aurora' ? 'rgba(155,255,212,0.28)' : 'rgba(214,176,255,0.18)');
    }
  }
}

function drawMountains(ctx, th, baseY = 128, snow = false) {
  // Far mountain ridge
  for (let x = 0; x < BW; x++) {
    const h = Math.round(28 + Math.sin(x * 0.022 + 0.6) * 14 + Math.sin(x * 0.055) * 7 + Math.cos(x * 0.011) * 9);
    const top = baseY - h;
    px(ctx, x, top, 1, BH - top, th.mtFar);
    if (snow && h > 36) {
      px(ctx, x, top, 1, Math.min(8, h - 35), th.night ? 0xcbd9eb : 0xf4f8fc);
    }
  }
  // Near rolling hills
  for (let x = 0; x < BW; x++) {
    const h = Math.round(16 + Math.sin(x * 0.032 + 2.1) * 8 + Math.cos(x * 0.07) * 3);
    const top = baseY + 6 - h;
    px(ctx, x, top, 1, BH - top, th.mtNear);
    // Sunlit ridge pixel
    px(ctx, x, top, 1, 1, 'rgba(255,255,220,0.14)');
  }
}

function drawOakTree(ctx, cx, gy, scale = 1, autumn = false, night = false) {
  const s = scale;
  const trunk = night ? 0x3b281c : 0x6b4426;
  const trunkHi = night ? 0x4f3625 : 0x8a5b36;
  const cDark = autumn ? (night ? 0x6b2f18 : 0xa3431c) : (night ? 0x1c4028 : 0x2f6b2e);
  const cMid  = autumn ? (night ? 0x99481f : 0xd66b24) : (night ? 0x2c5c36 : 0x4c9438);
  const cHi   = autumn ? (night ? 0xc26e2d : 0xf2a638) : (night ? 0x437d47 : 0x7bc24a);
  const tw = Math.max(3, Math.round(5 * s)), th = Math.round(14 * s);
  px(ctx, cx - tw / 2, gy - th, tw, th, trunk);
  px(ctx, cx - tw / 2 + 1, gy - th, Math.max(1, tw - 3), th, trunkHi);

  const cr = Math.round(11 * s);
  const cy = gy - th - Math.round(5 * s);
  // Layered pixel foliage clusters
  px(ctx, cx - cr, cy - cr * 0.5, cr * 2, cr * 1.3, cDark);
  px(ctx, cx - cr * 0.8, cy - cr, cr * 1.6, cr * 1.6, cDark);
  px(ctx, cx - cr + 1, cy - cr * 0.6, cr * 2 - 2, cr * 1.1, cMid);
  px(ctx, cx - cr * 0.7, cy - cr + 1, cr * 1.4, cr * 1.2, cMid);
  px(ctx, cx - cr * 0.6, cy - cr + 1, cr * 1.0, cr * 0.55, cHi);
  px(ctx, cx - cr * 0.2, cy - cr * 0.4, cr * 0.6, cr * 0.35, cHi);
}

function drawPineTree(ctx, cx, gy, h = 28, night = false) {
  const trunk = night ? 0x302018 : 0x5c3a21;
  const cDark = night ? 0x16332c : 0x235238;
  const cMid  = night ? 0x214a3e : 0x34754a;
  const cHi   = night ? 0x336954 : 0x529c5c;
  px(ctx, cx - 2, gy - 6, 4, 6, trunk);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const ty = gy - 6 - i * Math.round((h - 8) / tiers);
    const hw = Math.round((tiers - i + 1) * 3.1);
    const th = Math.round(h / tiers) + 2;
    for (let row = 0; row < th; row++) {
      const rw = Math.max(1, Math.round(hw * (1 - row / th)));
      px(ctx, cx - rw, ty - row, rw * 2, 1, cDark);
      if (rw > 2) px(ctx, cx - rw + 1, ty - row, rw * 2 - 2, 1, cMid);
      if (rw > 3 && row > 1) px(ctx, cx - rw + 2, ty - row, Math.max(1, rw - 2), 1, cHi);
    }
  }
}

function drawCottage(ctx, x, gy, w, h, roofCol, wallCol, night = false) {
  const dark = 0x382012;
  const roofDark = roofCol - 0x181818;
  // Wall body with timber planks
  px(ctx, x, gy - h, w, h, dark);
  px(ctx, x + 1, gy - h + 1, w - 2, h - 1, wallCol);
  for (let yy = gy - h + 4; yy < gy - 1; yy += 4) {
    px(ctx, x + 1, yy, w - 2, 1, 'rgba(56,32,18,0.22)');
  }
  // Chimney
  px(ctx, x + w - 9, gy - h - 14, 6, 12, 0x5c4338);
  px(ctx, x + w - 8, gy - h - 13, 4, 10, 0x856657);
  // Gabled pixel shingled roof
  const rh = 13;
  for (let row = 0; row < rh; row++) {
    const inset = Math.round((row / rh) * (w * 0.42));
    const rx = x - 3 + inset;
    const rw = w + 6 - inset * 2;
    px(ctx, rx, gy - h - row, rw, 1, row === 0 || row === rh - 1 ? dark : (row % 2 ? roofCol : roofDark));
    if (rw > 4 && row > 1 && row < rh - 1) {
      px(ctx, rx + 2, gy - h - row, Math.max(1, rw - 6), 1, 'rgba(255,235,200,0.12)');
    }
  }
  // Wooden door
  const dx = x + Math.round(w * 0.42);
  px(ctx, dx, gy - 12, 8, 12, dark);
  px(ctx, dx + 1, gy - 11, 6, 11, 0x8c552b);
  px(ctx, dx + 5, gy - 6, 1, 1, 0xffd166);
  // Windows (glowing warm yellow at dusk/night!)
  const winFill = night ? 0xffdf73 : 0x7ec2db;
  const winGlow = night ? 'rgba(255,215,100,0.22)' : null;
  for (const wx of [x + 5, x + w - 13]) {
    if (Math.abs(wx - dx) < 9) continue;
    if (winGlow) px(ctx, wx - 2, gy - h + 4, 11, 11, winGlow);
    px(ctx, wx, gy - h + 6, 7, 7, dark);
    px(ctx, wx + 1, gy - h + 7, 5, 5, winFill);
    px(ctx, wx + 3, gy - h + 7, 1, 5, dark);
    px(ctx, wx + 1, gy - h + 9, 5, 1, dark);
    // Tiny flower box
    px(ctx, wx - 1, gy - h + 13, 9, 2, 0x6e4223);
    px(ctx, wx, gy - h + 12, 2, 1, 0xe85858);
    px(ctx, wx + 4, gy - h + 12, 2, 1, 0xffd166);
  }
}

function drawLamp(ctx, x, gy, lit = false) {
  px(ctx, x - 2, gy - 2, 5, 2, 0x2e353d);
  px(ctx, x, gy - 22, 1, 20, 0x3b444f);
  px(ctx, x - 2, gy - 24, 5, 2, 0x2e353d);
  px(ctx, x - 2, gy - 28, 5, 4, 0x2e353d);
  px(ctx, x - 1, gy - 27, 3, 3, lit ? 0xfff08a : 0xd6e8f0);
  px(ctx, x - 1, gy - 29, 3, 1, 0x2e353d);
  if (lit) {
    px(ctx, x - 7, gy - 32, 15, 13, 'rgba(255,228,110,0.16)');
    px(ctx, x - 4, gy - 29, 9, 8, 'rgba(255,235,140,0.28)');
  }
}

function drawPicketFence(ctx, x0, x1, gy, col = 0xefe3cb, postCol = 0xc9b392) {
  px(ctx, x0, gy - 8, x1 - x0, 2, postCol);
  px(ctx, x0, gy - 4, x1 - x0, 2, postCol);
  for (let x = x0; x < x1; x += 5) {
    px(ctx, x, gy - 11, 3, 11, 0x523924);
    px(ctx, x, gy - 10, 2, 10, col);
  }
}

function drawSplitFence(ctx, x0, x1, gy, night = false) {
  const c1 = night ? 0x5c3d24 : 0x8f5b32;
  const c2 = night ? 0x382314 : 0x523117;
  px(ctx, x0, gy - 9, x1 - x0, 2, c2);
  px(ctx, x0, gy - 9, x1 - x0, 1, c1);
  px(ctx, x0, gy - 5, x1 - x0, 2, c2);
  px(ctx, x0, gy - 5, x1 - x0, 1, c1);
  for (let x = x0; x < x1; x += 14) {
    px(ctx, x, gy - 12, 3, 12, c2);
    px(ctx, x + 1, gy - 11, 1, 11, c1);
  }
}

function drawBunting(ctx, x0, y0, x1, y1) {
  const cols = [0xe8534a, 0xffcf48, 0x4fb5e6, 0x6ed446, 0xe875b4];
  const steps = Math.max(6, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 7));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const sag = Math.sin(t * Math.PI) * 7;
    const y = Math.round(y0 + (y1 - y0) * t + sag);
    px(ctx, x, y, 2, 1, 0x593922);
    if (i > 0 && i < steps) {
      px(ctx, x - 1, y + 1, 3, 2, cols[i % cols.length]);
      px(ctx, x, y + 3, 1, 1, cols[i % cols.length]);
    }
  }
}

function drawGroundStrip(ctx, th, gy = 152) {
  // Grass / shore / stone trim above the physics floor line (y = 16 cells -> 160 px in 320×180 space)
  px(ctx, 0, gy, BW, 160 - gy, th.groundTop);
  px(ctx, 0, gy, BW, 2, 'rgba(255,255,220,0.22)');
  // Pixel grass tufts / pebbles
  const r = mulberry(th.sub * 71 + 19);
  for (let i = 0; i < 45; i++) {
    const gx = Math.floor(r() * BW), gyy = gy + 1 + Math.floor(r() * 6);
    px(ctx, gx, gyy, 2, 1, i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,210,0.2)');
  }
  // Base earth below floor line (y=160..180)
  px(ctx, 0, 160, BW, BH - 160, th.groundSoil);
}

function drawStationLandmarks(ctx, th, r, prosperity) {
  const gy = 150;
  const st = th.station;
  const lit = th.night || th.sub >= 3;

  if (st === 'square') {
    drawMountains(ctx, th, 126, false);
    drawGroundStrip(ctx, th, 142);
    // Cobblestone plaza court floor accent
    px(ctx, 26, 149, 268, 11, th.night ? 0x6b6a75 : 0xb3a898);
    for (let x = 28; x < 292; x += 8) {
      px(ctx, x, 150, 6, 3, th.night ? 0x7c7a87 : 0xc7bdb0);
      px(ctx, x + 3, 155, 6, 3, th.night ? 0x5c5b66 : 0x9e9384);
    }
    // Trees behind cottages
    drawPineTree(ctx, 24, 144, 34, th.night);
    drawOakTree(ctx, 8, 146, 1.15, false, th.night);
    drawPineTree(ctx, 198, 143, 30, th.night);
    drawOakTree(ctx, 306, 146, 1.2, false, th.night);
    drawOakTree(ctx, 134, 142, 0.9, false, th.night);
    // White picket fence
    drawPicketFence(ctx, 0, 320, 146, th.night ? 0xa3a3b5 : 0xf5ebd6, th.night ? 0x747487 : 0xc9b597);
    // Pelican-Town style pixel cottages
    drawCottage(ctx, 42, 144, 56, 32, th.night ? 0x733a2c : 0xb85235, th.night ? 0x856649 : 0xd4a46a, lit);
    drawCottage(ctx, 214, 144, 54, 30, th.night ? 0x6e372b : 0xc25b38, th.night ? 0x8a6a4c : 0xd9ad73, lit);
    // Small stone square fountain in center background
    px(ctx, 150, 140, 22, 6, 0x5c646e);
    px(ctx, 151, 141, 20, 4, 0x8b96a3);
    px(ctx, 153, 141, 16, 2, 0x58b8e6);
    px(ctx, 159, 132, 4, 10, 0x78828f);
    px(ctx, 157, 131, 8, 2, 0x9aa6b5);
    px(ctx, 160, 126, 2, 6, 0x8be0ff);
    // Street lamps
    drawLamp(ctx, 118, 146, lit);
    drawLamp(ctx, 184, 146, lit);
    // Star prosperity unlocks cozy bunting & flower beds!
    if (prosperity >= 1) drawBunting(ctx, 96, 118, 216, 120);
    if (prosperity >= 2) {
      for (const fx of [102, 108, 196, 204, 274]) {
        px(ctx, fx, 145, 3, 2, 0x4ca644);
        px(ctx, fx + 1, 144, 1, 1, fx % 2 ? 0xff6b81 : 0xffd166);
      }
    }
  } else if (st === 'river') {
    drawMountains(ctx, th, 122, false);
    // Back grass bank
    px(ctx, 0, 126, BW, 14, th.night ? 0x2e5938 : 0x569445);
    // Riverside cottage & weeping willows
    drawCottage(ctx, 216, 130, 46, 24, 0x9e4c36, 0xcfa36d, lit);
    drawOakTree(ctx, 36, 130, 1.05, false, th.night);
    drawOakTree(ctx, 142, 130, 0.95, false, th.night);
    drawPineTree(ctx, 286, 130, 28, th.night);
    // Weeping willow hanging fronds
    const wc = th.night ? 0x2c6342 : 0x5aa852;
    for (let wx = 26; wx <= 46; wx += 4) px(ctx, wx, 114, 1, 13 + (wx % 3), wc);
    for (let wx = 133; wx <= 151; wx += 4) px(ctx, wx, 115, 1, 12 + (wx % 2), wc);
    // Shimmering blue river band
    px(ctx, 0, 132, BW, 16, th.night ? 0x1d476b : 0x3b99cf);
    px(ctx, 0, 134, BW, 11, th.night ? 0x255a85 : 0x52b0e0);
    for (let x = 8; x < BW; x += 22) {
      px(ctx, x, 137 + (x % 3) * 2, 8, 1, th.night ? 0x6fb2d9 : 0xb8ecff);
    }
    // Arched pixel wooden footbridge on left-center
    for (let i = 0; i < 54; i++) {
      const bx = 54 + i;
      const arch = Math.round(Math.sin((i / 53) * Math.PI) * 8);
      px(ctx, bx, 136 - arch, 1, 4, 0x8f5932);
      px(ctx, bx, 131 - arch, 1, 2, 0xb87b48);
      if (i % 9 === 0) px(ctx, bx, 131 - arch, 2, 9, 0x543118);
    }
    drawGroundStrip(ctx, th, 147);
    drawSplitFence(ctx, 0, 320, 150, th.night);
    drawLamp(ctx, 112, 133, lit);
    drawLamp(ctx, 198, 133, lit);
    if (prosperity >= 1) drawBunting(ctx, 112, 108, 198, 108);
  } else if (st === 'beach') {
    // Distant island horizon + sparkling ocean
    drawMountains(ctx, th, 108, false);
    px(ctx, 0, 108, BW, 30, th.night ? 0x163c5e : 0x2689bf);
    px(ctx, 0, 120, BW, 16, th.night ? 0x1e5078 : 0x3ba8d9);
    // Ocean sparkles & wave foam
    for (let x = 6; x < BW; x += 18) {
      px(ctx, x, 115 + (x % 5), 6, 1, th.night ? 0x70b8db : 0xc2f2ff);
      px(ctx, x + 5, 134, 10, 2, th.night ? 0x6ea6c7 : 0xeafaff);
    }
    // Rocky headland & classic red-white pixel lighthouse on right-back
    px(ctx, 250, 114, 58, 24, th.night ? 0x3a4859 : 0x737b80);
    px(ctx, 272, 74, 12, 42, 0x38241c);
    for (let y = 76; y < 114; y += 6) {
      px(ctx, 273, y, 10, 3, 0xf7f2e6);
      px(ctx, 273, y + 3, 10, 3, 0xd94338);
    }
    px(ctx, 270, 68, 16, 6, 0x38241c);
    px(ctx, 273, 69, 10, 5, lit ? 0xfff08a : 0x99d9f0);
    px(ctx, 271, 64, 14, 4, 0xd94338);
    if (lit) px(ctx, 210, 65, 62, 11, 'rgba(255,240,140,0.16)');
    // Wooden pier on left
    px(ctx, 10, 130, 86, 4, 0x8f5b32);
    px(ctx, 10, 130, 86, 1, 0xbd854e);
    for (let x = 16; x <= 90; x += 14) px(ctx, x, 134, 3, 10, 0x5c391f);
    // Sandy beach ground
    drawGroundStrip(ctx, th, 138);
    // Coastal palm / pine
    drawPineTree(ctx, 22, 142, 26, th.night);
    drawPineTree(ctx, 304, 142, 28, th.night);
    // Tiny pixel starfish & shells
    px(ctx, 124, 148, 3, 3, 0xe86b58);
    px(ctx, 206, 151, 3, 2, 0xfff2d6);
    if (prosperity >= 1) drawBunting(ctx, 16, 122, 92, 122);
  } else if (st === 'farm') {
    drawMountains(ctx, th, 124, false);
    // Golden wheat hills
    px(ctx, 0, 126, BW, 20, th.night ? 0x6b5c2b : 0xdcb349);
    for (let x = 0; x < BW; x += 3) {
      px(ctx, x, 127 + (x % 4), 1, 6, th.night ? 0x8a793b : 0xf2cf66);
    }
    // Brick silo
    px(ctx, 94, 82, 20, 62, 0x451f14);
    px(ctx, 95, 84, 18, 60, th.night ? 0x7a3e2e : 0xb5573c);
    for (let y = 88; y < 142; y += 5) px(ctx, 95, y, 18, 1, 'rgba(69,31,20,0.28)');
    px(ctx, 93, 76, 22, 8, 0x4f5a66);
    px(ctx, 95, 74, 18, 4, 0x738291);
    // Iconic Stardew Red Barn
    const bx = 26, by = 144, bw = 68, bh = 38;
    px(ctx, bx, by - bh, bw, bh, 0x471710);
    px(ctx, bx + 2, by - bh + 2, bw - 4, bh - 2, th.night ? 0x7a2a20 : 0xb83b2a);
    // Gambrel barn roof
    for (let row = 0; row < 16; row++) {
      const inset = row < 8 ? Math.round(row * 1.1) : 9 + Math.round((row - 8) * 2.8);
      px(ctx, bx - 3 + inset, by - bh - row, bw + 6 - inset * 2, 1, row === 0 || row === 15 ? 0x3b1f14 : (row % 2 ? 0x5c4236 : 0x755748));
    }
    // White X barn doors & hayloft
    px(ctx, bx + 22, by - 20, 24, 20, 0xebd9be);
    px(ctx, bx + 24, by - 18, 20, 18, th.night ? 0x6b241b : 0xa33223);
    px(ctx, bx + 33, by - 20, 2, 20, 0xebd9be);
    for (let i = 0; i < 16; i++) {
      px(ctx, bx + 24 + i, by - 18 + i, 2, 1, 0xebd9be);
      px(ctx, bx + 42 - i, by - 18 + i, 2, 1, 0xebd9be);
    }
    // Hayloft window
    px(ctx, bx + 28, by - 34, 12, 10, 0x3b1f14);
    px(ctx, bx + 30, by - 32, 8, 8, 0xdcb349);
    // Background wooden windmill tower (right)
    px(ctx, 232, 102, 14, 42, 0x543118);
    px(ctx, 234, 104, 10, 40, 0x9e6a3c);
    px(ctx, 230, 96, 18, 7, 0x5c3921);
    // Autumn/farm oak trees
    drawOakTree(ctx, 10, 146, 1.15, th.sub >= 2, th.night);
    drawOakTree(ctx, 294, 146, 1.25, th.sub >= 2, th.night);
    drawGroundStrip(ctx, th, 144);
    drawSplitFence(ctx, 0, 320, 148, th.night);
    // Cozy hay bales along fence
    for (const hx of [136, 148, 266]) {
      px(ctx, hx, 141, 10, 7, 0x7a521f);
      px(ctx, hx + 1, 142, 8, 5, 0xe8be54);
      px(ctx, hx + 3, 142, 1, 5, 0x8f5920);
      px(ctx, hx + 6, 142, 1, 5, 0x8f5920);
    }
    if (prosperity >= 1) drawBunting(ctx, 94, 108, 232, 112);
  } else if (st === 'woods') {
    drawMountains(ctx, th, 120, false);
    // Deep forest back wall of ancient pines
    for (let x = 12; x < BW; x += 26) {
      drawPineTree(ctx, x, 142, 42 + (x % 15), true);
    }
    // Diagonal sunbeams in daytime
    if (!th.night) {
      for (const sx of [58, 146, 236]) {
        for (let y = 0; y < 145; y += 2) {
          px(ctx, sx + Math.round(y * 0.25), y, 14, 2, 'rgba(245,255,190,0.08)');
        }
      }
    }
    // Ancient mossy Junimo stone shrine in center-back
    px(ctx, 148, 118, 24, 28, 0x394a42);
    px(ctx, 150, 120, 20, 24, 0x62786c);
    px(ctx, 154, 124, 12, 12, 0x7a9485);
    px(ctx, 157, 128, 2, 2, 0x22332a);
    px(ctx, 162, 128, 2, 2, 0x22332a);
    px(ctx, 152, 116, 16, 4, 0x4ca64e); // moss cap
    // Foreground oaks & ferns
    drawOakTree(ctx, 20, 148, 1.3, false, true);
    drawOakTree(ctx, 298, 148, 1.3, false, true);
    drawGroundStrip(ctx, th, 144);
    // Glowing forest mushrooms
    for (const mx of [78, 86, 224, 248]) {
      px(ctx, mx, 146, 2, 3, 0xebd9be);
      px(ctx, mx - 1, 144, 4, 2, mx % 4 === 0 ? 0xe8534a : 0x5ce8c6);
    }
  } else if (st === 'mines') {
    // Underground cavern silhouette & jagged ceiling stalactites
    px(ctx, 0, 0, BW, BH, th.skyTop);
    for (let x = 0; x < BW; x += 6) {
      const stal = 10 + ((x * 17) % 18);
      px(ctx, x, 0, 6, stal, th.mtNear);
      px(ctx, x + 1, stal, 4, 4, th.mtFar);
    }
    // Mid cavern rock archways
    for (let x = 0; x < BW; x++) {
      const h = 44 + Math.round(Math.sin(x * 0.04) * 12);
      px(ctx, x, 146 - h, 1, h, th.mtFar);
    }
    // Sturdy wooden mine support frames
    for (const mx of [44, 156, 268]) {
      px(ctx, mx, 26, 7, 124, 0x3b2214);
      px(ctx, mx + 1, 26, 5, 124, 0x6e4326);
      px(ctx, mx - 16, 26, 40, 6, 0x3b2214);
      px(ctx, mx - 15, 27, 38, 4, 0x7d4e2d);
      // Warm hanging mine lantern
      px(ctx, mx + 3, 32, 1, 8, 0x262626);
      px(ctx, mx + 1, 40, 5, 6, 0xffd166);
      px(ctx, mx - 8, 34, 23, 18, 'rgba(255,200,90,0.14)');
    }
    // Glowing crystal clusters (color matches mine sub-mood!)
    const cryCol = th.hatch;
    for (const [cx, cy] of [[86, 144], [116, 146], [204, 144], [228, 146]]) {
      px(ctx, cx, cy - 8, 3, 8, cryCol);
      px(ctx, cx + 3, cy - 5, 3, 5, th.hatch2);
      px(ctx, cx - 2, cy - 4, 2, 4, cryCol);
      px(ctx, cx - 5, cy - 12, 14, 12, 'rgba(255,255,255,0.08)');
    }
    drawGroundStrip(ctx, th, 146);
    // Background minecart rails
    px(ctx, 0, 148, BW, 2, 0x7a8594);
    for (let x = 4; x < BW; x += 10) px(ctx, x, 149, 4, 2, 0x523118);
  } else if (st === 'wizard') {
    drawMountains(ctx, th, 126, false);
    // Tall purple stone tower pillars & arches framing the terrace
    for (const tx of [12, 286]) {
      px(ctx, tx, 18, 22, 134, 0x241a38);
      px(ctx, tx + 2, 20, 18, 130, 0x4b3b6e);
      for (let y = 24; y < 146; y += 8) px(ctx, tx + 2, y, 18, 1, 'rgba(20,12,36,0.35)');
      // Conical spire cap
      for (let row = 0; row < 16; row++) {
        px(ctx, tx - 2 + row * 0.7, 18 - row, 26 - row * 1.4, 1, row % 2 ? 0x6b4ea3 : 0x563c87);
      }
    }
    // Background mystic spire in center-far
    px(ctx, 148, 62, 24, 86, 0x2b2042);
    px(ctx, 150, 64, 20, 82, 0x453566);
    px(ctx, 156, 78, 8, 14, 0xffdf7d); // glowing arched wizard window
    for (let row = 0; row < 20; row++) {
      px(ctx, 144 + row * 0.75, 62 - row, 32 - row * 1.5, 1, 0x7856b8);
    }
    // Floating glowing candles
    for (const [cx, cy] of [[68, 72], [116, 56], [208, 60], [254, 78]]) {
      px(ctx, cx, cy, 2, 6, 0xf5ebd6);
      px(ctx, cx, cy - 2, 2, 2, 0xffe066);
      px(ctx, cx - 4, cy - 5, 10, 10, 'rgba(255,220,110,0.18)');
    }
    drawGroundStrip(ctx, th, 146);
    drawPicketFence(ctx, 34, 286, 148, 0x7c6ba6, 0x453566);
  } else {
    // Summit: dramatic alpine peaks + sea of clouds + wooden observatory overlook
    drawMountains(ctx, th, 122, true);
    // Fluffy pixel cloud sea along lower valley
    const cCol = th.night ? 'rgba(130,152,205,0.32)' : 'rgba(255,252,245,0.75)';
    for (let x = -10; x < BW + 10; x += 28) {
      const cy = 128 + ((x * 7) % 9);
      px(ctx, x, cy, 34, 16, cCol);
      px(ctx, x + 6, cy - 5, 22, 8, cCol);
    }
    // Summit observatory dome (right-back)
    px(ctx, 232, 118, 36, 26, 0x4a3525);
    px(ctx, 234, 120, 32, 24, 0x8f6642);
    for (let row = 0; row < 12; row++) {
      const inset = Math.round((row * row) / 10);
      px(ctx, 232 + inset, 118 - row, Math.max(4, 36 - inset * 2), 1, 0xc29352);
    }
    // Telescope poking out
    px(ctx, 256, 104, 10, 4, 0x3b4859);
    drawPineTree(ctx, 28, 146, 30, th.night);
    drawPineTree(ctx, 296, 146, 32, th.night);
    drawGroundStrip(ctx, th, 144);
    drawSplitFence(ctx, 0, 320, 148, th.night);
    if (prosperity >= 1) drawBunting(ctx, 30, 124, 232, 122);
  }

  // Soft readability veil over far sky/buildings (keeps foreground gameplay gadgets crisp!)
  ctx.fillStyle = th.night ? 'rgba(12,16,32,0.16)' : 'rgba(255,252,242,0.14)';
  ctx.fillRect(0, 0, BW, 144);
}

export function getBackdropTexture(th, prosperity = 0) {
  const key = `${th.kind}:${prosperity}`;
  if (bgCache.has(key)) return bgCache.get(key);
  const cv = makePixelCanvas(BW, BH, (ctx) => {
    const r = mulberry((th.sub + 1) * 997 + th.station.charCodeAt(0) * 31 + prosperity * 13);
    drawSky(ctx, th, r);
    drawStationLandmarks(ctx, th, r, prosperity);
  });
  const tex = canvasToNearestTexture(cv);
  bgCache.set(key, tex);
  return tex;
}

// ── Animated pixel ambient layer (drifting clouds, fireflies, farm windmill blades) ──
export function createAmbientLayer(th) {
  const c = new PIXI.Container();
  const clouds = [];
  if (th.station !== 'mines') {
    const cloudTex = canvasToNearestTexture(makePixelCanvas(32, 12, (ctx) => {
      const col = th.cloudCol;
      px(ctx, 4, 5, 24, 6, col);
      px(ctx, 8, 2, 14, 5, col);
      px(ctx, 14, 1, 8, 4, col);
      px(ctx, 2, 7, 28, 3, col);
      px(ctx, 4, 10, 24, 1, 'rgba(0,0,0,0.08)');
    }));
    const r = mulberry(th.sub * 53 + 11);
    for (let i = 0; i < 4; i++) {
      const sp = new PIXI.Sprite(cloudTex);
      sp.scale.set(SCALE * (0.85 + r() * 0.45));
      sp.alpha = th.night ? 0.35 : 0.78;
      sp.position.set(r() * 1280, 42 + r() * 140);
      sp._vx = 6 + r() * 8;
      c.addChild(sp);
      clouds.push(sp);
    }
  }

  // Farm background windmill spinning sails (located at x=239*4, y=104*4)
  let bgWindmill = null;
  if (th.station === 'farm') {
    bgWindmill = new PIXI.Container();
    bgWindmill.position.set(239 * SCALE, 104 * SCALE);
    const bladeTex = canvasToNearestTexture(makePixelCanvas(31, 31, (ctx) => {
      // 4 pixel sails centered at 15,15
      px(ctx, 14, 1, 3, 29, 0x543118);
      px(ctx, 1, 14, 29, 3, 0x543118);
      px(ctx, 16, 2, 4, 10, 0xf2dfc0);
      px(ctx, 11, 19, 4, 10, 0xf2dfc0);
      px(ctx, 19, 16, 10, 4, 0xf2dfc0);
      px(ctx, 2, 11, 10, 4, 0xf2dfc0);
      px(ctx, 14, 14, 3, 3, 0xffd166);
    }));
    const sp = new PIXI.Sprite(bladeTex);
    sp.anchor.set(0.5);
    sp.scale.set(SCALE);
    bgWindmill.addChild(sp);
    c.addChild(bgWindmill);
  }

  // Fireflies / stardust motes for night, woods, wizard, summit
  const motes = [];
  if (th.night || th.station === 'woods' || th.station === 'wizard' || th.station === 'summit') {
    const moteCol = th.station === 'wizard' ? 0xd9a8ff : th.station === 'woods' ? 0xc2ff6b : 0xffe875;
    const r = mulberry(th.sub * 97 + 303);
    for (let i = 0; i < 14; i++) {
      const g = new PIXI.Graphics();
      g.rect(-2, -2, 4, 4).fill(moteCol);
      g.position.set(60 + r() * 1160, 80 + r() * 480);
      g._bx = g.x; g._by = g.y; g._ph = r() * 6.28; g._sp = 0.8 + r() * 1.4;
      c.addChild(g);
      motes.push(g);
    }
  }

  return {
    container: c,
    tick(dt, time) {
      for (const cl of clouds) {
        cl.x += cl._vx * dt;
        if (cl.x > 1360) cl.x = -180;
      }
      if (bgWindmill) bgWindmill.rotation = time * 0.45;
      for (const m of motes) {
        m.x = m._bx + Math.sin(time * m._sp + m._ph) * 18;
        m.y = m._by + Math.cos(time * m._sp * 0.8 + m._ph) * 12;
        m.alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.5 + m._ph));
      }
    },
  };
}

// ── Stardew Pixel Villagers (cheering crowd along the court fence) ──
const VILLAGER_PALETTES = [
  { hair: 0x6b3a1e, skin: 0xf7cfa4, shirt: 0x4b87c9, pants: 0x3b4f7a, hat: 0xd9a84e }, // farmer with straw hat
  { hair: 0x7c3fa8, skin: 0xfad8b4, shirt: 0x3f8f82, pants: 0x3a3254, hat: null },     // purple-haired villager
  { hair: 0x262938, skin: 0xf5cfb0, shirt: 0x3d3c52, pants: 0x242636, hat: null },     // hoodie villager
  { hair: 0xc9ccd4, skin: 0xf2c8a2, shirt: 0x5d9946, pants: 0x5c422a, hat: 0x8f6642 }, // grandpa cap
  { hair: 0xc9522c, skin: 0xfad7b2, shirt: 0xe08d43, pants: 0x6b4730, hat: null },     // ginger villager
  { hair: 0x4f321c, skin: 0xedb98a, shirt: 0xc94a4a, pants: 0x3c5273, hat: null },     // bearded lumberjack
];

function makeVillagerTextures(pal) {
  const drawPose = (cheer) => canvasToNearestTexture(makePixelCanvas(14, 22, (ctx) => {
    const out = 0x2b190e;
    // Hat / Hair
    if (pal.hat) {
      px(ctx, 2, 2, 10, 2, out);
      px(ctx, 3, 1, 8, 2, pal.hat);
      px(ctx, 2, 3, 10, 1, pal.hat);
    } else {
      px(ctx, 4, 2, 6, 2, out);
      px(ctx, 3, 3, 8, 4, pal.hair);
    }
    // Head
    px(ctx, 4, 4, 6, 6, out);
    px(ctx, 4, 5, 6, 5, pal.skin);
    // Hair side fringe
    px(ctx, 3, 4, 1, 4, pal.hair);
    px(ctx, 10, 4, 1, 4, pal.hair);
    // Eyes
    px(ctx, 5, 7, 1, 1, out);
    px(ctx, 8, 7, 1, 1, out);
    // Mouth (happy open smile when cheering)
    if (cheer) px(ctx, 6, 9, 2, 1, 0x8a2c24);
    // Torso
    px(ctx, 4, 10, 6, 6, out);
    px(ctx, 4, 11, 6, 5, pal.shirt);
    // Arms (down in idle, raised high in V when cheering!)
    if (cheer) {
      px(ctx, 2, 7, 2, 5, pal.shirt);
      px(ctx, 2, 6, 2, 1, pal.skin);
      px(ctx, 10, 7, 2, 5, pal.shirt);
      px(ctx, 10, 6, 2, 1, pal.skin);
    } else {
      px(ctx, 3, 11, 1, 5, pal.shirt);
      px(ctx, 10, 11, 1, 5, pal.shirt);
      px(ctx, 3, 15, 1, 1, pal.skin);
      px(ctx, 10, 15, 1, 1, pal.skin);
    }
    // Legs
    px(ctx, 4, 16, 2, 5, pal.pants);
    px(ctx, 8, 16, 2, 5, pal.pants);
    px(ctx, 4, 20, 2, 2, out);
    px(ctx, 8, 20, 2, 2, out);
  }));
  return { idle: drawPose(false), cheer: drawPose(true) };
}

const villagerTexCache = VILLAGER_PALETTES.map(makeVillagerTextures);

function makeEmoteTexture(kind) {
  return canvasToNearestTexture(makePixelCanvas(12, 12, (ctx) => {
    // Crisp Stardew speech bubble
    px(ctx, 2, 1, 8, 9, 0x3b2110);
    px(ctx, 1, 2, 10, 7, 0x3b2110);
    px(ctx, 2, 2, 8, 7, 0xfffaf0);
    px(ctx, 5, 10, 2, 2, 0x3b2110);
    px(ctx, 5, 9, 2, 2, 0xfffaf0);
    if (kind === 'heart') {
      px(ctx, 4, 4, 2, 2, 0xe8424a);
      px(ctx, 6, 4, 2, 2, 0xe8424a);
      px(ctx, 4, 5, 4, 2, 0xe8424a);
      px(ctx, 5, 7, 2, 1, 0xe8424a);
    } else if (kind === 'note') {
      px(ctx, 5, 3, 3, 1, 0x2f6fd6);
      px(ctx, 5, 4, 1, 4, 0x2f6fd6);
      px(ctx, 7, 4, 1, 3, 0x2f6fd6);
      px(ctx, 4, 7, 2, 1, 0x2f6fd6);
      px(ctx, 6, 6, 2, 1, 0x2f6fd6);
    } else if (kind === 'star') {
      px(ctx, 5, 3, 2, 5, 0xffb824);
      px(ctx, 3, 5, 6, 1, 0xffb824);
      px(ctx, 4, 4, 4, 3, 0xffe066);
    } else {
      px(ctx, 5, 3, 2, 3, 0xe8424a);
      px(ctx, 5, 7, 2, 1, 0xe8424a);
    }
  }));
}

const EMOTES = ['heart', 'note', 'star', 'bang'].map(makeEmoteTexture);

function makeMiniJunimoTexture(col) {
  return canvasToNearestTexture(makePixelCanvas(12, 12, (ctx) => {
    const out = 0x2b1b0e;
    // Leaf stem
    px(ctx, 5, 1, 2, 2, 0x3f8c2f);
    px(ctx, 7, 1, 2, 1, 0x6ed446);
    // Round body
    px(ctx, 3, 3, 6, 7, out);
    px(ctx, 2, 4, 8, 5, out);
    px(ctx, 3, 4, 6, 5, col);
    px(ctx, 4, 3, 4, 7, col);
    px(ctx, 4, 4, 2, 1, 'rgba(255,255,255,0.45)');
    // Happy eyes
    px(ctx, 4, 6, 1, 1, out);
    px(ctx, 7, 6, 1, 1, out);
    // Raised arms & tiny legs
    px(ctx, 1, 5, 1, 2, out);
    px(ctx, 10, 5, 1, 2, out);
    px(ctx, 4, 10, 1, 1, out);
    px(ctx, 7, 10, 1, 1, out);
  }));
}

const FRIEND_JUNIMOS = [0xff8ac4, 0xffe054, 0x6cd8ff].map(makeMiniJunimoTexture);

export function createVillagerCrowd(lv, seed = 1) {
  const c = new PIXI.Container();
  const r = mulberry(seed * 41 + 7);
  const shooterX = lv.p[0] * 40;
  const hoopX = lv.h[0] * 40;

  // Pick 5–6 background spectator spots along y=632 (behind the court fence, avoiding shooter/hoop poles)
  const candidates = [230, 340, 460, 580, 700, 820, 940, 1060];
  const spots = candidates.filter(x => Math.abs(x - shooterX) > 70 && Math.abs(x - hoopX) > 65).slice(0, 5);

  const crowd = spots.map((x, i) => {
    const palIdx = (seed + i) % villagerTexCache.length;
    const tex = villagerTexCache[palIdx];
    const holder = new PIXI.Container();
    holder.position.set(x + (r() - 0.5) * 26, 636);
    const sp = new PIXI.Sprite(tex.idle);
    sp.anchor.set(0.5, 1);
    sp.scale.set(2.8);
    sp.alpha = 0.86; // slightly recessed into background so obstacles stay dominant
    const emote = new PIXI.Sprite(EMOTES[(seed + i) % EMOTES.length]);
    emote.anchor.set(0.5, 1);
    emote.scale.set(2.4);
    emote.position.set(0, -64);
    emote.visible = false;
    holder.addChild(sp, emote);
    c.addChild(holder);
    return { holder, sp, emote, tex, baseY: 636, ph: r() * 6.28, jumpAmp: 0, delay: i * 0.08 };
  });

  // Extra Junimo cheer friends (hidden until 3-star perfect celebration!)
  const friends = FRIEND_JUNIMOS.map((tex, i) => {
    const sp = new PIXI.Sprite(tex);
    sp.anchor.set(0.5, 1);
    sp.scale.set(3.2);
    sp.position.set(Math.max(120, Math.min(1160, hoopX + (i - 1) * 58)), 640);
    sp.visible = false;
    c.addChild(sp);
    return { sp, baseY: 640, ph: i * 1.9 };
  });

  let cheering = false;
  let cheerT = 0;
  let cheerTier = 0;

  return {
    container: c,
    cheer(tier = 0, showJunimos = false) {
      cheering = true;
      cheerT = 0;
      cheerTier = tier;
      for (const v of crowd) {
        v.sp.texture = v.tex.cheer;
        v.sp.alpha = 0.96;
        v.jumpAmp = tier >= 2 ? 32 : tier === 1 ? 24 : 18;
        v.emote.visible = true;
      }
      if (showJunimos) {
        for (const f of friends) f.sp.visible = true;
      }
    },
    tick(dt, time) {
      if (cheering) {
        cheerT += dt;
        for (const v of crowd) {
          const lt = Math.max(0, cheerT - v.delay);
          const hop = Math.abs(Math.sin(lt * (cheerTier >= 2 ? 9.5 : 7.5)));
          v.holder.y = v.baseY - hop * v.jumpAmp;
          v.emote.y = -66 - Math.sin(lt * 7) * 5;
        }
        for (const f of friends) {
          if (!f.sp.visible) continue;
          const hop = Math.abs(Math.sin(cheerT * 9 + f.ph));
          f.sp.y = f.baseY - hop * 36;
          f.sp.rotation = Math.sin(cheerT * 10 + f.ph) * 0.16;
        }
      } else {
        for (const v of crowd) {
          v.holder.y = v.baseY + Math.sin(time * 2.2 + v.ph) * 1.2;
        }
      }
    },
  };
}

// ── Animated Backboard Cat (purely visual reactive pet, zero hitbox!) ──
const CAT_PALS = {
  tabby:  { body: 0xe88b38, stripe: 0xb5591b, belly: 0xffe0b2, ear: 0xf29cb0 },
  calico: { body: 0xfff5e4, stripe: 0xe07a2c, belly: 0x3b2d26, ear: 0xf29cb0 },
  tuxedo: { body: 0x2c303b, stripe: 0x1a1c24, belly: 0xf7f5f0, ear: 0xe89ca8 },
};

function makeCatTextures(style) {
  const p = CAT_PALS[style] || CAT_PALS.tabby;
  const out = 0x2b190e;
  const nap = canvasToNearestTexture(makePixelCanvas(18, 12, (ctx) => {
    // Curled-up napping cat sitting flat on bottom edge y=11
    px(ctx, 3, 5, 11, 6, out);
    px(ctx, 2, 6, 13, 5, out);
    px(ctx, 3, 6, 11, 4, p.body);
    px(ctx, 4, 5, 9, 5, p.body);
    // Stripes / calico patches
    px(ctx, 5, 6, 2, 2, p.stripe);
    px(ctx, 8, 6, 2, 2, p.stripe);
    if (style === 'calico') px(ctx, 10, 7, 3, 2, p.belly);
    // Ears
    px(ctx, 3, 3, 2, 2, out); px(ctx, 4, 4, 1, 1, p.ear);
    px(ctx, 7, 3, 2, 2, out); px(ctx, 7, 4, 1, 1, p.ear);
    // Closed sleepy eyes
    px(ctx, 4, 7, 2, 1, out);
    px(ctx, 7, 7, 2, 1, out);
    // Paws & curled tail
    px(ctx, 3, 10, 3, 1, p.belly);
    px(ctx, 13, 8, 3, 2, p.body);
    px(ctx, 15, 7, 2, 2, p.stripe);
  }));
  const watch = canvasToNearestTexture(makePixelCanvas(18, 14, (ctx) => {
    // Sitting upright alert cat
    px(ctx, 4, 5, 9, 8, out);
    px(ctx, 5, 6, 7, 7, p.body);
    px(ctx, 6, 9, 4, 4, p.belly);
    px(ctx, 4, 2, 2, 3, out); px(ctx, 5, 3, 1, 2, p.ear);
    px(ctx, 9, 2, 2, 3, out); px(ctx, 9, 3, 1, 2, p.ear);
    px(ctx, 5, 6, 1, 2, out);
    px(ctx, 9, 6, 1, 2, out);
    px(ctx, 7, 7, 1, 1, p.ear);
    px(ctx, 12, 9, 3, 2, p.body);
    px(ctx, 14, 7, 2, 3, p.stripe);
  }));
  const cheer = canvasToNearestTexture(makePixelCanvas(18, 15, (ctx) => {
    // Joyful leaping cat with paws up!
    px(ctx, 4, 4, 9, 8, out);
    px(ctx, 5, 5, 7, 7, p.body);
    px(ctx, 6, 8, 4, 4, p.belly);
    px(ctx, 4, 1, 2, 3, out); px(ctx, 5, 2, 1, 2, p.ear);
    px(ctx, 9, 1, 2, 3, out); px(ctx, 9, 2, 1, 2, p.ear);
    // Happy ^ ^ eyes
    px(ctx, 5, 5, 2, 1, out);
    px(ctx, 8, 5, 2, 1, out);
    // Raised paws & joyful tail
    px(ctx, 2, 6, 2, 2, p.belly);
    px(ctx, 13, 6, 2, 2, p.belly);
    px(ctx, 13, 9, 3, 2, p.stripe);
    px(ctx, 15, 7, 2, 2, p.body);
  }));
  return { nap, watch, cheer };
}

const catTexCache = {
  tabby: makeCatTextures('tabby'),
  calico: makeCatTextures('calico'),
  tuxedo: makeCatTextures('tuxedo'),
};

export function createBackboardCat(style = 'tabby') {
  const tex = catTexCache[style] || catTexCache.tabby;
  const c = new PIXI.Container();
  const sp = new PIXI.Sprite(tex.nap);
  sp.anchor.set(0.5, 1);
  sp.scale.set(2.4);
  const heart = new PIXI.Sprite(EMOTES[0]);
  heart.anchor.set(0.5, 1);
  heart.scale.set(2.2);
  heart.position.set(6, -34);
  heart.visible = false;
  c.addChild(sp, heart);

  let mode = 'nap';
  let cheerT = 0;

  return {
    container: c,
    setMode(m) {
      if (mode === m) return;
      mode = m;
      if (m === 'cheer') {
        sp.texture = tex.cheer;
        heart.visible = true;
        cheerT = 0;
      } else if (m === 'watch') {
        sp.texture = tex.watch;
        heart.visible = false;
      } else {
        sp.texture = tex.nap;
        heart.visible = false;
      }
    },
    tick(dt, time) {
      if (mode === 'cheer') {
        cheerT += dt;
        const hop = Math.abs(Math.sin(cheerT * 9));
        sp.y = -hop * 18;
        heart.y = -36 - hop * 18;
      } else if (mode === 'watch') {
        sp.y = Math.sin(time * 5) * 1.2;
      } else {
        sp.y = 0;
        sp.scale.set(2.4 + Math.sin(time * 2) * 0.04, 2.4 - Math.sin(time * 2) * 0.04);
      }
    },
  };
}

// ── 8-Station Stardew Valley World Map Texture (320×180 pixel art scaled 4×) ──
let mapTexCache = null;

export function getValleyMapTexture() {
  if (mapTexCache) return mapTexCache;
  const cv = makePixelCanvas(BW, BH, (ctx) => {
    // Sky & ocean top-left
    px(ctx, 0, 0, BW, 54, 0x8ad6ed);
    px(ctx, 0, 28, 128, 80, 0x3b99cf);
    px(ctx, 0, 32, 118, 68, 0x4fb0e3);
    // Ocean waves
    for (let y = 38; y < 94; y += 12) {
      for (let x = 8 + (y % 7); x < 105; x += 22) px(ctx, x, y, 7, 1, 0xb8f0ff);
    }
    // Lush green valley landmass
    px(ctx, 0, 102, BW, 78, 0x69a844);
    px(ctx, 88, 66, 232, 114, 0x69a844);
    px(ctx, 116, 42, 204, 138, 0x5c9640);
    // Sandy beach curve
    px(ctx, 18, 76, 86, 30, 0xebd08c);
    px(ctx, 64, 64, 34, 42, 0xebd08c);
    // Mountain backdrop for Mines & Summit
    for (let x = 112; x < 320; x++) {
      const mh = Math.round(30 + Math.sin(x * 0.05) * 12 + Math.cos(x * 0.09) * 6);
      px(ctx, x, 64 - mh, 1, mh + 12, x > 236 ? 0x5b6a8a : 0x857566);
      if (x > 250 && mh > 34) px(ctx, x, 64 - mh, 1, 6, 0xf2f7ff);
    }
    // Night starry tint over Wizard Tower & Summit corner
    px(ctx, 210, 0, 110, 44, 'rgba(26,30,72,0.52)');
    for (const [sx, sy] of [[224, 10], [244, 16], [268, 8], [292, 14], [306, 24], [236, 28], [282, 22]]) {
      px(ctx, sx, sy, 2, 2, 0xfff3ad);
    }
    // Pelican River winding from mountains down through valley to sea
    const riverPts = [[164, 62], [142, 74], [122, 86], [104, 104], [94, 122], [86, 146], [84, 178]];
    for (let i = 0; i < riverPts.length - 1; i++) {
      const [x1, y1] = riverPts[i], [x2, y2] = riverPts[i + 1];
      for (let s = 0; s <= 24; s++) {
        const t = s / 24;
        const rx = x1 + (x2 - x1) * t, ry = y1 + (y2 - y1) * t;
        px(ctx, rx - 5, ry - 4, 10, 8, 0x3b99cf);
        px(ctx, rx - 3, ry - 3, 6, 6, 0x5cc0eb);
      }
    }
    // Winding cobblestone & dirt path connecting all 8 stations
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const a = STATIONS[i], b = STATIONS[i + 1];
      for (let s = 0; s <= 36; s++) {
        const t = s / 36;
        const x = a.mapX + (b.mapX - a.mapX) * t;
        const y = a.mapY + (b.mapY - a.mapY) * t + Math.sin(t * Math.PI) * 5;
        px(ctx, x - 3, y - 2, 6, 5, 0x8f663c);
        px(ctx, x - 2, y - 1, 4, 3, 0xdec08a);
      }
    }
    // Secret Woods deep canopy patch (bottom-right)
    for (const [tx, ty] of [[218, 134], [232, 144], [250, 138], [268, 126], [284, 142], [298, 132], [244, 122]]) {
      drawPineTree(ctx, tx, ty, 20, true);
    }
    // Scatter mini trees across valley
    for (const [tx, ty] of [[18, 122], [116, 136], [134, 88], [192, 92], [202, 114]]) {
      drawOakTree(ctx, tx, ty, 0.55, tx === 192, false);
    }
    // Mini Landmark Icons at each of the 8 station coords:
    // 1. Town Square cottages + fountain
    drawCottage(ctx, 26, 146, 20, 12, 0xb85235, 0xd4a46a, false);
    drawCottage(ctx, 54, 144, 18, 11, 0xc25b38, 0xd9ad73, false);
    px(ctx, 44, 142, 8, 5, 0x58b8e6);
    // 2. Pelican River bridge
    px(ctx, 88, 106, 16, 5, 0x8f5932);
    px(ctx, 88, 104, 16, 2, 0xc28a52);
    // 3. Beach Pier & lighthouse
    px(ctx, 30, 68, 22, 4, 0x8f5b32);
    px(ctx, 62, 48, 6, 18, 0xf7f2e6);
    px(ctx, 62, 52, 6, 3, 0xd94338);
    px(ctx, 62, 58, 6, 3, 0xd94338);
    px(ctx, 61, 45, 8, 3, 0xd94338);
    // 4. Red Farm Barn & Windmill
    px(ctx, 144, 92, 18, 13, 0xb83b2a);
    px(ctx, 142, 88, 22, 5, 0x5c4236);
    px(ctx, 150, 97, 6, 8, 0xebd9be);
    px(ctx, 164, 84, 5, 20, 0x9e6a3c);
    px(ctx, 161, 84, 11, 2, 0xf2dfc0);
    px(ctx, 166, 79, 2, 11, 0xf2dfc0);
    // 5. Secret Woods Shrine
    px(ctx, 234, 122, 10, 10, 0x62786c);
    px(ctx, 235, 120, 8, 3, 0x4ca64e);
    // 6. Mountain Mines tunnel
    px(ctx, 166, 44, 16, 12, 0x523118);
    px(ctx, 169, 47, 10, 9, 0x1c1412);
    // 7. Purple Wizard Tower
    px(ctx, 219, 58, 10, 20, 0x5c478a);
    px(ctx, 216, 52, 16, 6, 0x7a56b8);
    px(ctx, 219, 48, 10, 4, 0x7a56b8);
    px(ctx, 223, 64, 3, 4, 0xffe066);
    // 8. Starry Summit Observatory
    px(ctx, 266, 42, 16, 10, 0x8f6642);
    px(ctx, 268, 36, 12, 6, 0xc29352);
    px(ctx, 278, 34, 6, 2, 0x3b4859);
  });
  mapTexCache = canvasToNearestTexture(cv);
  return mapTexCache;
}
