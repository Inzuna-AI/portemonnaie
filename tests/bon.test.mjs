import test from 'node:test'; import assert from 'node:assert/strict'; import { wrap } from '../docs/bon.js';
test('Zeilenumbruch verliert keine Zeichen', () => {
  const w = (t) => [...t].length;
  assert.deepEqual(wrap(w, 'Brötchen und Kuchen', 12), ['Brötchen und', 'Kuchen']);
  const l = wrap(w, 'ab Donaudampfschifffahrtsgesellschaft x', 10);
  assert.ok(l.every((x) => w(x) <= 10)); assert.equal(l.join('').replace(/ /g, ''), 'abDonaudampfschifffahrtsgesellschaftx');
});
