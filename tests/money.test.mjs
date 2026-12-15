import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../docs/money.js';

test('Wechselgeld', () => {
  assert.deepEqual(m.split(260), { 200: 1, 50: 1, 10: 1 });
  assert.equal(m.sum(m.split(12345)), 12345);
});
test('zahlt passend mit wenigen Stücken', () => {
  assert.deepEqual(m.suggestPayment({ 1000: 1, 500: 1, 200: 1, 20: 2 }, 740), { 500: 1, 200: 1, 20: 2 });
});
test('nimmt sonst den kleinsten ausreichenden Schein', () => {
  assert.deepEqual(m.suggestPayment({ 5000: 1, 1000: 1, 500: 1 }, 740), { 1000: 1 });
});
test('zu wenig Geld', () => assert.equal(m.suggestPayment({ 500: 1 }, 501), null));
test('Vorschlag ist immer gültig', () => {
  for (let i = 0; i < 300; i++) {
    const w = {};
    for (const d of m.ALL) w[d] = Math.floor(Math.random() * (d > 5000 ? 2 : 5));
    const total = m.sum(w); if (!total) continue;
    const price = 1 + Math.floor(Math.random() * total);
    const p = m.suggestPayment(w, price);
    assert.ok(m.sum(p) >= price && !m.hasNegative(m.sub(w, p)), JSON.stringify({ w, price, p }));
  }
});
test('Eingabe', () => {
  assert.equal(m.parseAmount('7,4'), 740); assert.equal(m.parseAmount('7,04'), 704);
  assert.equal(m.parseAmount('12'), 1200); assert.equal(m.parseAmount(''), 0);
});
test('Rückgängig', () => {
  assert.deepEqual(m.undoDelta({ 200: 1 }, { 1000: -1, 200: 1 }), { 1000: 1 });
  assert.equal(m.sum(m.undoDelta({ 500: 1 }, { 200: 2 })), 100);
  assert.equal(m.undoDelta({ 100: 1 }, { 1000: 1 }), null);
});
