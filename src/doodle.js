// Stardew Valley pixel-art palette, 40 world themes (8 stations × 5 worlds), and crisp pixel UI primitives.
// Keeps exported symbol compatibility (THEMES with 40 entries, mulberry, Boil, boilTick) for checks.
import * as PIXI from 'pixi.js';

export const STATIONS = [
  { id: 'square', index: 0, startWorld: 0, starGate: 0,   mapX: 48,  mapY: 158, cat: 'tabby' },
  { id: 'river',  index: 1, startWorld: 5, starGate: 12,  mapX: 98,  mapY: 100, cat: 'calico' },
  { id: 'beach',  index: 2, startWorld: 10, starGate: 28, mapX: 48,  mapY: 62,  cat: 'tuxedo' },
  { id: 'farm',   index: 3, startWorld: 15, starGate: 48, mapX: 162, mapY: 124, cat: 'calico' },
  { id: 'woods',  index: 4, startWorld: 20, starGate: 72, mapX: 256, mapY: 146, cat: 'tabby' },
  { id: 'mines',  index: 5, startWorld: 25, starGate: 100, mapX: 179, mapY: 64, cat: 'tuxedo' },
  { id: 'wizard', index: 6, startWorld: 30, starGate: 135, mapX: 240, mapY: 82, cat: 'tuxedo' },
  { id: 'summit', index: 7, startWorld: 35, starGate: 175, mapX: 274, mapY: 56, cat: 'tabby' },
];

export function stationOfWorld(w) {
  return STATIONS[Math.max(0, Math.min(STATIONS.length - 1, Math.floor(w / 5)))];
}

// 40 Stardew themes (5 time-of-day / weather moods per station).
export const THEMES = [
  // ── Station 1 (Worlds 1–5): Town Square Court ──
  { kind: 'square_morn', station: 'square', sub: 0, night: false, bg: 0x87ceeb, skyTop: 0x5caee6, skyMid: 0x99d9f2, skyBot: 0xd9f2d0, sunCol: 0xfff0a0, cloudCol: 0xfffdf5, mtFar: 0x7ea8b8, mtNear: 0x5d9468, groundTop: 0x6ea844, groundSoil: 0x9e6a3c, wallFill: 0xc2935b, wallEdge: 0x543118, wallHi: 0xe6be84, ink: 0x3b2110, hatch: 0xd47b34, hatch2: 0x5aa343, soft: 0x8b6747, junimo: 0x6ed446, cat: 'tabby' },
  { kind: 'square_noon', station: 'square', sub: 1, night: false, bg: 0x79c6ea, skyTop: 0x4ba2e0, skyMid: 0x8fd4f5, skyBot: 0xd4f0d8, sunCol: 0xffe875, cloudCol: 0xffffff, mtFar: 0x76a2b5, mtNear: 0x568d60, groundTop: 0x67a43e, groundSoil: 0x996538, wallFill: 0xb98a55, wallEdge: 0x4d2c15, wallHi: 0xdfb47a, ink: 0x3b2110, hatch: 0xc9732c, hatch2: 0x4e9b3a, soft: 0x846042, junimo: 0x73dc4b, cat: 'tabby' },
  { kind: 'square_breeze', station: 'square', sub: 2, night: false, bg: 0x96d4dc, skyTop: 0x65b5c9, skyMid: 0xa6dce0, skyBot: 0xe8f3cc, sunCol: 0xfff3b0, cloudCol: 0xfffaf0, mtFar: 0x84a5b0, mtNear: 0x679c68, groundTop: 0x78ad48, groundSoil: 0xa36e3e, wallFill: 0xc99c63, wallEdge: 0x59341a, wallHi: 0xebd094, ink: 0x3b2110, hatch: 0xd98338, hatch2: 0x62ab46, soft: 0x8f6b4b, junimo: 0x65cc48, cat: 'calico' },
  { kind: 'square_gold', station: 'square', sub: 3, night: false, bg: 0xf0b878, skyTop: 0xd87b58, skyMid: 0xf2aa68, skyBot: 0xfde29e, sunCol: 0xffe484, cloudCol: 0xffebd0, mtFar: 0x9c7288, mtNear: 0x7a6a58, groundTop: 0x789c3e, groundSoil: 0x8f5932, wallFill: 0xbd844e, wallEdge: 0x4a2713, wallHi: 0xe5b178, ink: 0x3b2110, hatch: 0xd96b2b, hatch2: 0x5d943c, soft: 0x875f3f, junimo: 0x7ad648, cat: 'tabby' },
  { kind: 'square_fest', station: 'square', sub: 4, night: true,  bg: 0x3b3564, skyTop: 0x1e2048, skyMid: 0x3d386e, skyBot: 0x7a5278, sunCol: 0xfff2b2, cloudCol: 0x9479a6, mtFar: 0x3a3763, mtNear: 0x2f434a, groundTop: 0x47733a, groundSoil: 0x6b4528, wallFill: 0x9c7046, wallEdge: 0x2c190d, wallHi: 0xc99c6b, ink: 0xfff4d9, hatch: 0xf2a63b, hatch2: 0x7bd45c, soft: 0xb39a7d, junimo: 0x82e655, cat: 'tuxedo' },

  // ── Station 2 (Worlds 6–10): Pelican River ──
  { kind: 'river_dawn', station: 'river', sub: 0, night: false, bg: 0xa6d8e0, skyTop: 0x6fb2cf, skyMid: 0xaddde6, skyBot: 0xf5e8c8, sunCol: 0xfff2b3, cloudCol: 0xfffaf0, mtFar: 0x7a9eb2, mtNear: 0x578c6c, groundTop: 0x61a04a, groundSoil: 0x8c6340, wallFill: 0x8c9ca6, wallEdge: 0x39454f, wallHi: 0xb8c7cf, ink: 0x2b2418, hatch: 0x3d8ec4, hatch2: 0x5ca34c, soft: 0x6d7d82, junimo: 0x5cd46e, cat: 'calico' },
  { kind: 'river_noon', station: 'river', sub: 1, night: false, bg: 0x82cde8, skyTop: 0x4aa3dc, skyMid: 0x8cd5ee, skyBot: 0xd0f0e2, sunCol: 0xfff08a, cloudCol: 0xffffff, mtFar: 0x6e9ab5, mtNear: 0x4d8a64, groundTop: 0x5ba144, groundSoil: 0x8a5f3c, wallFill: 0x8496a1, wallEdge: 0x33404a, wallHi: 0xb0c2cc, ink: 0x2b2418, hatch: 0x2f87bf, hatch2: 0x4e9c46, soft: 0x677a82, junimo: 0x64d95b, cat: 'tabby' },
  { kind: 'river_willow', station: 'river', sub: 2, night: false, bg: 0x98d6ce, skyTop: 0x5caeb5, skyMid: 0x9cdbd1, skyBot: 0xdff2cc, sunCol: 0xfff6b8, cloudCol: 0xf7fff7, mtFar: 0x739c9e, mtNear: 0x518c67, groundTop: 0x62a852, groundSoil: 0x8f6440, wallFill: 0x909e99, wallEdge: 0x384742, wallHi: 0xbbc7c2, ink: 0x2b2418, hatch: 0x3aa396, hatch2: 0x6ab346, soft: 0x6e827a, junimo: 0x6ae06e, cat: 'calico' },
  { kind: 'river_dusk', station: 'river', sub: 3, night: false, bg: 0xe69f78, skyTop: 0x6f558a, skyMid: 0xd98468, skyBot: 0xfad28e, sunCol: 0xffe27a, cloudCol: 0xffd5a6, mtFar: 0x785a7d, mtNear: 0x4f635c, groundTop: 0x5d873e, groundSoil: 0x7a4e32, wallFill: 0x948078, wallEdge: 0x3d2e28, wallHi: 0xc2aca3, ink: 0x2e1e14, hatch: 0xe07b39, hatch2: 0x4ca396, soft: 0x856c63, junimo: 0x78e05a, cat: 'tabby' },
  { kind: 'river_firefly', station: 'river', sub: 4, night: true, bg: 0x243454, skyTop: 0x141d38, skyMid: 0x25385c, skyBot: 0x43607d, sunCol: 0xfff4bd, cloudCol: 0x587196, mtFar: 0x263854, mtNear: 0x234548, groundTop: 0x3a6e44, groundSoil: 0x573b26, wallFill: 0x6f8294, wallEdge: 0x24303b, wallHi: 0x9bb0c2, ink: 0xf2f6ff, hatch: 0x66c4e6, hatch2: 0xf5d158, soft: 0x91a8bf, junimo: 0x84f073, cat: 'tuxedo' },

  // ── Station 3 (Worlds 11–15): Beach Pier ──
  { kind: 'beach_morn', station: 'beach', sub: 0, night: false, bg: 0x82d6eb, skyTop: 0x42a8dc, skyMid: 0x8adcf0, skyBot: 0xdcf6f2, sunCol: 0xfff6a8, cloudCol: 0xffffff, mtFar: 0x6ca9c4, mtNear: 0x4ba0b8, groundTop: 0xe8c987, groundSoil: 0xc99c58, wallFill: 0xb88b5a, wallEdge: 0x523519, wallHi: 0xdeb582, ink: 0x362210, hatch: 0x2d9bd6, hatch2: 0xe67a45, soft: 0x997c57, junimo: 0x58d4b4, cat: 'tuxedo' },
  { kind: 'beach_noon', station: 'beach', sub: 1, night: false, bg: 0x64c8e8, skyTop: 0x2f95d6, skyMid: 0x70cff0, skyBot: 0xc2f0f7, sunCol: 0xffeb7a, cloudCol: 0xffffff, mtFar: 0x5d9dc2, mtNear: 0x3d94b3, groundTop: 0xebd08c, groundSoil: 0xc79954, wallFill: 0xb38452, wallEdge: 0x4d2f14, wallHi: 0xd9ad78, ink: 0x362210, hatch: 0x2489c9, hatch2: 0xf08a38, soft: 0x8f7452, junimo: 0x5ce0a8, cat: 'tabby' },
  { kind: 'beach_breeze', station: 'beach', sub: 2, night: false, bg: 0x8cdce0, skyTop: 0x4bb5c9, skyMid: 0x91e0e3, skyBot: 0xe3f7e8, sunCol: 0xfff5b5, cloudCol: 0xfaffff, mtFar: 0x6eabba, mtNear: 0x4e9ca8, groundTop: 0xebd496, groundSoil: 0xc9a05d, wallFill: 0xc29869, wallEdge: 0x593a1d, wallHi: 0xe6c293, ink: 0x362210, hatch: 0x33a6b8, hatch2: 0xe86b58, soft: 0x967e5e, junimo: 0x62db96, cat: 'calico' },
  { kind: 'beach_coral', station: 'beach', sub: 3, night: false, bg: 0xf2a27c, skyTop: 0xb85c78, skyMid: 0xf09373, skyBot: 0xfcd795, sunCol: 0xffe485, cloudCol: 0xffdec2, mtFar: 0x946282, mtNear: 0x7a5c78, groundTop: 0xdeb078, groundSoil: 0xb07c48, wallFill: 0xa6734e, wallEdge: 0x452614, wallHi: 0xcf9b72, ink: 0x361c10, hatch: 0xe8634a, hatch2: 0x48a8b8, soft: 0x8f6b56, junimo: 0x7ae078, cat: 'tabby' },
  { kind: 'beach_moon', station: 'beach', sub: 4, night: true,  bg: 0x1c3152, skyTop: 0x101d36, skyMid: 0x1f385c, skyBot: 0x386182, sunCol: 0xf2f7ff, cloudCol: 0x4b6e91, mtFar: 0x203957, mtNear: 0x1c455c, groundTop: 0x9e8c68, groundSoil: 0x736044, wallFill: 0x7d654d, wallEdge: 0x2b1e12, wallHi: 0xa68d70, ink: 0xf2f7ff, hatch: 0x5fd4e8, hatch2: 0xffc857, soft: 0x8ea6bf, junimo: 0x6be8c4, cat: 'tuxedo' },

  // ── Station 4 (Worlds 16–20): Farm & Barn ──
  { kind: 'farm_spring', station: 'farm', sub: 0, night: false, bg: 0x9ad6e3, skyTop: 0x5caee0, skyMid: 0x9cdaf0, skyBot: 0xecf5c9, sunCol: 0xfff094, cloudCol: 0xfffef7, mtFar: 0x82a8a8, mtNear: 0x689e5c, groundTop: 0x7db342, groundSoil: 0xa66d3c, wallFill: 0xb85842, wallEdge: 0x521f14, wallHi: 0xde8168, ink: 0x3b1f10, hatch: 0xc95238, hatch2: 0x75ad36, soft: 0x8f6a48, junimo: 0x6ed446, cat: 'calico' },
  { kind: 'farm_sun', station: 'farm', sub: 1, night: false, bg: 0xb8dfcc, skyTop: 0x64b3d4, skyMid: 0xb0e0d4, skyBot: 0xf7ecc0, sunCol: 0xffe878, cloudCol: 0xfffcf2, mtFar: 0x89a69c, mtNear: 0x739c54, groundTop: 0x8ab540, groundSoil: 0xa86e3b, wallFill: 0xc48b47, wallEdge: 0x543312, wallHi: 0xe8b572, ink: 0x3b1f10, hatch: 0xd9872b, hatch2: 0xb84835, soft: 0x916e46, junimo: 0x7ee04a, cat: 'tabby' },
  { kind: 'farm_wheat', station: 'farm', sub: 2, night: false, bg: 0xf2c982, skyTop: 0xd98f52, skyMid: 0xf2bd74, skyBot: 0xfde8a6, sunCol: 0xffe885, cloudCol: 0xffefd1, mtFar: 0xb08a72, mtNear: 0x9c824c, groundTop: 0xc49c3d, groundSoil: 0x946032, wallFill: 0xb5533c, wallEdge: 0x4d1d12, wallHi: 0xdb7a60, ink: 0x381d0f, hatch: 0xd46a2c, hatch2: 0x8f9e34, soft: 0x8c6742, junimo: 0x74d648, cat: 'calico' },
  { kind: 'farm_amber', station: 'farm', sub: 3, night: false, bg: 0xeb9e67, skyTop: 0xb85842, skyMid: 0xe68c57, skyBot: 0xfad289, sunCol: 0xffde70, cloudCol: 0xffd7b0, mtFar: 0x91616b, mtNear: 0x826046, groundTop: 0xb88435, groundSoil: 0x855029, wallFill: 0xab4935, wallEdge: 0x471a10, wallHi: 0xd46d57, ink: 0x361a0e, hatch: 0xdb622e, hatch2: 0xe0a834, soft: 0x875d3e, junimo: 0x82de4e, cat: 'calico' },
  { kind: 'farm_twilight', station: 'farm', sub: 4, night: true, bg: 0x3d2f52, skyTop: 0x201936, skyMid: 0x45325c, skyBot: 0x8f555e, sunCol: 0xffdf8e, cloudCol: 0x9c6e7c, mtFar: 0x40314f, mtNear: 0x3d3b38, groundTop: 0x6b6b32, groundSoil: 0x5c3a22, wallFill: 0x8c4635, wallEdge: 0x30140d, wallHi: 0xb86a56, ink: 0xfff2d6, hatch: 0xf29f3d, hatch2: 0x8ad452, soft: 0xb8967c, junimo: 0x8ef05b, cat: 'tuxedo' },

  // ── Station 5 (Worlds 21–25): Secret Woods ──
  { kind: 'woods_canopy', station: 'woods', sub: 0, night: false, bg: 0x467860, skyTop: 0x285447, skyMid: 0x467d64, skyBot: 0x87b88a, sunCol: 0xe8f5a8, cloudCol: 0xb8dbb8, mtFar: 0x2f5e4d, mtNear: 0x244d3c, groundTop: 0x4c8a45, groundSoil: 0x5c432c, wallFill: 0x688062, wallEdge: 0x223320, wallHi: 0x92ab8a, ink: 0xf0f7e6, hatch: 0x73c962, hatch2: 0xe8c456, soft: 0x8fb092, junimo: 0x7df062, cat: 'tabby' },
  { kind: 'woods_beam', station: 'woods', sub: 1, night: false, bg: 0x568c6e, skyTop: 0x326654, skyMid: 0x569172, skyBot: 0xa2cc96, sunCol: 0xf5f7b0, cloudCol: 0xcce8c5, mtFar: 0x3a6e58, mtNear: 0x2c5944, groundTop: 0x599648, groundSoil: 0x63482f, wallFill: 0x738a68, wallEdge: 0x263822, wallHi: 0x9db591, ink: 0xf2fae8, hatch: 0x84d468, hatch2: 0x58c4b8, soft: 0x98b89a, junimo: 0x84f56b, cat: 'calico' },
  { kind: 'woods_mist', station: 'woods', sub: 2, night: false, bg: 0x4c7a78, skyTop: 0x2c575c, skyMid: 0x4e8280, skyBot: 0x94bfba, sunCol: 0xdff5e8, cloudCol: 0xc2e0dc, mtFar: 0x356163, mtNear: 0x284d4a, groundTop: 0x49855c, groundSoil: 0x544434, wallFill: 0x64807c, wallEdge: 0x203330, wallHi: 0x8faaa6, ink: 0xedf7f5, hatch: 0x62cfc4, hatch2: 0x9cd966, soft: 0x8cb0ac, junimo: 0x6ef09c, cat: 'tuxedo' },
  { kind: 'woods_glow', station: 'woods', sub: 3, night: true,  bg: 0x244240, skyTop: 0x13292b, skyMid: 0x234745, skyBot: 0x3f6e62, sunCol: 0xdcf7b0, cloudCol: 0x4a756c, mtFar: 0x1d3b3b, mtNear: 0x16302d, groundTop: 0x396b45, groundSoil: 0x473524, wallFill: 0x516e5a, wallEdge: 0x18261c, wallHi: 0x789982, ink: 0xeefae6, hatch: 0x95f06e, hatch2: 0xf5d662, soft: 0x80a68d, junimo: 0x96ff78, cat: 'tabby' },
  { kind: 'woods_shrine', station: 'woods', sub: 4, night: true, bg: 0x1d363d, skyTop: 0x0f1f29, skyMid: 0x1d3a42, skyBot: 0x385e61, sunCol: 0xfff4c2, cloudCol: 0x436770, mtFar: 0x183038, mtNear: 0x142b2e, groundTop: 0x35634b, groundSoil: 0x423326, wallFill: 0x556f73, wallEdge: 0x182629, wallHi: 0x7e9ca1, ink: 0xf0faf5, hatch: 0x78e8c8, hatch2: 0xffd166, soft: 0x84a6a8, junimo: 0x75f5b0, cat: 'calico' },

  // ── Station 6 (Worlds 26–30): Mountain Mines ──
  { kind: 'mines_earth', station: 'mines', sub: 0, night: true, bg: 0x3a2d28, skyTop: 0x211815, skyMid: 0x382a24, skyBot: 0x543f35, sunCol: 0xffd078, cloudCol: 0x634d42, mtFar: 0x2e221d, mtNear: 0x241a16, groundTop: 0x755945, groundSoil: 0x4f3829, wallFill: 0x78655a, wallEdge: 0x2b211c, wallHi: 0xa38e81, ink: 0xf7eadb, hatch: 0xe69c4c, hatch2: 0x8cd466, soft: 0xa68e7e, junimo: 0x82e058, cat: 'tuxedo' },
  { kind: 'mines_copper', station: 'mines', sub: 1, night: true, bg: 0x402c22, skyTop: 0x241712, skyMid: 0x402b20, skyBot: 0x63412e, sunCol: 0xffbe63, cloudCol: 0x73503b, mtFar: 0x332119, mtNear: 0x261812, groundTop: 0x80573e, groundSoil: 0x573725, wallFill: 0x856450, wallEdge: 0x302016, wallHi: 0xb38e76, ink: 0xfff0de, hatch: 0xf28d3d, hatch2: 0x66c9b8, soft: 0xb0907a, junimo: 0xf2b84b, cat: 'tabby' },
  { kind: 'mines_amethyst', station: 'mines', sub: 2, night: true, bg: 0x2e2340, skyTop: 0x191226, skyMid: 0x2e2242, skyBot: 0x4b3869, sunCol: 0xe3b8ff, cloudCol: 0x5c467d, mtFar: 0x261c36, mtNear: 0x1d152b, groundTop: 0x5f4d78, groundSoil: 0x3d3052, wallFill: 0x6c5c85, wallEdge: 0x231b30, wallHi: 0x9786b3, ink: 0xf5edff, hatch: 0xc48cff, hatch2: 0x6be0cf, soft: 0x9e8eb8, junimo: 0xb882ff, cat: 'tuxedo' },
  { kind: 'mines_frost', station: 'mines', sub: 3, night: true, bg: 0x1f3347, skyTop: 0x111e2e, skyMid: 0x1f364d, skyBot: 0x345978, sunCol: 0xc2f0ff, cloudCol: 0x477194, mtFar: 0x1a2e42, mtNear: 0x132436, groundTop: 0x5c85a6, groundSoil: 0x3a5973, wallFill: 0x5c7c96, wallEdge: 0x1d2d3b, wallHi: 0x8cb0cc, ink: 0xebf8ff, hatch: 0x66d4f2, hatch2: 0xffd166, soft: 0x8eaac2, junimo: 0x6ee3f5, cat: 'calico' },
  { kind: 'mines_ember', station: 'mines', sub: 4, night: true, bg: 0x3b1f24, skyTop: 0x211013, skyMid: 0x3d1e24, skyBot: 0x6b3233, sunCol: 0xffa652, cloudCol: 0x7d3f3d, mtFar: 0x30171c, mtNear: 0x241014, groundTop: 0x734540, groundSoil: 0x4a2926, wallFill: 0x7a514c, wallEdge: 0x2b1816, wallHi: 0xa87972, ink: 0xfff0e8, hatch: 0xff7357, hatch2: 0xffcc52, soft: 0xb08680, junimo: 0xff9457, cat: 'tabby' },

  // ── Station 7 (Worlds 31–35): Wizard's Tower ──
  { kind: 'wiz_study', station: 'wizard', sub: 0, night: true, bg: 0x2d244d, skyTop: 0x181330, skyMid: 0x2e2452, skyBot: 0x503e7d, sunCol: 0xffe49e, cloudCol: 0x685499, mtFar: 0x241d40, mtNear: 0x1c1633, groundTop: 0x5c4c82, groundSoil: 0x3b2f59, wallFill: 0x6a5b8f, wallEdge: 0x221b36, wallHi: 0x9788bd, ink: 0xf7f0ff, hatch: 0xb388ff, hatch2: 0x5ce0c4, soft: 0xa293c4, junimo: 0xa87eff, cat: 'tuxedo' },
  { kind: 'wiz_terrace', station: 'wizard', sub: 1, night: true, bg: 0x252d57, skyTop: 0x131836, skyMid: 0x263161, skyBot: 0x455691, sunCol: 0xfff0b0, cloudCol: 0x5c6eab, mtFar: 0x1f274a, mtNear: 0x171e3b, groundTop: 0x4e5d8c, groundSoil: 0x323d61, wallFill: 0x616e99, wallEdge: 0x1d2338, wallHi: 0x8f9ec9, ink: 0xf0f4ff, hatch: 0x7ab4ff, hatch2: 0xffd166, soft: 0x93a2cc, junimo: 0x75c6ff, cat: 'tuxedo' },
  { kind: 'wiz_nebula', station: 'wizard', sub: 2, night: true, bg: 0x38204d, skyTop: 0x1f102e, skyMid: 0x3c2154, skyBot: 0x6e3a7a, sunCol: 0xffc2e8, cloudCol: 0x874e91, mtFar: 0x2e1940, mtNear: 0x221230, groundTop: 0x69457a, groundSoil: 0x452b52, wallFill: 0x78558a, wallEdge: 0x291933, wallHi: 0xa682b8, ink: 0xfff0fa, hatch: 0xf078c8, hatch2: 0x78e8d4, soft: 0xb390c2, junimo: 0xf27ed4, cat: 'calico' },
  { kind: 'wiz_rune', station: 'wizard', sub: 3, night: true, bg: 0x1f3647, skyTop: 0x101f2b, skyMid: 0x203b4f, skyBot: 0x396378, sunCol: 0xa8ffe6, cloudCol: 0x4c7c91, mtFar: 0x193040, mtNear: 0x132430, groundTop: 0x446d78, groundSoil: 0x2b4852, wallFill: 0x587d87, wallEdge: 0x1b2c30, wallHi: 0x85abb5, ink: 0xebfcff, hatch: 0x5ce8c6, hatch2: 0xffcb5c, soft: 0x8eb2bd, junimo: 0x5cf0c8, cat: 'tuxedo' },
  { kind: 'wiz_astral', station: 'wizard', sub: 4, night: true, bg: 0x1b193d, skyTop: 0x0d0c24, skyMid: 0x1e1b47, skyBot: 0x3f3675, sunCol: 0xffe88c, cloudCol: 0x554b8f, mtFar: 0x171536, mtNear: 0x111029, groundTop: 0x4d467d, groundSoil: 0x312c54, wallFill: 0x5d578c, wallEdge: 0x1c1933, wallHi: 0x8b84bd, ink: 0xf7f5ff, hatch: 0xffd166, hatch2: 0xa88aff, soft: 0x9992c7, junimo: 0xffe066, cat: 'tuxedo' },

  // ── Station 8 (Worlds 36–40): Starry Summit ──
  { kind: 'sum_dawn', station: 'summit', sub: 0, night: false, bg: 0x99c9e8, skyTop: 0x4e8bc9, skyMid: 0x96c7e8, skyBot: 0xf7dfc2, sunCol: 0xfff0a3, cloudCol: 0xfff8f0, mtFar: 0x6f8eb0, mtNear: 0x4f786b, groundTop: 0x6da65a, groundSoil: 0x7d6b59, wallFill: 0x8d9aa6, wallEdge: 0x36404a, wallHi: 0xbdc9d4, ink: 0x24211c, hatch: 0x4d9de0, hatch2: 0xe89b3c, soft: 0x7a8994, junimo: 0x78e058, cat: 'tabby' },
  { kind: 'sum_cloud', station: 'summit', sub: 1, night: false, bg: 0x84c4ec, skyTop: 0x3b84cc, skyMid: 0x84c6f0, skyBot: 0xe6f4ff, sunCol: 0xfff4a8, cloudCol: 0xffffff, mtFar: 0x668cb5, mtNear: 0x4a7870, groundTop: 0x64a356, groundSoil: 0x756657, wallFill: 0x8899a8, wallEdge: 0x313e4a, wallHi: 0xb8c9d9, ink: 0x212429, hatch: 0x3892de, hatch2: 0x5bb85c, soft: 0x738594, junimo: 0x6ee364, cat: 'calico' },
  { kind: 'sum_gold', station: 'summit', sub: 2, night: false, bg: 0xf0ab73, skyTop: 0x825587, skyMid: 0xe08963, skyBot: 0xfcd792, sunCol: 0xffe880, cloudCol: 0xffe1bd, mtFar: 0x7c5a7a, mtNear: 0x595e5c, groundTop: 0x749646, groundSoil: 0x78563c, wallFill: 0x998478, wallEdge: 0x3d2e26, wallHi: 0xc7b2a5, ink: 0x2b1b12, hatch: 0xf08535, hatch2: 0xf7c548, soft: 0x8c7366, junimo: 0x86e655, cat: 'tabby' },
  { kind: 'sum_aurora', station: 'summit', sub: 3, night: true, bg: 0x1a3047, skyTop: 0x0c1929, skyMid: 0x1b3c52, skyBot: 0x387873, sunCol: 0xdcf7e8, cloudCol: 0x4b8787, mtFar: 0x1b364a, mtNear: 0x183638, groundTop: 0x43785a, groundSoil: 0x4d433b, wallFill: 0x69828f, wallEdge: 0x1f2e36, wallHi: 0x96b1bf, ink: 0xebfff8, hatch: 0x6ef2c4, hatch2: 0xffd166, soft: 0x88a8b5, junimo: 0x78f7c4, cat: 'tuxedo' },
  { kind: 'sum_starry', station: 'summit', sub: 4, night: true, bg: 0x151b38, skyTop: 0x090d21, skyMid: 0x182147, skyBot: 0x364075, sunCol: 0xfff2a8, cloudCol: 0x4b568a, mtFar: 0x182040, mtNear: 0x17293b, groundTop: 0x467352, groundSoil: 0x4a3e36, wallFill: 0x757d99, wallEdge: 0x222638, wallHi: 0xa4acc9, ink: 0xfff8e6, hatch: 0xffd557, hatch2: 0x7bc2ff, soft: 0x959ec2, junimo: 0xffe46b, cat: 'tabby' },
];

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexCss(c) {
  return '#' + (c & 0xffffff).toString(16).padStart(6, '0');
}

// ── Crisp offscreen pixel-art canvas helper ──
export function makePixelCanvas(w, h, drawFn) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w));
  cv.height = Math.max(1, Math.round(h));
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, cv.width, cv.height);
  return cv;
}

export function canvasToNearestTexture(cv) {
  const tex = PIXI.Texture.from(cv);
  tex.source.scaleMode = 'nearest';
  return tex;
}

export function makePixelSprite(w, h, scale, drawFn, anchorX = 0.5, anchorY = 0.5) {
  const tex = canvasToNearestTexture(makePixelCanvas(w, h, drawFn));
  const sp = new PIXI.Sprite(tex);
  sp.scale.set(scale);
  sp.anchor.set(anchorX, anchorY);
  return sp;
}

// ── Stardew warm oak-wood & parchment frame drawer (on PIXI.Graphics at crisp pixel steps) ──
export function drawWoodPanel(g, x, y, w, h, opts = {}) {
  const P = opts.px || 4;
  const fill = opts.fill ?? 0xf7e1b5;
  const fillInner = opts.fillInner ?? 0xfaeac7;
  const outer = opts.outer ?? 0x4a2410;
  const mid = opts.mid ?? 0x9e5826;
  const hi = opts.hi ?? 0xd68e49;
  const shadow = opts.shadow !== false;

  if (shadow) {
    g.rect(x + P, y + P * 1.5, w, h).fill({ color: 0x1a0d06, alpha: 0.32 });
  }
  // Outer dark brown pixel rim (cut 1-px corners for authentic 16-bit bevel)
  g.rect(x + P, y, w - P * 2, h).fill(outer);
  g.rect(x, y + P, w, h - P * 2).fill(outer);
  // Mid oak wood border
  g.rect(x + P, y + P, w - P * 2, h - P * 2).fill(mid);
  // Top & left highlight bevel
  g.rect(x + P * 2, y + P, w - P * 4, P).fill(hi);
  g.rect(x + P, y + P * 2, P, h - P * 4).fill(hi);
  // Bottom & right inner shade
  g.rect(x + P * 2, y + h - P * 2, w - P * 4, P).fill(0x733c17);
  g.rect(x + w - P * 2, y + P * 2, P, h - P * 4).fill(0x733c17);
  // Inner dark outline
  g.rect(x + P * 2, y + P * 2, w - P * 4, h - P * 4).fill(outer);
  // Warm parchment interior
  g.rect(x + P * 3, y + P * 3, w - P * 6, h - P * 6).fill(fill);
  if (h > P * 10 && w > P * 10) {
    g.rect(x + P * 4, y + P * 4, w - P * 8, h - P * 8).fill(fillInner);
  }
  // Golden corner rivets
  if (opts.rivets !== false && w >= P * 14 && h >= P * 10) {
    const rcol = 0xf2c14e;
    g.rect(x + P * 2, y + P * 2, P, P).fill(rcol);
    g.rect(x + w - P * 3, y + P * 2, P, P).fill(rcol);
    g.rect(x + P * 2, y + h - P * 3, P, P).fill(rcol);
    g.rect(x + w - P * 3, y + h - P * 3, P, P).fill(rcol);
  }
}

export function drawWoodButton(g, w, h, fill = 0xf5d69b, pressed = false) {
  const P = 4;
  const x = -w / 2, y = -h / 2 + (pressed ? 2 : 0);
  drawWoodPanel(g, x, y, w, h, {
    px: P,
    fill,
    fillInner: fill === 0xffcf56 ? 0xffe082 : 0xfae6be,
    outer: 0x45210e,
    mid: 0xa65d29,
    hi: 0xe09b52,
    rivets: w >= 120,
    shadow: !pressed,
  });
}

// ── Legacy compatibility helpers (keep imports working smoothly while rendering cleanly) ──
const boils = [];
let boilFrame = 0;
export class Boil extends PIXI.Container {
  vars = [];
  constructor(draw, seed = 1, n = 2) {
    super();
    for (let v = 0; v < n; v++) {
      const g = new PIXI.Graphics();
      draw(g, mulberry(seed * 977 + v * 131 + 7), v);
      g.visible = v === boilFrame % n;
      this.vars.push(g);
      this.addChild(g);
    }
    boils.push(this);
  }
}

export function boilTick(frame) {
  boilFrame = frame;
  for (let i = boils.length - 1; i >= 0; i--) {
    const b = boils[i];
    if (b.destroyed) { boils.splice(i, 1); continue; }
    const n = b.vars.length;
    for (let v = 0; v < n; v++) b.vars[v].visible = v === frame % n;
  }
}

export function jpath(g, pts) {
  if (!pts.length) return g;
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  return g;
}
export function stroke(g, color, width = 3, alpha = 1) {
  g.stroke({ color, width, alpha, cap: 'butt', join: 'miter' });
}
export function jrect(g, x, y, w, h, _r, color, width = 3) {
  g.rect(x, y, w, h).stroke({ color, width });
}
export function jcircle(g, cx, cy, rad, _r, color, width = 3) {
  g.circle(cx, cy, rad).stroke({ color, width });
}
export function hatchRect(g, x, y, w, h, _r, color, _spacing = 7, _width = 2.4, alpha = 0.8) {
  g.rect(x, y, w, h).fill({ color, alpha: alpha * 0.5 });
}
export function hatchCircle(g, cx, cy, rad, _r, color, _spacing = 6, _width = 2.2, alpha = 0.85) {
  g.circle(cx, cy, rad).fill({ color, alpha: alpha * 0.5 });
}
export function drawPaper(g, th, x, y, w, h) {
  g.rect(x, y, w, h).fill(th.skyTop ?? th.bg);
}
export function coffeeStain() {}
