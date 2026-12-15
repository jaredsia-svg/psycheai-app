// Psyche Pair from the website: how two shared profiles score (PLAN.md "Matching: three layers", layer 1, build step 1).
//
// Rules choose: a dealbreaker rules a pair out, fit says how well two lives and values line up, and spark adds what
// they'd enjoy together. The same two profiles always give the same score, and every part of it can be explained.
// Only what they shared counts (Show and Match only alike); an empty field is left out, never held against anyone,
// and a pair needs at least MIN_FIELDS fit fields on both sides to be scored at all.

const P = require('./pairschema');

const THRESHOLD = 80;           // a drop shows only matches at or above this (docs/pair-principles.md "Matching")
const MIN_FIELDS = 4;
// How much each fit field counts. Motivations predict long-term fit most; activity and travel are how weeks are spent;
// care style and MBTI count lightly (docs/pair-principles.md: they barely predict fit).
const WEIGHTS = { motivations: 3, activity: 2, travel: 2, work: 1, qualification: 1, care: 0.5, mbti: 0.5 };
const SPARK_MAX = { words: 6, items: 3, kinds: 1 };     // points: 2 a shared word, 1 a shared list item, 1 for a shared kind

// Squared, so one step apart is a fair fit (0.56) and two steps apart a weak one (0.25): a straight line put nearly
// everyone at 80% (a simulated 400 people, 15 Dec 2026).
const scale = (x, y) => (1 - Math.abs(x - y) / 4) ** 2;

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
  motivations: [p => p.read.motivations, (x, y) => motivations(x, y) ** 2],
  activity: [p => p.read.activity, scale],
  travel: [p => p.read.travel, scale],
  work: [p => p.stated.work, (x, y) => (x.status === y.status ? 1 : 0.3)],
  qualification: [p => p.stated.qualification, (x, y) => scale(P.QUALIFICATIONS.indexOf(x), P.QUALIFICATIONS.indexOf(y))],
  care: [p => p.read.care, (x, y) => (x.some(c => y.includes(c)) ? 1 : 0.3)],
  mbti: [p => p.read.mbti, mbti],
};

/** Why a pair is ruled out, or null. Pets: someone not OK with a partner's pet never meets someone who has one. */
function ruledOut(a, b) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const px = x.stated.pets && x.stated.pets.value, py = y.stated.pets && y.stated.pets.value;
    if (px && py && px.ok === 'no' && py.have !== 'none') return 'pets';
  }
  return null;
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
 * fewer than MIN_FIELDS fit fields are filled on both sides; else { score, fit, spark, fields, used }.
 */
function scorePair(a, b) {
  if (ruledOut(a, b)) return null;
  let sum = 0, weight = 0;
  const fields = {};
  for (const [k, [get, sim]] of Object.entries(RULES)) {
    const ca = get(a), cb = get(b);
    if (!ca || !cb) continue;
    const s = sim(ca.value, cb.value);
    if (s === null) continue;
    const w = WEIGHTS[k] * Math.min(ca.confidence, cb.confidence);
    fields[k] = Math.round(s * 100);
    sum += w * s;
    weight += w;
  }
  const used = Object.keys(fields).length;
  if (used < MIN_FIELDS) return null;
  const fit = Math.round((sum / weight) * 100);
  const sp = spark(a, b);
  return { score: Math.min(100, fit + sp.points), fit, spark: sp, fields, used };
}

const isMatch = r => !!r && r.score >= THRESHOLD;

module.exports = { THRESHOLD, MIN_FIELDS, WEIGHTS, SPARK_MAX, scorePair, isMatch, ruledOut, spark, motivations, mbti };
