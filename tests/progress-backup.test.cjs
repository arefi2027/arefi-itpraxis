'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const backup = require('../progress-backup.js');
const state = { version: 1, modules: { a: { note: 'یادداشت' } }, tickets: {}, locale: 'de' };
const sanitize = data => {
  if (!data || data.version !== 1 || !data.modules || !data.tickets) throw Error('Invalid core state');
  return data;
};
class Storage {
  constructor(values = {}) { this.data = new Map(Object.entries(values)); }
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  removeItem(key) { this.data.delete(key); }
  contents() { return Object.fromEntries(this.data); }
}
const course = { win: { c: [true, null, false], page: '42', note: 'Notiz', q: { s: 2, t: 3, at: 12345 } } };
const fixtures = Object.fromEntries(backup.KEYS.map(key => [key, course]));
Object.assign(fixtures, {
  'arefi-apquiz': { sys: 100, net: 50 },
  'arefi-hw-exercises': { pc: [true, false, null] },
  'arefi-subnet': { streak: 3, best: 4, total: 5 },
  'arefi-proj': { small: { tpl: true, d: { network: true } } },
  'arefi-cert-name': 'علی Müller'
});
const encode = (key, value) => key === 'arefi-cert-name' ? value : JSON.stringify(value);
function populated() {
  return new Storage({ [backup.KEY]: JSON.stringify(state), ...Object.fromEntries(
    Object.entries(fixtures).map(([k, v]) => [k, encode(k, v)])),
    'arefi-theme': 'dark', 'unrelated-app': 'keep me', 'arefi-backup-file': 'private/path.json' });
}
test('complete export and import preserve every learning store and exclude preferences', () => {
  const source = populated();
  const data = backup.snapshot(source, state);
  assert.deepEqual(data.extra, fixtures);
  assert.equal(data.format, backup.FORMAT);
  const target = new Storage({ 'arefi-theme': 'light', 'unrelated-app': 'untouched' });
  const imported = backup.parse(JSON.parse(JSON.stringify(data)), sanitize);
  backup.restore(target, imported.state, imported.extra);
  assert.deepEqual(JSON.parse(target.getItem(backup.KEY)), state);
  for (const [k,v] of Object.entries(fixtures)) assert.equal(target.getItem(k), encode(k,v));
  assert.equal(target.getItem('arefi-theme'), 'light');
  assert.equal(target.getItem('unrelated-app'), 'untouched');
  assert.equal(target.getItem('arefi-backup-file'), null);
});
test('legacy v1 imports preserve separate course and exercise progress', () => {
  const dest = populated();
  const initial = dest.contents();
  const imported = backup.parse({ ...state, locale: 'en' }, sanitize);
  backup.restore(dest, imported.state, imported.extra);
  delete initial[backup.KEY];
  const result = dest.contents();
  delete result[backup.KEY];
  assert.deepEqual(result, initial);
  assert.equal(JSON.parse(dest.getItem(backup.KEY)).locale, 'en');
});
test('an explicitly absent key is removed; an omitted key is not touched', () => {
  const dest = populated();
  const partial = { format: backup.FORMAT, version: 2, state, extra: { 'arefi-proj': null } };
  const imported = backup.parse(partial, sanitize);
  backup.restore(dest, imported.state, imported.extra);
  assert.equal(dest.getItem('arefi-proj'), null);
  assert.equal(dest.getItem('arefi-ws-course'), JSON.stringify(course));
  assert.equal(backup.snapshot(new Storage(), state).extra['arefi-proj'], null);
});
test('reset clears all supported progress but preserves settings and other apps', () => {
  const dest = populated();
  backup.restore(dest, state, backup.emptyExtra());
  for (const key of backup.KEYS) assert.equal(dest.getItem(key), null);
  assert.equal(dest.getItem('arefi-theme'), 'dark');
  assert.equal(dest.getItem('unrelated-app'), 'keep me');
  assert.equal(dest.getItem('arefi-backup-file'), 'private/path.json');
});
test('malformed, foreign, or prototype-polluting keys are rejected before writes', () => {
  const dest = populated();
  const before = dest.contents();
  const bad = [
    { 'unrelated-app': 'overwrite' },
    { 'arefi-apquiz': { sys: 101 } },
    { 'arefi-hw-exercises': { pc: 'yes' } },
    { 'arefi-ws-course': { x: { note: {} } } },
    JSON.parse('{"arefi-proj":{"__proto__":{"tpl":true}}}'),
    { 'arefi-cert-name': 2 },
    []
  ];
  for (const extra of bad) {
    assert.throws(() => backup.parse({ format: backup.FORMAT, version: 2, state, extra }, sanitize));
    assert.throws(() => backup.restore(dest, state, extra));
    assert.deepEqual(dest.contents(), before);
  }
  assert.throws(() => backup.parse({ format: backup.FORMAT, version: 3, state, extra: {} }, sanitize));
  assert.throws(() => backup.parse({ version: 1 }, sanitize));
});
test('storage quota error rolls back earlier writes and removals', () => {
  const dest = populated();
  const before = dest.contents();
  const set = dest.setItem.bind(dest);
  dest.setItem = (key, value) => {
    if (key === backup.KEY) throw new Error('QuotaExceededError');
    set(key, value);
  };
  assert.throws(() => backup.restore(dest, { ...state, locale: 'en' },
    { 'arefi-proj': null, 'arefi-apquiz': { sys: 10 } }),
  error => error.rollbackFailed === false);
  assert.deepEqual(dest.contents(), before);
});
test('a failed rollback is reported rather than silently claiming data was preserved', () => {
  const dest = populated();
  const set = dest.setItem.bind(dest);
  let failed = false;
  dest.setItem = (key, value) => {
    if (key === backup.KEY) { failed = true; throw Error('quota'); }
    if (failed) throw Error('quota');
    set(key,value);
  };
  assert.throws(() => backup.restore(dest, { ...state, locale: 'en' },
    { 'arefi-apquiz': { sys: 10 } }), error => error.rollbackFailed === true);
});
test('invalid saved secondary progress cannot replace a known-good automatic backup', () => {
  const dest = populated();
  dest.setItem('arefi-proj', '{');
  assert.throws(() => backup.snapshot(dest, state));
});
test('backup change detection excludes preferences and backup configuration', () => {
  for (const key of [backup.KEY, ...backup.KEYS]) assert.equal(backup.isProgressKey(key), true);
  for (const key of ['arefi-theme', 'arefi-backup-file', 'arefi-last', 'foreign']) assert.equal(backup.isProgressKey(key), false);
});
