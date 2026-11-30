'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../server/data/campus-menus.json');
const importer = require('../server/seeders/20261124010200-collected-campus-menus');
const { normalizeApiVenue } = require('../review-experience');
test('updated directory fills all eleven venues and contains 56 Tiger Meals', () => {
  assert.equal(data.length, 11);
  assert.deepEqual(data.slice(0, 3).map(v => v.menu.length), [70, 34, 16]);
  assert.equal(data.flatMap(v => v.menu).filter(i => i.priceType === 'meals').length, 56);
  assert.equal(data.filter(v => !v.menu.length).length, 0);
  assert.equal(data.find(v => v.name === 'Fun-O-Kake').location, 'The Union — Community Kitchen');
  assert.ok(data.every(v => !v.hours && !v.rating && !v.reviews));
});
test('import reruns preserve edited prices and avoid duplicate venues and menus', async () => {
  const venues = [{ id: 1, name: 'Dunkin', location: 'The Union' },
    { id: 2, name: 'Chick-Fil-A', location: 'The Union' },
    { id: 3, name: 'Snap Pizza', location: 'The Union' },
    { id: 4, name: 'The Den: by Denny’s', location: 'The Union' }], items = [];
  const qi = { sequelize: {
    transaction: async work => work({ testTransaction: true }),
    query: async (sql, { replacements: r = {}, transaction } = {}) => {
      assert.ok(transaction);
      if (sql.startsWith('LOCK TABLE')) return [[], {}];
      if (sql.startsWith('SELECT id FROM categories')) return [[{ id: 1 }], {}];
      if (sql.startsWith('SELECT id, name FROM venues'))
        return [venues.filter(v => r.names.includes(v.name) && v.location === r.location), {}];
      if (sql.startsWith('UPDATE venues')) {
        venues.find(v => v.id === r.id).name = r.name; return [[], {}];
      }
      if (sql.startsWith('INSERT INTO venues')) {
        const venue = { id: venues.length + 1, name: r.name, location: r.location };
        venues.push(venue); return [[venue], {}];
      }
      if (sql.startsWith('SELECT id FROM menu_items'))
        return [items.filter(i => i.venue === r.venue && i.name === r.name && i.category === r.category && i.price_type === r.price_type), {}];
      if (sql.startsWith('INSERT INTO menu_items')) { items.push({ id: items.length + 1, ...r }); return [[], {}]; }
      throw new Error('Unexpected SQL: ' + sql);
    },
  }};
  await importer.up(qi);
  assert.equal(venues.length, 11);
  assert.equal(items.length, 561);
  assert.equal(venues.find(v => v.id === 1).name, "Dunkin' Donuts");
  assert.equal(venues.find(v => v.id === 2).name, 'Chick-fil-A');
  items[0].price = 99;
  await importer.up(qi);
  assert.equal(venues.length, 11);
  assert.equal(items.length, 561);
  assert.equal(items[0].price, 99);
  const nachos = items.filter(i => i.name === 'Loaded Nachos');
  assert.equal(nachos.length, 2);
  assert.deepEqual(nachos.map(i => i.price_type).sort(), ['dollars', 'meals']);
});
test('API venues retain the unknown-hours flag without pretending to be open', () => {
  const venue = normalizeApiVenue({ id: 1, name: 'Village Bites', openStatus: { isOpen: false, hoursKnown: false } });
  assert.equal(venue.hoursKnown, false);
  assert.equal(venue.open, false);
});

test('location reference retains Community Kitchen and removes Restaurant Row', () => {
  const locations = require('../server/data/campus-locations.json');
  assert.deepEqual(locations.find(l => l.name === 'The Union').sublocations, ['Community Kitchen']);
});

test('7720 Cafe has the seven requested one-meal combos', () => {
  const cafe = data.find(v => v.name === '7720 Café');
  assert.equal(cafe.location, 'Administration Building');
  assert.equal(cafe.menu.length, 7);
  assert.ok(cafe.menu.every(i => i.price === 1 && i.priceType === 'meals' && i.category === 'Tiger Meals'));
  assert.equal(cafe.menu[0].name, 'Baltimore Burger with Fries & Fountain Drink');
  assert.equal(cafe.menu[6].name, 'Chicken Salad Sandwich with Chips & Fountain Drink');
});
