// Führt sw.js mit nachgebildetem Cache und Netz aus.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const docs = new URL('../docs/', import.meta.url), base = 'https://x.test/geld/';
test('startet ohne Netz und übernimmt neue Fassungen', async () => {
  let online = true, version = '1'; const on = {}, stores = {};
  const abs = (k) => new URL(typeof k === 'string' ? k : k.url, base).href;
  class Req { constructor(u) { this.url = abs(u); this.method = 'GET'; this.mode = 'cors'; } }
  const fetch = async (r) => {
    if (!online) throw new TypeError('offline');
    const f = abs(r).slice(base.length) || 'index.html';
    const ok = fs.existsSync(new URL(f, docs));
    return { ok, body: f + version, clone() { return this; } };
  };
  const open = async (n) => { const m = (stores[n] ||= new Map()); return {
    match: async (k) => m.get(abs(k)), put: async (k, v) => void m.set(abs(k), v),
    addAll: async (l) => { for (const r of l) { const x = await fetch(r); assert.ok(x.ok, r.url); m.set(abs(r), x); } } }; };
  vm.runInNewContext(fs.readFileSync(new URL('sw.js', docs), 'utf8'), {
    self: { addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open, keys: async () => Object.keys(stores), delete: async (k) => delete stores[k] }, fetch, Request: Req, URL, location: new URL(base) });
  const fire = async (t, e = {}) => { const w = []; let res; on[t]({ ...e, waitUntil: (p) => w.push(p), respondWith: (p) => { res = p; } }); const r = await res; await Promise.all(w); return r; };
  const get = (u, mode = 'cors') => fire('fetch', { request: Object.assign(new Req(u), { mode }) });
  stores['portemonnaie-alt'] = new Map();
  await fire('install'); await fire('activate');
  assert.ok(!stores['portemonnaie-alt']);
  online = false;
  for (const f of ['style.css', 'app.js', 'money.js', 'art.js', 'bon.js', 'png.js']) assert.equal((await get(f)).body, f + '1');
  assert.equal((await get('./', 'navigate')).body, 'index.html1');
  online = true; version = '2'; await get('app.js');
  assert.equal((await get('app.js')).body, 'app.js2');
});
