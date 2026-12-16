import { NOTES, COINS, ALL, sum, add, sub, split, isEmpty, hasNegative, suggestPayment, parseAmount, plain, euro, undoDelta } from './money.js';
import { moneySVG, MM } from './art.js';
import { drawBon } from './bon.js';

const CATS = {
  apotheke: ['💊', 'Apotheke'], eigene: ['✏️', 'Eigene'], trinkgeld: ['💝', 'Trinkgeld'],
  baecker: ['🥐', 'Bäcker'], markt: ['🥕', 'Markt'], einkauf: ['🛒', 'Einkauf'], cafe: ['☕️', 'Café'],
  essen: ['🍝', 'Essen'], eis: ['🍦', 'Eis'], kneipe: ['🍺', 'Kneipe'], parken: ['🚗', 'Parken'],
  geschenk: ['🎁', 'Geschenk'], troedel: ['🕰️', 'Flohmarkt'], sonstiges: ['✨', 'Sonstiges'],
  vergessen: ['🤷', 'Vergessen'],
};
const SOURCES = { automat: ['🏧', 'Automat'], auffuellen: ['💰', 'Auffüllen'], bekommen: ['🤝', 'Bekommen'], geschenkt: ['🎁', 'Geschenkt'], gefunden: ['🍀', 'Gefunden'], anfang: ['👛', 'Startbestand'] };
const PICK_CATS = Object.keys(CATS).filter((k) => k !== 'vergessen');
const PICK_SOURCES = ['automat', 'auffuellen', 'bekommen', 'geschenkt', 'gefunden'];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const app = $('#app'), sheet = $('#sheet'), toastEl = $('#toast');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Speicher ---------- */
const KEY = 'portemonnaie-v1';
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function cleanPile(p, signed) {
  if (!isObj(p)) throw new Error('Geld fehlt');
  const out = {};
  for (const d of ALL) {
    const n = p[d] ?? 0;
    if (!Number.isInteger(n) || (!signed && n < 0)) throw new Error('Ungültige Anzahl');
    if (n) out[d] = n;
  }
  return out;
}
function cleanState(s) {
  if (!isObj(s) || s.version !== 1 || !Array.isArray(s.tx)) throw new Error('Kein Portemonnaie-Backup');
  return {
    version: 1, started: !!s.started, savedAt: Number(s.savedAt) || 0, wallet: cleanPile(s.wallet),
    tx: s.tx.map((t) => {
      if (!['out', 'in', 'swap'].includes(t.type) || !DATE.test(t.date) || !Number.isInteger(t.amount) || t.amount < 0) throw new Error('Ungültige Buchung');
      return { id: String(t.id), type: t.type, amount: t.amount, date: t.date, cat: String(t.cat || ''), note: String(t.note || ''), delta: cleanPile(t.delta, true) };
    }),
  };
}
const fresh = () => ({ version: 1, started: false, savedAt: 0, wallet: {}, tx: [] });
let state = fresh(), broken = false;
try { const raw = localStorage.getItem(KEY); if (raw) state = cleanState(JSON.parse(raw)); }
catch { broken = true; }

function save() {
  try {
    // Unlesbare Daten nie überschreiben, sondern beiseitelegen.
    if (broken) { localStorage.setItem(KEY + '-defekt', localStorage.getItem(KEY) || ''); broken = false; }
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { toast('Speichern hat nicht geklappt. Ist der iPhone-Speicher voll?'); }
}

/* ---------- Datum ---------- */
const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const now = () => local(new Date());
const fmt = (iso, o) => new Intl.DateTimeFormat('de-DE', o).format(new Date(iso));
const fullDay = (day, year) => fmt(day + 'T12:00', { weekday: 'short', day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });
function dayName(day) {
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (day === now().slice(0, 10)) return 'Heute';
  if (day === local(y).slice(0, 10)) return 'Gestern';
  return fullDay(day, day.slice(0, 4) !== now().slice(0, 4));
}

/* ---------- Oberfläche ---------- */
const ui = { tab: 'wallet', table: {}, month: '', from: '', to: '', s: null };
const spread = (p, list) => list.flatMap((d) => Array(p[d] || 0).fill(d));
const label = (d) => (d >= 500 ? `${d / 100}-Euro-Schein` : d >= 100 ? `${d / 100}-Euro-Münze` : `${d}-Cent-Münze`);
const coinSize = (d) => Math.round(14 + MM[d] * 1.7);
const tilt = (i, d) => (((i * 47 + d * 13) % 23) - 11);

function walletView() {
  const inside = sub(state.wallet, ui.table);
  let notes = spread(inside, NOTES).map((d) => [d, 1]);
  if (notes.length > 7) notes = NOTES.filter((d) => inside[d]).map((d) => [d, inside[d]]);
  let coins = spread(inside, COINS).map((d) => [d, 1]);
  if (coins.length > 21) coins = COINS.filter((d) => inside[d]).map((d) => [d, inside[d]]);
  const step = notes.length > 1 ? Math.min(34, 124 / (notes.length - 1)) : 0;
  const badge = (n) => (n > 1 ? `<b class="badge">${n}×</b>` : '');
  const piece = (d, n, style) => `<button class="money ${d >= 500 ? 'note' : 'coin'}" data-act="take" data-v="${d}" style="${style}" aria-label="${n > 1 ? n + '-mal ' : ''}${label(d)}, herausnehmen">${moneySVG(d)}${badge(n)}</button>`;

  return `<div class="wallet">
    <div class="back"></div>
    <div class="notes">${notes.map(([d, n], i) => piece(d, n, `top:${136 - (notes.length - 1 - i) * step}px;--r:${tilt(i, d) / 7}deg;--x:${tilt(i + 3, d) / 1.6}px`)).join('')
      || `<p class="void">${state.started ? 'Keine Scheine' : ''}</p>`}</div>
    <div class="front"><div class="zip"></div>
      <div class="pouch">${coins.map(([d, n], i) => piece(d, n, `width:${coinSize(d)}px;--r:${tilt(i, d) * 2}deg;--y:${tilt(i + 5, d) / 2}px`)).join('')
        || `<p class="void">${state.started ? 'Kein Kleingeld' : 'Noch leer'}</p>`}</div></div>
  </div>`;
}

function homeView() {
  const inside = sub(state.wallet, ui.table), t = sum(ui.table);
  const head = `<header><div><h1>Im Portemonnaie</h1><p class="total">${euro(sum(inside))}</p></div>
    <button class="round" data-act="settings" aria-label="Backup und Einstellungen">${ICON.gear}</button></header>`;
  if (!state.started) {
    const ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    return `${head}${walletView()}<div class="welcome">
      ${broken ? '<p class="warn">Die gespeicherten Daten sind nicht lesbar. Wenn du ein Backup hast, spiele es über das Zahnrad ein.</p>' : ''}
      ${ios ? '<p class="warn"><b>Zuerst installieren:</b> Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“. Fülle das Portemonnaie erst in der installierten App, denn sie speichert getrennt von Safari.</p>' : '<p>Nimm dein echtes Portemonnaie zur Hand und lege hier dasselbe hinein.</p>'}
      <button class="primary" data-act="start">Portemonnaie füllen</button></div>`;
  }
  const low = t
    ? `<section class="table" aria-label="Auf dem Tisch"><div class="row"><h2>Auf dem Tisch: ${euro(t)}</h2><button class="link" data-act="putback">Zurückstecken</button></div>
        <div class="laid">${spread(ui.table, ALL).map((d) => `<button class="money mini ${d >= 500 ? 'note' : 'coin'}" data-act="untake" data-v="${d}" aria-label="${label(d)} zurückstecken">${moneySVG(d)}</button>`).join('')}</div></section>`
    : `<p class="hint">Tippe auf Scheine und Münzen, um sie herauszunehmen.</p>
       <div class="pair"><button data-act="fill">${ICON.plus}Reinlegen</button><button data-act="check">${ICON.check}Kassensturz</button></div>`;
  return head + walletView() + low + `<button class="primary pay" data-act="spend">${t ? `Mit ${euro(t)} bezahlen` : 'Ausgeben'}</button>`;
}

const meta = (t) => (t.type === 'swap' ? ['🔄', 'Geld gewechselt'] : (t.type === 'out' ? CATS : SOURCES)[t.cat] || (t.type === 'out' ? CATS.sonstiges : ['💶', 'Reingelegt']));

// Zeitraum des Kassenbons: ein ganzer Monat oder frei gewählt
const lastDay = (m) => `${m}-${String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0')}`;
function setMonth(m) { ui.month = m; ui.from = m + '-01'; ui.to = lastDay(m); }
const wholeMonth = () => ui.from.slice(0, 7) === ui.to.slice(0, 7) && ui.from.endsWith('-01') && ui.to === lastDay(ui.to.slice(0, 7));
function rangeName() {
  if (wholeMonth()) return fmt(ui.from + 'T12:00', { month: 'long', year: 'numeric' });
  const long = { day: 'numeric', month: 'short', year: 'numeric' }, sameYear = ui.from.slice(0, 4) === ui.to.slice(0, 4);
  const end = fmt(ui.to + 'T12:00', long);
  return ui.from === ui.to ? end : `${fmt(ui.from + 'T12:00', sameYear ? { day: 'numeric', month: 'short' } : long)} – ${end}`;
}
function monthLimits() {
  const all = [now().slice(0, 7), ...state.tx.map((t) => t.date.slice(0, 7))].sort();
  return [all[0], all.at(-1)];
}
// Grundlage für Ansicht und Bild
function report() {
  const list = state.tx.filter((t) => t.date.slice(0, 10) >= ui.from && t.date.slice(0, 10) <= ui.to).reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const out = list.filter((t) => t.type === 'out'), per = new Map(), days = {};
  for (const t of out) {
    // Eigene Auswahlen mit gleicher Notiz zählen zusammen wie eine Kategorie.
    const c = CATS[t.cat] || CATS.sonstiges, own = t.cat === 'eigene' && t.note, k = own ? 'eigene:' + own.toLowerCase() : c[1];
    if (!per.has(k)) per.set(k, { emoji: c[0], name: own || c[1], amount: 0 });
    per.get(k).amount += t.amount;
  }
  for (const t of list) (days[t.date.slice(0, 10)] ||= []).push(t);
  return {
    range: rangeName(), sum: sumTx(out),
    cats: [...per.values()].sort((a, b) => b.amount - a.amount),
    days: Object.entries(days).map(([day, txs]) => ({ day, entries: txs.map((t) => {
      const [emoji, n] = meta(t);
      return { id: t.id, emoji, what: t.note || n, small: `${t.note ? n + ', ' : ''}${t.date.slice(11)} Uhr`, sign: t.type === 'in' ? '+' : t.type === 'out' ? '−' : '', amount: t.amount };
    }) })),
  };
}
function bonView() {
  const r = report(), line = (l, v, cls = '') => `<div class="line ${cls}"><span>${l}</span><i></i><span>${plain(v)}</span></div>`;
  return `<div class="pair"><button data-act="whole" ${wholeMonth() ? 'disabled' : ''}>${ICON.cal}Ganzer Monat</button><button data-act="image" ${r.days.length ? '' : 'disabled'}>${ICON.img}Als Bild</button></div>
    <article class="receipt"><h2>Bar bezahlt</h2><p class="span">${r.range}</p>
      ${r.cats.map((c) => line(`${c.emoji} ${esc(c.name)}`, c.amount)).join('')}
      ${line('Summe EUR', r.sum, 'sum')}
      ${r.days.map((d) => `<h3>${dayName(d.day)}</h3>${d.entries.map((e) => `<button class="entry" data-act="open" data-v="${esc(e.id)}"><span class="em">${e.emoji}</span><span class="what">${esc(e.what)}<small>${e.small}</small></span><span class="amt ${e.sign === '+' ? 'in' : ''}">${e.sign}${plain(e.amount)}</span></button>`).join('')}`).join('') || '<p class="none">In diesem Zeitraum ist noch nichts gebucht.</p>'}
    </article>`;
}
function historyView() {
  const [first, last] = monthLimits();
  const date = (k, n) => `<label>${n}<input type="date" data-range="${k}" value="${ui[k]}"></label>`;
  return `<header class="months"><button class="round" data-act="month" data-v="-1" ${ui.month <= first ? 'disabled' : ''} aria-label="Voriger Monat">${ICON.left}</button>
      <h1>${rangeName()}</h1>
      <button class="round" data-act="month" data-v="1" ${ui.month >= last ? 'disabled' : ''} aria-label="Nächster Monat">${ICON.right}</button></header>
    <div class="range">${date('from', 'Von')}${date('to', 'Bis')}</div><div id="bon">${bonView()}</div>`;
}
app.addEventListener('change', (e) => {
  const k = e.target.dataset.range;
  if (!k) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) setMonth(ui.month);
  else {
    ui[k] = e.target.value;
    if (ui.from > ui.to) ui[k === 'from' ? 'to' : 'from'] = ui[k];
    ui.month = ui.from.slice(0, 7);
  }
  // Die Datumsfelder bleiben stehen, sonst schließt sich auf dem iPhone der Kalender.
  const [first, last] = monthLimits();
  for (const i of app.querySelectorAll('[data-range]')) if (i.value !== ui[i.dataset.range]) i.value = ui[i.dataset.range];
  $('.months h1').textContent = rangeName();
  $('[data-act=month][data-v="-1"]').disabled = ui.month <= first;
  $('[data-act=month][data-v="1"]').disabled = ui.month >= last;
  $('#bon').innerHTML = bonView();
});
const sumTx = (l) => l.reduce((s, t) => s + t.amount, 0);

const svg = (p) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  gear: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'),
  plus: svg('<path d="M12 3v11M7 9.5l5 5 5-5M4 20h16"/>'),
  check: svg('<path d="M5 4h14v17l-3.5-2-3.5 2-3.5-2L5 21zM9 9h6M9 13h6"/>'),
  left: svg('<path d="m15 5-7 7 7 7"/>'), right: svg('<path d="m9 5 7 7-7 7"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  back: svg('<path d="M21 6H9l-6 6 6 6h12zM12 9.5l5 5M17 9.5l-5 5"/>'),
  cal: svg('<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  img: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>'),
  purse: svg('<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M15 15h2M6 6l9-3 1 3"/>'),
  list: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'),
};

function render() {
  const tab = (k, i, n) => `<button data-act="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${i}${n}</button>`;
  app.className = ui.tab;
  app.innerHTML = `<div class="screen">${ui.tab === 'wallet' ? homeView() : historyView()}</div>
    ${state.started ? `<nav>${tab('wallet', ICON.purse, 'Portemonnaie')}${tab('history', ICON.list, 'Kassenbon')}</nav>` : ''}`;
}

/* ---------- Geld bewegen ---------- */
function fly(from, svgHtml, toSel) {
  const to = document.querySelector(toSel);
  if (calm.matches || !from || !to) return;
  const b = to.getBoundingClientRect(), g = document.createElement('div');
  g.className = 'ghost'; g.innerHTML = svgHtml;
  g.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px`;
  document.body.append(g);
  to.style.visibility = 'hidden';
  const scale = b.width / from.width;
  g.animate([{ transform: 'none' }, { transform: `translate(${(b.left - from.left) / 2}px,${(b.top - from.top) / 2 - 40}px) scale(${(1 + scale) / 2}) rotate(-6deg)` }, { transform: `translate(${b.left - from.left}px,${b.top - from.top}px) scale(${scale})` }],
    { duration: 380, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.finally(() => { g.remove(); to.style.visibility = ''; });
}
function take(d, rect) {
  if ((state.wallet[d] || 0) <= (ui.table[d] || 0)) return;
  ui.table = add(ui.table, { [d]: 1 }); render();
  fly(rect, moneySVG(d), `.laid [data-v="${d}"]:nth-last-child(1 of [data-v="${d}"])`);
}
function untake(d, rect) {
  ui.table = sub(ui.table, { [d]: 1 }); render();
  fly(rect, moneySVG(d), `.wallet [data-v="${d}"]`);
}

// Herausziehen mit dem Finger
let drag = null, skipClick = false;
app.addEventListener('pointerdown', (e) => {
  skipClick = false;
  const el = e.target.closest('.wallet .money');
  if (el && e.isPrimary) drag = { el, x: e.clientX, y: e.clientY, on: false };
});
addEventListener('pointermove', (e) => {
  if (!drag || !e.isPrimary) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) > 8) { drag.on = true; drag.el.classList.add('drag'); }
  if (drag.on) drag.el.style.translate = `${dx}px ${dy}px`;
});
const endDrag = (e) => {
  if (!drag || !e.isPrimary) return;
  const { el, on, x, y } = drag; drag = null;
  if (!on) return;
  skipClick = true; setTimeout(() => { skipClick = false; }, 50);
  if (e.type === 'pointerup' && state.started && Math.hypot(e.clientX - x, e.clientY - y) > 70) take(+el.dataset.v, el.getBoundingClientRect());
  else { el.classList.remove('drag'); el.style.translate = ''; }
};
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

function book(t) {
  state.wallet = add(state.wallet, t.delta);
  state.started = true;
  state.tx.push({ id: crypto.randomUUID?.() || String(Date.now()) + Math.random(), note: '', ...t });
  save();
}
function remove(id) {
  const t = state.tx.find((x) => x.id === id);
  if (!t) return;
  const w = undoDelta(state.wallet, t.delta);
  if (!w) return toast('Das geht nicht, denn dieses Geld ist schon ausgegeben.');
  state.wallet = w; state.tx = state.tx.filter((x) => x !== t);
  ui.table = {}; save(); close(); render();
  toast('Buchung gelöscht, das Geld ist angepasst.');
}

let toastTimer;
function toast(text, undoId) {
  toastEl.innerHTML = `<span>${esc(text)}</span>${undoId ? `<button data-undo="${esc(undoId)}">Rückgängig</button>` : ''}`;
  // Im offenen Dialog muss die Meldung selbst im Dialog liegen, sonst ist sie verdeckt.
  toastEl.classList.add('show');
  (sheet.open ? sheet : document.body).append(toastEl);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), undoId ? 6000 : 4000);
}
toastEl.addEventListener('click', (e) => { const b = e.target.closest('[data-undo]'); if (b) remove(b.dataset.undo); });

/* ---------- Eingabeblätter ---------- */
const bar = (title, back) => `<div class="bar"><button class="round" data-act="${back || 'close'}" aria-label="${back ? 'Zurück' : 'Schließen'}">${back ? ICON.left : ICON.x}</button><h2 id="sheet-title" tabindex="-1">${title}</h2><span></span></div>`;
const chips = (keys, map, sel) => `<div class="chips ${map === SOURCES ? 'five' : ''}">${keys.map((k) => `<button data-act="cat" data-v="${k}" aria-pressed="${sel === k}"><span>${map[k][0]}</span>${map[k][1]}</button>`).join('')}</div>`;
const noteField = (s, own) => `<label class="field">${own ? 'Was genau?' : 'Notiz'}<input type="text" data-in="note" value="${esc(s.note)}" maxlength="80" placeholder="${own ? 'z. B. Friseur' : 'z. B. Brötchen und Kuchen'}" autocomplete="off" enterkeyhint="done"></label>`;
// Bei „Eigene“ steht das Notizfeld direkt unter der Auswahl, sonst unten beim Datum.
const catChoice = (s) => chips(PICK_CATS, CATS, s.cat) + (s.cat === 'eigene' ? noteField(s, true) : '');
const fields = (s) => `${s.cat === 'eigene' ? '' : noteField(s)}
  <label class="field">Wann<input type="datetime-local" data-in="date" value="${s.date}"></label>`;
const row = (p) => `<div class="minis">${spread(p, ALL).map((d) => `<span class="money mini ${d >= 500 ? 'note' : 'coin'}">${moneySVG(d)}</span>`).join('') || '<em>nichts</em>'}</div>`;

const VIEWS = {
  amount(s) {
    const price = parseAmount(s.text), have = s.table ? sum(s.given) : sum(state.wallet), tooMuch = price > have;
    return `${bar('Was hat es gekostet?')}
      <p class="price ${tooMuch ? 'bad' : ''}" aria-live="polite">${s.text || '0'}<span> €</span></p>
      <p class="sub">${tooMuch ? (s.table ? `Du hast nur ${euro(have)} auf den Tisch gelegt.` : `Es sind nur ${euro(have)} im Portemonnaie.`) : s.table ? `Auf dem Tisch liegen ${euro(have)}.` : '&nbsp;'}</p>
      ${tooMuch && !s.table ? '<button class="second" data-act="fillfirst">Vergessenes Geld reinlegen</button>' : ''}
      ${s.table ? '<button class="second" data-act="exact">Passend bezahlt</button>' : ''}
      <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map((k) => `<button data-act="key" data-v="${k}" ${k === ',' ? 'aria-label="Komma"' : ''}>${k}</button>`).join('')}<button data-act="key" data-v="del" aria-label="Löschen">${ICON.back}</button></div>
      <button class="primary" data-act="details" ${!price || tooMuch ? 'disabled' : ''}>Weiter</button>`;
  },
  details(s) {
    const back = sum(s.given) - s.price;
    return `${bar(`${euro(s.price)} ausgegeben`, 'toamount')}<div class="body">
      <h3>Wofür?</h3>${catChoice(s)}
      <div class="swap"><div class="row"><h3>Du gibst ${euro(sum(s.given))}</h3><button class="link" data-act="editgiven">Ändern</button></div>${row(s.given)}</div>
      ${back ? `<div class="swap"><div class="row"><h3>Du bekommst ${euro(back)} zurück</h3><button class="link" data-act="editchange">Ändern</button></div>${row(s.change)}</div>` : ''}
      ${fields(s)}</div><button class="primary" data-act="pay">Bezahlen</button>`;
  },
  pick(s) {
    const p = s.pick, total = sum(p.pile), card = (d) => {
      const n = p.pile[d] || 0, full = p.max && n >= (p.max[d] || 0);
      return `<div class="card ${n ? 'on' : ''}"><button class="money ${d >= 500 ? 'note' : 'coin'}" data-act="plus" data-v="${d}" ${full ? 'disabled' : ''} style="${d < 500 ? `width:${coinSize(d)}px` : ''}" aria-label="${label(d)} dazu">${moneySVG(d)}</button>
        <div class="cnt"><button data-act="minus" data-v="${d}" ${n ? '' : 'disabled'} aria-label="${label(d)} weg">−</button><b>${n}</b></div></div>`;
    };
    const show = (l) => [...l].reverse().filter((d) => !p.max || p.max[d]);
    const [info, ok] = p.info(total);
    return `${bar(p.title, p.back)}<div class="body"><p class="sub left">${p.text}</p>
      ${p.sources ? chips(PICK_SOURCES, SOURCES, s.cat) : ''}
      <div class="grid n">${show(NOTES).map(card).join('')}</div><div class="grid c">${show(COINS).map(card).join('')}</div>
      ${p.sources ? fields(s) : ''}</div>
      <p class="sum"><b>${euro(total)}</b> ${info}</p><button class="primary" data-act="picked" ${ok ? '' : 'disabled'}>${p.button}</button>`;
  },
  entry(s) {
    const t = state.tx.find((x) => x.id === s.id), [e, n] = meta(t);
    const gone = {}, came = {};
    for (const d of ALL) { const k = t.delta[d] || 0; if (k < 0) gone[d] = -k; if (k > 0) came[d] = k; }
    return `${bar(`${e} ${euro(t.amount)}`)}<div class="body"><p class="sub left">${n}</p>
      ${t.type === 'out' ? catChoice(s) : ''}
      ${isEmpty(gone) ? '' : `<div class="swap"><h3>Raus: ${euro(sum(gone))}</h3>${row(gone)}</div>`}
      ${isEmpty(came) ? '' : `<div class="swap"><h3>Rein: ${euro(sum(came))}</h3>${row(came)}</div>`}
      ${fields(s)}<button class="danger" data-act="${s.sure ? 'reallydelete' : 'delete'}">${s.sure ? 'Wirklich löschen?' : 'Buchung löschen'}</button></div>
      <button class="primary" data-act="saveentry">Sichern</button>`;
  },
  image(s) {
    return `${bar('Kassenbon als Bild')}<div class="body"><img class="bonimg" src="${s.url}" alt="Kassenbon ${rangeName()}"></div>
      <p class="sub">Im nächsten Menü kannst du das Bild sichern oder verschicken. Zum Lesen einfach reinzoomen.</p>
      <button class="primary" data-act="shareimage">Sichern oder teilen</button>`;
  },
  settings(s) {
    return `${bar('Backup')}<div class="body">
      <p>Deine Daten liegen nur auf diesem Gerät. Löschst du die App vom Home-Bildschirm, sind sie weg. Sichere sie deshalb ab und zu, zum Beispiel in iCloud Drive.</p>
      <p class="sub left">${state.savedAt ? `Letztes Backup: ${fmt(state.savedAt, { dateStyle: 'medium', timeStyle: 'short' })} Uhr` : 'Noch kein Backup gemacht.'}</p>
      <button class="second" data-act="export" ${state.started ? '' : 'disabled'}>Backup sichern</button>
      <label class="second file">Backup einspielen<input type="file" accept=".json,application/json" data-in="file"></label>
      ${s.incoming ? `<div class="warn"><p>Das Backup enthält ${s.incoming.tx.length} Buchungen und ${euro(sum(s.incoming.wallet))}. Es ersetzt alles, was gerade in der App steht.</p><button class="danger" data-act="import">Jetzt ersetzen</button></div>` : ''}</div>`;
  },
};

function draw() {
  const a = sheet.contains(document.activeElement) ? document.activeElement : null;
  const sel = a?.dataset.act && `[data-act="${a.dataset.act}"]${a.dataset.v ? `[data-v="${a.dataset.v}"]` : ''}`;
  const same = sheet.dataset.view === ui.s.view, top = same ? sheet.querySelector('.body')?.scrollTop : 0;
  if (toastEl.parentNode === sheet) document.body.append(toastEl);
  sheet.innerHTML = VIEWS[ui.s.view](ui.s);
  sheet.dataset.view = ui.s.view;
  const b = sheet.querySelector('.body'); if (b) b.scrollTop = top || 0;
  if (!sheet.open) sheet.showModal();
  (same && sel && sheet.querySelector(sel) || $('#sheet-title')).focus({ preventScroll: true });
}
function open(s) { ui.s = s; sheet.dataset.view = ''; draw(); }
function close() { if (sheet.open) sheet.close(); }
// Das Ereignis kommt verzögert: Ist schon das nächste Blatt offen, gehört ui.s diesem.
sheet.addEventListener('close', () => { if (sheet.open) return; if (ui.s?.url) URL.revokeObjectURL(ui.s.url); ui.s = null; document.body.append(toastEl); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });

const okDate = (v) => (DATE.test(v) ? v : now());
const pickStart = () => ({ title: 'Was ist drin?', text: 'Tippe auf alles, was in deinem echten Portemonnaie steckt.', button: 'Fertig', pile: {}, info: () => ['im Portemonnaie', true],
  done(s) { const a = sum(s.pick.pile); book({ type: 'in', amount: a, cat: 'anfang', date: now(), delta: s.pick.pile }); finish(); navigator.storage?.persist?.(); } });
const pickFill = (then) => ({ title: 'Geld reinlegen', text: 'Tippe auf jeden Schein und jede Münze, die dazukommt.', button: 'Reinlegen', sources: true, pile: {}, info: (t) => ['kommen dazu', t > 0],
  done(s) { const a = sum(s.pick.pile); book({ type: 'in', amount: a, cat: s.cat, note: s.note.trim(), date: okDate(s.date), delta: s.pick.pile });
    if (then) { render(); open(then); } else { finish(); toast(`${euro(a)} reingelegt.`, state.tx.at(-1).id); } } });
const pickCheck = () => ({ title: 'Kassensturz', text: 'Zähle dein echtes Portemonnaie und stelle hier ein, was wirklich drin ist.', button: 'Stimmt so', pile: { ...state.wallet },
  info(t) { const d = t - sum(state.wallet); return [d < 0 ? `(${euro(-d)} fehlen)` : d > 0 ? `(${euro(d)} zu viel)` : '(Betrag stimmt)', true]; },
  done(s) {
    const delta = sub(s.pick.pile, state.wallet), d = sum(delta);
    if (isEmpty(delta)) { finish(); return toast('Alles stimmt.'); }
    book({ type: d < 0 ? 'out' : d > 0 ? 'in' : 'swap', amount: Math.abs(d), cat: d < 0 ? 'vergessen' : d > 0 ? 'gefunden' : '', date: now(), delta });
    finish(); toast(d < 0 ? `${euro(-d)} als „Vergessen“ notiert.` : d > 0 ? `${euro(d)} als „Gefunden“ notiert.` : 'Scheine und Münzen angepasst.', state.tx.at(-1).id);
  } });
function finish() { ui.table = {}; close(); render(); if (!calm.matches) $('.wallet')?.classList.add('jiggle'); }

// true, wenn die Datei ausgegeben wurde, false bei Abbruch
async function shareFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw e; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  return true;
}
async function exportBackup() {
  const savedAt = Date.now(), name = `portemonnaie-${now().slice(0, 10)}.json`;
  const file = new File([JSON.stringify({ ...state, savedAt }, null, 1)], name, { type: 'application/json' });
  try {
    if (!await shareFile(file)) return;
    state.savedAt = savedAt; save(); if (ui.s?.view === 'settings') draw(); toast('Backup erstellt.');
  } catch { toast('Das Backup konnte nicht erstellt werden.'); }
}

const ACT = {
  tab(v) { ui.tab = v; if (v === 'history') setMonth(now().slice(0, 7)); render(); scrollTo(0, 0); },
  month(v) { const [y, m] = ui.month.split('-').map(Number); const [first, last] = monthLimits(), next = local(new Date(y, m - 1 + +v, 15, 12)).slice(0, 7);
    setMonth(next < first ? first : next > last ? last : next); render(); },
  whole() { setMonth(ui.from.slice(0, 7)); render(); },
  async image(_, el) {
    el.disabled = true; el.lastChild.textContent = 'Moment …';
    const r = report();
    r.days = r.days.map((d) => ({ ...d, name: fullDay(d.day, true) }));
    r.made = `Erstellt am ${fmt(now(), { dateStyle: 'medium' })}`;
    const name = `kassenbon-${ui.from}-bis-${ui.to}.png`;
    const blob = await new Promise((ok) => setTimeout(ok, 30)).then(() => drawBon(r)).catch(() => null);
    if ($('#bon')) $('#bon').innerHTML = bonView();
    if (!blob) return toast('Das Bild konnte nicht erstellt werden. Versuche einen kürzeren Zeitraum.');
    open({ view: 'image', file: new File([blob], name, { type: 'image/png' }), url: URL.createObjectURL(blob) });
  },
  async shareimage() {
    try { if (await shareFile(ui.s.file)) toast('Kassenbon ausgegeben.'); } catch { toast('Das Bild konnte nicht ausgegeben werden. Halte es gedrückt, um es zu sichern.'); }
  },
  take(v, el) { if (state.started) take(+v, el.getBoundingClientRect()); },
  untake(v, el) { untake(+v, el.getBoundingClientRect()); },
  putback() { ui.table = {}; render(); },
  settings() { open({ view: 'settings' }); },
  start() { open({ view: 'pick', pick: pickStart() }); },
  fill() { open({ view: 'pick', cat: 'automat', note: '', date: now(), pick: pickFill() }); },
  check() { open({ view: 'pick', pick: pickCheck() }); },
  spend() { const t = !isEmpty(ui.table); open({ view: 'amount', text: '', table: t, given: { ...ui.table }, cat: 'sonstiges', note: '', date: now() }); },
  fillfirst() { const then = ui.s; open({ view: 'pick', cat: 'automat', note: '', date: now(), pick: { ...pickFill(then), back: 'abortfill', then } }); },
  abortfill() { open(ui.s.pick.then); },
  close,
  key(v) {
    const s = ui.s;
    if (v === 'del') s.text = s.text.slice(0, -1);
    else if (v === ',') { if (!s.text.includes(',')) s.text = (s.text || '0') + ','; }
    else if (/,\d\d$/.test(s.text) || /^\d{4}$/.test(s.text)) return;
    else s.text = (s.text === '0' ? '' : s.text) + v;
    draw();
  },
  exact() { ui.s.text = plain(sum(ui.s.given)).replace(/\./g, ''); ACT.details(); },
  details() {
    const s = ui.s, price = parseAmount(s.text);
    // Schon geänderte Scheine behalten, wenn nur kurz zurückgeblättert wurde.
    if (price !== s.price) { s.price = price; if (!s.table) s.given = suggestPayment(state.wallet, price); s.change = split(sum(s.given) - price); }
    s.view = 'details'; draw();
  },
  toamount() { ui.s.view = 'amount'; draw(); },
  todetails() { ui.s.view = 'details'; draw(); },
  cat(v) { ui.s.cat = v; draw(); if (v === 'eigene') sheet.querySelector('[data-in=note]').focus(); },
  editgiven() {
    const s = ui.s;
    s.pick = { title: 'Womit bezahlst du?', text: `Es kostet ${euro(s.price)}.`, button: 'Übernehmen', back: 'todetails', pile: { ...s.given }, max: state.wallet,
      info: (t) => [t < s.price ? `(${euro(s.price - t)} fehlen)` : '', t >= s.price],
      done() { s.given = s.pick.pile; s.change = split(sum(s.given) - s.price); ACT.todetails(); } };
    s.view = 'pick'; draw();
  },
  editchange() {
    const s = ui.s, want = sum(s.given) - s.price;
    s.pick = { title: 'Dein Wechselgeld', text: `Du bekommst ${euro(want)} zurück.`, button: 'Übernehmen', back: 'todetails', pile: { ...s.change },
      info: (t) => [t < want ? `(${euro(want - t)} fehlen)` : t > want ? `(${euro(t - want)} zu viel)` : '(stimmt)', t === want],
      done() { s.change = s.pick.pile; ACT.todetails(); } };
    s.view = 'pick'; draw();
  },
  plus(v) { const p = ui.s.pick; p.pile = add(p.pile, { [v]: 1 }); draw(); },
  minus(v) { const p = ui.s.pick; if (p.pile[v]) p.pile = sub(p.pile, { [v]: 1 }); draw(); },
  picked() { ui.s.pick.done(ui.s); },
  pay() {
    const s = ui.s, delta = sub(s.change, s.given);
    if (hasNegative(add(state.wallet, delta)) || sum(delta) !== -s.price) return toast('Das passt nicht zusammen. Bitte prüfe die Scheine und Münzen.');
    book({ type: 'out', amount: s.price, cat: s.cat, note: s.note.trim(), date: okDate(s.date), delta });
    finish(); toast(`${euro(s.price)} für ${(s.cat === 'eigene' && s.note.trim()) || CATS[s.cat][1]} notiert.`, state.tx.at(-1).id);
  },
  open(v) { const t = state.tx.find((x) => x.id === v); open({ view: 'entry', id: v, cat: t.cat, note: t.note, date: t.date }); },
  saveentry() { const s = ui.s, t = state.tx.find((x) => x.id === s.id); Object.assign(t, { cat: s.cat, note: s.note.trim(), date: DATE.test(s.date) ? s.date : t.date }); save(); close(); render(); },
  delete() { ui.s.sure = true; draw(); },
  reallydelete() { remove(ui.s.id); },
  export: exportBackup,
  import() { state = ui.s.incoming; broken = false; ui.table = {}; save(); close(); render(); toast('Backup eingespielt.'); },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || (skipClick && b.matches('.money'))) return;
  ACT[b.dataset.act](b.dataset.v, b);
});
sheet.addEventListener('input', (e) => { const k = e.target.dataset.in; if (k && k !== 'file') ui.s[k] = e.target.value; });
sheet.addEventListener('keydown', (e) => {
  if (e.target.matches('input') && e.key === 'Enter') e.target.blur();
  if (ui.s?.view !== 'amount') return;
  const k = e.key === 'Backspace' ? 'del' : e.key === '.' ? ',' : e.key;
  if (/^([\d,]|del)$/.test(k)) { e.preventDefault(); ACT.key(k); }
});
sheet.addEventListener('change', async (e) => {
  if (e.target.dataset.in !== 'file' || !e.target.files[0]) return;
  try { ui.s.incoming = cleanState(JSON.parse(await e.target.files[0].text())); draw(); sheet.querySelector('[data-act=import]').scrollIntoView(); }
  catch { e.target.value = ''; toast('Diese Datei ist kein lesbares Portemonnaie-Backup.'); }
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
