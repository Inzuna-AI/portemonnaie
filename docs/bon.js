// Zeichnet den Kassenbon als Bild. `r` ist derselbe Bericht, den auch die Ansicht zeigt.
import { plain } from './money.js';

const MONO = 'ui-monospace,"SF Mono",Menlo,monospace';
const W = 430, EDGE = 20, X0 = 42, X1 = W - 42, TOOTH = 8;
const INK = '#26282C', GREY = '#5F6066', LINE = '#A3A3A6';

export function wrap(width, text, max) {
  const lines = [];
  let line = '';
  for (let word of text.split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (width(joined) <= max) { line = joined; continue; }
    if (line) lines.push(line);
    // Überlange Wörter notfalls mittendrin umbrechen.
    while (width(word) > max) {
      const chars = [...word];
      let n = chars.length;
      while (n > 1 && width(chars.slice(0, n).join('')) > max) n--;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawBon(r) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const ops = [];
  let y = EDGE + 44;
  const font = (size, weight = 400) => `${weight} ${size}px ${MONO}`;
  const width = (f) => (t) => { ctx.font = f; return ctx.measureText(t).width; };
  const text = (t, x, f, color = INK, align = 'left') => { const at = y; ops.push(() => { ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, at); }); };
  const rule = (from, to, dash, w = 1, color = LINE, dy = 0) => { const at = y + dy; ops.push(() => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(from, at); ctx.lineTo(to, at); ctx.stroke(); }); };

  text('Bar bezahlt', W / 2, font(21, 700), INK, 'center'); y += 24;
  text(r.range, W / 2, font(14), GREY, 'center'); y += 38;
  for (const c of r.cats) {
    const f = font(15), amount = plain(c.amount);
    text(c.emoji, X0, f); text(c.name, X0 + 28, f); text(amount, X1, f, INK, 'right');
    rule(X0 + 34 + width(f)(c.name), X1 - 7 - width(f)(amount), [2, 2], 1.5);
    y += 27;
  }
  y -= 8; rule(X0, X1, [5, 3], 2, '#808085'); y += 28;
  text('Summe EUR', X0, font(18, 700)); text(plain(r.sum), X1, font(18, 700), INK, 'right'); y += 14;
  for (const d of r.days) {
    y += 28; text(d.name, X0, font(14, 700), GREY); y += 8;
    for (const e of d.entries) {
      const amount = e.sign + plain(e.amount), fa = font(15, 700), f = font(15);
      const top = y, lines = wrap(width(f), e.what, X1 - X0 - 34 - 14 - width(fa)(amount));
      y = top + 23;
      for (const l of lines) { text(l, X0 + 34, f); y += 19; }
      y -= 2; text(e.small, X0 + 34, font(12), GREY);
      const end = y + 11;
      y = (top + end) / 2 + 5;
      text(e.emoji, X0, font(20)); text(amount, X1, fa, e.sign === '+' ? '#17623F' : INK, 'right');
      y = end; rule(X0, X1, [4, 3], 1, '#C9C8CA');
    }
  }
  y += 34; text(r.made, W / 2, font(12), GREY, 'center');
  const bottom = y + 34, H = Math.ceil(bottom + EDGE);

  // iOS begrenzt die Bildfläche, darum bei sehr langen Bons etwas kleiner auflösen.
  const scale = Math.min(3, 16000 / H, Math.sqrt(16e6 / (W * H)));
  canvas.width = Math.floor(W * scale); canvas.height = Math.floor(H * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#24272B'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#431422'; ctx.beginPath(); ctx.moveTo(W, H * .45); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.lineTo(0, H * .45 + 230); ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18 * scale; ctx.shadowOffsetY = 6 * scale;
  ctx.fillStyle = '#FAF8F6'; ctx.beginPath(); ctx.moveTo(EDGE, EDGE);
  const teeth = Math.round((W - 2 * EDGE) / (2 * TOOTH)), step = (W - 2 * EDGE) / teeth;
  for (let i = 0; i < teeth; i++) { ctx.lineTo(EDGE + (i + .5) * step, EDGE + TOOTH); ctx.lineTo(EDGE + (i + 1) * step, EDGE); }
  for (let i = teeth; i > 0; i--) { ctx.lineTo(EDGE + i * step, bottom - TOOTH); ctx.lineTo(EDGE + (i - .5) * step, bottom); }
  ctx.lineTo(EDGE, bottom - TOOTH); ctx.closePath(); ctx.fill(); ctx.restore();
  for (const op of ops) op();
  return canvas;
}
