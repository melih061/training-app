/* Generates the home-screen icons as PNGs with no image dependencies —
   pure pixel maths plus zlib, so `node scripts/make-icons.mjs` reproduces
   them on any machine. Draws a barbell on the app's near-black surface. */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'public');

const BG = [11, 13, 15, 255];       // matches --s-0
const FG = [200, 255, 0, 255];      // Melih's lime accent

/* ── minimal PNG writer ───────────────────────────────────────────────── */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // colour type: RGBA
  // scanlines each prefixed with filter byte 0 (None)
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    const src = y * width * 4;
    const dst = y * (width * 4 + 1);
    raw[dst] = 0;
    rgba.copy(raw, dst + 1, src, src + width * 4);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ── drawing ──────────────────────────────────────────────────────────── */
function makeIcon(size) {
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3];
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) set(x, y, BG);

  /* Rounded rect in a 512 grid, scaled to `size`. A pixel is inside when its
     distance to the rect clamped inward by the radius is <= the radius —
     the standard test; the previous per-edge version left spurs on corners. */
  const s = size / 512;
  const rect = (x0, y0, w, h, r) => {
    const X0 = x0 * s, Y0 = y0 * s, W = w * s, H = h * s;
    const R = Math.min(r * s, W / 2, H / 2);
    const ix0 = X0 + R, ix1 = X0 + W - R, iy0 = Y0 + R, iy1 = Y0 + H - R;
    for (let y = Math.round(Y0); y < Math.round(Y0 + H); y++) {
      for (let x = Math.round(X0); x < Math.round(X0 + W); x++) {
        const cx = Math.min(Math.max(x, ix0), ix1);
        const cy = Math.min(Math.max(y, iy0), iy1);
        if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) set(x, y, FG);
      }
    }
  };

  /* Loaded barbell, centred and sized to sit inside the 80% maskable safe
     circle (409px across on a 512 grid). */
  rect(112, 246, 288, 20, 10);   // bar
  rect(166, 171, 38, 170, 14);   // inner plate, left
  rect(308, 171, 38, 170, 14);   // inner plate, right
  rect(122, 201, 28, 110, 11);   // outer plate, left
  rect(362, 201, 28, 110, 11);   // outer plate, right

  return encodePNG(size, size, px);
}

mkdirSync(OUT, { recursive: true });
for (const size of [180, 192, 512]) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`;
  writeFileSync(join(OUT, name), makeIcon(size));
  console.log(`wrote client/public/${name} (${size}×${size})`);
}
