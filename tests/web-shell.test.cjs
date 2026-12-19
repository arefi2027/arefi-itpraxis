'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const backup = require('../progress-backup.js');
const root = join(__dirname, '..');
const read = name => readFileSync(join(root, name), 'utf8');
test('backup module loads before the app and automatic backup', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  assert.equal(scripts.filter(x => x === 'progress-backup.js').length, 1);
  assert.ok(scripts.indexOf('progress-backup.js') < scripts.indexOf('app.js'));
  assert.ok(scripts.indexOf('app.js') < scripts.indexOf('autobackup.js'));
});
test('all scripts and styles in the web shell are included in offline cache', () => {
  const scope = 'https://example.test/itpraxis/';
  const sw = read('sw.js');
  const assets = vm.runInNewContext(sw + '\nASSETS;', {
    self: { registration: { scope }, addEventListener() {} }, URL
  });
  const set = new Set(assets);
  const html = read('index.html');
  const scriptsAndStyles = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m => m[1]);
  for (const asset of scriptsAndStyles) assert.ok(set.has(new URL(asset, scope).href), asset);
});
test('every registered course has a backup key', () => {
  const names = readdirSync(root).filter(n => /^k-[a-z0-9]+\.js$/.test(n));
  assert.ok(names.length >= 10);
  for (const file of names) {
    const id = read(file).match(/ArefiCourseRegister\(\{\s*id:\s*'([^']+)'/);
    if (id) assert.ok(backup.KEYS.includes('arefi-k-' + id[1]), file);
  }
});
