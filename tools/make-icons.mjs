// One-off helper: writes the app icons into icons/. Not a build step; the PNG files it
// produces are committed, and the site never runs this script.
//
//   node tools/make-icons.mjs
//
// The icon is a plain tumbling E on the app's background gray, drawn with the same
// coverage code the app uses.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addE } from '../js/logic/optotype.js';
import { CONFIG } from '../js/config.js';
import { codeToLinear, linearToNearestCode } from '../js/logic/color.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

// 8-bit grayscale PNG.
function grayPng(size, codes) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  const raw = Buffer.alloc(size * (size + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size + 1)] = 0; // no filter
    for (let x = 0; x < size; x++) raw[y * (size + 1) + 1 + x] = codes[y * size + x];
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function icon(size) {
  const stroke = size * 0.1; // the letter is half the icon wide, inside the maskable safe area
  const origin = (size - 5 * stroke) / 2;
  const coverage = new Float32Array(size * size);
  addE(coverage, size, size, origin, origin, stroke, 'right');
  const bg = codeToLinear(CONFIG.display.backgroundCode);
  const ink = codeToLinear(22);
  const codes = new Uint8Array(size * size);
  for (let i = 0; i < codes.length; i++) {
    codes[i] = linearToNearestCode(bg + (ink - bg) * coverage[i]);
  }
  return grayPng(size, codes);
}

mkdirSync(join(root, 'icons'), { recursive: true });
for (const size of [180, 192, 512]) {
  const file = join(root, 'icons', `icon-${size}.png`);
  writeFileSync(file, icon(size));
  console.log(`wrote icons/icon-${size}.png`);
}
