import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { LEVELS, WORLDS, NLEVELS, WORLD_ELEMENT } from '../src/levels.js';
import { simulate } from '../src/physics.js';
import { LANGS, STR } from '../src/i18n.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFileSync(join(root, file), 'utf8');
const readJson = file => JSON.parse(read(file));
const exists = file => existsSync(join(root, file)) && statSync(join(root, file)).size > 0;

const required = [
  'index.html',
  'server.mjs',
  'package.json',
  'src/game.js',
  'src/levels.js',
  'src/physics.js',
  'src/doodle.js',
  'src/i18n.js',
  'src/leaderboard.js',
  'src/runtime/display.js',
  'src/runtime/sound.js',
  'src/runtime/fx.js',
  'vendor/pixi.min.mjs',
  'sound.manifest.json',
  'sound.pack',
  'assets/audio/bgm_doodle.m4a',
  'assets/fonts/SmileySans-Oblique.woff2',
  'assets/fonts/OpenHuninn.woff2',
  'assets/favicon.svg',
];
for (const file of required) assert.ok(exists(file), `missing required file: ${file}`);

const html = read('index.html');
const importMapSource = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1];
assert.ok(importMapSource, 'index.html must contain an import map');
const importMap = JSON.parse(importMapSource);
for (const [name, target] of Object.entries(importMap.imports)) {
  assert.ok(target.startsWith('./'), `import map target for ${name} must be local`);
  assert.ok(exists(target.slice(2)), `import map target is missing: ${target}`);
}
for (const file of ['index.html', 'src/game.js', 'src/levels.js', 'src/physics.js', 'src/doodle.js', 'src/i18n.js', 'src/leaderboard.js', 'src/runtime/display.js', 'src/runtime/sound.js', 'src/runtime/fx.js']) {
  assert.ok(!/makeplay\.ai|mkplay\.zone|cloudfront\.net/i.test(read(file)), `unexpected hosted-service reference in ${file}`);
}

// Content integrity
assert.equal(WORLDS, 40, 'expected 40 notebooks');
assert.equal(NLEVELS, 200, 'expected 200 levels');
assert.equal(WORLD_ELEMENT.length, 40);
assert.equal(LEVELS.length, 200);
assert.ok(LEVELS.every(level => Array.isArray(level.w) && Array.isArray(level.h) && Array.isArray(level.st) && Number.isFinite(level.a)), 'malformed level data');
const themeCount = (read('src/doodle.js').match(/kind\s*:/g) || []).length;
assert.equal(themeCount, 40, 'expected 40 notebook themes');
for (const lang of LANGS) {
  assert.equal(STR[lang].el.length, 40, `${lang}: element names`);
  assert.equal(STR[lang].elDesc.length, 40, `${lang}: element descriptions`);
  assert.ok(STR[lang].rankingLocal && STR[lang].rankingLocalPlayer, `${lang}: local ranking strings`);
}

// Audio files referenced by the manifest
const manifest = readJson('sound.manifest.json');
const packBytes = readFileSync(join(root, 'sound.pack'));
assert.equal(packBytes.subarray(0, 6).toString('ascii'), 'MPSND1', 'sound pack magic mismatch');
const packSaltLength = packBytes.readUInt16LE(8);
const packIndexLength = packBytes.readUInt32LE(10);
const packPayloadLength = packBytes.length - 14 - packSaltLength - packIndexLength;
assert.equal(packPayloadLength, manifest.packs.main.payloadBytes, 'sound pack payload size mismatch');
const musicVariant = Object.values(manifest.assets['music.doodle'].variants)[0];
assert.equal(statSync(join(root, musicVariant.url)).size, musicVariant.bytes, 'music file size mismatch');
assert.ok(manifest.cues['sfx.throw'] && manifest.cues['sfx.score'], 'audio cues missing');

// The first level is solvable at the documented test power, with both pickups.
const shot = simulate(LEVELS[0], 0.46);
assert.equal(shot.ok, true, 'level 1 should score at power 0.46');
assert.equal(shot.stars, 2, 'level 1 should collect both stars at power 0.46');

console.log('✓ files and local import map');
console.log('✓ 40 notebooks / 200 levels / 40 element types / zh-en-ja strings');
console.log('✓ sound manifest, pack, music and fonts');
console.log('✓ physics simulation: level 1 scores at power 0.46 with both stars');
console.log('All static checks passed.');
