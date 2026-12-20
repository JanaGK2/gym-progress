const test = require('node:test');
const assert = require('node:assert');
const P = require('../parser.js');

const gymKnown = ['Bench press', 'Squat', 'Lat pulldown', 'Romanian deadlift'];

test('gym: sets of reps at kilos', () => {
  const r = P.parseGym('Bench press, 3 sets of 10 at 40 kilos', gymKnown);
  assert.deepStrictEqual([r.exercise, r.sets, r.reps, r.weight], ['Bench press', 3, 10, 40]);
});

test('gym: word numbers and half', () => {
  const r = P.parseGym('squats three sets of twelve at thirty seven and a half kg', gymKnown);
  assert.deepStrictEqual([r.exercise, r.sets, r.reps, r.weight], ['Squat', 3, 12, 37.5]);
});

test('gym: 4x8 notation', () => {
  const r = P.parseGym('lat pulldown 4x8 45kg', gymKnown);
  assert.deepStrictEqual([r.exercise, r.sets, r.reps, r.weight], ['Lat pulldown', 4, 8, 45]);
});

test('gym: reps only, single set', () => {
  const r = P.parseGym('Romanian deadlift 12 reps 30 kilos', gymKnown);
  assert.deepStrictEqual([r.exercise, r.sets, r.reps, r.weight], ['Romanian deadlift', 1, 12, 30]);
});

test('gym: new exercise is title-cased', () => {
  const r = P.parseGym('hip thrust 3 sets of 10 at 60 kilos', gymKnown);
  assert.strictEqual(r.exercise, 'Hip Thrust');
});

test('gym: decimal comma', () => {
  const r = P.parseGym('squat 2 sets of 5 at 52,5 kg', gymKnown);
  assert.strictEqual(r.weight, 52.5);
});

test('pilates: springs, box and reps', () => {
  const r = P.parsePilates('footwork 2 red 1 blue 12 reps long box', ['Footwork']);
  assert.strictEqual(r.exercise, 'Footwork');
  assert.deepStrictEqual(r.springs, { yellow: 0, blue: 1, red: 2, green: 0 });
  assert.strictEqual(r.box, 'Long box');
  assert.strictEqual(r.reps, 12);
  assert.strictEqual(r.equipment, 'Reformer');
});

test('pilates: single spring without number, hand weights', () => {
  const r = P.parsePilates('arm circles one yellow spring 1 kg hand weights 15 times', []);
  assert.deepStrictEqual(r.springs, { yellow: 1, blue: 0, red: 0, green: 0 });
  assert.strictEqual(r.handKg, 1);
  assert.strictEqual(r.reps, 15);
  assert.strictEqual(r.exercise, 'Arm Circles');
});

test('pilates: ankle weights on mat', () => {
  const r = P.parsePilates('side leg lifts on the mat ankle weights 0.5 20 reps', []);
  assert.strictEqual(r.ankleKg, 0.5);
  assert.strictEqual(r.reps, 20);
  assert.strictEqual(r.equipment, 'Mat');
  assert.strictEqual(r.exercise, 'Side Leg Lifts');
});

test('yoga: side, score, hold, props', () => {
  const r = P.parseYoga('pigeon pose left side score 3 held 30 seconds with a block', ['Pigeon pose']);
  assert.strictEqual(r.exercise, 'Pigeon pose');
  assert.strictEqual(r.side, 'Left');
  assert.strictEqual(r.score, 3);
  assert.strictEqual(r.holdSec, 30);
  assert.strictEqual(r.props, 'Block');
});

test('yoga: minutes and bare score', () => {
  const r = P.parseYoga('plough 4 one minute', []);
  assert.strictEqual(r.score, 4);
  assert.strictEqual(r.holdSec, 60);
  assert.strictEqual(r.exercise, 'Plough');
});

test('yoga: bow pose out of 5', () => {
  const r = P.parseYoga('bow pose 2 out of 5', ['Bow pose']);
  assert.strictEqual(r.score, 2);
  assert.strictEqual(r.exercise, 'Bow pose');
});

const gymList = ['Dumbbell Bench Press', 'Incline Dumbbell Bench Press', 'One-Arm Dumbbell Row', 'Sled Leg Press',
  'Goblet Squat', 'Lat Pulldown', 'Seated Cable Row', 'Triceps Pushdown', 'Dumbbell Bulgarian Split Squat', 'Chin-Ups', 'Bench Press', 'Squat'];
const gymAliases = { 'leg press': 'Sled Leg Press', 'dumbbell row': 'One-Arm Dumbbell Row', 'tricep pushdown': 'Triceps Pushdown' };

test('gym: equipment and one side from speech', () => {
  const r = P.parseGym('one arm dumbbell row 3 sets of 10 at 12 kilos', gymList, gymAliases);
  assert.deepStrictEqual([r.exercise, r.equipment, r.sides, r.sets, r.reps, r.weight], ['One-Arm Dumbbell Row', 'Dumbbell', 'Single', 3, 10, 12]);
});

test('gym: dumbbell vs barbell bench press', () => {
  assert.strictEqual(P.parseGym('dumbbell bench press 10 reps 14 kg', gymList).exercise, 'Dumbbell Bench Press');
  assert.strictEqual(P.parseGym('incline dumbbell bench press 10 reps 12 kg', gymList).exercise, 'Incline Dumbbell Bench Press');
  assert.strictEqual(P.parseGym('bench press 5 reps 40 kg', gymList).exercise, 'Bench Press');
});

test('gym: aliases and hyphens', () => {
  assert.strictEqual(P.parseGym('leg press 3 sets of 12 at 80 kilos', gymList, gymAliases).exercise, 'Sled Leg Press');
  assert.strictEqual(P.parseGym('tricep pushdown 3x12 20kg', gymList, gymAliases).exercise, 'Triceps Pushdown');
  assert.strictEqual(P.parseGym('chin ups 3 sets of 6', gymList, gymAliases).exercise, 'Chin-Ups');
});

test('gym: default equipment and sides from name', () => {
  assert.strictEqual(P.defaultEquipment('Goblet Squat'), 'Dumbbell');
  assert.strictEqual(P.defaultEquipment('Lat Pulldown'), 'Cable');
  assert.strictEqual(P.defaultEquipment('Sled Leg Press'), 'Machine');
  assert.strictEqual(P.defaultEquipment('Chin-Ups'), 'Bodyweight');
  assert.strictEqual(P.defaultEquipment('Squat'), 'Barbell');
  assert.strictEqual(P.defaultSides('Dumbbell Bulgarian Split Squat'), 'Single');
  assert.strictEqual(P.defaultSides('Goblet Squat'), 'Both');
});

const yogaList = ['Bow Pose', 'Plough Pose', 'Warrior I', 'Warrior II', 'Warrior III', 'Sleeping Swan', 'Downward-Facing Dog', 'Butterfly'];
const yogaAliases = { 'pigeon pose': 'Sleeping Swan', pigeon: 'Sleeping Swan', 'downward dog': 'Downward-Facing Dog', 'bound angle pose': 'Butterfly', plow: 'Plough Pose' };

test('yoga: aliases and warrior numbers', () => {
  assert.strictEqual(P.parseYoga('pigeon left side score 3', yogaList, yogaAliases).exercise, 'Sleeping Swan');
  assert.strictEqual(P.parseYoga('downward dog 4', yogaList, yogaAliases).exercise, 'Downward-Facing Dog');
  const w = P.parseYoga('warrior 2 right score 4', yogaList, yogaAliases);
  assert.deepStrictEqual([w.exercise, w.side, w.score], ['Warrior II', 'Right', 4]);
  assert.strictEqual(P.parseYoga('plow 3', yogaList, yogaAliases).exercise, 'Plough Pose');
  assert.strictEqual(P.parseYoga('bound angle pose 2', yogaList, yogaAliases).exercise, 'Butterfly');
});

test('notes: comment words go to note', () => {
  const r = P.parseGym('goblet squat 3 sets of 12 at 16 kilos felt heavy on the last set', gymList, gymAliases);
  assert.deepStrictEqual([r.exercise, r.sets, r.reps, r.weight, r.note], ['Goblet Squat', 3, 12, 16, 'Felt heavy on the last set']);
});

test('notes: explicit "note"', () => {
  const r = P.parseGym('lat pulldown 3 sets of 10 at 35 kilos note use the wide grip next time', gymList, gymAliases);
  assert.deepStrictEqual([r.exercise, r.weight, r.note], ['Lat Pulldown', 35, 'Use the wide grip next time']);
});

test('notes: unrecognised words next to a known exercise', () => {
  const r = P.parseGym('sled leg press slow tempo 3 sets of 10 at 80 kilos', gymList, gymAliases);
  assert.deepStrictEqual([r.exercise, r.note], ['Sled Leg Press', 'Slow tempo']);
});

test('notes: nothing extra means empty note', () => {
  const r = P.parseGym('one arm dumbbell row 3 sets of 10 at 12 kilos', gymList, gymAliases);
  assert.strictEqual(r.note, '');
  const y = P.parseYoga('bow pose score 3 held 20 seconds with a block', yogaList, yogaAliases);
  assert.strictEqual(y.note, '');
});

test('notes: yoga and pilates', () => {
  const y = P.parseYoga('bow pose score 3 lower back felt tight', yogaList, yogaAliases);
  assert.deepStrictEqual([y.exercise, y.score, y.note], ['Bow Pose', 3, 'Lower back felt tight']);
  const p = P.parsePilates('footwork 2 red 1 blue 12 reps but lost form at the end', ['Footwork']);
  assert.deepStrictEqual([p.exercise, p.reps, p.note], ['Footwork', 12, 'Lost form at the end']);
});

test('yoga: score button words', () => {
  const y = ['Front Split', 'Warrior III', 'Bow Pose', 'Crow Pose'];
  const cases = [['Front Split Lots of Help', 'Front Split', 2], ['Front Split, form off, right side', 'Front Split', 3],
    ['bow pose full and steady 30 seconds', 'Bow Pose', 5], ['crow pose cannot do it yet', 'Crow Pose', 1],
    ['warrior 3 good but short', 'Warrior III', 4]];
  for (const [t, ex, sc] of cases) {
    const r = P.parseYoga(t, y, {});
    assert.deepStrictEqual([r.exercise, r.score, r.note], [ex, sc, ''], t);
  }
});

test('pilates: Hundred is a name, not a number', () => {
  const r = P.parsePilates('Hundred 100 reps with good form', ['Hundred']);
  assert.deepStrictEqual([r.exercise, r.reps], ['Hundred', 100]);
});

const cardioList = ['Aqua Exercise', 'Barre', 'Swimming', 'Running', 'Walking', 'Spinning', 'Dancing', 'Boxing', 'Padel'];
const cardioAliases = { 'aqua aerobics': 'Aqua Exercise', 'aqua': 'Aqua Exercise', swim: 'Swimming', run: 'Running', walk: 'Walking',
  spin: 'Spinning', cycling: 'Spinning', dance: 'Dancing', box: 'Boxing' };

test('cardio: type, minutes, intensity', () => {
  const cases = [
    ['spinning 45 minutes intensity 4', 'Spinning', 45, 4, ''],
    ['walk an hour easy', 'Walking', 60, 2, ''],
    ['padel 90 min, hard', 'Padel', 90, 4, ''],
    ['barre 50 minutes level 5 legs were shaking', 'Barre', 50, 5, 'Legs were shaking'],
    ['swimming 1 hour and a half moderate', 'Swimming', 90, 3, ''],
    ['aqua aerobics 45 min intensity 2', 'Aqua Exercise', 45, 2, ''],
    ['running 30 minutes very hard', 'Running', 30, 5, ''],
    ['boxing half an hour', 'Boxing', 30, null, ''],
  ];
  for (const [t, ex, min, int, note] of cases) {
    const r = P.parseCardio(t, cardioList, cardioAliases);
    assert.deepStrictEqual([r.exercise, r.minutes, r.intensity, r.note], [ex, min, int, note], t);
  }
});
