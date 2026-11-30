const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function setup() {
  const calls = [];
  const inner = { querySelector: () => null, insertAdjacentHTML() {} };
  const nodes = Object.fromEntries(['review-list','review-list-count','venue-menu-content','review-form-area'].map(id => [id, {
    innerHTML: '', focus: () => calls.push('focus'), scrollIntoView: () => calls.push('scroll')
  }]));
  nodes['dialog-content'] = { querySelector: () => inner };
  nodes['venue-dialog'] = { open: true };
  const panels = ['reviews','menu'].map(tabPanel => ({ dataset: { tabPanel }, hidden: false }));
  const context = { document: { getElementById: id => nodes[id], querySelectorAll: selector => selector === '[data-tab-panel]' ? panels : [] }, localStorage: { getItem: () => null } };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../review-experience.js'),'utf8'),context);
  return { api: context.CubReviewExperience, calls, nodes, panels };
}
const venue = { id: 1, menu: ['Bagel'] };
test('write action selects reviews then focuses and scrolls to the populated composer', async () => {
  const h = setup(); await h.api.show(venue,'write');
  assert.equal(h.panels[0].hidden,false);
  assert.match(h.nodes['review-form-area'].innerHTML,/How was your visit/);
  assert.deepEqual(h.calls,['focus','scroll']);
});
test('menu and read actions select the intended tab without jumping to the composer', async () => {
  for (const tab of ['menu','reviews']) {
    const h = setup(); await h.api.show(venue,tab);
    assert.equal(h.panels.find(p => p.dataset.tabPanel === tab).hidden,false);
    assert.deepEqual(h.calls,[]);
  }
});
test('closed dialogs and superseded write actions do not steal focus', async () => {
  const h=setup(); h.nodes['venue-dialog'].open=false;await h.api.show(venue,'write');assert.deepEqual(h.calls,[]);
  h.nodes['venue-dialog'].open=true;
  await Promise.all([h.api.show(venue,'write'),h.api.show(venue,'menu')]);
  assert.deepEqual(h.calls,[]);assert.equal(h.panels[1].hidden,false);
});
