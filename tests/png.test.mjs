import test from 'node:test'; import assert from 'node:assert/strict'; import zlib from 'node:zlib'; import { encodePNG } from '../docs/png.js';
test('PNG ist gültig und pixelgenau, auch über Abschnittsgrenzen', async () => {
  const w = 7, h = 50, src = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37 + (i >> 3)) & 255));
  const b = Buffer.from(await (await encodePNG(w, h, (y, n) => src.subarray(y * w * 4, (y + n) * w * 4), 16)).arrayBuffer());
  assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const idat = []; const types = [];
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8); types.push(t);
    assert.equal(zlib.crc32(b.subarray(o + 4, o + 8 + n)), b.readUInt32BE(o + 8 + n));
    if (t === 'IHDR') assert.deepEqual([b.readUInt32BE(o + 8), b.readUInt32BE(o + 12)], [w, h]);
    if (t === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + n)); o += n + 12; }
  assert.equal(types.at(-1), 'IEND');
  const raw = zlib.inflateSync(Buffer.concat(idat)), up = new Uint8Array(w * 3); assert.equal(raw.length, h * (w * 3 + 1));
  for (let y = 0, o = 0; y < h; y++) { assert.equal(raw[o++], 2);
    for (let x = 0; x < w * 3; x++) { up[x] += raw[o++]; assert.equal(up[x], src[(y * w + Math.floor(x / 3)) * 4 + x % 3]); } }
});
