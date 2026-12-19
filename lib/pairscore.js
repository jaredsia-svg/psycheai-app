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
const MIN_FIELDS = 3;
// The floor rules out real mismatches, which an average would hide: motivations close to opposite, or a weak fit overall.
const FLOOR = { motivations: 0.5, fit: 70 };
// How much each fit field counts. Motivations predict long-term fit most; care style and MBTI count least (docs/
// pair-principles.md: they barely predict fit). Activity and travel (2 each) went in pair release 36 (18 Dec 2026, Jared:
// "let's remove them as criteria. give the others higher weighting"): the rest each went up, motivations most, and with
// five fields a pair needs three of them on both sides.
const WEIGHTS = { motivations: 4, work: 1.5, qualification: 1.5, care: 1, mbti: 1 };
const SPARK_MAX = { words: 8, items: 3 };     // points: 2 a shared word, 1 a shared list item (Things about me's kinds went with it, 17 Dec 2026)
// How strong each one's interest is (lib/pairschema.js strengthOf, 16 Dec 2026, asked by Jared: "more nuance"): a shared
// word or list item counts by both people's strength, averaged. Two strong is 3 points a word, strong and general 2.5, two
// general 2 as before; a list item is half that. A Things about me tag counts as general. 17 Dec 2026: two kinds only
// (strong, general); a "light" mark kept from before counts as general.
const STRENGTH_WEIGHT = { strong: 1.5, plain: 1 };
// Both strong counts more again (pair release 53, Jared, 19 Dec 2026: "Two muscular and fit people typically would be more
// attracted to each other … Can this overweighting be generalised across all the interests"): every interest both of
// them have as strong (a word, or a list item) adds BOTH_STRONG more, up to BOTH_STRONG_MAX, beyond SPARK_MAX, so two
// people who both live for the same thing rise above two who both merely like it.
const BOTH_STRONG = 2, BOTH_STRONG_MAX = 6;
const weightOf = t => (t && t.strength === 'strong' ? STRENGTH_WEIGHT.strong : STRENGTH_WEIGHT.plain);      // a 'light' mark kept before 17 Dec 2026 is general
// What each wants in a partner, met by the other's top traits (16 Dec 2026, asked by Jared). Since 18 Dec 2026 (Jared:
// "overweight what a person states they want in the other") by the order they picked them: their first wish the other
// shows is 3 points, the second 2, the third 1, each way. Traits both have count too, lighter (Jared: "people gravitate
// to others with same traits and values"): ALIKE_EACH a shared trait, up to ALIKE_MAX. Both add to the score like spark;
// they never rule anyone out and never lift a pair over the floor.
const WANTED_RANK = [3, 2, 1], ALIKE_EACH = 1, ALIKE_MAX = 2;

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
  work: [p => P.statedOf(p, 'work'), (x, y) => (x.status === y.status ? 1 : 0.5)],
  qualification: [p => P.statedOf(p, 'qualification'), (x, y) => scale(P.QUALIFICATIONS.indexOf(x), P.QUALIFICATIONS.indexOf(y))],
  care: [p => p.read.care, (x, y) => (x.some(c => y.includes(c)) ? 1 : 0.5)],
  mbti: [p => p.read.mbti, mbti],
};

/**
 * Why a pair is ruled out, or null. Pets: someone not OK with a partner's pet never meets someone who has one. About you
 * and who you want (lib/pairschema.js, when both have them): each is who the other wants to meet, within the other's ages
 * and in the same city; casual never meets serious; and a dealbreaker they set to Must rules out an answer that clashes
 * with theirs (DEALBREAK). Marriage and kids always do (pair release 45); the others start as Any, so only their own
 * choice rules anyone out.
 */
function ruledOut(a, b) {
  if (a.about && b.about && a.prefs && b.prefs) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.prefs.seeking && !x.prefs.seeking.includes(y.about.gender)) return 'seeking';
      const age = P.ageOf(y.about.born);
      if (x.prefs.ages && age !== null && (age < x.prefs.ages[0] || age > x.prefs.ages[1])) return 'age';
      if (x.prefs.intent === 'casual' && y.prefs.intent === 'serious') return 'intent';
      // Marriage and kids always (pair release 45): a yes never meets a no, whatever was stored before.
      for (const k of P.MUSTS) if ((k === 'family' || x.prefs.must && x.prefs.must[k]) && P.DEALBREAK[k](x.about, y.about)) return k;
      // Their partner's height (16 Dec 2026, asked by Jared); someone with no height given is never ruled out by it.
      const hp = x.prefs.height, hy = y.about.height, hx = x.about.height;
      if (hp && hy && ((hp.rule === 'taller' && hx && !(hy > hx)) || (hp.rule === 'shorter' && hx && !(hy < hx)) ||
        (hp.rule === 'min' && hy < hp.cm) || (hp.rule === 'max' && hy > hp.cm))) return 'height';
    }
    // How far (16 Dec 2026, asked by Jared): with both phones' positions, each one's distance holds; "Anywhere in my
    // city", or a position missing on either side, means the same city by name.
    const pa = a.about.place, pb = b.about.place;
    if (pa && pb) {
      const d = require('./places').km(pa, pb);
      for (const x of [a, b]) if (x.prefs.distance && d > x.prefs.distance) return 'distance';
      if ([a, b].some(x => !x.prefs.distance) && a.about.city.toLowerCase() !== b.about.city.toLowerCase()) return 'city';
    } else if (a.about.city.toLowerCase() !== b.about.city.toLowerCase()) return 'city';
  }
  // "I need my partner to be into …" was a dealbreaker from 16 to 19 Dec 2026; Jared removed it (shared interests already
  // count in the score). A stored mustInto is ignored.
  for (const [x, y] of [[a, b], [b, a]]) {
    const cx = P.statedOf(x, 'pets'), cy = P.statedOf(y, 'pets'), px = cx && cx.value, py = cy && cy.value;
    if (px && py && px.ok === 'no' && py.have !== 'none') return 'pets';
  }
  return null;
}

/** Their interests, each word once. */
function words(p) {
  const all = p.read.interests ? p.read.interests.value : [];
  const byWord = new Map();
  // The same word twice keeps the stronger of the two.
  for (const t of all) { const k = t.word.toLowerCase(), had = byWord.get(k); if (!had || weightOf(t) > weightOf(had)) byWord.set(k, t); }
  return [...byWord.values()];
}

function spark(a, b) {
  const wa = words(a), wb = words(b);
  const pairs = wa.map(t => [t, wb.find(u => u.word.toLowerCase() === t.word.toLowerCase())]).filter(x => x[1]);
  const both = (x, y) => (weightOf(x) + weightOf(y)) / 2;
  // Strongest shared first, so a card's "You both like" leads with what both love.
  pairs.sort((x, y) => both(y[0], y[1]) - both(x[0], x[1]));
  const sameWords = pairs.map(x => x[0].word);
  const strong = pairs.filter(x => x[0].strength === 'strong' && x[1].strength === 'strong').map(x => x[0].word);
  const inWords = new Set(sameWords.map(w => w.toLowerCase()));
  // A list item, at the strength of the strongest word each has under it.
  const itemsOf = ws => { const m = new Map(); for (const t of ws) if (t.item && !inWords.has(t.word.toLowerCase()) && (!m.has(t.item) || weightOf(t) > weightOf(m.get(t.item)))) m.set(t.item, t); return m; };
  const ia = itemsOf(wa), ib = itemsOf(wb);
  const sameItems = [...ia.keys()].filter(i => ib.has(i));
  const wordPts = pairs.reduce((n, [x, y]) => n + 2 * both(x, y), 0), itemPts = sameItems.reduce((n, i) => n + both(ia.get(i), ib.get(i)), 0);
  const strongItems = sameItems.filter(i => ia.get(i).strength === 'strong' && ib.get(i).strength === 'strong');
  const deep = Math.min(BOTH_STRONG_MAX, BOTH_STRONG * (strong.length + strongItems.length));
  const points = Math.round(Math.min(SPARK_MAX.words, wordPts) + Math.min(SPARK_MAX.items, itemPts) + deep);
  return { points, words: sameWords, strong, items: sameItems, deep };
}

/** Each one's partner values that the other's traits show: { points, a: [...], b: [...] } (a: what a wants and b has). */
function wanted(a, b) {
  const pts = (x, y) => {
    const want = P.traitWords(x.prefs && x.prefs.partnerValues), has = traitsOf(y);
    return want.reduce((n, v, i) => n + (has.includes(v) ? WANTED_RANK[i] || 0 : 0), 0);
  };
  const hits = (x, y) => P.traitWords(x.prefs && x.prefs.partnerValues).filter(v => traitsOf(y).includes(v));
  return { points: pts(a, b) + pts(b, a), a: hits(a, b), b: hits(b, a) };
}
const traitsOf = p => P.traitWords(p.read && p.read.traits && p.read.traits.value);

/** Traits both have: { points, shared }. */
function alike(a, b) {
  const shared = traitsOf(a).filter(t => traitsOf(b).includes(t));
  return { points: Math.min(ALIKE_MAX, ALIKE_EACH * shared.length), shared };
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
    if (k === 'motivations' && s < FLOOR.motivations) below.push(k);
    sum += w * s;
    weight += w;
  }
  const used = Object.keys(fields).length;
  if (used < MIN_FIELDS) return null;
  const fit = Math.round((sum / weight) * 100);
  if (fit < FLOOR.fit) below.push('fit');
  const sp = spark(a, b), wd = wanted(a, b), al = alike(a, b);
  // raw: before the cap, for ordering (pair release 53: close pairs reached 100 and shared strong interests stopped counting).
  const raw = fit + sp.points + wd.points + al.points;
  return { score: Math.min(100, raw), raw, fit, spark: sp, wanted: wd, alike: al, fields, used, below };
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

module.exports = { PER_WEEK, FLOOR, MIN_FIELDS, WEIGHTS, SPARK_MAX, STRENGTH_WEIGHT, BOTH_STRONG, BOTH_STRONG_MAX, WANTED_RANK, ALIKE_EACH, ALIKE_MAX, wanted, alike, scorePair, isMatch, drop, ruledOut, spark, motivations, mbti };
