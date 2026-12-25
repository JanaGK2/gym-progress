// The new counting with a loaded data file. All exercises here are invented.
const test = require('node:test');
const assert = require('node:assert');
const M = require('../muscles.js');

const T = '2026-12-19';
const FILE = () => ({
  format: 'gym-muscles', version: 1, made: '2026-12-18',
  exercises: {
    'lumen-press': { 'Chest': 'main', 'Triceps': 'helper', 'Core': 'steady' },
    'lumen-press-reformer': { 'Shoulders': 'main' },
    'foot-a': { 'Quadriceps': 'main', 'Calves': 'helper' },
    'foot-b': { 'Quadriceps': 'main', 'Calves': 'main' },
    'tarn-stretch': {},
  },
  names: {
    'gym|lumen press': ['lumen-press'], 'reformer|lumen press': ['lumen-press-reformer'],
    'reformer|tarn footwork': ['foot-a', 'foot-b'], 'yoga|tarn stretch': ['tarn-stretch'], 'mat|moor pike': ['lumen-press'],
  },
});
const e = (activity, exercise, equipment, n) => Array.from({ length: n || 1 }, () => ({ date: T, activity, exercise, equipment: equipment || '' }));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' is not ' + b);
test.beforeEach(() => { assert.strictEqual(M.loadData(FILE()).ok, true); });
test.afterEach(() => M.clearData());

test('main 1, helper 0.6, steadying 0.4; a pilates block counts double', () => {
  const w = M.assess([].concat(e('Gym', 'Lumen Press', 'Machine', 2), e('Pilates', 'Lumen press', 'Reformer')), [], T).week;
  near(w['Chest'], 2); near(w['Triceps'], 1.2); near(w['Core'], 0.8); near(w['Shoulders'], 2);
});

test('one entry for several exercises uses their average', () => {
  const w = M.assess(e('Pilates', 'Tarn-Footwork', 'Reformer'), [], T).week;
  near(w['Quadriceps'], 2); near(w['Calves'], 1.6);
});

test('a unique name matches when the equipment differs, an ambiguous one does not', () => {
  assert.strictEqual(M.assess(e('Pilates', 'Moor Pike', 'Reformer'), [], T).unknown.length, 0);
  assert.deepStrictEqual(M.assess(e('Pilates', 'Lumen press', 'Mat'), [], T).estimated.length + M.assess(e('Pilates', 'Lumen press', 'Mat'), [], T).unknown.length, 1);
});

test('pilates on other equipment never uses the reformer data', () => {
  assert.deepStrictEqual(M.assess(e('Pilates', 'Tarn footwork', 'Other'), [], T).unknown, ['Tarn footwork']);
});

test('a stretch in the file is counted as known, with no strength work', () => {
  const r = M.assess(e('Yoga', 'Tarn stretch'), [], T);
  assert.strictEqual(r.counted, 1);
  assert.ok(Object.values(r.week).every((v) => v === 0));
});

test('exercises not in the file use the old list and are marked as estimates', () => {
  const r = M.assess(e('Gym', 'Lat Pulldown', 'Cable'), [], T);
  assert.deepStrictEqual(r.estimated, ['Lat Pulldown']);
  assert.strictEqual(r.week['Upper back'], 1);
});

test('higher limits with a file, old limits without', () => {
  assert.deepStrictEqual(M.limits(), { low: 18, highWeek: 50, highRecent: 20 });
  const day = (n) => '2026-12-' + String(19 - n).padStart(2, '0');
  const at = (n, k) => e('Gym', 'Lumen Press', '', k).map((x) => Object.assign(x, { date: day(n) }));
  const list = (r) => ['easy', 'focus', 'fine'].find((l) => r[l].some((x) => x.group === 'Chest'));
  assert.strictEqual(list(M.assess(at(3, 17), [], T)), 'focus');
  assert.strictEqual(list(M.assess(at(3, 18), [], T)), 'fine');
  assert.strictEqual(list(M.assess(at(3, 50), [], T)), 'fine');
  assert.strictEqual(list(M.assess(at(3, 51), [], T)), 'easy');
  assert.strictEqual(list(M.assess(at(0, 20), [], T)), 'fine');
  assert.strictEqual(list(M.assess(at(0, 21), [], T)), 'easy');
  M.clearData();
  assert.deepStrictEqual(M.limits(), { low: 4, highWeek: 16, highRecent: 8 });
  assert.deepStrictEqual(M.assess(e('Gym', 'Lat Pulldown'), [], T).estimated, []);
});

test('a wrong or damaged file is refused and the loaded data stays', () => {
  const bad = [null, [], 'text', {}, { format: 'gym-muscles', version: 2 }, Object.assign(FILE(), { exercises: {} }), Object.assign(FILE(), { names: {} }),
    Object.assign(FILE(), { exercises: { x: { 'Chest': 'huge' } }, names: { 'gym|x': ['x'] } }),
    Object.assign(FILE(), { exercises: { x: { 'Nose': 'main' } }, names: { 'gym|x': ['x'] } }),
    Object.assign(FILE(), { names: { 'gym|x': ['missing'] } }), Object.assign(FILE(), { names: { 'gym|x': [] } }), Object.assign(FILE(), { made: '<b>' })];
  for (const b of bad) assert.strictEqual(M.loadData(b).ok, false, JSON.stringify(b));
  assert.strictEqual(M.dataInfo().count, 5);
  assert.strictEqual(M.dataInfo().made, '2026-12-18');
});
