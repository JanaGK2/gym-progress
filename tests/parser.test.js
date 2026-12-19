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
