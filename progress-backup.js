/* Arefi ITPraxis – versioned snapshots of all locally stored learning progress. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ArefiBackup = api;
})(globalThis, () => {
  'use strict';
  const KEY = 'serverlab.v1';
  const FORMAT = 'arefi-itpraxis-backup';
  const MAX_BYTES = 32 * 1024 * 1024;
  const COURSES = Object.freeze([
    'arefi-ws-course', 'arefi-lx-course', 'arefi-k-ap', 'arefi-k-ccna',
    'arefi-k-cli', 'arefi-k-dev', 'arefi-k-infra', 'arefi-k-m365',
    'arefi-k-modern', 'arefi-k-net', 'arefi-k-ops', 'arefi-k-plan', 'arefi-k-tools'
  ]);
  const KEYS = Object.freeze([...COURSES, 'arefi-apquiz', 'arefi-hw-exercises',
    'arefi-subnet', 'arefi-proj', 'arefi-cert-name']);
  const isProgressKey = key => key === KEY || KEYS.includes(key);
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  const checks = value => Array.isArray(value) && value.every(v => v === null || typeof v === 'boolean');
  const safeMap = (value, valid) => object(value) && Object.entries(value).every(([key, v]) =>
    !['__proto__', 'prototype', 'constructor'].includes(key) && valid(v));
  const fields = (value, allowed) => object(value) && Object.keys(value).every(k => allowed.includes(k));
  function validCourse(v) {
    return fields(v, ['c', 'page', 'note', 'q']) &&
      (!own(v, 'c') || checks(v.c)) &&
      (!own(v, 'page') || (typeof v.page === 'string' && v.page.length <= 40)) &&
      (!own(v, 'note') || (typeof v.note === 'string' && v.note.length <= 8000)) &&
      (!own(v, 'q') || (fields(v.q, ['s', 't', 'at']) && integer(v.q.s) &&
        integer(v.q.t) && v.q.s <= v.q.t && integer(v.q.at)));
  }
  function validExtra(key, value) {
    if (value === null) return true; // Explicitly absent on the exporting device.
    if (key === 'arefi-cert-name') return typeof value === 'string' && value.length <= 80;
    if (COURSES.includes(key)) return safeMap(value, validCourse);
    if (key === 'arefi-apquiz') return safeMap(value, v => integer(v) && v <= 100);
    if (key === 'arefi-hw-exercises') return safeMap(value, checks);
    if (key === 'arefi-subnet') return fields(value, ['streak', 'best', 'total']) && Object.values(value).every(integer);
    if (key === 'arefi-proj') return safeMap(value, v => fields(v, ['tpl', 'd']) &&
      (!own(v, 'tpl') || typeof v.tpl === 'boolean') &&
      (!own(v, 'd') || safeMap(v.d, x => typeof x === 'boolean')));
    return false;
  }
  function validateExtra(extra) {
    if (!object(extra)) throw new Error('Invalid learning progress');
    for (const [key, value] of Object.entries(extra)) {
      if (!KEYS.includes(key) || !validExtra(key, value)) throw new Error('Invalid learning progress: ' + key);
    }
    return extra;
  }
  function snapshot(storage, state) {
    const extra = Object.fromEntries(KEYS.map(key => {
      const raw = storage.getItem(key);
      return [key, raw === null || key === 'arefi-cert-name' ? raw : JSON.parse(raw)];
    }));
    return { format: FORMAT, version: 2, state, extra: validateExtra(extra) };
  }
  function parse(data, sanitize) {
    // v1 was the main state alone; it must not erase separately stored progress.
    if (object(data) && data.version === 1 && !own(data, 'format')) {
      return { state: sanitize(data), extra: {} };
    }
    if (!object(data) || data.format !== FORMAT || data.version !== 2 ||
        !object(data.state)) throw new Error('Unsupported backup format');
    return { state: sanitize(data.state), extra: validateExtra(data.extra) };
  }
  function emptyExtra() { return Object.fromEntries(KEYS.map(key => [key, null])); }
  function restore(storage, state, extra) {
    // Validate before the first write. Only known progress keys may be changed.
    validateExtra(extra);
    const changes = Object.entries(extra).map(([key, value]) =>
      [key, value === null || key === 'arefi-cert-name' ? value : JSON.stringify(value)]);
    changes.push([KEY, JSON.stringify(state)]);
    const before = changes.map(([key]) => storage.getItem(key));
    const set = (key, value) => value === null ? storage.removeItem(key) : storage.setItem(key, value);
    let completed = 0;
    try {
      for (let i = 0; i < changes.length; i++) {
        const [key, value] = changes[i];
        if (value !== before[i]) set(key, value);
        completed++;
      }
    } catch (cause) {
      let rollbackFailed = false;
      for (let i = completed - 1; i >= 0; i--) {
        if (changes[i][1] === before[i]) continue;
        try { set(changes[i][0], before[i]); } catch { rollbackFailed = true; }
      }
      const error = new Error('Could not restore learning progress', { cause });
      error.rollbackFailed = rollbackFailed;
      throw error;
    }
  }
  return Object.freeze({ KEY, FORMAT, MAX_BYTES, KEYS, isProgressKey, snapshot, parse, emptyExtra, restore });
});
