// Generates the PWA icons (stopwatch on dark blue) as PNGs, no dependencies.
// Usage: node tools/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const BG = [11, 18, 32]; // #0B1220
const RING = [56, 189, 248]; // #38BDF8
const FG = [226, 232, 240]; // #E2E8F0

// --- minimal PNG encoder (8-bit RGB, no filter) ---

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf) {
  let c = ~0;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function png(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  const stride = 1 + size * 3;
  const raw = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y++) {
    rgb.copy(raw, y * stride + 1, y * size * 3, (y + 1) * size * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- stopwatch drawing, in unit coordinates (y down) ---

const CX = 0.5;
const CY = 0.55;
const R_OUT = 0.34;
const R_IN = 0.285;
const HAND_ANGLE = -Math.PI / 3; // pointing up-right
const HAND_LEN = 0.23;
const HAND_W = 0.019;
const HX = CX + HAND_LEN * Math.cos(HAND_ANGLE);
const HY = CY + HAND_LEN * Math.sin(HAND_ANGLE);

function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function colorAt(x, y) {
  const d = Math.hypot(x - CX, y - CY);
  if (d <= 0.05) return FG; // hub
  if (segDist(x, y, CX, CY, HX, HY) <= HAND_W) return FG; // hand
  if (d >= R_IN && d <= R_OUT) return RING; // dial ring
  if (x >= 0.455 && x <= 0.545 && y >= 0.135 && y <= 0.205) return RING; // crown
  return BG;
}

function render(size) {
  const SS = 4; // supersampling factor for smooth edges
  const rgb = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colorAt((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (y * size + x) * 3;
      const n = SS * SS;
      rgb[i] = Math.round(r / n);
      rgb[i + 1] = Math.round(g / n);
      rgb[i + 2] = Math.round(b / n);
    }
  }
  return png(size, rgb);
}

for (const [file, size] of [
  ['icon-512.png', 512],
  ['icon-192.png', 192],
  ['apple-touch-icon.png', 180],
]) {
  writeFileSync(new URL(`../${file}`, import.meta.url), render(size));
  console.log(`${file} (${size}x${size})`);
}
