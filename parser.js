// Turns a spoken (or typed) sentence into entry fields.
// Works in the browser (window.GymParser) and in Node (module.exports) for tests.
(function (root) {
  const WORD_NUMBERS = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
    fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
    seventy: 70, eighty: 80, ninety: 90, hundred: 100,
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
    t = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b/g,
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
      .replace(/\b(and|at|with|of|for|on|the|reps?|repetitions?|sets?|times|x|kg|using|did|done|i)\b/g, ' ')
      .replace(/[^a-z' -]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function titleCase(s) {
    return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  // Pick the closest exercise the person already uses, so "bench" finds "Bench press".
  function matchExercise(name, known) {
    if (!name) return '';
    const n = name.toLowerCase().trim();
    if (!known || !known.length) return titleCase(n);
    let exact = known.find((k) => k.toLowerCase() === n);
    if (exact) return exact;
    const words = n.split(' ').filter((w) => w.length > 2);
    let best = null;
    let bestScore = 0;
    for (const k of known) {
      const kl = k.toLowerCase();
      let score = 0;
      if (kl.startsWith(n) || n.startsWith(kl)) score += 3;
      for (const w of words) if (kl.includes(w)) score += 1;
      const kw = kl.split(' ').filter((w) => w.length > 2);
      if (score > 0 && kw.length && words.length) score = score / Math.max(kw.length, words.length) + (score >= 3 ? 1 : 0);
      if (score > bestScore) { bestScore = score; best = k; }
    }
    return bestScore >= 0.6 ? best : titleCase(n);
  }

  function parseGym(text, known) {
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
    out.exercise = matchExercise(leftoverName(s.t), known);
    return out;
  }

  function parsePilates(text, known) {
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
    out.exercise = matchExercise(leftoverName(s.t), known);
    return out;
  }

  function parseYoga(text, known) {
    const s = { t: normalise(text) };
    const out = { side: '', score: null, holdSec: null, props: '' };
    let m;
    if ((m = take(s, /\b(left|right|both)(?: sides?| side)?\b/))) out.side = m[1][0].toUpperCase() + m[1].slice(1);
    if ((m = take(s, new RegExp('(?:score|form|level|rated?|rating)(?: (?:of|is))? ' + NUM + '(?: out of 5)?')))) out.score = num(m[1]);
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
    let name = leftoverName(s.t);
    out.exercise = matchExercise(name, known);
    return out;
  }

  const api = { normalise, parseGym, parsePilates, parseYoga, matchExercise, COLOURS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GymParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
