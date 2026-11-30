'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeMenuFields } = require('../server/utils/menuFields');
const { formatMenuPrice, groupMenuItems, renderMenuGroups } = require('../review-experience');
test('legacy dollar entries retain their value and format', () => {
  assert.deepEqual(normalizeMenuFields({ price: 9.39 }), { price: 9.39, category: 'Menu', price_type: 'dollars' });
  assert.equal(formatMenuPrice({ price: 9.39 }), '$9.39');
});
test('meal entries receive canonical category and meal currency', () => {
  assert.deepEqual(normalizeMenuFields({ price: 1, priceType: 'meals', category: 'Meals' }),
    { price: 1, price_type: 'meals', category: 'Tiger Meals' });
  assert.equal(formatMenuPrice({ price: '1.00', priceType: 'meals' }), '1M');
});
test('invalid and fractional meal prices are rejected', () => {
  for (const price of [0, -1, 1.5, NaN, Infinity, '1M'])
    assert.throws(() => normalizeMenuFields({ price, priceType: 'meals' }));
  assert.throws(() => normalizeMenuFields({ price: 1, category: 'Tiger Meals' }));
  assert.throws(() => normalizeMenuFields({ price: 1, priceType: 'unknown' }));
});
test('price-only updates cannot turn an existing meal into a fractional meal', () => {
  const existing = { price: 1, category: 'Tiger Meals', priceType: 'meals' };
  assert.throws(() => normalizeMenuFields({ ...existing, price: 1.25 }));
  assert.equal(normalizeMenuFields({ ...existing, price: 2 }).price, 2);
});
test('Tiger Meals stay last and duplicate names across categories are retained', () => {
  const items = [
    { name: 'Nachos', price: 1, priceType: 'meals' },
    { name: 'Nachos', price: 9.39, category: 'Entrees' },
    { name: 'Water', price: 2, category: 'Drinks' },
  ];
  assert.deepEqual(groupMenuItems(items).map(([name]) => name), ['Entrees', 'Drinks', 'Tiger Meals']);
  const html = renderMenuGroups(items);
  assert.equal((html.match(/<strong>Nachos<\/strong>/g) || []).length, 2);
  assert.ok(html.includes('1M'));
  assert.ok(html.includes('$9.39'));
  assert.ok(html.indexOf('Tiger Meals') > html.indexOf('Drinks'));
});
test('menu section labels and names are escaped', () => {
  const html = renderMenuGroups([{ name: '<img>', category: '<script>', price: 1 }]);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;img&gt;'));
});
