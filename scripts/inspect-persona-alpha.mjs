// Read the generated PNG alpha to measure each character's own visible bounds.
// This creates crop metadata only; it never modifies image pixels.
import fs from 'node:fs';
import zlib from 'node:zlib';

const file = new URL('../src/assets/walk-report/personas-transparent.png', import.meta.url);
const png = fs.readFileSync(file);
const width = png.readUInt32BE(16),
  height = png.readUInt32BE(20);
if (png[24] !== 8 || png[25] !== 6 || png[28] !== 0)
  throw new Error('Expected non-interlaced RGBA PNG');
const chunks = [];
for (let pos = 8; pos < png.length;) {
  const length = png.readUInt32BE(pos);
  if (png.toString('ascii', pos + 4, pos + 8) === 'IDAT')
    chunks.push(png.subarray(pos + 8, pos + 8 + length));
  pos += length + 12;
}
const raw = zlib.inflateSync(Buffer.concat(chunks));
const stride = width * 4;
const pixels = Buffer.alloc(height * stride);
function paeth(a, b, c) {
  const p = a + b - c,
    pa = Math.abs(p - a),
    pb = Math.abs(p - b),
    pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
for (let y = 0; y < height; y++) {
  const filter = raw[y * (stride + 1)];
  for (let x = 0; x < stride; x++) {
    const a = x >= 4 ? pixels[y * stride + x - 4] : 0;
    const b = y ? pixels[(y - 1) * stride + x] : 0;
    const c = y && x >= 4 ? pixels[(y - 1) * stride + x - 4] : 0;
    pixels[y * stride + x] =
      (raw[y * (stride + 1) + x + 1] + [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter]) &
      255;
  }
}
const xs = [0, 155, 290, 433, 573, 711, 852, 990, 1127, 1254];
const ys = [0, 163, 320, 477, 635, 789, 939, 1075, 1176, 1254];
const crops = [];
let transparent = 0;
for (let p = 3; p < pixels.length; p += 4) if (pixels[p] === 0) transparent++;
for (let row = 0; row < 9; row++)
  for (let col = 0; col < 9; col++) {
    let left = xs[col + 1],
      top = ys[row + 1],
      right = xs[col],
      bottom = ys[row];
    for (let y = ys[row]; y < ys[row + 1]; y++)
      for (let x = xs[col]; x < xs[col + 1]; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 100) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    crops.push({ x: left, y: top, width: right - left + 1, height: bottom - top + 1 });
  }
fs.writeFileSync(
  new URL('../src/assets/walk-report/portraitCrops.json', import.meta.url),
  JSON.stringify({ width, height, crops }, null, 2) + '\n',
);
console.log(
  JSON.stringify({ width, height, transparentPixels: transparent, characters: crops.length }),
);
