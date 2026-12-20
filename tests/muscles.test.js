const test = require('node:test');
const assert = require('node:assert');
const M = require('../muscles.js');

const T = '2026-12-19';
const d = (n) => { const x = new Date(T + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
const gym = (n, ex, sets) => Array.from({ length: sets }, (_, i) => ({ date: d(n), activity: 'Gym', exercise: ex, set: i + 1 }));

test('known exercises map to muscles', () => {
  assert.deepStrictEqual(M.musclesFor('Lat Pulldown').muscles, { 'Upper back': 1, 'Biceps': 0.5 });
  assert.strictEqual(M.musclesFor('Sleeping Swan').known, true);
  assert.deepStrictEqual(M.musclesFor('Sleeping Swan').muscles, {});
  assert.deepStrictEqual(M.musclesFor('Swan').muscles, { 'Lower back': 1 });
  assert.deepStrictEqual(M.musclesFor('Smith Machine Split Squat').muscles, { 'Quadriceps': 1, 'Glutes': 0.5 });
  assert.strictEqual(M.musclesFor('Zumba wiggle').known, false);
});

test('untrained muscles are flagged to focus on, heavy ones to go easy', () => {
  const entries = [].concat(gym(0, 'Sled Leg Press', 5), gym(1, 'Leg Extension', 5), gym(3, 'Lat Pulldown', 4), gym(4, 'Dumbbell Bench Press', 4));
  const r = M.assess(entries, [], T);
  const names = (l) => l.map((x) => x.group);
  assert.ok(names(r.easy).includes('Quadriceps'), 'quads 10 sets since yesterday');
  assert.ok(names(r.focus).includes('Hamstrings'));
  assert.ok(names(r.focus).includes('Calves'));
  assert.ok(names(r.fine).includes('Upper back'));
  assert.ok(!names(r.focus).includes('Chest'));
  assert.ok(r.focus.find((x) => x.group === 'Hamstrings').suggest.length > 0);
});

test('soreness today or yesterday: 2 = go easy, 3 or pain = avoid; joints listed', () => {
  const checkins = [{ date: d(1), soreness: 3, where: 'Glutes 3, Hamstrings 2, Knees 1', pain: 'No' },
    { date: d(0), soreness: 1, where: 'Lower back 1', pain: 'Yes', note: 'twinge' },
    { date: d(4), soreness: 3, where: 'Chest 3', pain: 'Yes' }];
  const r = M.assess([], checkins, T);
  const names = (l) => l.map((x) => x.group);
  assert.ok(names(r.avoid).includes('Glutes'));
  assert.ok(names(r.avoid).includes('Lower back'));
  assert.ok(names(r.easy).includes('Hamstrings'));
  assert.ok(!names(r.avoid).includes('Chest'), 'old soreness ignored');
  assert.deepStrictEqual(r.joints, ['knees']);
});

test('entries older than 7 days and unknown exercises are not counted', () => {
  const r = M.assess([].concat(gym(8, 'Hip Thrust', 10), gym(0, 'Zumba wiggle', 1)), [], T);
  assert.strictEqual(r.week['Glutes'], 0);
  assert.deepStrictEqual(r.unknown, ['Zumba wiggle']);
});

test('cardio counts toward muscles, scaled by minutes and intensity', () => {
  const barre = { date: d(2), activity: 'Cardio', exercise: 'Barre', minutes: 60, intensity: 3 };
  assert.strictEqual(M.cardioLoad(barre)['Glutes'], 6);
  assert.strictEqual(M.cardioLoad(Object.assign({}, barre, { minutes: 30, intensity: 5 }))['Glutes'], 5);
  const r = M.assess([barre, { date: d(1), activity: 'Cardio', exercise: 'Walking', minutes: 45, intensity: 2 }], [], T);
  assert.strictEqual(r.cardioSessions, 2);
  assert.strictEqual(r.cardioMinutes, 105);
  assert.ok(r.week['Quadriceps'] > 6);
  assert.ok(r.fine.concat(r.easy).some((x) => x.group === 'Glutes'));
  assert.ok(r.focus.some((x) => x.group === 'Upper back'));
});
