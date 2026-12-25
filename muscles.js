// Which muscles each exercise trains, and the 7-day "what to focus on" advice.
// Works in the browser (window.Muscles) and in Node for tests.
(function (root) {
  'use strict';

  const GROUPS = ['Quadriceps', 'Hamstrings', 'Glutes', 'Hip abductors', 'Hip adductors', 'Calves', 'Chest',
    'Upper back', 'Lower back', 'Shoulders', 'Biceps', 'Triceps', 'Core'];

  // Example exercises per muscle, from Jana's table (gym, reformer pilates, strength yoga).
  const EXAMPLES = {
    'Quadriceps': ['Sled Leg Press', 'Leg Extension', 'Footwork', 'Chair Pose'],
    'Hamstrings': ['Seated Leg Curl', 'Romanian Deadlift', 'Feet in straps', 'Bridge Pose'],
    'Glutes': ['Hip Thrust', 'Dumbbell Bulgarian Split Squat', 'Bridging', 'Warrior III'],
    'Hip abductors': ['Hip Abduction', 'Lateral Band Walk', 'Side leg lifts', 'Half Moon'],
    'Hip adductors': ['Hip Adduction', 'Cable Hip Adduction', 'Side splits', 'Side Plank'],
    'Calves': ['Machine Calf Raise', 'Footwork heel raises', 'Mountain Pose with heels lifted'],
    'Chest': ['Dumbbell Bench Press', 'Machine Chest Press', 'Machine Chest Fly (Pec Deck)', 'Chaturanga'],
    'Upper back': ['Lat Pulldown', 'One-Arm Dumbbell Row', 'Seated Cable Row', 'Rowing'],
    'Lower back': ['Back Extension', 'Romanian Deadlift', 'Swan', 'Locust Pose'],
    'Shoulders': ['Seated Dumbbell Shoulder Press', 'Dumbbell Lateral Raise', 'Long stretch', 'Plank'],
    'Biceps': ['Hammer Curl', 'Dumbbell Curl', 'Arm series (biceps curls)'],
    'Triceps': ['Triceps Pushdown', 'Overhead Triceps Extension', 'Arm series (triceps press)', 'Chaturanga'],
    'Core': ['Hundred', 'Short spine', 'Plank', 'Boat Pose', 'Pallof Press'],
  };

  // name (lower case) -> { muscle: 1 for main work, 0.5 for helping }
  const P = 1;
  const S = 0.5;
  const MAP = {};
  function add(names, muscles) { for (const n of names) MAP[n.toLowerCase()] = muscles; }
  // Gym
  add(['dumbbell bench press', 'incline dumbbell bench press', 'bench press', 'machine chest press', 'push up', 'push-ups', 'yoga push-up'],
    { 'Chest': P, 'Triceps': S, 'Shoulders': S });
  add(['dumbbell fly', 'machine chest fly (pec deck)', 'chest fly', 'cable fly'], { 'Chest': P });
  add(['seated dumbbell shoulder press', 'machine shoulder press', 'shoulder press', 'overhead press'], { 'Shoulders': P, 'Triceps': S });
  add(['dumbbell lateral raise', 'lateral raise', 'front raise', 'face pull', 'rear delt fly'], { 'Shoulders': P });
  add(['one-arm dumbbell row', 'seated cable row', 'seated row', 'lat pulldown', 'pull up', 'chin-ups', 'chin up', 'barbell row'],
    { 'Upper back': P, 'Biceps': S });
  add(['dumbbell shrug'], { 'Upper back': P });
  add(['sled leg press', 'horizontal leg press', 'leg press', 'hack squat'], { 'Quadriceps': P, 'Glutes': S });
  add(['squat', 'goblet squat', 'bodyweight squats', 'front squat'], { 'Quadriceps': P, 'Glutes': S, 'Core': S });
  add(['dumbbell bulgarian split squat', 'split squat', 'lunges', 'walking lunges', 'step up'], { 'Quadriceps': P, 'Glutes': P });
  add(['leg extension'], { 'Quadriceps': P });
  add(['seated leg curl', 'lying leg curl', 'leg curl'], { 'Hamstrings': P });
  add(['romanian deadlift', 'dumbbell romanian deadlift'], { 'Hamstrings': P, 'Glutes': S, 'Lower back': S });
  add(['deadlift'], { 'Glutes': P, 'Lower back': P, 'Hamstrings': S, 'Quadriceps': S });
  add(['back extension', 'hyperextension'], { 'Lower back': P, 'Glutes': S });
  add(['hip thrust', 'glute bridge'], { 'Glutes': P, 'Hamstrings': S });
  add(['glute kickback'], { 'Glutes': P });
  add(['hip adduction', 'cable hip adduction'], { 'Hip adductors': P });
  add(['hip abduction', 'lateral band walk'], { 'Hip abductors': P, 'Glutes': S });
  add(['machine calf raise', 'calf raise', 'seated calf raise'], { 'Calves': P });
  add(['hammer curl', 'bicep curl', 'dumbbell curl'], { 'Biceps': P });
  add(['triceps pushdown', 'overhead triceps extension'], { 'Triceps': P });
  add(['dips'], { 'Triceps': P, 'Chest': S, 'Shoulders': S });
  add(['crunches', 'cable crunch', 'pallof press'], { 'Core': P });
  add(['loaded carry', 'farmer carry'], { 'Core': P, 'Upper back': S });
  // Reformer pilates
  add(['footwork'], { 'Quadriceps': P, 'Glutes': S, 'Calves': S });
  add(['scooter'], { 'Glutes': P, 'Quadriceps': P });
  add(['hundred', 'short spine', 'teaser', 'roll up', 'single leg stretch', 'knee stretches'], { 'Core': P });
  add(['long stretch'], { 'Core': P, 'Shoulders': P });
  add(['elephant'], { 'Core': P, 'Hamstrings': S });
  add(['leg circles', 'feet in straps'], { 'Hamstrings': P, 'Hip adductors': S, 'Core': S });
  add(['rowing', 'pulling straps'], { 'Upper back': P, 'Shoulders': S, 'Core': S });
  add(['arm series'], { 'Shoulders': P, 'Biceps': S, 'Triceps': S });
  add(['bridging'], { 'Glutes': P, 'Hamstrings': P });
  add(['side splits', 'standing side splits'], { 'Hip adductors': P, 'Hip abductors': P });
  add(['side leg lifts', 'side-lying leg press'], { 'Hip abductors': P });
  add(['swan'], { 'Lower back': P });
  add(['mermaid', 'saw'], { 'Core': S });
  // Strength-focused yoga (stretching and yin poses are mobility work and are not counted as load)
  add(['chair pose', 'warrior i', 'warrior ii'], { 'Quadriceps': P, 'Glutes': S });
  add(['warrior iii'], { 'Glutes': P, 'Hamstrings': S, 'Core': S });
  add(['bridge pose'], { 'Glutes': P, 'Hamstrings': S });
  add(['half moon'], { 'Hip abductors': P, 'Core': S });
  add(['side plank'], { 'Core': P, 'Shoulders': S, 'Hip abductors': S });
  add(['plank'], { 'Core': P, 'Shoulders': S });
  add(['chaturanga'], { 'Triceps': P, 'Chest': P, 'Core': S });
  add(['locust pose', 'bow pose', 'wheel pose'], { 'Lower back': P, 'Shoulders': S });
  add(['cobra pose', 'camel pose', 'sphinx', 'seal', 'dancer pose'], { 'Lower back': S });
  add(['boat pose'], { 'Core': P });
  add(['crow pose'], { 'Core': P, 'Triceps': S, 'Shoulders': S });
  add(['headstand', 'shoulder stand'], { 'Core': S, 'Shoulders': S });
  add(['downward-facing dog'], { 'Shoulders': S });
  add(['tree pose', 'eagle pose'], { 'Hip abductors': S });

  // Cardio: muscle work per 30 minutes at moderate intensity (3 of 5), in set-equivalents.
  // Scaled by minutes / 30 and intensity / 3. These are estimates.
  const CARDIO = {
    'aqua exercise': { 'Quadriceps': 1, 'Glutes': 1, 'Core': 1, 'Shoulders': 1, 'Hamstrings': 0.5 },
    'barre': { 'Glutes': 3, 'Quadriceps': 3, 'Calves': 2, 'Hip abductors': 2, 'Hip adductors': 2, 'Core': 2, 'Hamstrings': 1, 'Shoulders': 1 },
    'swimming': { 'Upper back': 3, 'Shoulders': 3, 'Core': 1.5, 'Triceps': 1, 'Chest': 1, 'Glutes': 0.5, 'Hamstrings': 0.5 },
    'running': { 'Quadriceps': 2, 'Calves': 2, 'Hamstrings': 1.5, 'Glutes': 1.5, 'Core': 0.5 },
    'walking': { 'Calves': 1, 'Quadriceps': 0.5, 'Glutes': 0.5, 'Hamstrings': 0.5 },
    'spinning': { 'Quadriceps': 3, 'Glutes': 2, 'Calves': 1, 'Hamstrings': 1 },
    'dancing': { 'Calves': 1.5, 'Quadriceps': 1.5, 'Glutes': 1, 'Core': 1, 'Hip abductors': 0.5, 'Hip adductors': 0.5 },
    'boxing': { 'Shoulders': 2.5, 'Core': 2, 'Triceps': 1, 'Chest': 1, 'Upper back': 1, 'Calves': 1, 'Quadriceps': 0.5 },
    'padel': { 'Shoulders': 1.5, 'Core': 1.5, 'Quadriceps': 1.5, 'Calves': 1.5, 'Glutes': 1, 'Upper back': 0.5, 'Hip adductors': 0.5 },
  };
  function cardioLoad(e) {
    const base = CARDIO[String(e.exercise || '').toLowerCase()];
    if (!base) return null;
    const f = ((e.minutes || 45) / 30) * ((e.intensity || 3) / 3);
    const out = {};
    for (const g of Object.keys(base)) out[g] = base[g] * f;
    return out;
  }

  // Mobility poses: known, but not muscle load.
  const STRETCH = /fold|butterfly|dragon|swan|square|shoelace|frog|happy baby|figure four|caterpillar|dragonfly|split(?! squat)|saddle|twist|melting heart|child|corpse|cat pose|cow pose|mountain|plough|plow|pigeon|lotus|fish pose|triangle|extended side angle/;

  // Guess from words in the name when the exercise is not in the list.
  const RULES = [
    [/leg curl|hamstring curl/, { 'Hamstrings': P }],
    [/leg extension/, { 'Quadriceps': P }],
    [/leg press|squat|lunge|step up/, { 'Quadriceps': P, 'Glutes': S }],
    [/deadlift|good morning/, { 'Hamstrings': P, 'Glutes': S, 'Lower back': S }],
    [/thrust|bridge|glute|kickback/, { 'Glutes': P }],
    [/abduct/, { 'Hip abductors': P }],
    [/adduct/, { 'Hip adductors': P }],
    [/calf|heel raise/, { 'Calves': P }],
    [/chest|bench|fly|push ?up/, { 'Chest': P, 'Triceps': S }],
    [/row|pulldown|pull ?up|chin|lat /, { 'Upper back': P, 'Biceps': S }],
    [/back extension|superman|swan|locust/, { 'Lower back': P }],
    [/shoulder|overhead press|lateral raise|front raise|delt/, { 'Shoulders': P }],
    [/tricep|pushdown|skull|dip/, { 'Triceps': P }],
    [/curl/, { 'Biceps': P }],
    [/plank|crunch|core|\babs?\b|hundred|teaser|sit ?up|leg raise|pallof|boat/, { 'Core': P }],
  ];

  function musclesFor(name) {
    const n = String(name || '').toLowerCase().trim();
    if (MAP[n]) return { muscles: MAP[n], known: true };
    if (STRETCH.test(n)) return { muscles: {}, known: true };
    for (const [re, m] of RULES) if (re.test(n)) return { muscles: m, known: true };
    return { muscles: {}, known: false };
  }

  // ---------- optional private data file ----------
  // Loaded by hand in Setup and kept on the phone. It is never part of this public code.
  const ROLE = { main: 1, helper: 0.6, steady: 0.4 };
  const SHARED = ['reformer', 'mat', 'gym', 'yoga'];
  let data = null;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const simp = (x) => String(x || '').toLowerCase().replace(/[-'’()]/g, ' ').replace(/\s+/g, ' ').trim();

  function loadData(d) {
    const bad = (error) => ({ ok: false, error: error });
    if (!isObj(d) || d.format !== 'gym-muscles') return bad('This is not a muscle data file.');
    if (d.version !== 1) return bad('This file needs a newer version of the app.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.made) || !isObj(d.exercises) || !isObj(d.names)) return bad('The file is damaged.');
    const ids = Object.keys(d.exercises);
    if (!ids.length || !Object.keys(d.names).length) return bad('The file is empty.');
    for (const id of ids) {
      const m = d.exercises[id];
      if (!isObj(m) || Object.keys(m).some((g) => !GROUPS.includes(g) || !has(ROLE, m[g]))) return bad('The file is damaged.');
    }
    for (const k of Object.keys(d.names)) {
      const list = d.names[k];
      if (!Array.isArray(list) || !list.length || list.some((id) => !has(d.exercises, id))) return bad('The file is damaged.');
    }
    data = d;
    return { ok: true, count: ids.length, made: d.made };
  }
  function clearData() { data = null; }
  function dataInfo() { return data ? { count: Object.keys(data.exercises).length, made: data.made } : null; }

  // Finds an entry in the data file: name with its activity and equipment first, then the name alone if only one exercise has it.
  function fromData(e) {
    if (!data) return null;
    const n = simp(e.exercise);
    const get = (kind) => (has(data.names, kind + '|' + n) ? data.names[kind + '|' + n] : null);
    let kind = { Gym: 'gym', Yoga: 'yoga' }[e.activity];
    if (e.activity === 'Pilates') {
      if (e.equipment === 'Other') return null; // chair, tower: not the same as the reformer exercise of that name
      kind = e.equipment === 'Mat' ? 'mat' : 'reformer';
    }
    let ids = get(kind);
    if (!ids) {
      const other = SHARED.map(get).filter(Boolean);
      if (new Set(other.map((x) => x.join())).size === 1) ids = other[0];
    }
    if (!ids) return null;
    const out = {};
    for (const id of ids) {
      const m = data.exercises[id];
      for (const g of Object.keys(m)) out[g] = (out[g] || 0) + ROLE[m[g]] / ids.length;
    }
    const main = Object.keys(out).filter((g) => ids.some((id) => data.exercises[id][g] === 'main'));
    return { muscles: out, main: main, known: true };
  }
  function musclesForEntry(e) {
    const d = fromData(e);
    if (d) return d;
    const m = musclesFor(e.exercise);
    return { muscles: m.muscles, main: Object.keys(m.muscles).filter((g) => m.muscles[g] === P), known: m.known, estimated: !!data && m.known };
  }

  // How much one logged entry counts, in "sets".
  function entrySets(e) {
    if (e.activity === 'Gym') return 1;       // each gym entry is one set
    if (e.activity === 'Pilates') return 2;   // a pilates block is usually a few sets of work
    return 1;                                 // a yoga pose
  }

  // Soreness body parts -> muscle groups.
  const AREA_TO_GROUPS = {
    'Quads': ['Quadriceps'], 'Hamstrings': ['Hamstrings'], 'Glutes': ['Glutes'], 'Inner thighs': ['Hip adductors'],
    'Hips': ['Hip abductors'], 'Calves': ['Calves'], 'Chest': ['Chest'], 'Upper back': ['Upper back'],
    'Lower back': ['Lower back'], 'Shoulders': ['Shoulders'], 'Arms': ['Biceps', 'Triceps'], 'Core': ['Core'],
    'Neck': ['Upper back', 'Shoulders'], 'Legs': ['Quadriceps', 'Hamstrings'], 'Back': ['Upper back', 'Lower back'],
  };
  const JOINTS = { 'Knees': 'knees', 'Wrists': 'wrists', 'Ankles and feet': 'ankles and feet' };

  const LOW = 4;          // fewer weighted sets than this in 7 days: needs work
  const HIGH_WEEK = 16;   // more than this in 7 days: a lot
  const HIGH_RECENT = 8;  // more than this today and yesterday: still recovering
  // With a data file more muscles count per exercise, so the limits are higher.
  function limits() {
    return data ? { low: 18, highWeek: 50, highRecent: 20 } : { low: LOW, highWeek: HIGH_WEEK, highRecent: HIGH_RECENT };
  }

  function addDays(ds, n) {
    const d = new Date(ds + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // entries: logged exercises; checkins: soreness logs; today: 'YYYY-MM-DD'.
  function assess(entries, checkins, today) {
    const from = addDays(today, -6);
    const recentFrom = addDays(today, -1);
    const week = {};
    const recent = {};
    const doneFor = {};
    for (const g of GROUPS) { week[g] = 0; recent[g] = 0; doneFor[g] = []; }
    const unknown = new Set();
    const estimated = new Set();
    const lim = limits();
    let counted = 0;
    let cardioMinutes = 0;
    let cardioSessions = 0;
    for (const e of entries) {
      if (e.deleted || !e.date || e.date < from || e.date > today) continue;
      if (e.activity === 'Cardio') {
        cardioSessions++;
        cardioMinutes += e.minutes || 0;
        const load = cardioLoad(e);
        if (!load) { unknown.add(e.exercise); continue; }
        counted++;
        for (const g of Object.keys(load)) {
          week[g] += load[g];
          if (e.date >= recentFrom) recent[g] += load[g];
        }
        continue;
      }
      const m = musclesForEntry(e);
      if (!m.known) { unknown.add(e.exercise); continue; }
      if (m.estimated) estimated.add(e.exercise);
      counted++;
      const sets = entrySets(e);
      for (const g of Object.keys(m.muscles)) {
        week[g] += sets * m.muscles[g];
        if (e.date >= recentFrom) recent[g] += sets * m.muscles[g];
        if (m.main.includes(g) && !doneFor[g].includes(e.exercise)) doneFor[g].push(e.exercise);
      }
    }

    // Soreness and pain logged today or yesterday.
    const sore = {};
    const pain = {};
    const joints = new Set();
    let overall = 0;
    let painNote = '';
    let generalPain = false;
    for (const c of checkins || []) {
      if (c.skipped || c.deleted || c.date < recentFrom || c.date > today) continue;
      const areas = String(c.where || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (!areas.length) overall = Math.max(overall, Number(c.soreness) || 0);
      if (c.pain === 'Yes' && !areas.length) generalPain = true;
      if (c.pain === 'Yes' && c.note) painNote = c.note;
      for (const a of areas) {
        const m = a.match(/^(.*?)\s*(\d)?$/);
        const area = m[1];
        const level = m[2] ? Number(m[2]) : Number(c.soreness) || 1;
        if (JOINTS[area]) { joints.add(JOINTS[area]); continue; }
        for (const g of AREA_TO_GROUPS[area] || []) {
          sore[g] = Math.max(sore[g] || 0, level);
          if (c.pain === 'Yes') pain[g] = true;
        }
      }
    }

    const avoid = [];
    const easy = [];
    const focus = [];
    const fine = [];
    const r1 = (x) => Math.round(x * 10) / 10;
    for (const g of GROUPS) {
      const item = { group: g, sets: r1(week[g]), recent: r1(recent[g]), sore: sore[g] || 0, why: '' };
      if (pain[g]) { item.why = 'You noted pain here'; avoid.push(item); continue; }
      if (item.sore >= 3) { item.why = 'Very sore'; avoid.push(item); continue; }
      if (item.sore === 2) { item.why = 'Still sore'; easy.push(item); continue; }
      if (item.recent > lim.highRecent) { item.why = 'About ' + Math.round(item.recent) + ' sets of work since yesterday, give it time to recover'; easy.push(item); continue; }
      if (item.sets > lim.highWeek) { item.why = 'About ' + Math.round(item.sets) + ' sets this week, a lot already'; easy.push(item); continue; }
      if (item.sets < lim.low) {
        const n = Math.round(item.sets * 2) / 2;
        item.why = item.sets === 0 ? 'Not trained in the last 7 days' : 'Only ' + n + (n === 1 ? ' set' : ' sets') + ' in 7 days';
        item.suggest = (doneFor[g].length ? doneFor[g] : []).concat(EXAMPLES[g]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
        focus.push(item);
        continue;
      }
      item.why = Math.round(item.sets) + ' sets in 7 days';
      fine.push(item);
    }
    focus.sort((a, b) => a.sets - b.sets);
    easy.sort((a, b) => b.recent - a.recent || b.sets - a.sets);
    return {
      today: today, counted: counted, cardioMinutes: cardioMinutes, cardioSessions: cardioSessions, unknown: Array.from(unknown), estimated: Array.from(estimated), week: week,
      avoid: avoid, easy: easy, focus: focus, fine: fine,
      joints: Array.from(joints), overallSore: overall, generalPain: generalPain, painNote: painNote,
    };
  }

  const api = { GROUPS, EXAMPLES, CARDIO, cardioLoad, musclesFor, assess, limits, loadData, clearData, dataInfo, LOW, HIGH_WEEK, HIGH_RECENT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Muscles = api;
})(typeof window !== 'undefined' ? window : globalThis);
