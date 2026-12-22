// Crisp 16-bit Stardew Valley pixel sprites for the Junimo shooter, basketball, hoop,
// stars, UI icons, and ALL 40 game mechanics — 100% aligned to physics.js hitboxes.
import * as PIXI from 'pixi.js';
import { BALL_R, RIM_HALF, MAG_R, PAINT_COLS } from './physics.js';
import { mulberry, hexCss, makePixelCanvas, canvasToNearestTexture } from './doodle.js';

const C = 40; // 1 physics cell = 40 logical px
const OUT = 0x2f1a0c; // iconic Stardew dark warm brown outline

function fill(ctx, col) { ctx.fillStyle = typeof col === 'number' ? hexCss(col) : col; }
function px(ctx, x, y, w, h, col) {
  if (col !== undefined) fill(ctx, col);
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function shade(hex, delta) {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (hex & 255) + delta));
  return (r << 16) | (g << 8) | b;
}

// ── Pixel Dashed Primitives (crisp square pixel dashes) ──
export function pixelDashedRing(R0, color, alpha = 0.7) {
  const g = new PIXI.Graphics();
  const n = Math.max(16, Math.round((R0 * Math.PI * 2) / 18));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.round(Math.cos(a) * R0);
    const y = Math.round(Math.sin(a) * R0);
    g.rect(x - 3, y - 3, 6, 6).fill({ color, alpha });
  }
  return g;
}

export function pixelDashedRect(w, h, color, alpha = 0.7) {
  const g = new PIXI.Graphics();
  const step = 12;
  for (let x = -w / 2; x < w / 2; x += step) {
    g.rect(x, -h / 2, Math.min(6, w / 2 - x), 3).fill({ color, alpha });
    g.rect(x, h / 2 - 3, Math.min(6, w / 2 - x), 3).fill({ color, alpha });
  }
  for (let y = -h / 2; y < h / 2; y += step) {
    g.rect(-w / 2, y, 3, Math.min(6, h / 2 - y)).fill({ color, alpha });
    g.rect(w / 2 - 3, y, 3, Math.min(6, h / 2 - y)).fill({ color, alpha });
  }
  return g;
}

export function pixelCrackOverlay(w, h, n, seed) {
  const g = new PIXI.Graphics();
  const r = mulberry(seed * 31 + n * 7);
  for (let k = 0; k < n; k++) {
    let x = Math.round(((r() - 0.5) * w * 0.65) / 4) * 4;
    let y = Math.round(((r() - 0.5) * h * 0.65) / 4) * 4;
    for (let s = 0; s < 4; s++) {
      g.rect(x, y, 4, 4).fill(0x24160e);
      x += (r() < 0.5 ? -4 : 4);
      y += (r() < 0.5 ? -4 : 4);
    }
  }
  return g;
}

// ── Junimo Shooter Sprite (26×26 pixel grid scaled 2.5× -> crisp ~65px sprite) ──
const junimoTexCache = new Map();

function getJunimoTexture(bodyCol, mood) {
  const key = `${bodyCol}:${mood}`;
  if (junimoTexCache.has(key)) return junimoTexCache.get(key);
  const dark = shade(bodyCol, -48);
  const hi = shade(bodyCol, 42);
  const tex = canvasToNearestTexture(makePixelCanvas(26, 26, (ctx) => {
    // Leaf sprout on top (y=1..5)
    px(ctx, 12, 3, 2, 3, 0x3b7a24);
    px(ctx, 14, 2, 4, 2, 0x52a832);
    px(ctx, 15, 1, 3, 2, 0x8ce65a);
    px(ctx, 10, 2, 2, 2, 0x4ca32e);

    // Round apple-like Junimo silhouette (y=6..21, x=4..21)
    px(ctx, 7, 6, 12, 16, OUT);
    px(ctx, 5, 8, 16, 12, OUT);
    px(ctx, 4, 10, 18, 8, OUT);
    // Inner shading + main body
    px(ctx, 7, 7, 12, 14, dark);
    px(ctx, 6, 8, 14, 12, bodyCol);
    px(ctx, 5, 10, 16, 8, bodyCol);
    px(ctx, 7, 7, 12, 11, bodyCol);
    // Warm pixel highlight on top-left
    px(ctx, 7, 8, 5, 2, hi);
    px(ctx, 6, 10, 2, 3, hi);
    px(ctx, 8, 8, 2, 1, 0xe8ffd6);
    // Bottom curved shadow
    px(ctx, 7, 19, 12, 2, dark);
    px(ctx, 6, 18, 2, 2, dark);
    px(ctx, 18, 18, 2, 2, dark);

    // Stubby Junimo arms (raised high when cheering!)
    if (mood === 'cheer') {
      px(ctx, 2, 8, 3, 2, OUT); px(ctx, 3, 9, 2, 2, bodyCol);
      px(ctx, 21, 8, 3, 2, OUT); px(ctx, 21, 9, 2, 2, bodyCol);
    } else {
      px(ctx, 2, 14, 3, 2, OUT);
      px(ctx, 21, 13, 3, 2, OUT);
    }
    // Cute stubby Junimo feet
    px(ctx, 8, 22, 3, 2, OUT);
    px(ctx, 15, 22, 3, 2, OUT);

    // Rosy pixel cheeks
    px(ctx, 8, 15, 2, 1, 0xff8a8a);
    px(ctx, 18, 15, 2, 1, 0xff8a8a);

    // Face expressions (facing slightly right; container flips scale.x for lv.f = -1)
    if (mood === 'cheer') {
      // Happy ^ ^ eyes + smiling mouth
      px(ctx, 10, 12, 1, 1, OUT); px(ctx, 11, 11, 1, 1, OUT); px(ctx, 12, 12, 1, 1, OUT);
      px(ctx, 16, 12, 1, 1, OUT); px(ctx, 17, 11, 1, 1, OUT); px(ctx, 18, 12, 1, 1, OUT);
      px(ctx, 13, 15, 3, 2, 0x7a2a18);
    } else if (mood === 'focus') {
      // Determined brows + eyes
      px(ctx, 10, 11, 3, 1, OUT); px(ctx, 16, 11, 3, 1, OUT);
      px(ctx, 11, 12, 2, 2, OUT); px(ctx, 16, 12, 2, 2, OUT);
      px(ctx, 13, 16, 3, 1, OUT);
    } else if (mood === 'ko') {
      // Dizzy X X eyes + squiggle mouth
      px(ctx, 10, 11, 1, 1, OUT); px(ctx, 12, 11, 1, 1, OUT); px(ctx, 11, 12, 1, 1, OUT); px(ctx, 10, 13, 1, 1, OUT); px(ctx, 12, 13, 1, 1, OUT);
      px(ctx, 16, 11, 1, 1, OUT); px(ctx, 18, 11, 1, 1, OUT); px(ctx, 17, 12, 1, 1, OUT); px(ctx, 16, 13, 1, 1, OUT); px(ctx, 18, 13, 1, 1, OUT);
      px(ctx, 13, 16, 3, 1, OUT);
    } else if (mood === 'ouch') {
      // > < squint + O mouth
      px(ctx, 10, 11, 1, 1, OUT); px(ctx, 11, 12, 1, 1, OUT); px(ctx, 10, 13, 1, 1, OUT);
      px(ctx, 18, 11, 1, 1, OUT); px(ctx, 17, 12, 1, 1, OUT); px(ctx, 18, 13, 1, 1, OUT);
      px(ctx, 13, 15, 2, 2, 0x7a2a18);
    } else if (mood === 'sad') {
      px(ctx, 11, 12, 2, 2, OUT); px(ctx, 16, 12, 2, 2, OUT);
      px(ctx, 13, 16, 3, 1, OUT); px(ctx, 12, 17, 1, 1, OUT); px(ctx, 16, 17, 1, 1, OUT);
    } else {
      // Iconic cute Junimo dot eyes + gentle smile
      px(ctx, 11, 12, 2, 2, OUT); px(ctx, 16, 12, 2, 2, OUT);
      px(ctx, 11, 12, 1, 1, 0xffffff); px(ctx, 16, 12, 1, 1, 0xffffff);
      px(ctx, 13, 15, 3, 1, OUT);
    }
  }));
  junimoTexCache.set(key, tex);
  return tex;
}

export function createJunimoView(bodyCol = 0x6ed446) {
  const root = new PIXI.Container();
  const body = new PIXI.Container();
  const sp = new PIXI.Sprite(getJunimoTexture(bodyCol, 'happy'));
  sp.anchor.set(0.5, 0.94);
  sp.scale.set(2.55);
  body.addChild(sp);
  root.addChild(body);
  return {
    root,
    body,
    sp,
    col: bodyCol,
    mood: 'happy',
    setMood(m) {
      if (this.mood === m) return;
      this.mood = m;
      sp.texture = getJunimoTexture(this.col, m);
    },
  };
}

// ── Classic Orange Pixel Basketball (exact diameter = BALL_R * 40 * 2 ≈ 34px) ──
let ballTexCache = null;
export function getBasketballTexture() {
  if (ballTexCache) return ballTexCache;
  ballTexCache = canvasToNearestTexture(makePixelCanvas(17, 17, (ctx) => {
    const cx = 8, cy = 8;
    for (let y = 0; y < 17; y++) {
      for (let x = 0; x < 17; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > 8.2) continue;
        if (d > 7.1) { px(ctx, x, y, 1, 1, OUT); continue; }
        let col = 0xe86e25;
        if (x + y < 13) col = 0xf7943e;
        else if (x + y > 20) col = 0xb84616;
        // Basketball ribs
        if (x === cx || y === cy) col = 0x5c240c;
        if (Math.abs(Math.hypot(x - (cx - 6), y - cy) - 5.2) < 0.7) col = 0x5c240c;
        if (Math.abs(Math.hypot(x - (cx + 6), y - cy) - 5.2) < 0.7) col = 0x5c240c;
        px(ctx, x, y, 1, 1, col);
      }
    }
    // Crisp specular highlight
    px(ctx, 5, 4, 2, 2, 0xffd699);
    px(ctx, 4, 5, 1, 1, 0xfff0d4);
  }));
  return ballTexCache;
}

export function createBallSprite() {
  const sp = new PIXI.Sprite(getBasketballTexture());
  sp.anchor.set(0.5);
  sp.scale.set((BALL_R * C * 2) / 16.2);
  return sp;
}

// ── Pixel Golden Star (cached textures for filled & empty) ──
let starFilledTex = null, starEmptyTex = null;
function getStarTextures() {
  if (!starFilledTex) {
    const draw = (filled) => canvasToNearestTexture(makePixelCanvas(17, 17, (ctx) => {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 3.4 : 7.8;
        pts.push([8.5 + Math.cos(a) * r, 8.5 + Math.sin(a) * r]);
      }
      const inside = (x, y) => {
        let ok = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) ok = !ok;
        }
        return ok;
      };
      // Paint grid
      const mask = Array.from({ length: 17 }, () => Array(17).fill(false));
      for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) mask[y][x] = inside(x + 0.5, y + 0.5);
      for (let y = 0; y < 17; y++) {
        for (let x = 0; x < 17; x++) {
          if (mask[y][x]) {
            if (filled) {
              const col = y < 6 ? 0xffe46b : y > 11 ? 0xe08d1f : 0xffbe2e;
              px(ctx, x, y, 1, 1, col);
            } else {
              px(ctx, x, y, 1, 1, 0x8f6642);
            }
          } else {
            // 1px outline if adjacent to mask
            const adj = (mask[y - 1]?.[x] || mask[y + 1]?.[x] || mask[y]?.[x - 1] || mask[y]?.[x + 1]);
            if (adj) px(ctx, x, y, 1, 1, filled ? 0x5c2c0e : 0x4a2914);
          }
        }
      }
      if (filled) px(ctx, 7, 5, 2, 2, 0xfffbe0);
    }));
    starFilledTex = draw(true);
    starEmptyTex = draw(false);
  }
  return { filled: starFilledTex, empty: starEmptyTex };
}

export function createPixelStar(radius, filled = true) {
  const { filled: tf, empty: te } = getStarTextures();
  const c = new PIXI.Container();
  const sp = new PIXI.Sprite(filled ? tf : te);
  sp.anchor.set(0.5);
  sp.scale.set((radius * 2.25) / 17);
  c.addChild(sp);
  return c;
}

// ── Crisp 16×16 Pixel UI Icons ──
const iconTexCache = new Map();
export function getPixelIconTexture(kind, tintCol = 0x45210e) {
  const key = `${kind}:${tintCol}`;
  if (iconTexCache.has(key)) return iconTexCache.get(key);
  const tex = canvasToNearestTexture(makePixelCanvas(16, 16, (ctx) => {
    const col = tintCol;
    if (kind === 'restart') {
      px(ctx, 5, 3, 6, 2, col);
      px(ctx, 3, 5, 2, 6, col);
      px(ctx, 5, 11, 6, 2, col);
      px(ctx, 11, 9, 2, 2, col);
      px(ctx, 10, 4, 4, 2, col);
      px(ctx, 12, 2, 2, 4, col);
    } else if (kind === 'sound' || kind === 'mute') {
      px(ctx, 2, 6, 3, 4, col);
      px(ctx, 5, 4, 2, 8, col);
      px(ctx, 7, 3, 2, 10, col);
      if (kind === 'sound') {
        px(ctx, 10, 5, 2, 6, col);
        px(ctx, 13, 3, 2, 10, col);
      } else {
        for (let i = 0; i < 6; i++) {
          px(ctx, 10 + i, 5 + i, 1, 1, 0xd9382e);
          px(ctx, 15 - i, 5 + i, 1, 1, 0xd9382e);
        }
      }
    } else if (kind === 'grid') {
      // Town map / 4 squares icon
      for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) {
        px(ctx, x, y, 5, 5, col);
        px(ctx, x + 1, y + 1, 3, 3, 0xffd885);
      }
    } else if (kind === 'home') {
      px(ctx, 7, 2, 2, 2, col);
      px(ctx, 5, 4, 6, 2, col);
      px(ctx, 3, 6, 10, 2, col);
      px(ctx, 2, 7, 12, 1, col);
      px(ctx, 4, 8, 8, 6, col);
      px(ctx, 7, 10, 2, 4, 0xf7e1b5);
    } else if (kind === 'left' || kind === 'right') {
      const dir = kind === 'left' ? -1 : 1;
      for (let i = 0; i < 5; i++) {
        const x = dir > 0 ? 5 + i : 10 - i;
        px(ctx, x, 3 + i, 2, 10 - i * 2, col);
      }
    } else if (kind === 'lang') {
      px(ctx, 5, 2, 6, 2, col); px(ctx, 5, 12, 6, 2, col);
      px(ctx, 2, 5, 2, 6, col); px(ctx, 12, 5, 2, 6, col);
      px(ctx, 3, 3, 2, 2, col); px(ctx, 11, 3, 2, 2, col);
      px(ctx, 3, 11, 2, 2, col); px(ctx, 11, 11, 2, 2, col);
      px(ctx, 7, 3, 2, 10, col);
      px(ctx, 3, 7, 10, 2, col);
    }
  }));
  iconTexCache.set(key, tex);
  return tex;
}

// ── Weathered Oak Backboard + Pixel Red Rim + Net Container ──
export function createHoopViews(lv) {
  const back = new PIXI.Container();
  const front = new PIXI.Container();
  const rx = RIM_HALF * C + 5;
  const hb = lv.hb === undefined ? lv.f : lv.hb;

  // Back half of crimson pixel rim
  const bg = new PIXI.Graphics();
  bg.rect(-rx, -4, rx * 2, 5).fill(0x8c1d18);
  bg.rect(-rx + 2, -6, rx * 2 - 4, 3).fill(0xb8271e);
  back.addChild(bg);

  const net = new PIXI.Graphics();
  front.addChild(net);

  // Iron bracket + front half of pixel rim
  const fg = new PIXI.Graphics();
  if (hb) {
    const bx = hb > 0 ? rx - 2 : -rx - 10;
    fg.rect(bx, -6, 12, 8).fill(0x3a3f47);
    fg.rect(bx + 2, -4, 8, 4).fill(0x6b7482);
  }
  fg.rect(-rx - 2, -2, rx * 2 + 4, 9).fill(OUT);
  fg.rect(-rx, 0, rx * 2, 5).fill(0xe6372e);
  fg.rect(-rx + 4, 0, rx * 2 - 8, 2).fill(0xff7d6b);
  front.addChild(fg);

  return { back, front, net };
}

// ── Tiled Pixel Box Builder (ALL 14 Box Kinds, Exact w×h Alignment!) ──
export function createBoxView(b, th, cur) {
  const w = Math.max(4, Math.round(b.hw * 2 * C));
  const h = Math.max(4, Math.round(b.hh * 2 * C));
  const c = new PIXI.Container();
  c.position.set(b.cx * C, b.cy * C);
  c.rotation = (b.ang * Math.PI) / 180;
  const P = 4; // crisp 4px logical art pixel unit

  if (b.kind === 'wall') {
    const g = new PIXI.Graphics();
    const isFloor = b.by >= 16 && w > 800;
    const isPost = w <= 48 && h > 44 && !isFloor;

    if (isFloor) {
      // Grass/sand/stone court floor strip matching the station biome!
      g.rect(-w / 2, -h / 2, w, h).fill(th.groundSoil);
      g.rect(-w / 2, -h / 2, w, P).fill(OUT);
      g.rect(-w / 2, -h / 2 + P, w, P * 3).fill(th.groundTop);
      g.rect(-w / 2, -h / 2 + P, w, P).fill(shade(th.groundTop, 28));
      // Pixel cobblestone / soil masonry pattern
      const tileCol = shade(th.groundSoil, -18);
      const tileHi = shade(th.groundSoil, 18);
      for (let x = -w / 2 + 8; x < w / 2; x += 32) {
        g.rect(x, -h / 2 + P * 5, 22, P * 2).fill(tileHi);
        g.rect(x + 12, -h / 2 + P * 8, 22, P * 2).fill(tileCol);
      }
      // Subtle white pixel court line on top of plaza/farm/river floor
      if (th.station === 'square' || th.station === 'river' || th.station === 'farm') {
        g.rect(-w / 2 + 120, -h / 2 + P * 2, w - 240, P).fill({ color: 0xfff5dc, alpha: 0.48 });
      }
    } else if (isPost) {
      // Sturdy Stardew oak timber post under the hoop
      g.rect(-w / 2, -h / 2, w, h).fill(OUT);
      g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), Math.max(2, h - P * 2)).fill(0x8c552b);
      g.rect(-w / 2 + P, -h / 2 + P, P, Math.max(2, h - P * 2)).fill(0xb87a46);
      g.rect(w / 2 - P * 2, -h / 2 + P, P, Math.max(2, h - P * 2)).fill(0x5c3417);
      // Iron band bolts
      for (let yy = -h / 2 + 20; yy < h / 2 - 12; yy += 44) {
        g.rect(-w / 2 + P, yy, Math.max(2, w - P * 2), P).fill(0x474f59);
      }
    } else {
      // Station-themed Stardew pixel stone / timber / hay wall!
      const edge = th.wallEdge || OUT;
      const body = th.wallFill || 0xb88652;
      const hi = th.wallHi || shade(body, 30);
      const lo = shade(body, -24);
      g.rect(-w / 2, -h / 2, w, h).fill(edge);
      if (w > P * 2 && h > P * 2) {
        g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(body);
        g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P).fill(hi);
        g.rect(-w / 2 + P, -h / 2 + P, P, h - P * 2).fill(hi);
        g.rect(-w / 2 + P, h / 2 - P * 2, w - P * 2, P).fill(lo);
        g.rect(w / 2 - P * 2, -h / 2 + P, P, h - P * 2).fill(lo);
        // Brick / plank joints
        const rowH = 20;
        let row = 0;
        for (let yy = -h / 2 + rowH; yy < h / 2 - P * 2; yy += rowH, row++) {
          g.rect(-w / 2 + P, yy, w - P * 2, 2).fill({ color: edge, alpha: 0.45 });
          const off = (row % 2) * 16;
          for (let xx = -w / 2 + 16 + off; xx < w / 2 - P * 2; xx += 32) {
            g.rect(xx, yy - rowH + 2, 2, rowH - 2).fill({ color: edge, alpha: 0.35 });
          }
        }
        // Lush grass / moss / snow pixel cap on top of horizontal platforms!
        if (w >= 64 && h <= 80 && Math.abs(b.ang) < 15) {
          const capCol = th.station === 'summit' ? 0xf2f7ff : th.station === 'mines' ? 0x8f7a68 : th.groundTop;
          g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P * 1.5).fill(capCol);
        }
      }
    }
    c.addChild(g);
  } else if (b.kind === 'board') {
    // Weathered oak basketball backboard (thin vertical box)
    const g = new PIXI.Graphics();
    g.rect(-w / 2 - 2, -h / 2, w + 4, h).fill(OUT);
    g.rect(-w / 2 + 1, -h / 2 + 3, Math.max(4, w - 2), h - 6).fill(0xd9a86c);
    g.rect(-w / 2 + 1, -h / 2 + 3, 3, h - 6).fill(0xf2cfa0);
    // White painted target stripe
    g.rect(-w / 2 + 1, -18, Math.max(4, w - 2), 34).fill(0xfaf2e1);
    g.rect(-w / 2 + 1, -18, Math.max(4, w - 2), 4).fill(0xd94338);
    g.rect(-w / 2 + 1, 12, Math.max(4, w - 2), 4).fill(0xd94338);
    c.addChild(g);
  } else if (b.kind === 'brick') {
    // Bomb-breakable cracked terracotta brick wall
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x521d10);
    g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), Math.max(2, h - P * 2)).fill(0xc95d36);
    for (let y = -h / 2 + 14, row = 0; y < h / 2 - 4; y += 14, row++) {
      g.rect(-w / 2 + P, y, Math.max(2, w - P * 2), 2).fill(0x782c16);
      for (let x = -w / 2 + (row % 2 ? 10 : 20); x < w / 2 - 4; x += 22) {
        g.rect(x, y - 12, 2, 12).fill(0x782c16);
      }
    }
    // Bright pixel cracks & dashed border signaling "cherry bomb breaks this!"
    g.addChild(pixelCrackOverlay(w, h, Math.max(2, Math.floor((w * h) / 2800)), b.id + 5));
    c.addChild(g, pixelDashedRect(w, h, 0xffd166, 0.85));
  } else if (b.kind === 'crate') {
    // Stardew Farm Shipping Crate
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(OUT);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(0xc98b49);
    g.rect(-w / 2 + P * 2, -h / 2 + P * 2, w - P * 4, h - P * 4).fill(0xe0a963);
    // Diagonal wooden cross brace
    g.moveTo(-w / 2 + P * 2, -h / 2 + P * 2).lineTo(w / 2 - P * 2, h / 2 - P * 2)
      .moveTo(w / 2 - P * 2, -h / 2 + P * 2).lineTo(-w / 2 + P * 2, h / 2 - P * 2)
      .stroke({ color: 0x7a481f, width: 4 });
    // Iron corner rivets
    for (const [rx, ry] of [[-w / 2 + P, -h / 2 + P], [w / 2 - P * 2, -h / 2 + P], [-w / 2 + P, h / 2 - P * 2], [w / 2 - P * 2, h / 2 - P * 2]]) {
      g.rect(rx, ry, P, P).fill(0x5c646e);
    }
    c.addChild(g);
  } else if (b.kind === 'spring') {
    // Stardew Bouncy Red-Cap Mushroom / Coiled Spring Pad
    const inner = new PIXI.Container();
    const g = new PIXI.Graphics();
    // Wooden/iron base
    g.rect(-26, 4, 52, 8).fill(OUT);
    g.rect(-23, 6, 46, 4).fill(0x8c552b);
    // Pixel coil stem
    g.rect(-10, -4, 20, 8).fill(0x525a63);
    g.rect(-14, -2, 28, 3).fill(0xd9e0e6);
    g.rect(-14, 2, 28, 3).fill(0x9ca6b0);
    // Vibrant red white-spotted bouncy mushroom cap!
    g.rect(-28, -14, 56, 12).fill(OUT);
    g.rect(-24, -17, 48, 4).fill(OUT);
    g.rect(-25, -13, 50, 9).fill(0xe03d36);
    g.rect(-21, -15, 42, 4).fill(0xf55d4c);
    // Cute pixel white mushroom spots
    g.rect(-16, -13, 6, 4).fill(0xfff5e0);
    g.rect(0, -14, 6, 4).fill(0xfff5e0);
    g.rect(12, -12, 5, 4).fill(0xfff5e0);
    inner.addChild(g);
    inner.position.set(0, 10);
    inner.pivot.set(0, 10);
    c.addChild(inner);
    c.inner = inner;
  } else if (b.kind === 'belt') {
    // Watermill Wooden Conveyor Belt
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(OUT);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(0x7d4c26);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P).fill(0xb87c44);
    // Wooden roller end wheels
    const r = Math.max(6, h / 2 - 2);
    for (const ex of [-w / 2 + r, w / 2 - r]) {
      g.circle(ex, 0, r).fill(0x4a2912).stroke({ color: OUT, width: 3 });
      g.circle(ex, 0, r * 0.45).fill(0xf2c14e);
    }
    c.addChild(g);
  } else if (b.kind === 'fanbody') {
    // Upward fans -> Town Stone Fountain Spout! Sideways fans -> Farm Wooden Windmill Blower!
    const isFountain = Math.sin((b.ang * Math.PI) / 180) < -0.55;
    c.isFountain = isFountain;
    const g = new PIXI.Graphics();
    if (isFountain) {
      // Carved stone garden fountain base & nozzle
      g.rect(-w / 2 - 2, -h / 2, w + 4, h).fill(OUT);
      g.rect(-w / 2 + 2, -h / 2 + 4, w - 4, h - 8).fill(0x8894a3);
      g.rect(-w / 2 + 4, -h / 2 + 6, 6, h - 12).fill(0xb8c4d4);
      g.rect(w / 2 - 4, -h / 2 + 8, 8, h - 16).fill(0x58b8e6);
    } else {
      // Farm oak windmill blower box
      g.rect(-w / 2, -h / 2, w, h).fill(OUT);
      g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(0xa36836);
      g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P).fill(0xd69a5c);
      g.rect(w / 2 - 6, -6, 8, 12).fill(0x4a2912);
    }
    c.addChild(g);
    const blades = new PIXI.Graphics();
    if (isFountain) {
      blades.rect(-4, -h / 2, 8, h).fill({ color: 0x8be0ff, alpha: 0.9 }).stroke({ color: 0xffffff, width: 2 });
    } else {
      blades.rect(-5, -h / 2 - 4, 10, h + 8).fill(0xf2dfc0).stroke({ color: OUT, width: 3 });
    }
    blades.position.set(w / 2 + 4, 0);
    c.addChild(blades);
    c.blades = blades;
  } else if (b.kind === 'rubber') {
    // Pink Stardew Slime-Berry Trampoline Cushion
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x6e1342);
    g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), Math.max(2, h - P * 2)).fill(0xf25ca2);
    g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), P).fill(0xffa8d4);
    // Crisp white bounce dots
    if (w >= h) {
      for (let x = -w / 2 + 14; x < w / 2 - 10; x += 18) g.rect(x, -2, 8, 4).fill(0xfff0f8);
    } else {
      for (let y = -h / 2 + 14; y < h / 2 - 10; y += 18) g.rect(-2, y, 4, 8).fill(0xfff0f8);
    }
    c.addChild(g);
  } else if (b.kind === 'door') {
    // Padlocked Farm Barn Oak Gate
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(OUT);
    g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), Math.max(2, h - P * 2)).fill(0x9e5e2b);
    const long = w >= h;
    if (long) {
      for (let x = -w / 2 + 16; x < w / 2 - 8; x += 18) g.rect(x, -h / 2 + P, 2, h - P * 2).fill(0x5c3416);
    } else {
      for (let y = -h / 2 + 16; y < h / 2 - 8; y += 18) g.rect(-w / 2 + P, y, w - P * 2, 2).fill(0x5c3416);
    }
    // Golden pixel padlock in center
    g.rect(-10, -4, 20, 16).fill(OUT);
    g.rect(-7, -1, 14, 10).fill(0xffcf48);
    g.rect(-6, -12, 12, 8).stroke({ color: 0xffcf48, width: 3 });
    g.rect(-2, 2, 4, 5).fill(OUT);
    c.addChild(g);
  } else if (b.kind === 'button') {
    // Red Farm Pressure Switch
    const cap = new PIXI.Container();
    const cg = new PIXI.Graphics();
    cg.rect(-w / 2 + 6, -14, Math.max(10, w - 12), 14).fill(OUT);
    cg.rect(-w / 2 + 9, -11, Math.max(4, w - 18), 8).fill(0xe8423a);
    cg.rect(-w / 2 + 10, -11, Math.max(4, w - 20), 3).fill(0xff8c7a);
    cap.addChild(cg);
    const base = new PIXI.Graphics();
    base.rect(-w / 2, -2, w, h / 2 + 4).fill(OUT);
    base.rect(-w / 2 + 3, 0, Math.max(2, w - 6), Math.max(2, h / 2)).fill(0x8894a3);
    c.addChild(cap, base);
    c.cap = cap;
  } else if (b.kind === 'glass') {
    // Stardew Greenhouse Glass Pane
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill({ color: 0x9ee8ff, alpha: 0.52 });
    g.rect(-w / 2, -h / 2, w, h).stroke({ color: 0x2c8bb0, width: 3 });
    // Pixel glass specular stripes
    const long = h > w;
    for (let k = -1; k <= 1; k++) {
      const t = k * (long ? h : w) * 0.26;
      if (long) {
        g.rect(-w / 2 + 4, t - 6, 4, 12).fill({ color: 0xffffff, alpha: 0.85 });
        g.rect(-w / 2 + 8, t - 10, 4, 10).fill({ color: 0xffffff, alpha: 0.65 });
      } else {
        g.rect(t - 6, -h / 2 + 4, 12, 4).fill({ color: 0xffffff, alpha: 0.85 });
      }
    }
    c.addChild(g);
  } else if (b.kind === 'oneway') {
    // Village Clothesline (晾衣绳)! Solid top rope edge, colorful pixel laundry hanging beneath, upward pass-through arrows!
    const g = new PIXI.Graphics();
    // Wooden end posts
    g.rect(-w / 2, -h / 2 - 4, 8, h + 16).fill(OUT);
    g.rect(-w / 2 + 2, -h / 2 - 2, 4, h + 12).fill(0x9e6334);
    g.rect(w / 2 - 8, -h / 2 - 4, 8, h + 16).fill(OUT);
    g.rect(w / 2 - 6, -h / 2 - 2, 4, h + 12).fill(0x9e6334);
    // Crisp solid clothesline rope along exact top collision edge (-h/2)
    g.rect(-w / 2 + 4, -h / 2 - 1, w - 8, 6).fill(OUT);
    g.rect(-w / 2 + 6, -h / 2 + 1, w - 12, 2).fill(0xf5e6c4);
    // Cute colorful pixel laundry items hanging under the rope!
    const clothesCols = [0x58c4d9, 0xff8a94, 0xffd166, 0x73c962, 0x5c85d6];
    let ci = 0;
    for (let x = -w / 2 + 26; x < w / 2 - 26; x += 42, ci++) {
      const col = clothesCols[(ci + cur) % clothesCols.length];
      // Clothespin
      g.rect(x - 2, -h / 2 - 2, 4, 6).fill(0xd99c52);
      if (ci % 3 === 0) {
        // Pixel T-shirt
        g.rect(x - 10, -h / 2 + 5, 20, 8).fill(OUT);
        g.rect(x - 7, -h / 2 + 5, 14, 18).fill(OUT);
        g.rect(x - 8, -h / 2 + 6, 16, 5).fill(col);
        g.rect(x - 5, -h / 2 + 6, 10, 15).fill(col);
      } else if (ci % 3 === 1) {
        // Pair of pixel socks
        g.rect(x - 7, -h / 2 + 5, 6, 13).fill(OUT);
        g.rect(x - 5, -h / 2 + 6, 3, 10).fill(0xfff5e0);
        g.rect(x - 5, -h / 2 + 13, 5, 3).fill(col);
        g.rect(x + 2, -h / 2 + 5, 6, 13).fill(OUT);
        g.rect(x + 4, -h / 2 + 6, 3, 10).fill(0xfff5e0);
        g.rect(x + 4, -h / 2 + 13, 5, 3).fill(col);
      } else {
        // Pixel towel
        g.rect(x - 7, -h / 2 + 5, 14, 17).fill(OUT);
        g.rect(x - 5, -h / 2 + 6, 10, 14).fill(col);
        g.rect(x - 5, -h / 2 + 16, 10, 2).fill(0xfff5e0);
      }
    }
    // Bright pixel upward arrows indicating one-way pass-through from below
    for (let x = -w / 2 + 46; x < w / 2 - 34; x += 84) {
      g.rect(x - 2, -h / 2 + 16, 4, 12).fill(0x5ad448);
      g.rect(x - 6, -h / 2 + 14, 12, 4).fill(0x5ad448);
      g.rect(x - 3, -h / 2 + 10, 6, 4).fill(0x8cf573);
    }
    c.addChild(g);
  } else if (b.kind === 'paddle') {
    // Rotating Wooden Windmill Blades (风车扇叶)!
    const g = new PIXI.Graphics();
    // Main timber spar matching exact physics box (w × h)
    g.rect(-w / 2, -h / 2, w, h).fill(OUT);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6).fill(0xa86c36);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, 4).fill(0xd99e5b);
    // Cream-colored windmill sail lattice slats along both blade arms
    for (let x = -w / 2 + 10; x < w / 2 - 10; x += 14) {
      if (Math.abs(x) < 16) continue;
      g.rect(x, -h / 2 + 4, 8, h - 8).fill(0xf2e1bd);
      g.rect(x + 8, -h / 2 + 4, 2, h - 8).fill(0x6e411d);
    }
    // Brass wooden windmill hub in center
    g.rect(-12, -12, 24, 24).fill(OUT);
    g.rect(-9, -9, 18, 18).fill(0x7a481f);
    g.rect(-5, -5, 10, 10).fill(0xffcf48);
    c.addChild(g);
  } else if (b.kind === 'ice') {
    // Winter Frozen Pond Ice Plank
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x286e99);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6).fill(0xb8ecff);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, 5).fill(0xf2fcff);
    for (let x = -w / 2 + 12; x < w / 2 - 16; x += 28) {
      g.rect(x, -h / 2 + 9, 12, 4).fill(0x7fd1f2);
    }
    c.addChild(g);
  } else if (b.kind === 'sponge') {
    // Soft Golden Hay Bale Cushion (dead bounce!)
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x5e3b14);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(0xe8bd48);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P).fill(0xffe07d);
    // Hay strands & twine ties
    for (let x = -w / 2 + 12; x < w / 2 - 10; x += 22) {
      g.rect(x, -h / 2 + P, 3, h - P * 2).fill(0x8c5522);
    }
    for (let y = -h / 2 + 10; y < h / 2 - 8; y += 10) {
      g.rect(-w / 2 + 8, y, Math.max(4, w - 16), 2).fill(0xc9962c);
    }
    c.addChild(g);
  } else if (b.kind === 'glue') {
    // Stardew Green Slime Sap Strip
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x1f5214);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6).fill(0x75d448);
    g.rect(-w / 2 + 4, -h / 2 + 4, Math.max(2, w - 8), 4).fill(0xb8ff8a);
    // Slime drips
    if (w >= h) {
      for (let x = -w / 2 + 12; x < w / 2 - 12; x += 24) {
        g.rect(x, h / 2 - 2, 6, 8).fill(0x75d448);
        g.rect(x + 1, h / 2 + 6, 4, 3).fill(0x4a9e28);
      }
    } else {
      for (let y = -h / 2 + 14; y < h / 2 - 12; y += 26) {
        g.rect(-w / 2 - 6, y, 8, 6).fill(0x75d448);
      }
    }
    c.addChild(g);
  } else if (b.kind === 'laser') {
    // Dwarf Crystal Beam
    const long = w >= h, L = long ? w : h;
    const beam = new PIXI.Container();
    const bg = new PIXI.Graphics();
    if (long) {
      bg.rect(-L / 2 + 6, -7, L - 12, 14).fill({ color: 0xff3b5c, alpha: 0.32 });
      bg.rect(-L / 2 + 6, -3, L - 12, 6).fill(0xff2442);
      bg.rect(-L / 2 + 6, -1, L - 12, 2).fill(0xfff0f5);
    } else {
      bg.rect(-7, -L / 2 + 6, 14, L - 12).fill({ color: 0xff3b5c, alpha: 0.32 });
      bg.rect(-3, -L / 2 + 6, 6, L - 12).fill(0xff2442);
      bg.rect(-1, -L / 2 + 6, 2, L - 12).fill(0xfff0f5);
    }
    beam.addChild(bg);
    const caps = new PIXI.Graphics();
    for (const s of [-1, 1]) {
      const ex = long ? s * (L / 2 - 2) : 0;
      const ey = long ? 0 : s * (L / 2 - 2);
      caps.rect(ex - 9, ey - 9, 18, 18).fill(OUT);
      caps.rect(ex - 6, ey - 6, 12, 12).fill(0x636c7a);
      caps.rect(ex - 3, ey - 3, 6, 6).fill(0xff3859);
    }
    c.addChild(beam, caps);
  } else if (b.kind === 'crumble') {
    // Cracked Sandstone / Fragile Driftwood Plank
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x523b24);
    g.rect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6).fill(0xd4b992);
    g.addChild(pixelCrackOverlay(w, h, 3, b.id + 19));
    c.addChild(g, pixelDashedRect(w, h, 0x523b24, 0.85));
  } else if (b.kind === 'hpblock') {
    // Mine Ore Reinforced Stone Block
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(0x282d38);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, h - P * 2).fill(0x8892a3);
    g.rect(-w / 2 + P, -h / 2 + P, w - P * 2, P).fill(0xb8c3d4);
    // Copper/gold ore flecks
    g.rect(-w / 2 + 8, -h / 2 + 10, 6, 6).fill(0xe69c4c);
    g.rect(w / 2 - 14, h / 2 - 14, 6, 6).fill(0xe69c4c);
    c.addChild(g);
    const cracks = new PIXI.Container();
    c.addChild(cracks);
    const num = new PIXI.Text({
      text: String(b.hp || 1),
      style: { fontFamily: 'monospace', fontSize: 26, fontWeight: 'bold', fill: 0xfff8e6, stroke: { color: 0x2b190e, width: 5 } },
    });
    num.anchor.set(0.5);
    num.rotation = -c.rotation;
    c.addChild(num);
    c.hpText = num;
    c.cracks = cracks;
  } else if (b.kind === 'gate') {
    // Berry-Painted Picket Gate
    const col = PAINT_COLS[b.col || 0];
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill(OUT);
    g.rect(-w / 2 + P, -h / 2 + P, Math.max(2, w - P * 2), Math.max(2, h - P * 2)).fill(col);
    const long = h >= w;
    if (long) {
      for (let y = -h / 2 + 16; y < h / 2 - 8; y += 22) g.rect(-w / 2 + P, y, Math.max(2, w - P * 2), 4).fill({ color: 0xffffff, alpha: 0.35 });
    } else {
      for (let x = -w / 2 + 16; x < w / 2 - 8; x += 22) g.rect(x, -h / 2 + P, 4, Math.max(2, h - P * 2)).fill({ color: 0xffffff, alpha: 0.35 });
    }
    c.addChild(g);
  }

  if (b.bl) {
    const ghost = pixelDashedRect(w, h, b.kind === 'laser' ? 0xff3859 : 0xfff0c2, 0.72);
    c.solid = c.children.slice();
    c.addChildAt(ghost, 0);
  }
  return c;
}

// ── Circle / Gadget Views (ALL 13 Circle Kinds) ──
export function createCircView(o, th) {
  const c = new PIXI.Container();
  c.position.set(o.x * C, o.y * C);

  if (o.kind === 'balloon') {
    const col = [0xe84a5f, 0xffbe2e, 0x3bb4e5, 0x9b59d0][o.id % 4];
    const strLen = o.crate !== undefined ? 1.35 * C - 24 : 34;
    const g = new PIXI.Graphics();
    // Pixel string
    for (let y = 24; y < 24 + strLen; y += 6) {
      g.rect((y % 12 === 0 ? -1 : 1), y, 3, 6).fill(0x52341c);
    }
    // Crisp Pelican Town festival balloon
    g.ellipse(0, 0, 22, 26).fill(OUT);
    g.ellipse(0, 0, 19, 23).fill(col);
    g.rect(-10, -14, 6, 8).fill({ color: 0xffffff, alpha: 0.75 });
    g.rect(-4, 22, 8, 5).fill(OUT);
    g.rect(-2, 23, 4, 3).fill(col);
    c.addChild(g);
    return c;
  }

  if (o.kind === 'bomb') {
    // Iconic Stardew Valley Cherry Bomb!
    const sp = new PIXI.Sprite(canvasToNearestTexture(makePixelCanvas(22, 24, (ctx) => {
      // Round crimson cherry bomb body
      for (let y = 6; y < 22; y++) {
        for (let x = 2; x < 18; x++) {
          const d = Math.hypot(x - 9.5, y - 13.5);
          if (d > 7.6) continue;
          if (d > 6.5) px(ctx, x, y, 1, 1, OUT);
          else if (x + y < 20) px(ctx, x, y, 1, 1, 0xf25244);
          else if (x + y > 26) px(ctx, x, y, 1, 1, 0x8c1914);
          else px(ctx, x, y, 1, 1, 0xd42c24);
        }
      }
      // Glossy pixel shine
      px(ctx, 6, 10, 2, 2, 0xffd6cc);
      // Cap + curved fuse + sizzling pixel spark!
      px(ctx, 8, 5, 4, 2, 0x454d59);
      px(ctx, 10, 3, 2, 2, 0x9e7144);
      px(ctx, 12, 2, 3, 2, 0x9e7144);
      px(ctx, 15, 1, 3, 3, 0xffcf48);
      px(ctx, 16, 2, 1, 1, 0xffffff);
      px(ctx, 18, 0, 1, 1, 0xff5e36);
      px(ctx, 18, 4, 1, 1, 0xff5e36);
    })));
    sp.anchor.set(0.45, 0.58);
    sp.scale.set(3.2);
    c.addChild(sp);
    return c;
  }

  if (o.kind === 'magnet') {
    const ring = pixelDashedRing(MAG_R * C, 0xe84a5f, 0.55);
    c.addChild(ring);
    c.ring = ring;
    const sp = new PIXI.Sprite(canvasToNearestTexture(makePixelCanvas(16, 16, (ctx) => {
      px(ctx, 2, 1, 4, 10, OUT); px(ctx, 10, 1, 4, 10, OUT);
      px(ctx, 3, 10, 10, 5, OUT);
      px(ctx, 3, 2, 2, 4, 0xe8423a); // red pole
      px(ctx, 11, 2, 2, 4, 0x3b85e0); // blue pole
      px(ctx, 3, 6, 2, 5, 0x9ca6b5);
      px(ctx, 11, 6, 2, 5, 0x9ca6b5);
      px(ctx, 4, 11, 8, 3, 0x9ca6b5);
      px(ctx, 5, 12, 6, 1, 0xd4dce6);
    })));
    sp.anchor.set(0.5);
    sp.scale.set(3);
    c.addChild(sp);
    return c;
  }

  if (o.kind === 'bumper') {
    // Stardew Town Toadstool / Brass Target Bumper
    const inner = new PIXI.Container();
    const g = new PIXI.Graphics();
    g.circle(0, 0, 25).fill(OUT);
    g.circle(0, 0, 22).fill(0xffc940);
    g.circle(0, 0, 14).fill(0xe63b32);
    g.circle(0, 0, 7).fill(0xfff5d6);
    g.rect(-6, -18, 4, 4).fill(0xffffff);
    inner.addChild(g);
    c.addChild(inner);
    c.inner = inner;
    return c;
  }

  if (o.kind === 'paint') {
    // Stardew Berry Dye Splash Orb
    const col = PAINT_COLS[o.a || 0];
    const inner = new PIXI.Container();
    const g = new PIXI.Graphics();
    g.circle(0, 0, 23).fill(OUT);
    g.circle(0, 0, 20).fill(col);
    g.rect(-8, -10, 6, 6).fill({ color: 0xffffff, alpha: 0.78 });
    g.rect(14, 16, 6, 6).fill(col);
    g.rect(-18, 14, 5, 5).fill(col);
    inner.addChild(g);
    c.addChild(inner);
    c.pulse = inner;
    c.pulseK = 0.6;
    return c;
  }

  if (o.kind === 'vortex') {
    // Autumn Leaf / Wind Whirlwind
    c.addChild(pixelDashedRing(o.pr * C, 0x3ec4a8, 0.55));
    const swirl = new PIXI.Container();
    const dir = o.a || 1;
    const g = new PIXI.Graphics();
    const R0 = o.pr * C * 0.78;
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 14; i++) {
        const t = i / 14, a = k * 2.09 - dir * t * 4.8, rr = R0 * (1 - t * 0.8);
        g.rect(Math.cos(a) * rr - 3, Math.sin(a) * rr - 3, 6, 6).fill(i % 4 === 0 ? 0xf2a638 : 0x3ec4a8);
      }
    }
    g.circle(0, 0, 8).fill(0x1f8a76);
    swirl.addChild(g);
    c.addChild(swirl);
    c.swirl = swirl;
    c.swirlDir = -dir * 2.6;
    return c;
  }

  if (o.kind === 'hole' || o.kind === 'white') {
    // Void Essence Vortex (hole) / Solar Essence Repulsor (white)
    const hole = o.kind === 'hole';
    c.addChild(pixelDashedRing(o.pr * C, hole ? 0x7b4fd9 : 0xf2b329, 0.55));
    const swirl = new PIXI.Container();
    const g = new PIXI.Graphics();
    if (hole) {
      g.circle(0, 0, 32).fill({ color: 0x5c36b5, alpha: 0.28 });
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 12; i++) {
          const t = i / 12, a = k * 2.09 + t * 4.2, rr = 30 - t * 22;
          g.rect(Math.cos(a) * rr - 3, Math.sin(a) * rr - 3, 6, 6).fill(0xa375ff);
        }
      }
      g.circle(0, 0, 14).fill(0x0d0a17).stroke({ color: 0xc9a8ff, width: 3 });
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.rect(Math.cos(a) * 28 - 3, Math.sin(a) * 28 - 3, 6, 6).fill(0xffcf48);
      }
      g.circle(0, 0, 21).fill(OUT);
      g.circle(0, 0, 18).fill(0xffe066);
      g.circle(0, 0, 10).fill(0xfffbe0);
    }
    swirl.addChild(g);
    c.addChild(swirl);
    c.swirl = swirl;
    c.swirlDir = hole ? -2.4 : 0.9;
    return c;
  }

  if (o.kind === 'ring') {
    const boost = o.k > 1;
    const col = boost ? 0xf29329 : 0x3b9ad9;
    const inner = new PIXI.Container();
    const g = new PIXI.Graphics();
    g.circle(0, 0, 31).stroke({ color: OUT, width: 10 });
    g.circle(0, 0, 31).stroke({ color: col, width: 6 });
    if (o.a !== undefined) {
      const ra = (o.a * Math.PI) / 180, ca = Math.cos(ra), sa = Math.sin(ra);
      const P = (x, y) => [x * ca - y * sa, x * sa + y * ca];
      g.circle(0, 0, 25).fill({ color: 0xffe4ad, alpha: 0.55 });
      const [x1, y1] = P(-15, 0), [x2, y2] = P(14, 0), [x3, y3] = P(2, -11), [x4, y4] = P(2, 11);
      g.moveTo(x1, y1).lineTo(x2, y2).moveTo(x3, y3).lineTo(x2, y2).lineTo(x4, y4).stroke({ color: OUT, width: 9 });
      g.moveTo(x1, y1).lineTo(x2, y2).moveTo(x3, y3).lineTo(x2, y2).lineTo(x4, y4).stroke({ color: col, width: 5 });
    } else {
      const s = boost ? 1 : -1;
      for (const dx of [-7, 5]) {
        g.moveTo(dx - 5 * s, -9).lineTo(dx + 5 * s, 0).lineTo(dx - 5 * s, 9).stroke({ color: col, width: 4 });
      }
    }
    inner.addChild(g);
    c.addChild(inner);
    c.pulse = inner;
    c.pulseK = boost ? 1 : 0.5;
    return c;
  }

  if (o.kind === 'arrow') {
    // Stardew Wooden Trail Signpost Disc
    const g = new PIXI.Graphics();
    g.circle(0, 0, 28).fill(OUT);
    g.circle(0, 0, 24).fill(0xf2d7a0);
    const a = (o.a * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const P = (x, y) => [x * ca - y * sa, x * sa + y * ca];
    const [x1, y1] = P(-15, 0), [x2, y2] = P(14, 0), [x3, y3] = P(3, -10), [x4, y4] = P(3, 10);
    g.moveTo(x1, y1).lineTo(x2, y2).moveTo(x3, y3).lineTo(x2, y2).lineTo(x4, y4).stroke({ color: 0xd9382e, width: 6 });
    c.addChild(g);
    return c;
  }

  if (o.kind === 'flip') {
    // Amethyst Gravity-Flip Crystal Orb
    const inner = new PIXI.Container();
    const g = new PIXI.Graphics();
    g.circle(0, 0, 26).fill(OUT);
    g.circle(0, 0, 23).fill(0xb882ff);
    g.circle(0, 0, 18).fill(0xdcc2ff);
    g.moveTo(-7, 11).lineTo(-7, -11).moveTo(-13, -4).lineTo(-7, -12).lineTo(-1, -4)
      .moveTo(7, -11).lineTo(7, 11).moveTo(1, 4).lineTo(7, 12).lineTo(13, 4)
      .stroke({ color: 0x3a1c6e, width: 4 });
    inner.addChild(g);
    c.addChild(inner);
    c.pulse = inner;
    c.pulseK = 0.7;
    return c;
  }

  if (o.kind === 'pend') {
    // Swinging Farm Brass Bell / Lantern Pendulum
    c.position.set(o.px * C, o.py * C);
    const rope = new PIXI.Graphics();
    c.addChild(rope);
    const pivot = new PIXI.Graphics();
    pivot.rect(-8, -8, 16, 16).fill(OUT);
    pivot.rect(-5, -5, 10, 10).fill(0x8894a3);
    c.addChild(pivot);
    const bob = new PIXI.Container();
    const bg = new PIXI.Graphics();
    bg.circle(0, 0, 28).fill(OUT);
    bg.circle(0, 0, 24).fill(0xc98b32);
    bg.circle(0, 0, 18).fill(0xf2be52);
    bg.rect(-10, -14, 6, 8).fill(0xfff2bf);
    bob.addChild(bg);
    c.addChild(bob);
    c.rope = rope;
    c.bob = bob;
    return c;
  }

  if (o.kind === 'bubble') {
    const g = new PIXI.Graphics();
    g.circle(0, 0, 25).fill({ color: 0x99e2ff, alpha: 0.36 });
    g.circle(0, 0, 25).stroke({ color: 0x3aa6d9, width: 3 });
    g.rect(-12, -14, 7, 5).fill(0xffffff);
    g.rect(8, 10, 4, 4).fill({ color: 0xffffff, alpha: 0.85 });
    c.addChild(g);
    return c;
  }

  void th;
  return null;
}

export function createCannonView(cn) {
  const c = new PIXI.Container();
  c.position.set(cn.x * C, cn.y * C);
  const barrel = new PIXI.Container();
  barrel.rotation = (cn.ang * Math.PI) / 180;
  const bg = new PIXI.Graphics();
  bg.rect(-20, -18, 66, 36).fill(OUT);
  bg.rect(-16, -14, 58, 28).fill(0x4a5568);
  bg.rect(-16, -14, 58, 6).fill(0x7c8aa3);
  bg.rect(38, -21, 10, 42).fill(OUT);
  bg.rect(40, -18, 6, 36).fill(0xe6483e);
  barrel.addChild(bg);
  c.addChild(barrel);
  // Wooden Stardew cart wheel
  const wg = new PIXI.Graphics();
  wg.circle(0, 0, 21).fill(OUT);
  wg.circle(0, 0, 17).fill(0xb87b40);
  wg.circle(0, 0, 11).fill(0x7d4c24);
  wg.circle(0, 0, 5).fill(0xffcf48);
  c.addChild(wg);
  c.barrel = barrel;
  return c;
}

export function createZoneView(z) {
  const c = new PIXI.Container();
  c.position.set(z.cx * C, z.cy * C);
  c.rotation = Math.atan2(z.sin, z.cos);
  const w = z.hw * 2 * C, h = z.hh * 2 * C;

  if (z.kind === 'vac') {
    // Stardew Starlight Zero-G Field
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill({ color: 0x161a33, alpha: 0.84 });
    g.rect(-w / 2, -h / 2, w, h).stroke({ color: 0x7b8ec9, width: 4 });
    c.addChild(g);
    const stars = new PIXI.Container();
    const rr = mulberry(z.id + 9);
    const n = Math.max(4, Math.round((w * h) / 7500));
    for (let i = 0; i < n; i++) {
      const s = new PIXI.Graphics();
      const col = i % 3 ? 0xfff8d6 : 0x7be0ff;
      s.rect(-6, -2, 12, 4).fill(col);
      s.rect(-2, -6, 4, 12).fill(col);
      s.position.set((rr() - 0.5) * (w - 24), (rr() - 0.5) * (h - 24));
      s.ph = rr() * 6;
      stars.addChild(s);
    }
    c.addChild(stars);
    c.stars = stars;
  } else if (z.kind === 'water') {
    // Village Pond / River Water Zone
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill({ color: 0x45b8eb, alpha: 0.44 });
    g.rect(-w / 2, -h / 2, w, 6).fill({ color: 0xd4f7ff, alpha: 0.85 });
    g.rect(-w / 2, -h / 2, w, h).stroke({ color: 0x2478a8, width: 3 });
    c.addChild(g);
    const waves = new PIXI.Graphics();
    c.addChild(waves);
    c.waves = waves; c.ww = w; c.wh = h;
  } else if (z.kind === 'anti') {
    // Junimo Updraft Lavender Field
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill({ color: 0xb88aff, alpha: 0.25 });
    c.addChild(g, pixelDashedRect(w, h, 0x9b66f2, 0.8));
    const ups = new PIXI.Graphics();
    c.addChild(ups);
    c.ups = ups; c.ww = w; c.wh = h;
  } else if (z.kind === 'gz') {
    const m = z.m || 1, moon = m < 0.6, heavy = m > 1.5;
    const col = moon ? 0xf2d16b : heavy ? 0x4a4f5c : 0x2fb39a;
    const edge = moon ? 0xd9a826 : heavy ? 0x2d3140 : 0x1f8a76;
    const g = new PIXI.Graphics();
    g.rect(-w / 2, -h / 2, w, h).fill({ color: col, alpha: 0.22 });
    c.addChild(g, pixelDashedRect(w, h, edge, 0.85));
    const arrows = new PIXI.Graphics();
    c.addChild(arrows);
    c.gzArrows = arrows; c.ww = w; c.wh = h; c.ga = ((z.ga ?? 90) * Math.PI) / 180; c.gm = m; c.gcol = edge;
  }
  return c;
}

export function createWarpView(wp) {
  // Junimo Ribbon Warp Gates
  const c = new PIXI.Container();
  const col = [0x1fc4b3, 0xf25c9b, 0x4b87e8][wp.id % 3];
  const L = wp.len * C;
  for (const [x, y] of [[wp.ax, wp.ay], [wp.bx, wp.by]]) {
    const p = new PIXI.Container();
    p.position.set(x * C, y * C);
    p.rotation = (wp.ang * Math.PI) / 180;
    const g = new PIXI.Graphics();
    g.rect(-L / 2, -7, L, 14).fill({ color: col, alpha: 0.28 });
    g.rect(-L / 2, -3, L, 6).fill(col);
    g.rect(-L / 2, -1, L, 2).fill(0xffffff);
    for (const s of [-1, 1]) {
      g.rect(s * L / 2 - 5, -12, 10, 24).fill(OUT);
      g.rect(s * L / 2 - 3, -9, 6, 18).fill(0xd99e5b);
    }
    p.addChild(g);
    c.addChild(p);
  }
  return c;
}

export function createPortalView(p) {
  // Wizard's Obelisk Rune Portal
  const c = new PIXI.Container();
  c.position.set(p.x * C, p.y * C);
  const col = p.c ? 0xf29329 : 0x9b59d0;
  const spin = new PIXI.Container();
  const g = new PIXI.Graphics();
  g.circle(0, 0, 26).fill({ color: col, alpha: 0.24 });
  g.circle(0, 0, 26).stroke({ color: OUT, width: 4 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 3.5;
    const rr = 4 + i * 1.3;
    g.rect(Math.cos(a) * rr - 3, Math.sin(a) * rr - 3, 6, 6).fill(i % 2 ? col : 0xfff5d6);
  }
  spin.addChild(g);
  c.addChild(spin);
  c.spin = spin;
  const arr = new PIXI.Graphics();
  const a = (p.ang * Math.PI) / 180, ax = Math.cos(a), ay = Math.sin(a);
  const tipx = ax * 42, tipy = ay * 42;
  arr.moveTo(ax * 28, ay * 28).lineTo(tipx, tipy)
    .moveTo(tipx - ax * 9 - ay * 7, tipy - ay * 9 + ax * 7).lineTo(tipx, tipy).lineTo(tipx - ax * 9 + ay * 7, tipy - ay * 9 - ax * 7)
    .stroke({ color: col, width: 5 });
  c.addChild(arr);
  return c;
}
