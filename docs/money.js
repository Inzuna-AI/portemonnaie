// Reine Geld-Logik. Alle Beträge in Cent, Geldhaufen als { Nennwert: Anzahl }.
export const NOTES = [50000, 20000, 10000, 5000, 2000, 1000, 500];
export const COINS = [200, 100, 50, 20, 10, 5, 2, 1];
export const ALL = [...NOTES, ...COINS];

export const sum = (p) => ALL.reduce((s, d) => s + d * (p[d] || 0), 0);
export const count = (p) => ALL.reduce((s, d) => s + (p[d] || 0), 0);

export function combine(a, b, sign = 1) {
  const out = {};
  for (const d of ALL) {
    const n = (a[d] || 0) + sign * (b[d] || 0);
    if (n) out[d] = n;
  }
  return out;
}
export const add = (a, b) => combine(a, b, 1);
export const sub = (a, b) => combine(a, b, -1);
export const hasNegative = (p) => ALL.some((d) => (p[d] || 0) < 0);
export const isEmpty = (p) => ALL.every((d) => !p[d]);

// Betrag in möglichst wenige Stücke zerlegen (so kommt üblicherweise das Wechselgeld).
export function split(cents, biggest = 5000) {
  const out = {};
  for (const d of ALL) {
    if (d > biggest) continue;
    const n = Math.floor(cents / d);
    if (n) { out[d] = n; cents -= n * d; }
  }
  return out;
}

// Vorschlag, womit man zahlt: passend, wenn das mit wenigen Stücken geht,
// sonst mit möglichst wenigen Stücken und dann möglichst wenig zu viel.
export function suggestPayment(wallet, price, exactLimit = 6) {
  const total = sum(wallet);
  if (price <= 0 || total < price) return null;
  const cap = Math.min(total, price + ALL[0]);
  const items = [];
  for (const d of ALL) {
    let n = wallet[d] || 0;
    for (let k = 1; n > 0; k *= 2) { const t = Math.min(k, n); items.push([d, t]); n -= t; }
  }
  const best = new Float64Array(cap + 1).fill(Infinity);
  best[0] = 0;
  const used = items.map(([d, t]) => {
    const took = new Uint8Array(cap + 1);
    const w = d * t;
    for (let s = cap; s >= w; s--) {
      if (best[s - w] + t < best[s]) { best[s] = best[s - w] + t; took[s] = 1; }
    }
    return took;
  });
  let target = price;
  if (best[price] > exactLimit) {
    for (let s = price; s <= cap; s++) if (best[s] < best[target]) target = s;
  }
  if (best[target] === Infinity) return { ...wallet };
  const out = {};
  for (let i = items.length - 1, s = target; i >= 0; i--) {
    if (used[i][s]) { const [d, t] = items[i]; out[d] = (out[d] || 0) + t; s -= d * t; }
  }
  return out;
}

// "7,4" -> 740
export function parseAmount(text) {
  const [e, c = ''] = text.split(',');
  return (parseInt(e || '0', 10) || 0) * 100 + (parseInt((c + '00').slice(0, 2), 10) || 0);
}

const nf = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const plain = (cents) => nf.format(cents / 100);
export const euro = (cents) => plain(cents) + ' €';

// Buchung rückgängig machen. null, wenn danach weniger als nichts drin wäre.
export function undoDelta(wallet, delta) {
  const w = sub(wallet, delta);
  if (!hasNegative(w)) return w;
  const total = sum(w);
  return total < 0 ? null : split(total);
}
