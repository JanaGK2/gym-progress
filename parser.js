// Turns a spoken (or typed) sentence into entry fields.
// Works in the browser (window.GymParser) and in Node (module.exports) for tests.
(function (root) {
  const WORD_NUMBERS = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
    fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
    seventy: 70, eighty: 80, ninety: 90,
    a: 1, an: 1, single: 1, double: 2, once: 1, twice: 2,
  };
  const COLOURS = ['yellow', 'blue', 'red', 'green'];
  const NUM = '(\\d+(?:[.,]\\d+)?)';

  function normalise(text) {
    let t = ' ' + String(text || '').toLowerCase() + ' ';
    t = t.replace(/[–—]/g, ' ');
    // "twenty five" -> 25
    t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, a, b) => String(WORD_NUMBERS[a] + WORD_NUMBERS[b]));
    t = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/g,
      (w) => String(WORD_NUMBERS[w]));
    // "37 and a half" -> 37.5, "a half" -> 0.5
    t = t.replace(/(\d+) and a half/g, (_, n) => String(Number(n) + 0.5));
    t = t.replace(/\b(?:a )?half (?:a )?(?:kilo|kg)/g, '0.5 kg');
    t = t.replace(/(\d),(\d)/g, '$1.$2');
    t = t.replace(/(\d)\s*(kg|kgs|kilos?|kilograms?)\b/g, '$1 kg');
    t = t.replace(/(\d)\s*x\s*(\d)/g, '$1 x $2');
    t = t.replace(/\s+/g, ' ');
    return t;
  }

  function num(s) { return s == null ? null : Number(String(s).replace(',', '.')); }

  function take(state, re) {
    const m = state.t.match(re);
    if (!m) return null;
    state.t = state.t.replace(m[0], ' ');
    return m;
  }

  // What is left after the numbers are taken out is the exercise name.
  function leftoverName(t) {
    return t
      .replace(/^\s*i\b|\bi (did|done|was)\b/g, ' ')
      .replace(/\b(and|at|with|of|for|on|the|reps?|repetitions?|sets?|times|x|kg|using|did|done)\b/g, ' ')
      .replace(/[^a-z' -]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function titleCase(s) {
    return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  // Pick the closest exercise the person already uses, so "bench" finds "Bench press".
  // aliases: { "pigeon pose": "Sleeping Swan", ... } lets other names find the display name.
  const simp = (x) => String(x).toLowerCase().replace(/[-'’()]/g, ' ').replace(/\s+/g, ' ').trim();
  function matchExercise(name, known, aliases) { return matchDetail(name, known, aliases).name; }
  // Words that are fine to hear alongside a name and are not worth a note.
  const QUIET = new Set(['barbell', 'dumbbell', 'dumbbells', 'cable', 'cables', 'machine', 'bodyweight', 'body', 'weight', 'weights',
    'single', 'one', 'arm', 'arms', 'leg', 'legs', 'side', 'sides', 'both', 'hand', 'hands', 'left', 'right', 'pose', 'asana',
    'kilo', 'kilos', 'please', 'okay', 'next', 'then', 'now', 'today', 'just', 'also', 'sided', 'smith', 'reformer', 'mat']);
  function matchDetail(name, known, aliases) {
    if (!name) return { name: '', extra: '' };
    const n = simp(name);
    const cands = (known || []).map((k) => [simp(k), k]);
    for (const a of Object.keys(aliases || {})) cands.push([simp(a), aliases[a]]);
    if (!cands.length) return { name: titleCase(n), extra: '' };
    const exact = cands.find((c) => c[0] === n);
    if (exact) return { name: exact[1], extra: '' };
    const words = n.split(' ').filter((w) => w.length > 2);
    let best = null;
    let bestKey = '';
    let bestScore = 0;
    for (const [kl, k] of cands) {
      let score = 0;
      if (kl.startsWith(n) || n.startsWith(kl)) score += 3;
      for (const w of words) if (kl.split(' ').some((kw) => kw === w || kw.startsWith(w) || w.startsWith(kw))) score += 1;
      const kw = kl.split(' ').filter((w) => w.length > 2);
      if (score > 0 && kw.length && words.length) score = score / Math.max(kw.length, words.length) + (score >= 3 ? 1 : 0);
      if (score > bestScore) { bestScore = score; best = k; bestKey = kl; }
    }
    if (bestScore < 0.6) return { name: titleCase(n), extra: '' };
    const kws = bestKey.split(' ').concat(simp(best).split(' '));
    const extra = n.split(' ').filter((w) => w.length > 2 && !QUIET.has(w) &&
      !kws.some((kw) => kw === w || kw.startsWith(w) || w.startsWith(kw))).join(' ');
    return { name: best, extra: extra };
  }

  // Anything said after "note", or from a word like "felt" or "heavy" on, is kept as a note.
  const NOTE_WORD = /\b(notes?|comments?)\b[:,.]?\s*/i;
  const NOTE_START = /\b(felt|feel|feels|feeling|it was|but(?! short)|because|struggled|struggling|failed|failure|pain|painful|sore|hurts?|tired|wobbly|shaky|easy|easier|hard|harder|heavy|heavier|lighter|next time|need to|should)\b/i;
  function splitNote(text) {
    const raw = String(text || '');
    let cut = -1;
    let noteFrom = -1;
    const a = raw.match(NOTE_WORD);
    if (a) { cut = a.index; noteFrom = a.index + a[0].length; }
    const b = raw.match(NOTE_START);
    if (b && (cut < 0 || b.index < cut)) { cut = b.index; noteFrom = b.index; }
    if (cut < 0) return { main: raw, note: '' };
    const note = raw.slice(noteFrom).replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/^(but|and|so|because)\s+/i, '');
    return { main: raw.slice(0, cut), note: note };
  }
  function joinNote(a, b) {
    const parts = [a, b].map((x) => (x || '').trim()).filter(Boolean);
    const t = parts.join('; ');
    return t ? t[0].toUpperCase() + t.slice(1) : '';
  }

  // Equipment and one side or both, guessed from the exercise name when not said.
  const EQUIPMENT = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight'];
  function defaultEquipment(name) {
    const n = simp(name);
    if (/dumbbell|goblet|hammer curl/.test(n)) return 'Dumbbell';
    if (/barbell|smith/.test(n)) return 'Barbell';
    if (/cable|pulldown|pushdown|face pull/.test(n)) return 'Cable';
    if (/machine|leg press|sled|leg extension|leg curl|hack squat|pec deck|adduction|abduction|seated row/.test(n)) return 'Machine';
    if (/bodyweight|body weight|dips?\b|chin up|pull up|push up|crunch|plank|lunges?$/.test(n)) return 'Bodyweight';
    if (/^(bench press|squat|deadlift|romanian deadlift|hip thrust|bicep curl|shoulder press)$/.test(n)) return 'Barbell';
    return '';
  }
  function defaultSides(name) {
    return /one arm|one leg|single|bulgarian|unilateral|lunges?|split squat/.test(simp(name)) ? 'Single' : 'Both';
  }

  function gymFields(text, known, aliases) {
    const s = { t: normalise(text) };
    const out = { sets: 1, reps: null, weight: null };
    let m;
    if ((m = take(s, new RegExp(NUM + ' sets? (?:of )?' + NUM + '(?: reps?| repetitions?| times)?')))) {
      out.sets = num(m[1]); out.reps = num(m[2]);
    } else if ((m = take(s, new RegExp(NUM + ' x ' + NUM)))) {
      out.sets = num(m[1]); out.reps = num(m[2]);
    } else if ((m = take(s, new RegExp(NUM + ' (?:reps?|repetitions?|times)')))) {
      out.reps = num(m[1]);
      const sm = take(s, new RegExp(NUM + ' sets?'));
      if (sm) out.sets = num(sm[1]);
    }
    if ((m = take(s, new RegExp(NUM + ' kg')))) out.weight = num(m[1]);
    else if ((m = take(s, new RegExp('\\bat ' + NUM)))) out.weight = num(m[1]);
    if (/\bbody ?weight\b/.test(s.t)) { s.t = s.t.replace(/\bbody ?weight\b/, ' '); out.weight = null; }
    if (out.reps == null && (m = take(s, new RegExp('\\b' + NUM + '\\b')))) out.reps = num(m[1]);
    // equipment and sides stay in the text too, because they are often part of the name
    const eq = s.t.match(/\b(barbell|dumbbells?|cables?|machine|body ?weight|smith)\b/);
    out.equipment = eq ? { dumbbells: 'Dumbbell', dumbbell: 'Dumbbell', cables: 'Cable', cable: 'Cable', machine: 'Machine', barbell: 'Barbell', smith: 'Machine' }[eq[1]] || 'Bodyweight' : '';
    if (/\b(single|1|one)[ -]?(arm|leg|hand|side|sided)\b|\bsingle\b|\bunilateral\b/.test(s.t)) out.sides = 'Single';
    else if (/\bboth (arms|legs|hands|sides)\b/.test(s.t)) out.sides = 'Both';
    else out.sides = '';
    const md = matchDetail(leftoverName(s.t.replace(/\bboth (arms|legs|hands|sides)\b/, ' ')), known, aliases);
    out.exercise = md.name;
    out.extra = md.extra;
    return out;
  }

  function pilatesFields(text, known, aliases) {
    const s = { t: normalise(text) };
    const out = { reps: null, springs: { yellow: 0, blue: 0, red: 0, green: 0 }, box: '', handKg: null, ankleKg: null, equipment: '' };
    let m;
    for (const c of COLOURS) {
      const re = new RegExp('(?:' + NUM + ' )?' + c + 's?(?: springs?)?', 'g');
      let mm;
      while ((mm = s.t.match(new RegExp('(?:' + NUM + ' )?' + c + 's?(?: springs?)?')))) {
        out.springs[c] += mm[1] ? num(mm[1]) : 1;
        s.t = s.t.replace(mm[0], ' ');
        void re;
      }
    }
    if (Object.values(out.springs).some((v) => v > 0)) out.equipment = 'Reformer';
    s.t = s.t.replace(/\bsprings?\b/g, ' ');
    if ((m = take(s, /\b(long|short) box\b/))) out.box = m[1] === 'long' ? 'Long box' : 'Short box';
    else if ((m = take(s, /\bno box\b/))) out.box = '';
    else if ((m = take(s, /\bbox\b/))) out.box = 'Box';
    if ((m = take(s, new RegExp(NUM + ' kg (?:hand|arm|dumbbells?)(?: weights?)?')))) out.handKg = num(m[1]);
    else if ((m = take(s, new RegExp('(?:hand|arm) weights? (?:of )?' + NUM + '(?: kg)?')))) out.handKg = num(m[1]);
    if ((m = take(s, new RegExp(NUM + ' kg (?:ankle|leg)(?: weights?)?')))) out.ankleKg = num(m[1]);
    else if ((m = take(s, new RegExp('(?:ankle|leg) weights? (?:of )?' + NUM + '(?: kg)?')))) out.ankleKg = num(m[1]);
    if (out.handKg == null && (m = take(s, new RegExp(NUM + ' kg')))) out.handKg = num(m[1]);
    if ((m = take(s, new RegExp(NUM + ' (?:reps?|repetitions?|times)')))) out.reps = num(m[1]);
    else if ((m = take(s, new RegExp('\\b' + NUM + '\\b')))) out.reps = num(m[1]);
    if (/\breformer\b/.test(s.t)) { out.equipment = 'Reformer'; s.t = s.t.replace(/\breformer\b/, ' '); }
    if (/\bmat\b/.test(s.t)) { out.equipment = out.equipment || 'Mat'; s.t = s.t.replace(/\bmat\b/, ' '); }
    s.t = s.t.replace(/\b(weights?|hand|ankle|good form|form|block)\b/g, ' ');
    const md = matchDetail(leftoverName(s.t), known, aliases);
    out.exercise = md.name;
    out.extra = md.extra;
    return out;
  }

  function yogaFields(text, known, aliases) {
    const s = { t: normalise(text) };
    s.t = s.t.replace(/\bwarrior (1|2|3)\b/g, (_, d) => 'warrior ' + ['i', 'ii', 'iii'][d - 1]);
    const out = { side: '', score: null, holdSec: null, props: '' };
    let m;
    // The words on the score buttons work too, e.g. "lots of help" = 2.
    const LABELS = [
      [5, /\b(full(?: form)?,? (?:and )?steady|full form|perfect)\b/],
      [4, /\b(good(?: form)?,? (?:but )?short(?: hold)?|good form)\b/],
      [3, /\b(form (?:is |was )?off|in (?:the )?pose but form (?:is |was )?off)\b/],
      [2, /\b((?:with )?(?:lots|a lot) of (?:help|support|props)|with (?:help|support)|assisted)\b/],
      [1, /\b(can ?not(?: do it)?(?: yet)?|can't(?: do it)?(?: yet)?|not yet)\b/],
    ];
    for (const [v, re] of LABELS) {
      if (take(s, re)) { out.score = v; break; }
    }
    if ((m = take(s, /\b(left|right|both)(?: sides?| side)?\b/))) out.side = m[1][0].toUpperCase() + m[1].slice(1);
    if (out.score != null) { /* already from a label */ }
    else if ((m = take(s, new RegExp('(?:score|form|level|rated?|rating)(?: (?:of|is))? ' + NUM + '(?: out of 5)?')))) out.score = num(m[1]);
    else if ((m = take(s, new RegExp(NUM + ' out of 5')))) out.score = num(m[1]);
    if ((m = take(s, new RegExp('(?:held|hold|holding)?(?: for)? ?' + NUM + ' ?(seconds?|secs?|s|minutes?|mins?)\\b')))) {
      out.holdSec = /^m/.test(m[2]) ? num(m[1]) * 60 : num(m[1]);
    }
    const props = [];
    for (const p of ['blocks?', 'strap', 'bolster', 'wall', 'blanket']) {
      const pm = take(s, new RegExp('\\b(?:with |using )?(?:a |the )?(' + p + ')\\b'));
      if (pm) props.push(pm[1].replace(/s$/, ''));
    }
    out.props = props.map(titleCase).join(', ');
    if (out.score == null && (m = take(s, /\b([1-5])\b/))) out.score = num(m[1]);
    s.t = s.t.replace(/\b(pose|asana|score|form)\b/g, (w) => (w === 'pose' ? ' pose ' : ' '));
    const name = leftoverName(s.t);
    const md = matchDetail(name, known, aliases);
    out.exercise = md.name;
    out.extra = md.extra;
    return out;
  }

  // Structured fields from the sentence, with leftovers and comments in out.note.
  function withNote(fn) {
    return function (text, known, aliases) {
      const sp = splitNote(text);
      const out = fn(sp.main, known, aliases);
      const flows = out.extra && sp.note && simp(sp.main).endsWith(simp(out.extra));
      out.note = flows ? joinNote(out.extra + ' ' + sp.note, '') : joinNote(out.extra, sp.note);
      delete out.extra;
      return out;
    };
  }
  const parseGym = withNote(gymFields);
  const parsePilates = withNote(pilatesFields);
  const parseYoga = withNote(yogaFields);

  const api = { normalise, splitNote, parseGym, parsePilates, parseYoga, matchExercise, defaultEquipment, defaultSides, EQUIPMENT, COLOURS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GymParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
