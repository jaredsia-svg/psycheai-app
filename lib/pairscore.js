// Psyche Pair from the website: how two shared profiles score (PLAN.md "Matching: three layers", layer 1, build step 1).
//
// Rules choose: a dealbreaker rules a pair out, fit says how well two lives and values line up, and spark adds what
// they'd enjoy together. The same two profiles always give the same score, and every part of it can be explained.
// Only what they shared counts (Show and Match only alike); an empty field is left out, never held against anyone,
// and a pair needs at least MIN_FIELDS fit fields on both sides to be scored at all.

const P = require('./pairschema');

// The drop (docs/pair-principles.md "Matching"): each week, each person's best PER_WEEK by score, from the pairs that
// clear the floor. Ranked, not cut at a fixed score, so the same scale means the same thing in a small pool and a big one.
const PER_WEEK = 3;
const MIN_FIELDS = 4;
// The floor rules out real mismatches, which an average would hide: a lifestyle 3 or more steps apart, motivations
// close to opposite, or a weak fit overall.
const FLOOR = { steps: 3, motivations: 0.5, fit: 70 };
// How much each fit field counts. Motivations predict long-term fit most; activity and travel are how weeks are spent;
// care style and MBTI count lightly (docs/pair-principles.md: they barely predict fit).
const WEIGHTS = { motivations: 3, activity: 2, travel: 2, work: 1, qualification: 1, care: 0.5, mbti: 0.5 };
const SPARK_MAX = { words: 6, items: 3, kinds: 1 };     // points: 2 a shared word, 1 a shared list item, 1 for a shared kind

// A straight line on the 1 to 5 scales: one step apart is 75%, two steps 50%. Honest, so a number reads as it sounds;
// the floor and the ranking, not a bent scale, keep the drop small.
const scale = (x, y) => 1 - Math.abs(x - y) / 4;

/** All ten ranks compared, the top ones counting most: identical is 1, reversed is 0. */
function motivations(a, b) {
  const w = i => 1 / (1 + i);
  let gap = 0, most = 0;
  a.forEach((m, i) => {
    const j = b.indexOf(m);
    gap += (w(i) + w(j)) * Math.abs(i - j);
    most += (w(i) + w(9 - i)) * Math.abs(i - (9 - i));
  });
  return 1 - gap / most;
}

/** The letters both lean on (moderate or clear) and how many agree; null when there are none. */
function mbti(a, b) {
  const both = Object.keys(P.MBTI_PAIRS).filter(k => a[k].strength !== 'slight' && b[k].strength !== 'slight');
  return both.length ? both.filter(k => a[k].letter === b[k].letter).length / both.length : null;
}

const RULES = {
  motivations: [p => p.read.motivations, motivations],
  activity: [p => p.read.activity, scale],
  travel: [p => p.read.travel, scale],
  work: [p => p.stated.work, (x, y) => (x.status === y.status ? 1 : 0.5)],
  qualification: [p => p.stated.qualification, (x, y) => scale(P.QUALIFICATIONS.indexOf(x), P.QUALIFICATIONS.indexOf(y))],
  care: [p => p.read.care, (x, y) => (x.some(c => y.includes(c)) ? 1 : 0.5)],
  mbti: [p => p.read.mbti, mbti],
};

/**
 * Why a pair is ruled out, or null. Pets: someone not OK with a partner's pet never meets someone who has one. About you
 * and who you want (lib/pairschema.js, when both have them): each is who the other wants to meet, within the other's ages
 * and in the same city; casual never meets serious; and a dealbreaker they set to Must rules out an answer that clashes
 * with theirs (DEALBREAK). Every dealbreaker starts as Nice, so only their own choice ever rules anyone out.
 */
function ruledOut(a, b) {
  if (a.about && b.about && a.prefs && b.prefs) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.prefs.seeking && !x.prefs.seeking.includes(y.about.gender)) return 'seeking';
      const age = P.ageOf(y.about.born);
      if (x.prefs.ages && age !== null && (age < x.prefs.ages[0] || age > x.prefs.ages[1])) return 'age';
      if (x.prefs.intent === 'casual' && y.prefs.intent === 'serious') return 'intent';
      for (const k of P.MUSTS) if (x.prefs.must && x.prefs.must[k] && P.DEALBREAK[k](x.about, y.about)) return k;
    }
    if (a.about.city.toLowerCase() !== b.about.city.toLowerCase()) return 'city';
  }
  // "I need my partner to be into …" (16 Dec 2026, asked by Jared): each item they picked must be in the other's shared
  // interests or Things about me tags, by list item or the same word.
  for (const [x, y] of [[a, b], [b, a]]) {
    const need = (x.prefs && x.prefs.mustInto) || [];
    if (!need.length) continue;
    const has = new Set(words(y).flatMap(t => [t.item, t.word.toLowerCase()]).filter(Boolean));
    if (need.some(i => !has.has(i) && !has.has(i.toLowerCase()))) return 'interests';
  }
  for (const [x, y] of [[a, b], [b, a]]) {
    const px = x.stated.pets && x.stated.pets.value, py = y.stated.pets && y.stated.pets.value;
    if (px && py && px.ok === 'no' && py.have !== 'none') return 'pets';
  }
  return null;
}

// What they value in a partner (16 Dec 2026, asked by Jared), against what the other's shared read shows: a value is met
// when one it maps to is in the other's top 3 motivations, or, for adventurous, travel or activity at 4 or more. Values
// with no sign in a read (honesty, humour, loyalty, intelligence, authenticity, reflective) are never guessed. Never a
// filter and not in the score: it says why two people fit.
const VALUE_SIGNS = {
  ambition: { motivations: ['achievement', 'influence'] },
  adventurous: { motivations: ['excitement', 'freedom'], travel: 4, activity: 4 },
  kindness: { motivations: ['caring for people close to me'] },
  empathy: { motivations: ['caring for people close to me', 'fairness and the wider world'] },
  generosity: { motivations: ['caring for people close to me', 'fairness and the wider world'] },
  stability: { motivations: ['security', 'tradition'] },
};
function valuesMet(a, b) {
  const want = (a.prefs && a.prefs.partnerValues) || [], r = b.read || {};
  const top = r.motivations ? r.motivations.value.slice(0, 3) : [];
  return want.filter(v => {
    const s = VALUE_SIGNS[v];
    if (!s) return false;
    return (s.motivations || []).some(m => top.includes(m)) || (s.travel && r.travel && r.travel.value >= s.travel) || (s.activity && r.activity && r.activity.value >= s.activity);
  });
}

/** Interests and Things about me tags together, each word once. */
function words(p) {
  const all = [...(p.read.interests ? p.read.interests.value : []), ...p.facts.flatMap(f => f.tags)];
  const byWord = new Map();
  for (const t of all) if (!byWord.has(t.word.toLowerCase())) byWord.set(t.word.toLowerCase(), t);
  return [...byWord.values()];
}

function spark(a, b) {
  const wa = words(a), wb = words(b);
  const sameWords = wa.filter(t => wb.some(u => u.word.toLowerCase() === t.word.toLowerCase())).map(t => t.word);
  const inWords = new Set(sameWords.map(w => w.toLowerCase()));
  const itemsOf = ws => new Set(ws.filter(t => t.item && !inWords.has(t.word.toLowerCase())).map(t => t.item));
  const ia = itemsOf(wa), ib = itemsOf(wb);
  const sameItems = [...ia].filter(i => ib.has(i));
  const kinds = [...new Set(a.facts.map(f => f.kind))].filter(k => k !== 'faith' && b.facts.some(f => f.kind === k));
  const points = Math.min(SPARK_MAX.words, 2 * sameWords.length) + Math.min(SPARK_MAX.items, sameItems.length) + Math.min(SPARK_MAX.kinds, kinds.length);
  return { points, words: sameWords, items: sameItems, kinds };
}

/**
 * Score a pair of stored profiles (lib/pairschema.js validatePairProfile). Null when a dealbreaker rules them out or
 * fewer than MIN_FIELDS fit fields are filled on both sides; else { score, fit, spark, fields, used, below }, where
 * below lists what keeps the pair under the floor (empty when it clears it).
 */
function scorePair(a, b) {
  if (ruledOut(a, b)) return null;
  let sum = 0, weight = 0;
  const fields = {}, below = [];
  for (const [k, [get, sim]] of Object.entries(RULES)) {
    const ca = get(a), cb = get(b);
    if (!ca || !cb) continue;
    const s = sim(ca.value, cb.value);
    if (s === null) continue;
    const w = WEIGHTS[k] * Math.min(ca.confidence, cb.confidence);
    fields[k] = Math.round(s * 100);
    if ((k === 'activity' || k === 'travel') && Math.abs(ca.value - cb.value) >= FLOOR.steps) below.push(k);
    if (k === 'motivations' && s < FLOOR.motivations) below.push(k);
    sum += w * s;
    weight += w;
  }
  const used = Object.keys(fields).length;
  if (used < MIN_FIELDS) return null;
  const fit = Math.round((sum / weight) * 100);
  if (fit < FLOOR.fit) below.push('fit');
  const sp = spark(a, b);
  return { score: Math.min(100, fit + sp.points), fit, spark: sp, fields, used, below };
}

/** Clears the floor: may be shown in a drop. */
const isMatch = r => !!r && r.below.length === 0;

/**
 * One person's drop: their best PER_WEEK among candidates ([[id, profile], …]) that clear the floor, best first; ties go
 * to the higher fit, then the id, so the same pool always gives the same drop. Empty means "Be patient".
 */
function drop(me, candidates, n = PER_WEEK) {
  return candidates
    .map(([id, p]) => ({ id, result: scorePair(me, p) }))
    .filter(x => isMatch(x.result))
    .sort((x, y) => y.result.score - x.result.score || y.result.fit - x.result.fit || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    .slice(0, n);
}

module.exports = { PER_WEEK, FLOOR, MIN_FIELDS, WEIGHTS, SPARK_MAX, scorePair, isMatch, drop, ruledOut, spark, motivations, mbti, valuesMet, VALUE_SIGNS };
