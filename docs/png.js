// Schreibt ein PNG Abschnitt für Abschnitt. So darf das Bild höher sein als die
// größte Zeichenfläche, die das iPhone erlaubt.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8)));
  return out;
}

// strip(y, rows) liefert die RGBA-Werte der Zeilen y bis y + rows.
export async function encodePNG(width, height, strip, rowsPerStrip = 1024) {
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, width); view.setUint32(4, height);
  head[8] = 8; head[9] = 2; // 8 Bit, RGB ohne Transparenz
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head)];
  const zip = new CompressionStream('deflate'), writer = zip.writable.getWriter(), reader = zip.readable.getReader();
  const reading = (async () => { for (;;) { const { done, value } = await reader.read(); if (done) return; parts.push(chunk('IDAT', value)); } })();
  const line = width * 3 + 1;
  let above = new Uint8Array(width * 3);
  const writing = (async () => {
    for (let y = 0; y < height; y += rowsPerStrip) {
      const rows = Math.min(rowsPerStrip, height - y), px = strip(y, rows), raw = new Uint8Array(rows * line);
      for (let r = 0, p = 0, o = 0; r < rows; r++) {
        raw[o++] = 2; // Filter "Up": nur den Unterschied zur Zeile darüber speichern
        for (let x = 0; x < above.length; p++) for (let k = 0; k < 3; k++, x++, p++) { const v = px[p]; raw[o++] = v - above[x]; above[x] = v; }
      }
      await writer.write(raw);
    }
    await writer.close();
  })();
  await Promise.all([reading, writing]);
  parts.push(chunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
}
