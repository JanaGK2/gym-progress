/* Workout log app. Everything is kept on the phone and sent to your Google Sheet. */
(function () {
  'use strict';
  const P = window.GymParser;
  const $ = (id) => document.getElementById(id);

  // ---------- storage ----------
  const KEY = 'workoutlog.v1';
  const state = load();
  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    return Object.assign({ entries: [], checkins: [], queue: [], settings: {}, activity: 'Gym' }, s);
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  if (!state.settings.secret) { state.settings.secret = randomId(24); save(); }

  function randomId(n) {
    const a = new Uint8Array(n || 12);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  }

  // The muscle data file for Focus. It is kept on this phone only, apart from the log.
  const MUSCLE_KEY = 'workoutlog.muscles';
  try {
    const saved = localStorage.getItem(MUSCLE_KEY);
    if (saved) window.Muscles.loadData(JSON.parse(saved));
  } catch (e) { /* Focus then uses the app's own list */ }

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  function dayStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dayStr(new Date()); }
  function addDays(ds, n) { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return dayStr(d); }
  function niceDay(ds) {
    if (ds === today()) return 'Today';
    if (ds === addDays(today(), -1)) return 'Yesterday';
    return new Date(ds + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  // ---------- exercises ----------
  const SEEDS = {
    // Jana's 12 favourites first (dumbbell and machine), then the rest of her list, then common barbell lifts.
    Gym: ['Dumbbell Bench Press', 'Incline Dumbbell Bench Press', 'Seated Dumbbell Shoulder Press', 'One-Arm Dumbbell Row',
      'Dumbbell Lateral Raise', 'Sled Leg Press', 'Goblet Squat', 'Leg Extension', 'Seated Leg Curl', 'Lat Pulldown',
      'Seated Cable Row', 'Triceps Pushdown',
      'Hammer Curl', 'Dumbbell Bulgarian Split Squat', 'Dumbbell Fly', 'Dumbbell Shrug',
      'Horizontal Leg Press', 'Lying Leg Curl', 'Hack Squat', 'Machine Chest Press', 'Machine Shoulder Press',
      'Machine Chest Fly (Pec Deck)', 'Machine Calf Raise', 'Hip Adduction',
      'Dips', 'Chin-Ups', 'Crunches', 'Bodyweight Squats',
      'Squat', 'Bench Press', 'Deadlift', 'Romanian Deadlift', 'Hip Thrust', 'Bicep Curl', 'Lunges', 'Pull Up',
      'Glute Kickback', 'Plank'],
    Pilates: ['Footwork', 'Hundred', 'Leg circles', 'Feet in straps', 'Rowing', 'Long stretch', 'Elephant',
      'Short spine', 'Teaser', 'Bridging', 'Side splits', 'Arm series', 'Knee stretches', 'Mermaid',
      'Side leg lifts', 'Swan', 'Roll up', 'Saw', 'Single leg stretch', 'Plank'],
    Yoga: ['Bow Pose', 'Plough Pose',
      'Mountain Pose', 'Chair Pose', 'Standing Forward Fold', 'Half Forward Fold', 'Wide-Legged Forward Fold',
      'Warrior I', 'Warrior II', 'Warrior III', 'Triangle Pose', 'Extended Side Angle Pose', 'Tree Pose', 'Eagle Pose',
      'Cat Pose', 'Cow Pose', 'Downward-Facing Dog', "Child's Pose", 'Cobra Pose', 'Locust Pose', 'Bridge Pose',
      'Camel Pose', 'Corpse Pose',
      'Butterfly', 'Reclining Butterfly', 'Dragon', 'Sleeping Swan', 'Square Pose', 'Shoelace', 'Frog', 'Happy Baby',
      'Reclined Figure Four',
      'Caterpillar', 'Half Butterfly', 'Dragonfly', 'Half Split', 'Front Split', 'Middle Split', 'Sphinx', 'Seal', 'Saddle', 'Supine Twist',
      'Melting Heart',
      'Crow Pose', 'Wheel Pose', 'Headstand', 'Shoulder Stand', 'Side Plank', 'Boat Pose', 'Fish Pose', 'Dancer Pose'],
  };
  SEEDS.Cardio = ['Aqua Exercise', 'Barre', 'Swimming', 'Running', 'Walking', 'Spinning', 'Dancing', 'Boxing', 'Padel'];
  // Other names that should find the same pose or exercise.
  const ALIASES = {
    Cardio: { 'aqua aerobics': 'Aqua Exercise', 'aqua': 'Aqua Exercise', 'aquafit': 'Aqua Exercise', 'water aerobics': 'Aqua Exercise',
      'swim': 'Swimming', 'run': 'Running', 'jog': 'Running', 'jogging': 'Running', 'walk': 'Walking', 'hike': 'Walking',
      'spin': 'Spinning', 'spin class': 'Spinning', 'cycling': 'Spinning', 'bike': 'Spinning', 'dance': 'Dancing',
      'zumba': 'Dancing', 'box': 'Boxing', 'kickboxing': 'Boxing', 'paddle': 'Padel', 'paddle tennis': 'Padel' },
    Gym: { 'leg press': 'Sled Leg Press', 'pec deck': 'Machine Chest Fly (Pec Deck)', 'tricep pushdown': 'Triceps Pushdown',
      'cable row': 'Seated Cable Row', 'dumbbell row': 'One-Arm Dumbbell Row', 'shoulder press': 'Seated Dumbbell Shoulder Press',
      'lateral raise': 'Dumbbell Lateral Raise', 'split squat': 'Dumbbell Bulgarian Split Squat', 'chin up': 'Chin-Ups',
      'calf raise': 'Machine Calf Raise', 'adductors': 'Hip Adduction' },
    Pilates: {},
    Yoga: { 'bound angle pose': 'Butterfly', "cobbler's pose": 'Butterfly', 'reclined bound angle pose': 'Reclining Butterfly',
      'seated forward fold': 'Caterpillar', 'seated straddle': 'Dragonfly', 'wide angle seated forward fold': 'Dragonfly',
      'pigeon pose': 'Sleeping Swan', 'pigeon': 'Sleeping Swan', 'forward fold pigeon': 'Sleeping Swan',
      'fire log pose': 'Square Pose', 'double pigeon': 'Square Pose', 'extended puppy pose': 'Melting Heart',
      'puppy pose': 'Melting Heart', 'downward dog': 'Downward-Facing Dog', 'down dog': 'Downward-Facing Dog',
      'plow pose': 'Plough Pose', 'plow': 'Plough Pose', 'childs pose': "Child's Pose" },
  };
  function knownExercises(activity) {
    const used = state.entries.filter((e) => e.activity === activity && !e.deleted).map((e) => e.exercise);
    const seen = new Set();
    const out = [];
    for (const n of used.reverse().concat(SEEDS[activity])) {
      const k = n.toLowerCase();
      if (!seen.has(k)) { seen.add(k); out.push(n); }
    }
    return out;
  }

  // Your most used exercises first (last 60 days), topped up with common ones.
  function quickPicks(activity, n) {
    const since = addDays(today(), -60);
    const count = {};
    const name = {};
    for (const e of state.entries) {
      if (e.deleted || e.activity !== activity || e.date < since) continue;
      const k = e.exercise.toLowerCase();
      count[k] = (count[k] || 0) + (activity === 'Gym' && e.set > 1 ? 0 : 1);
      name[k] = e.exercise;
    }
    const mine = Object.keys(count).sort((a, b) => count[b] - count[a]).map((k) => name[k]);
    const out = mine.slice(0, n);
    for (const s of SEEDS[activity]) {
      if (out.length >= n) break;
      if (!out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s);
    }
    return out;
  }
  function renderQuickPicks() {
    const box = $('quick-picks');
    box.innerHTML = '';
    for (const n of quickPicks(state.activity, state.activity === 'Cardio' ? 9 : 8)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.addEventListener('click', () => { $('f-exercise').value = n; if (state.activity === 'Gym') gymDefaults(); renderLastTime(); });
      box.appendChild(b);
    }
  }

  // ---------- describing entries ----------
  function springText(s) {
    if (!s) return '';
    return P.COLOURS.filter((c) => s[c] > 0).map((c) => s[c] + ' ' + c).join(' + ');
  }
  function fmtKg(n) { return (Math.round(n * 100) / 100) + ' kg'; }
  function describeGroup(list) {
    const a = list[0].activity;
    if (a === 'Gym') {
      const same = list.every((e) => e.reps === list[0].reps && e.weight === list[0].weight);
      const one = (e) => (e.reps != null ? e.reps : '?') + (e.weight ? ' at ' + fmtKg(e.weight) : '');
      const how = [list[0].equipment, list[0].sides === 'Single' ? 'one side' : ''].filter(Boolean).join(', ').toLowerCase();
      const tail = how ? ' (' + how + ')' : '';
      if (same) return (list.length > 1 ? list.length + ' × ' : '') + one(list[0]) + (list.length === 1 && list[0].reps != null ? ' reps' : '') + tail;
      return list.map(one).join(', ') + tail;
    }
    return list.map((e) => describeOne(e)).join('; ');
  }
  function describeOne(e) {
    const bits = [];
    if (e.activity === 'Gym') {
      bits.push((e.reps != null ? e.reps + ' reps' : '') + (e.weight ? ' at ' + fmtKg(e.weight) : ''));
    } else if (e.activity === 'Pilates') {
      if (e.reps != null) bits.push(e.reps + ' reps');
      const sp = springText(e.springs); if (sp) bits.push(sp);
      if (e.box) bits.push(e.box.toLowerCase());
      if (e.handKg) bits.push('hands ' + fmtKg(e.handKg));
      if (e.ankleKg) bits.push('ankles ' + fmtKg(e.ankleKg));
      if (e.equipment && e.equipment !== 'Reformer') bits.push(e.equipment.toLowerCase());
    } else if (e.activity === 'Cardio') {
      if (e.minutes) bits.push(e.minutes + ' min');
      if (e.intensity) bits.push('intensity ' + e.intensity + '/5');
    } else {
      if (e.score) bits.push('form ' + e.score + '/5');
      if (e.side) bits.push(e.side.toLowerCase());
      if (e.holdSec) bits.push(e.holdSec + ' s');
      if (e.props) bits.push(e.props.toLowerCase());
    }
    return bits.filter(Boolean).join(' · ') || 'logged';
  }
  // Groups the sets of one exercise logged together (same day, same exercise, in a row).
  function groupByExercise(list) {
    const groups = [];
    for (const e of list) {
      const g = groups[groups.length - 1];
      if (g && g[0].exercise.toLowerCase() === e.exercise.toLowerCase() && g[0].date === e.date && g[0].activity === e.activity) g.push(e);
      else groups.push([e]);
    }
    return groups;
  }

  // ---------- activity tabs ----------
  const examples = {
    Gym: 'Say: "One-arm dumbbell row, 3 sets of 10 at 12 kilos"',
    Pilates: 'Say: "Footwork, 2 red 1 blue, 12 reps, long box"',
    Yoga: 'Say: "Bow pose, lots of help, held 20 seconds"',
    Cardio: 'Say: "Spinning, 45 minutes, intensity 4"',
  };
  function setActivity(a) {
    state.activity = a; save();
    document.querySelectorAll('#activity-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.a === a));
    document.querySelectorAll('.fields').forEach((f) => f.classList.toggle('show', f.dataset.for === a));
    if (a === 'Soreness' || a === 'Focus') { renderCheckin(); return; }
    if (typeof renderCheckin === 'function' && $('entry-card').hidden) renderCheckin();
    $('l-exercise').textContent = a === 'Yoga' ? 'Asana' : a === 'Pilates' ? 'Exercise or block' : a === 'Cardio' ? 'Activity' : 'Exercise';
    $('example').textContent = examples[a];
    $('known-exercises').innerHTML = '';
    for (const n of knownExercises(a)) { const o = document.createElement('option'); o.value = n; $('known-exercises').appendChild(o); }
    renderQuickPicks();
    clearForm();
  }
  document.querySelectorAll('#activity-tabs button').forEach((b) => b.addEventListener('click', () => setActivity(b.dataset.a)));

  // ---------- springs ----------
  const springs = { yellow: 0, blue: 0, red: 0, green: 0 };
  function renderSprings() {
    const box = $('springs');
    box.innerHTML = '';
    for (const c of P.COLOURS) {
      const d = document.createElement('div');
      d.className = 'spring';
      d.innerHTML = '<div class="swatch" style="background:var(--' + c + ')"></div><div class="name">' + c +
        '</div><div class="count">' + springs[c] + '</div><div class="ctrl"><button type="button" aria-label="fewer ' + c +
        '">−</button><button type="button" aria-label="more ' + c + '">+</button></div>';
      const [minus, plus] = d.querySelectorAll('button');
      minus.addEventListener('click', () => { springs[c] = Math.max(0, springs[c] - 1); renderSprings(); });
      plus.addEventListener('click', () => { springs[c] += 1; renderSprings(); });
      box.appendChild(d);
    }
  }

  // ---------- choice rows ----------
  function choiceRow(id, onPick) {
    const row = $(id);
    row.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const was = b.classList.contains('on');
      row.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      if (!was) b.classList.add('on');
      if (onPick) onPick(was ? null : b.dataset.v);
    }));
  }
  function setChoice(id, v) {
    $(id).querySelectorAll('button').forEach((b) => b.classList.toggle('on', v != null && b.dataset.v === String(v)));
  }
  function getChoice(id) {
    const b = $(id).querySelector('button.on');
    return b ? b.dataset.v : null;
  }
  choiceRow('f-score');
  choiceRow('f-side');
  choiceRow('f-gequip');
  choiceRow('f-intensity');
  choiceRow('f-sides');

  // ---------- form ----------
  function clearForm() {
    $('entry').reset();
    $('f-sets').value = 1;
    for (const c of P.COLOURS) springs[c] = 0;
    renderSprings();
    setChoice('f-score', null);
    setChoice('f-side', null);
    setChoice('f-gequip', null);
    setChoice('f-intensity', null);
    $('f-date').value = today();
    setChoice('f-sides', null);
    $('said').value = '';
    lastFilled = '';
    lastAutoNote = '';
    $('f-equipment').value = 'Reformer';
    renderLastTime();
  }
  let lastFilled = '';
  let lastAutoNote = '';
  function fillNote(note) {
    const cur = $('f-note').value.trim();
    if (!cur || cur === lastAutoNote) $('f-note').value = note || '';
    lastAutoNote = note || '';
  }
  function fillForm(text) {
    if (text.trim() === lastFilled) return;
    lastFilled = text.trim();
    const a = state.activity;
    const known = knownExercises(a);
    if (a === 'Gym') {
      const r = P.parseGym(text, known, ALIASES.Gym);
      fillNote(r.note);
      if (r.exercise) $('f-exercise').value = r.exercise;
      gymDefaults(r.equipment, r.sides);
      $('f-sets').value = r.sets || 1;
      if (r.reps != null) $('f-reps').value = r.reps;
      if (r.weight != null) $('f-weight').value = r.weight;
    } else if (a === 'Pilates') {
      const r = P.parsePilates(text, known, ALIASES.Pilates);
      fillNote(r.note);
      if (r.exercise) $('f-exercise').value = r.exercise;
      if (Object.values(r.springs).some((v) => v > 0)) Object.assign(springs, r.springs);
      renderSprings();
      if (r.box) $('f-box').value = r.box;
      if (r.equipment) $('f-equipment').value = r.equipment;
      if (r.reps != null) $('f-preps').value = r.reps;
      if (r.handKg != null) $('f-hand').value = r.handKg;
      if (r.ankleKg != null) $('f-ankle').value = r.ankleKg;
    } else if (a === 'Cardio') {
      const r = P.parseCardio(text, known, ALIASES.Cardio);
      fillNote(r.note);
      if (r.exercise) $('f-exercise').value = r.exercise;
      if (r.minutes != null) $('f-minutes').value = r.minutes;
      if (r.intensity) setChoice('f-intensity', r.intensity);
    } else {
      const r = P.parseYoga(text, known, ALIASES.Yoga);
      fillNote(r.note);
      if (r.exercise) $('f-exercise').value = r.exercise;
      if (r.score) setChoice('f-score', r.score);
      if (r.side) setChoice('f-side', r.side);
      if (r.holdSec != null) $('f-hold').value = r.holdSec;
      if (r.props) $('f-props').value = r.props;
    }
    renderLastTime();
  }
  // Fill equipment and sides: what you said, else what you used last time, else a guess from the name.
  function gymDefaults(saidEquip, saidSides) {
    const ex = $('f-exercise').value.trim();
    const prev = ex ? pastFor('Gym', ex).filter((e) => e.equipment).pop() : null;
    setChoice('f-gequip', saidEquip || (prev && prev.equipment) || P.defaultEquipment(ex) || null);
    setChoice('f-sides', saidSides || (prev && prev.sides) || P.defaultSides(ex));
  }
  const numOrNull = (v) => (v === '' || v == null ? null : Number(v));

  $('entry').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const a = state.activity;
    const exercise = $('f-exercise').value.trim();
    if (!exercise) { toast('Add the exercise name first'); return; }
    const now = new Date();
    const base = { activity: a, exercise: exercise[0].toUpperCase() + exercise.slice(1), date: dayStr(now),
      time: pad(now.getHours()) + ':' + pad(now.getMinutes()), note: $('f-note').value.trim() };
    const made = [];
    if (a === 'Gym') {
      const sets = Math.max(1, Math.min(20, Number($('f-sets').value) || 1));
      const prior = state.entries.filter((e) => !e.deleted && e.date === base.date && e.exercise.toLowerCase() === base.exercise.toLowerCase()).length;
      for (let i = 0; i < sets; i++) {
        made.push(Object.assign({}, base, { set: prior + i + 1, reps: numOrNull($('f-reps').value), weight: numOrNull($('f-weight').value),
          equipment: getChoice('f-gequip') || '', sides: getChoice('f-sides') || 'Both' }));
      }
    } else if (a === 'Pilates') {
      made.push(Object.assign({}, base, { reps: numOrNull($('f-preps').value), springs: Object.assign({}, springs),
        box: $('f-box').value, equipment: $('f-equipment').value, handKg: numOrNull($('f-hand').value), ankleKg: numOrNull($('f-ankle').value) }));
    } else if (a === 'Cardio') {
      const day = $('f-date').value || base.date;
      made.push(Object.assign({}, base, { date: day, minutes: numOrNull($('f-minutes').value), intensity: numOrNull(getChoice('f-intensity')) }));
    } else {
      made.push(Object.assign({}, base, { score: numOrNull(getChoice('f-score')), side: getChoice('f-side') || '',
        holdSec: numOrNull($('f-hold').value), props: $('f-props').value.trim() }));
    }
    for (const e of made) {
      e.id = randomId(10);
      e.ts = Date.now();
      state.entries.push(e);
      queueOp({ action: 'append', tab: 'Log', row: logRow(e) });
    }
    save();
    toast('Saved: ' + base.exercise + ', ' + describeGroup(made));
    clearForm();
    setActivity(a);
    renderToday();
    renderCheckin();
    flush();
  });
  $('f-exercise').addEventListener('input', renderLastTime);
  $('btn-clear').addEventListener('click', () => {
    if (session) { session.stopped = true; session = null; if (rec) rec.stop(); rec = null; $('btn-mic').classList.remove('listening'); $('example').textContent = examples[state.activity]; }
    clearForm();
    toast('Cleared');
  });
  $('f-exercise').addEventListener('change', () => { if (state.activity === 'Gym') gymDefaults(); });
  $('said').addEventListener('change', () => { if ($('said').value.trim()) fillForm($('said').value); });
  $('said').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); fillForm($('said').value); } });

  function logRow(e) {
    return {
      'ID': e.id, 'Date': e.date, 'Time': e.time, 'Activity': e.activity, 'Exercise': e.exercise,
      'Set': e.set, 'Reps': e.reps, 'Weight (kg)': e.weight, 'Equipment': e.equipment || '',
      'Springs': springText(e.springs), 'Box': e.box, 'Hand weights (kg)': e.handKg, 'Ankle weights (kg)': e.ankleKg,
      'Side': e.activity === 'Gym' ? e.sides : e.side, 'Form score': e.score, 'Hold (s)': e.holdSec, 'Props': e.props,
      'Note': e.activity === 'Cardio' && (state.settings.scriptVersion || 1) < 2
        ? [e.minutes ? e.minutes + ' min' : '', e.intensity ? 'intensity ' + e.intensity : '', e.note].filter(Boolean).join(', ') : e.note,
      'Duration (min)': e.minutes, 'Intensity (1-5)': e.intensity,
    };
  }

  // ---------- last time ----------
  function pastFor(activity, exercise, beforeDate) {
    const n = exercise.trim().toLowerCase();
    return state.entries.filter((e) => !e.deleted && e.activity === activity && e.exercise.toLowerCase() === n && (!beforeDate || e.date < beforeDate));
  }
  function painAfter(dateStr) {
    return state.checkins.find((c) => !c.skipped && !c.deleted && c.pain === 'Yes' && c.date > dateStr && c.date <= addDays(dateStr, 2));
  }
  function renderLastTime() {
    const box = $('last-time');
    const ex = $('f-exercise').value.trim();
    if (!ex) { box.hidden = true; return; }
    const past = pastFor(state.activity, ex, today());
    if (!past.length) { box.hidden = true; return; }
    const lastDate = past.reduce((m, e) => (e.date > m ? e.date : m), '');
    const last = past.filter((e) => e.date === lastDate);
    let html = '<div class="head">Last time, ' + esc(niceDay(lastDate)) + '</div><div class="main">' + esc(describeGroup(last)) + '</div>';
    if (state.activity === 'Gym') {
      const best = Math.max.apply(null, past.map((e) => e.weight || 0));
      if (best > 0) html += '<div class="head">Heaviest ever: ' + esc(fmtKg(best)) + '</div>';
    }
    if (state.activity === 'Yoga') {
      const best = Math.max.apply(null, past.map((e) => e.score || 0));
      if (best > 0) html += '<div class="head">Best form score: ' + best + '/5</div>';
    }
    const pain = painAfter(lastDate);
    if (pain) html += '<div class="pain">Pain noted after that session' + (pain.note ? ': ' + esc(pain.note) : '') + '</div>';
    const nSess = new Set(past.map((e) => e.date)).size;
    html += '<button type="button" id="btn-ex-history">' + (nSess === 1 ? 'See that session' : 'See all ' + nSess + ' sessions') + '</button>';
    box.innerHTML = html;
    box.hidden = false;
    $('btn-ex-history').addEventListener('click', () => { show('history'); $('hist-filter').value = ex; renderHistory(); });
  }

  // ---------- today ----------
  function renderToday() {
    const list = state.entries.filter((e) => !e.deleted && e.date === today());
    $('today').innerHTML = '';
    $('today-empty').hidden = list.length > 0;
    for (const g of groupByExercise(list).reverse()) {
      const li = document.createElement('li');
      li.innerHTML = '<div class="what"><b>' + esc(g[0].exercise) + '</b>' + esc(describeGroup(g)) +
        ' <span class="tag">' + esc(g[0].activity) + ' · ' + esc(g[0].time) + '</span></div><button class="del" aria-label="Delete">×</button>';
      li.querySelector('.del').addEventListener('click', () => {
        const label = g.length > 1 ? 'the last set of ' + g[0].exercise : g[0].exercise;
        const e = g[g.length - 1];
        e.deleted = true;
        queueOp({ action: 'delete', tab: 'Log', id: e.id });
        save(); renderToday(); renderLastTime(); flush();
        toast('Deleted ' + label);
      });
      $('today').appendChild(li);
    }
  }

  // ---------- history ----------
  function renderHistory() {
    const f = $('hist-filter').value.trim().toLowerCase();
    const list = state.entries.filter((e) => !e.deleted && (!f || e.exercise.toLowerCase().includes(f)))
      .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1)).slice(0, 400);
    const box = $('history');
    box.innerHTML = list.length ? '' : '<p class="muted">Nothing logged yet.</p>';
    const byDay = {};
    for (const e of list) (byDay[e.date] = byDay[e.date] || []).push(e);
    if (!f) for (const c of state.checkins) if (!c.skipped && !c.deleted) byDay[c.date] = byDay[c.date] || [];
    if (Object.keys(byDay).length) box.innerHTML = '';
    for (const d of Object.keys(byDay).sort().reverse()) {
      const sec = document.createElement('div');
      sec.className = 'day';
      sec.innerHTML = '<h3>' + esc(niceDay(d)) + '</h3>';
      const ul = document.createElement('ul');
      ul.className = 'entries';
      for (const g of groupByExercise(byDay[d].slice().reverse()).reverse()) {
        const li = document.createElement('li');
        li.innerHTML = '<div class="what"><b>' + esc(g[0].exercise) + '</b>' + esc(describeGroup(g)) + ' <span class="tag">' + esc(g[0].activity) + '</span></div>';
        ul.appendChild(li);
      }
      sec.appendChild(ul);
      for (const c of state.checkins.filter((x) => x.date === d && !x.skipped && !x.deleted)) {
        const p = document.createElement('p');
        p.className = 'muted small';
        p.textContent = 'Soreness ' + c.soreness + '/3' + (c.where ? ' (' + c.where + ')' : '') + (c.pain === 'Yes' ? ', pain' : '') + (c.note ? ': ' + c.note : '');
        sec.appendChild(p);
      }
      box.appendChild(sec);
    }
  }
  $('hist-filter').addEventListener('input', renderHistory);

  // ---------- soreness check-in ----------
  // Shown by itself on the two days after training, and any time on the Soreness tab.
  const AREAS = ['Neck', 'Shoulders', 'Chest', 'Upper back', 'Lower back', 'Arms', 'Wrists', 'Core', 'Hips', 'Glutes',
    'Quads', 'Hamstrings', 'Inner thighs', 'Calves', 'Knees', 'Ankles and feet'];
  const LEVEL = ['', 'mild', 'noticeable', 'hard to move'];
  const ci = { soreness: null, where: new Map(), pain: null };
  function sessionsBefore(d) {
    const recent = state.entries.filter((e) => !e.deleted && (e.date === addDays(d, -1) || e.date === addDays(d, -2)));
    const sessions = [];
    for (const e of recent) {
      const label = niceDay(e.date) + ' ' + e.activity.toLowerCase();
      if (!sessions.includes(label)) sessions.push(label);
    }
    return sessions;
  }
  function pendingCheckin() {
    const d = today();
    if (state.checkins.some((c) => c.date === d)) return null;
    const sessions = sessionsBefore(d);
    return sessions.length ? sessions : null;
  }
  function resetCheckin() {
    ci.soreness = null; ci.pain = null; ci.where.clear();
    setChoice('ci-soreness', null); setChoice('ci-pain', null);
    $('ci-note').value = '';
    $('ci-date').value = today();
    renderAreas();
  }
  function renderAreas() {
    const w = $('ci-where');
    w.innerHTML = '';
    for (const a of AREAS) {
      const b = document.createElement('button');
      b.type = 'button';
      const lv = ci.where.get(a) || 0;
      b.className = lv ? 'l' + lv : '';
      b.innerHTML = esc(a) + (lv ? '<b>' + lv + '</b>' : '');
      b.setAttribute('aria-label', a + (lv ? ', ' + LEVEL[lv] : ''));
      b.addEventListener('click', () => {
        const next = ((ci.where.get(a) || 0) + 1) % 4;
        if (next) ci.where.set(a, next); else ci.where.delete(a);
        renderAreas();
      });
      w.appendChild(b);
    }
  }
  function onSorenessTab() { return state.activity === 'Soreness'; }
  function renderCheckin() {
    const focusTab = state.activity === 'Focus';
    $('focus-card').hidden = !focusTab;
    if (focusTab) {
      for (const id of ['checkin', 'ci-history', 'entry-card', 'today-card']) $(id).hidden = true;
      renderFocus();
      return;
    }
    const tab = onSorenessTab();
    const sessions = tab ? sessionsBefore($('ci-date').value || today()) : pendingCheckin();
    $('checkin').hidden = !tab && !sessions;
    $('ci-history').hidden = !tab;
    $('entry-card').hidden = tab;
    $('today-card').hidden = tab;
    $('ci-date-wrap').hidden = !tab;
    $('ci-skip').hidden = tab;
    $('checkin-title').textContent = tab ? 'Log soreness' : 'How do you feel today?';
    $('checkin-sessions').textContent = sessions && sessions.length ? 'After: ' + sessions.join(', ') : '';
    if (!$('ci-where').children.length) renderAreas();
    if (tab) renderRecentCheckins();
  }
  function renderRecentCheckins() {
    const list = state.checkins.filter((c) => !c.skipped && !c.deleted).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 14);
    $('ci-recent').innerHTML = '';
    $('ci-recent-empty').hidden = list.length > 0;
    for (const c of list) {
      const li = document.createElement('li');
      li.innerHTML = '<div class="what"><b>' + esc(niceDay(c.date)) + ': soreness ' + esc(c.soreness) + '/3</b>' +
        esc([c.where, c.pain === 'Yes' ? 'pain' : '', c.note].filter(Boolean).join(' · ')) + '</div><button class="del" aria-label="Delete">×</button>';
      li.querySelector('.del').addEventListener('click', () => {
        c.deleted = true;
        queueOp({ action: 'delete', tab: 'Check-ins', id: c.id });
        save(); renderRecentCheckins(); flush();
        toast('Deleted');
      });
      $('ci-recent').appendChild(li);
    }
  }
  $('ci-date').addEventListener('change', renderCheckin);
  choiceRow('ci-soreness', (v) => { ci.soreness = v; });
  choiceRow('ci-pain', (v) => { ci.pain = v; });
  function finishCheckin(skipped) {
    const date = onSorenessTab() ? ($('ci-date').value || today()) : today();
    const sessions = sessionsBefore(date);
    const maxArea = Math.max.apply(null, [0].concat(Array.from(ci.where.values())));
    const overall = ci.soreness != null ? Number(ci.soreness) : (ci.where.size ? maxArea : null);
    if (!skipped && overall == null && ci.pain !== 'Yes') { toast('Tap where it is sore, or pick an overall level'); return; }
    const c = { id: randomId(10), date: date, sessions: sessions.join(', '), skipped: !!skipped };
    if (!skipped) {
      const where = Array.from(ci.where.entries()).map(([a, l]) => a + ' ' + l).join(', ');
      Object.assign(c, { soreness: overall == null ? 0 : overall, where: where, pain: ci.pain || 'No', note: $('ci-note').value.trim() });
      queueOp({ action: 'append', tab: 'Check-ins', row: { 'ID': c.id, 'Date': c.date, 'Sessions': c.sessions,
        'Soreness (0-3)': c.soreness, 'Where': c.where, 'Pain': c.pain, 'Note': c.note } });
    }
    state.checkins.push(c);
    save();
    resetCheckin();
    renderCheckin();
    toast(skipped ? 'Skipped for today' : 'Soreness saved');
    flush();
  }
  $('ci-save').addEventListener('click', () => finishCheckin(false));
  $('ci-skip').addEventListener('click', () => finishCheckin(true));
  $('ci-date').value = today();

  // ---------- focus: what to train and what to rest ----------
  function renderFocus() {
    const M = window.Muscles;
    const r = M.assess(state.entries, state.checkins, today());
    $('focus-title').textContent = 'Focus for ' + new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
    const body = $('focus-body');
    let html = '';
    if (!r.counted && !r.avoid.length && !r.easy.length) {
      html = '<p>Log a few sessions first. After a few days this shows which muscles need work and which need a rest.</p>';
    } else {
      if (r.generalPain) html += '<div class="notice">You noted pain recently' + (r.painNote ? ' (' + esc(r.painNote) + ')' : '') + '. Keep today light, and see a professional if it continues.</div>';
      if (r.overallSore >= 3) html += '<div class="notice">You felt very sore overall. A lighter day, mobility or yin yoga could be a good choice.</div>';
      if (r.joints.length) html += '<div class="notice">Your ' + esc(r.joints.join(' and ')) + ' felt sore. Go easy on exercises that load them.</div>';
      const block = (title, items, cls) => {
        if (!items.length) return '';
        return '<h3>' + title + '</h3>' + items.map((x) => '<div class="group ' + cls + '"><b>' + esc(x.group) + '</b><div class="why">' + esc(x.why) + '</div>' +
          (x.suggest ? '<div class="try">Try: ' + esc(x.suggest.join(', ')) + '</div>' : '') + '</div>').join('');
      };
      html += block('Avoid today', r.avoid, 'avoid');
      html += block('Go easy', r.easy, 'easy');
      html += block('Focus on', r.focus.slice(0, 4), 'go');
      if (r.focus.length > 4) html += '<p class="muted small">Also light this week: ' + esc(r.focus.slice(4).map((x) => x.group).join(', ')) + '.</p>';
      if (r.cardioSessions) html += '<p class="muted small">Cardio this week: ' + r.cardioSessions + (r.cardioSessions === 1 ? ' session, ' : ' sessions, ') + r.cardioMinutes + ' min.</p>';
      if (r.fine.length) html += '<p class="muted small">On track: ' + esc(r.fine.map((x) => x.group).join(', ')) + '.</p>';
      if (r.estimated.length) html += '<p class="muted small">Estimated, not in your data file: ' + esc(r.estimated.join(', ')) + '.</p>';
      if (r.unknown.length) html += '<p class="muted small">Not counted yet (unknown muscles): ' + esc(r.unknown.join(', ')) + '.</p>';
    }
    body.innerHTML = html;
    const lim = M.limits();
    if (M.dataInfo()) {
      $('focus-how').textContent = 'Sets are counted per muscle: a gym set counts 1 for a main muscle, 0.6 for a helper and 0.4 for a muscle that holds steady. A pilates block counts 2, a yoga pose 1, and cardio depends on the activity, minutes and intensity. Under ' + lim.low +
        ' in a week means it needs work; over ' + lim.highWeek + ' in a week, or over ' + lim.highRecent + ' since yesterday, means go easy.';
    }
    const max = Math.max(lim.highWeek, ...Object.values(r.week));
    $('focus-bars').innerHTML = M.GROUPS.map((g) => {
      const v = Math.round(r.week[g] * 10) / 10;
      const cls = v < lim.low ? 'low' : v > lim.highWeek ? 'high' : '';
      return '<div class="bar"><span class="n">' + esc(g) + '</span><span class="track"><span class="fill ' + cls + '" style="width:' +
        Math.min(100, (v / max) * 100) + '%"></span></span><span class="v">' + v + '</span></div>';
    }).join('');
  }

  // ---------- voice ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  if (!SR) {
    $('btn-mic').hidden = true;
    $('said').placeholder = 'Type, or tap the mic on your keyboard and speak';
  }
  // Android stops listening at the first short pause, so we quietly start again
  // until you tap the mic or stay silent for a few seconds.
  let session = null;
  const KEEP_LISTENING_MS = 4000;
  const MAX_SESSION_MS = 45000;
  function listenOnce() {
    const r = new SR();
    rec = r;
    r.lang = (navigator.language || 'en-GB').startsWith('en') ? navigator.language : 'en-GB';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalPart = '';
    r.onresult = (ev) => {
      let interim = '';
      finalPart = '';
      for (let i = 0; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) finalPart += ev.results[i][0].transcript + ' ';
        else interim += ev.results[i][0].transcript;
      }
      session.lastHeard = Date.now();
      $('said').value = (session.text + ' ' + finalPart + interim).replace(/\s+/g, ' ').trim();
    };
    r.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { session.stopped = true; toast('Allow the microphone for this app in Chrome settings'); }
      else if (ev.error === 'network') { session.stopped = true; toast('Voice needs an internet connection. You can type instead.'); }
    };
    r.onend = () => {
      if (!session) return;
      session.text = (session.text + ' ' + finalPart).replace(/\s+/g, ' ').trim();
      $('said').value = session.text;
      const now = Date.now();
      if (!session.stopped && now - session.lastHeard < KEEP_LISTENING_MS && now - session.started < MAX_SESSION_MS && session.restarts < 20) {
        session.restarts += 1;
        setTimeout(() => {
          if (!session || session.stopped) { finishListening(); return; }
          try { listenOnce(); rec.start(); } catch (e) { finishListening(); }
        }, 150);
        return;
      }
      finishListening();
    };
  }
  function finishListening() {
    $('btn-mic').classList.remove('listening');
    $('example').textContent = examples[state.activity];
    rec = null;
    session = null;
    if ($('said').value.trim()) fillForm($('said').value);
  }
  $('btn-mic').addEventListener('click', () => {
    if (session) { session.stopped = true; if (rec) rec.stop(); return; }
    // Tapping again before saving adds to what you already said.
    session = { text: $('said').value.trim(), started: Date.now(), lastHeard: Date.now(), stopped: false, restarts: 0 };
    $('btn-mic').classList.add('listening');
    $('example').textContent = 'Listening. Say it all, pauses are fine. Tap the mic when you are done.';
    listenOnce();
    rec.start();
  });

  // ---------- sync to Google Sheet ----------
  function queueOp(op) { op.opId = randomId(8); state.queue.push(op); }
  let flushing = false;
  async function flush() {
    renderSync();
    if (flushing || !state.queue.length || !state.settings.url || !navigator.onLine) return;
    flushing = true;
    try {
      const ops = state.queue.slice(0, 50);
      const res = await fetch(state.settings.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ secret: state.settings.secret, ops: ops }) });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || 'sheet error');
      state.settings.scriptVersion = out.version || 1;
      const done = new Set(out.done || []);
      state.queue = state.queue.filter((o) => !done.has(o.opId));
      state.lastSync = Date.now();
      state.syncError = '';
      save();
    } catch (e) {
      state.syncError = String(e.message || e);
      save();
    } finally {
      flushing = false;
      renderSync();
    }
    if (state.queue.length && !state.syncError) flush();
  }
  function renderSync() {
    const el = $('sync-status');
    el.classList.remove('warn');
    if (!state.settings.url) { el.textContent = 'Not connected to your Google Sheet yet. Entries are kept on this phone. Tap Setup.'; el.classList.add('warn'); return; }
    const n = state.queue.length;
    const old = (state.settings.scriptVersion || 1) < 2 ? ' Your Sheet script is out of date: open Setup and update it to save cardio details in their own columns.' : '';
    if (!n) { el.textContent = 'All saved to your Google Sheet.' + old; if (old) el.classList.add('warn'); return; }
    el.textContent = n + ' waiting to send to your Sheet' + (navigator.onLine ? (state.syncError ? ' (will retry: ' + state.syncError + ')' : '…') : ' when you are back online.');
    if (state.syncError) el.classList.add('warn');
  }
  window.addEventListener('online', flush);
  setInterval(() => { if (state.queue.length) { state.syncError = ''; flush(); } }, 30000);

  // ---------- setup screen ----------
  function renderMuscleInfo() {
    const i = window.Muscles.dataInfo();
    $('muscle-info').textContent = i
      ? 'Focus uses your data file with ' + i.count + ' exercises, made on ' + new Date(i.made + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '.'
      : 'Focus uses the short list built into the app. If you have a muscle data file, load it here. It stays on this phone.';
  }
  $('btn-muscles').addEventListener('click', () => $('f-muscles').click());
  $('f-muscles').addEventListener('change', async () => {
    const file = $('f-muscles').files[0];
    $('f-muscles').value = '';
    if (!file) return;
    const out = $('muscle-result');
    let d;
    try { d = JSON.parse(await file.text()); } catch (e) { out.textContent = 'This is not a muscle data file. Nothing was changed.'; return; }
    const r = window.Muscles.loadData(d);
    if (!r.ok) { out.textContent = r.error + ' Nothing was changed.'; return; }
    try { localStorage.setItem(MUSCLE_KEY, JSON.stringify(d)); out.textContent = 'Muscle data updated.'; }
    catch (e) { out.textContent = 'Loaded for now, but this phone had no room to keep it.'; }
    renderMuscleInfo();
  });
  async function renderSettings() {
    renderMuscleInfo();
    $('muscle-result').textContent = '';
    $('set-url').value = state.settings.url || '';
    $('set-secret').value = state.settings.secret;
    try {
      const txt = await (await fetch('apps-script/Code.gs')).text();
      $('script-text').value = txt.replace('__SECRET__', state.settings.secret);
    } catch (e) {
      $('script-text').value = 'Could not load the script. Check your connection and open Setup again.';
    }
  }
  $('set-secret').addEventListener('change', () => {
    const v = $('set-secret').value.trim();
    if (v.length >= 12) { state.settings.secret = v; save(); renderSettings(); }
  });
  $('btn-copy-script').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('script-text').value); toast('Script copied'); }
    catch (e) { $('script-text').select(); document.execCommand('copy'); toast('Script copied'); }
  });
  $('btn-test').addEventListener('click', async () => {
    const url = $('set-url').value.trim();
    const out = $('test-result');
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { out.textContent = 'That doesn\'t look like a web app URL. It starts with https://script.google.com/macros/s/'; return; }
    out.textContent = 'Testing…';
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ secret: state.settings.secret, action: 'ping' }) });
      const r = await res.json();
      if (!r.ok) throw new Error(r.error === 'wrong secret' ? 'The secret in the script doesn\'t match. Copy the script again and redeploy.' : r.error);
      state.settings.url = url; state.syncError = ''; state.settings.scriptVersion = r.version || 1; save();
      out.textContent = 'Connected. Your Sheet now has Log, Check-ins and Exercises tabs.';
      flush();
    } catch (e) {
      out.textContent = 'Could not connect: ' + (e.message || e) + '. Check "Who has access" is set to Anyone.';
    }
  });
  $('btn-pull').addEventListener('click', async () => {
    const out = $('data-result');
    if (!state.settings.url) { out.textContent = 'Connect your Sheet first.'; return; }
    out.textContent = 'Loading…';
    try {
      const r = await (await fetch(state.settings.url + '?secret=' + encodeURIComponent(state.settings.secret))).json();
      if (!r.ok) throw new Error(r.error);
      const have = new Set(state.entries.map((e) => e.id));
      let added = 0;
      for (const row of r.data['Log']) {
        if (have.has(String(row['ID']))) continue;
        state.entries.push(fromLogRow(row)); added++;
      }
      const haveC = new Set(state.checkins.map((c) => c.id));
      for (const row of r.data['Check-ins']) {
        if (haveC.has(String(row['ID']))) continue;
        state.checkins.push({ id: String(row['ID']), date: String(row['Date']), sessions: row['Sessions'], soreness: Number(row['Soreness (0-3)']),
          where: row['Where'], pain: row['Pain'], note: row['Note'] });
      }
      state.entries.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
      save();
      out.textContent = 'Loaded ' + added + ' new entries from your Sheet.';
      renderToday();
    } catch (e) { out.textContent = 'Could not load: ' + (e.message || e); }
  });
  function fromLogRow(row) {
    const n = (v) => (v === '' || v == null ? null : Number(v));
    const sp = { yellow: 0, blue: 0, red: 0, green: 0 };
    String(row['Springs'] || '').replace(/(\d+)\s*(yellow|blue|red|green)/g, (_, k, c) => { sp[c] = Number(k); return ''; });
    return { id: String(row['ID']), date: String(row['Date']), time: String(row['Time']), activity: row['Activity'], exercise: String(row['Exercise']),
      set: n(row['Set']), reps: n(row['Reps']), weight: n(row['Weight (kg)']), equipment: row['Equipment'], springs: sp, box: row['Box'],
      handKg: n(row['Hand weights (kg)']), ankleKg: n(row['Ankle weights (kg)']), side: row['Side'],
      sides: row['Activity'] === 'Gym' ? row['Side'] || 'Both' : '', score: n(row['Form score']),
      holdSec: n(row['Hold (s)']), props: row['Props'], note: row['Note'],
      minutes: n(row['Duration (min)']), intensity: n(row['Intensity (1-5)']) };
  }
  $('btn-export').addEventListener('click', () => {
    const rows = state.entries.filter((e) => !e.deleted).map(logRow);
    const head = Object.keys(logRow({ springs: {} }));
    const csv = [head].concat(rows.map((r) => head.map((h) => r[h]))).map((r) => r.map((v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'workout-log-' + today() + '.csv';
    a.click();
  });

  // ---------- install ----------
  let installEvent = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; $('btn-install').hidden = false; });
  $('btn-install').addEventListener('click', async () => { if (installEvent) { installEvent.prompt(); installEvent = null; $('btn-install').hidden = true; } });

  // ---------- views ----------
  function show(view) {
    for (const v of ['log', 'history', 'settings']) $('view-' + v).hidden = v !== view;
    if (view === 'history') renderHistory();
    if (view === 'settings') renderSettings();
    if (view === 'log') { renderToday(); renderCheckin(); renderLastTime(); }
    $('btn-history').textContent = view === 'history' ? 'Back' : 'History';
    $('btn-settings').textContent = view === 'settings' ? 'Back' : 'Setup';
    window.scrollTo(0, 0);
  }
  $('btn-history').addEventListener('click', () => show($('view-history').hidden ? 'history' : 'log'));
  $('btn-settings').addEventListener('click', () => show($('view-settings').hidden ? 'settings' : 'log'));

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------- start ----------
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  setActivity(state.activity || 'Gym');
  show('log');
  flush();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderCheckin(); renderToday(); flush(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
