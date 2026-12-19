// Psyche Pair: the weekly drop with the matchmaker (16 Dec 2026, asked by Jared: "let's do this using gemini. it should be
// applied to not just the candidate's profiles but a wider range depending on how niche and specific this requirement
// is").
//
// 1. Rules first (lib/pairscore.js): dealbreakers rule people out, the score orders the rest, and only pairs above the
//    floor can be shown. The matchmaker never changes who is eligible.
// 2. Their wishes: the partner values they picked (broad), and their note, read once a change (lib/notemap.js readNote):
//    each note wish is either something a profile can show or a question no profile answers, and how niche it is.
// 3. The pool widens with the most niche wish: the best POOL[niche] by score, so a rare wish can reach someone a broad one
//    never would.
// 4. Profile wishes: Gemini marks each person in the pool from a summary of what they shared (no name, photo, birthday,
//    fact text or line; never anything set to Don't use). Question wishes: their own answer, no model at all.
// 5. Each mark moves them by BONUS[niche] points, up or down; the best PER_WEEK by score plus marks are the drop. The
//    score shown to anyone stays the rules' score.
// 6. Whoever in the pool hasn't answered a question wish gets that question on their matches page (lib/pairquestions.js),
//    never told who wrote the note, so next week knows more.
// 7. The match of the week (18 Dec 2026, asked by Jared): from everyone's lists, pairs who are each in the other's top
//    PER_WEEK and score MOTW_MIN or more both ways are introduced to each other, best pairs first; someone who answered
//    their last introduction (said hi, replied or Not for me) gets RESPONSIVE_BONUS, so they are paired first. Gemini
//    writes why the two of them and three openers each from what each shows (lib/notemap.js introduce); code writes
//    them when it can't. No pair that fits that well means no match that week, and an introduction that ends means
//    none until the next (Jared, 18 Dec 2026: "if so, then don't match anyone"; "No second chance"). Samples are
//    introduced only on a tester's own run (dropOne fresh), never in the weekly run, so a sample never takes a real
//    person's place.

const store = require('./store');
const P = require('./pairschema');
const S = require('./pairscore');
const notemap = require('./notemap');
const Q = require('./pairquestions');

const POOL = { broad: 10, specific: 25, rare: 60 };
const MOTW_MIN = 80, RESPONSIVE_BONUS = 5, LIST_N = 6;
const BONUS = { broad: 4, specific: 8, rare: 15 };
const ANSWER_MARK = { yes: 1, maybe: 0.5, no: -1 }, ANSWER_FLIP = { yes: -1, maybe: 0.5, no: 1 };
const OK_ANSWER = a => a === 'yes' || a === 'maybe' || a === 'no';

const MARRIAGE = { yes: 'wants to marry', open: 'open to marriage', no: 'does not want to marry' };
const POLITICS = { left: 'left-leaning', centre: 'centrist', right: 'right-leaning', none: 'not political' };
const KIDS = { yes: 'wants kids', open: 'open to kids', no: 'does not want kids' };

/** What the matchmaker may read about someone: their shared fields in words, never who they are. */
function summary(p) {
  const r = p.read || {}, a = P.aboutOf(p).about, out = {};
  const age = P.ageOf(a.born);
  if (age) out.age = age;
  for (const k of ['height', 'religion', 'drinking', 'smoking', 'languages', 'qualification']) if (a[k] !== undefined) out[k] = a[k];
  if (a.marital) out.marital = a.marital.replace('_', ' ');
  // Their political views, only as they answered it themselves (pair release 51): so a Must-have line on politics can be
  // checked from the summary; Rather not say is left out.
  if (a.politics && a.politics !== 'private') out.politics = POLITICS[a.politics];
  if (a.marriage) out.marriage = MARRIAGE[a.marriage];
  if (a.kids) out.kids = KIDS[a.kids] + (a.hasKids ? ', has kids' : '');
  const work = P.statedOf(p, 'work'), pets = P.statedOf(p, 'pets');
  if (work) out.work = work.value.status === 'studying' ? 'student' : work.value.kind || 'working';
  if (work && a.does === 'other' && a.doesOther) out.work = a.doesOther;
  if (pets) out.pets = pets.value.have === 'none' ? 'no pet' : 'has a pet';
  if (r.motivations) out.values = r.motivations.value.slice(0, 5);
  if (r.mbti) out.personality = P.mbtiShown(r.mbti.value);
  if (r.care) out.care = r.care.value;
  if (r.traits) out.traits = r.traits.value;
  const words = (r.interests ? r.interests.value : []).map(t => t.word);
  if (words.length) out.interests = [...new Set(words)];
  if (p.prefs && p.prefs.intent) out.looking = p.prefs.intent;
  return out;
}

/**
 * One person's drop. me: their profile; candidates: [{ id, profile, answers }]; wishes from their note. Returns
 * { picks: [{ id, score, moved }], asks: [{ key, ids }] }: who to show, and who to ask which question.
 */
// Use photos for my matches (pair release 52): how alike two people's faces are moves a candidate up, among the LOOK_POOL
// best who already pass every rule, only when both left it on. Since pair release 53 (Jared: "If physical attraction is
// not the top 3 valued, but the "use photo for matches" is selected, it should still continue some scoring. If physical
// attraction is top 3, it should have even higher weighting"): at most LOOK.on points, or LOOK.valued for someone with
// physical attraction among what they value most. SFace's cosine between two different people runs from about LOOK_LOW
// to LOOK_HIGH; below that it adds nothing.
const LOOK_POOL = 30, LOOK = { on: 2, valued: 6 }, LOOK_BONUS = LOOK.valued, LOOK_LOW = 0.1, LOOK_HIGH = 0.35;      // 53: tried on real photos, different people ran 0.2 to 0.35
const lookMark = (c, most = LOOK_BONUS) => Math.max(0, Math.min(1, (c - LOOK_LOW) / (LOOK_HIGH - LOOK_LOW))) * most;

// Photo appeal (pair release 54, Jared: "If user chooses physical attraction as top 3, then use it"): for someone with
// physical attraction among the three things they value most, each candidate who left Use photos for my matches on moves up
// by up to APPEAL.most points, from LAION's score of their two photos (lib/facematch.js appeal). Photos of people score
// about APPEAL.low to APPEAL.high; below that adds nothing. Never shown, never leaves anyone out.
const APPEAL = { most: 6, low: 5, high: 7.5 };      // 54: tried on real photos, most people photos ran 5.5 to 7.3
const appealMark = s => (Number.isFinite(s) ? Math.max(0, Math.min(1, (s - APPEAL.low) / (APPEAL.high - APPEAL.low))) * APPEAL.most : 0);

const rawOf = c => (c.result.raw != null ? c.result.raw : c.result.score);

async function dropFor(me, candidates, { wishes = [], judge = notemap.judge, n = S.PER_WEEK, alike = null } = {}) {
  const base = candidates.map(c => ({ ...c, result: S.scorePair(me, c.profile) })).filter(c => S.isMatch(c.result))
    .sort((x, y) => rawOf(y) - rawOf(x) || y.result.fit - x.result.fit || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const active = (wishes || []).filter(w => (w.kind === 'profile' || (w.kind === 'ask' && w.question)) && w.niche in POOL);
  // alike: { id: points }, or a function given the LOOK_POOL best ids that answers with one (listFor's alikeFor).
  if (typeof alike === 'function') alike = await alike(base.slice(0, LOOK_POOL).map(c => c.id));
  const looking = alike && Object.keys(alike).length > 0;
  if (!active.length && !looking) return { picks: base.slice(0, n).map(c => ({ id: c.id, score: c.result.score, moved: 0 })), asks: [] };
  const pool = base.slice(0, Math.max(looking ? LOOK_POOL : 0, ...active.map(w => POOL[w.niche])));
  const looks = active.filter(w => w.kind === 'profile');
  const people = pool.map((c, i) => ['p' + (i + 1), summary(c.profile)]);
  let marks = {};
  if (looks.length) {
    try { marks = (await judge(looks, people)) || {}; } catch (e) { marks = {}; }
  }
  // A must-have (pair release 42): someone whose summary clearly shows the opposite, or whose answer to its question doesn't fit it, is
  // left out; anyone else stays, and one who clearly has it moves up twice as far. A wish to prefer only moves people.
  const moved = pool.map((c, i) => {
    let m = 0, out = false;
    looks.forEach((w, j) => { const k = (marks['p' + (i + 1)] || [])[j] || 0; if (w.must && k < 0) out = true; m += k * BONUS[w.niche] * (w.must ? 2 : 1); });
    // A question's answer counts by which one fits the line (pair release 46): "Do you go to church every week?" with
    // yes, for a line wanting a partner who doesn't go regularly, is the answer that doesn't fit.
    for (const w of active) if (w.kind === 'ask') {
      const a = (c.answers || {})[w.question], flip = w.fits === 'no';
      if (w.must && a === (flip ? 'yes' : 'no')) out = true;
      m += ((flip ? ANSWER_FLIP : ANSWER_MARK)[a] || 0) * BONUS[w.niche] * (w.must ? 2 : 1);
    }
    // Not answered (or Skip) on a Must-have line's question: only after everyone who answered and fits
    // (pair release 48), never left out for it.
    const open = active.filter(w => w.kind === 'ask' && w.must && !OK_ANSWER((c.answers || {})[w.question])).length;
    if (looking && alike[c.id] !== undefined) m += alike[c.id];
    return { c, m, out, open };
  }).filter(x => !x.out);
  moved.sort((x, y) => x.open - y.open || (rawOf(y.c) + y.m) - (rawOf(x.c) + x.m) || rawOf(y.c) - rawOf(x.c) || (x.c.id < y.c.id ? -1 : 1));
  const asks = active.filter(w => w.kind === 'ask').map(w => ({ key: w.question, ids: pool.filter(c => !(c.answers || {})[w.question]).map(c => c.id) }));
  if (!n) return { picks: [], asks };
  return { picks: moved.slice(0, n).map(x => ({ id: x.c.id, score: x.c.result.score, moved: x.m })), asks };
}

const pairOf = u => (u && u.pairWeb) || {};
const setPair = (u, patch) => store.updateUser(u.id, { pairWeb: { ...pairOf(store.getUser(u.id) || u), ...patch } });

/**
 * Their note read by Gemini (lib/notemap.js readNote), kept against its hash: read again only when the note changed, so
 * the settings suggestions and the drop share one read. null when there's no note, it's off, or the read failed.
 */
async function noteRead(user, now = Date.now()) {
  const pw = pairOf(user), lines = (pw.prefs || {}).note || [];
  if (!lines.length) return null;
  const h = notemap.hashOf(lines);
  if (pw.noteRead && pw.noteRead.hash === h) return pw.noteRead;
  if (!notemap.enabled()) return null;
  const read = await notemap.readNote(lines, now);
  if (read) setPair(user, { noteRead: read });
  return read;
}

/**
 * The matchmaker's wishes: their note's. What they value most in a partner is scored by code against each person's top
 * traits (lib/pairscore.js wanted, 16 Dec 2026), so it costs no call; physical attraction is left to behaviour.
 */
async function wishesFor(user, now = Date.now()) {
  const read = await noteRead(user, now), must = new Set((pairOf(user).prefs || {}).noteMust || []);
  return ((read && read.wishes) || []).map(w => (must.has(w.line - 1) ? { ...w, must: true } : w));
}

/**
 * The points their face photos give each candidate (pair release 52, 53): only when both left Use photos for my matches
 * on, with current face crops each; more for someone who values physical attraction. In memory only; {} when it can't run.
 */
async function alikeFor(user, ids, run) {
  const prefs = pairOf(user).prefs || {};
  if (prefs.usePhotos === false) return {};
  const valued = (prefs.partnerValues || []).includes('physical attraction'), most = valued ? LOOK.valued : LOOK.on;
  const photos = require('./photos'), fm = require('./facematch');
  const out = {};
  try {
    const mine = await photos.getFace(store.getUser(user.id));
    const theirs = {}, others = [];
    for (const id of ids.slice(0, LOOK_POOL)) {
      const u = store.getUser(id);
      if (!u || (pairOf(u).prefs || {}).usePhotos === false) continue;
      others.push(u);
      const f = mine && await photos.getFace(u);
      if (f) theirs[id] = f;
    }
    if (mine) {
      const cos = await fm.alike(mine, theirs, run || alikeFor.run);
      for (const [id, c] of Object.entries(cos)) out[id] = lookMark(c, most);
    }
    // Photo appeal (pair release 54): only for someone who values physical attraction, from the number kept at upload.
    if (valued) for (const u of others) {
      const a = await photos.getAppeal(u);
      if (a != null) out[u.id] = (out[u.id] || 0) + appealMark(a);
    }
  } catch (e) { console.error('[pairdrop] alike', e.message); }
  return out;
}

/** One person's ranked list for this week: everyone in their pool not shown before, with the matchmaker's marks. */
async function listFor(user, all, now = Date.now(), { fresh = false } = {}) {
  const M = require('./pairmatches');
  const week = M.pairWeek(now), pw = pairOf(user);
  const thisWeek = pw.drop && pw.drop.week === week ? pw.drop.ids : [];
  const seen = new Set((pw.seen || []).filter(id => !(fresh && thisWeek.includes(id))));
  const pool = M.poolFor(user, all).filter(u => !seen.has(u.id))
    .map(u => ({ id: u.id, profile: pairOf(u).profile, answers: (pairOf(u).ask || {}).answers || {} }));
  const wishes = await wishesFor(user, now);
  const r = await dropFor(pw.profile, pool, { wishes, n: LIST_N, alike: ids => alikeFor(user, ids) });
  queueAsks(r.asks, now);
  return { picks: r.picks, seen };
}

/** Questions into the queues of the people they're for; a nudge in the next email when one is new to them. */
function queueAsks(asks, now = Date.now()) {
  for (const { key, ids: who } of asks) for (const id of who) {
    const t = store.getUser(id);
    if (!t || (t.pairWeb || {}).sample) continue;
    const before = (pairOf(t).ask || {}).queue || [], ask = Q.enqueue(pairOf(t), key);
    if (ask.queue.length === before.length) continue;
    setPair(t, { ask });
    require('./notify').note(t.id, 'pairQuestions', {}, now);
  }
}

/**
 * Questions as early as they can be (pair release 48, Jared: "Can we make the questions appear in Your match page not on
 * sunday but so early as possible? So that there is time to respond to them"): every hour, each live note's questions go
 * to everyone in that person's pool not yet introduced, so Sunday's pairing has their answers. No mark is asked of Gemini.
 */
async function askEarly(all, now = Date.now()) {
  const M = require('./pairmatches');
  for (const u of all) {
    const pw = pairOf(u);
    if (!pw.profile || !pw.sharedAt || pw.paused || pw.sample) continue;
    const wishes = (await wishesFor(u, now)).filter(w => w.kind === 'ask' && w.question);
    if (!wishes.length) continue;
    const seen = new Set(pw.seen || []);
    const pool = M.poolFor(u, all).filter(x => !seen.has(x.id)).map(x => ({ id: x.id, profile: pairOf(x).profile, answers: (pairOf(x).ask || {}).answers || {} }));
    queueAsks((await dropFor(pw.profile, pool, { wishes, judge: async () => ({}), n: 0 })).asks, now);
  }
}

/** A Must-have line whose question their match of the week hasn't answered: its line numbers, for them alone. */
async function uncheckedFor(user, other, now) {
  const answers = (pairOf(other).ask || {}).answers || {};
  return (await wishesFor(user, now)).filter(w => w.must && w.kind === 'ask' && w.question && !OK_ANSWER(answers[w.question])).map(w => w.line);
}

/** Answered their last match of the week: said hi, replied or Not for me (lib/pairmatches.js hello, pass). */
function responsive(user) {
  const d = pairOf(user).drop;
  return !d || !d.motw || pairOf(user).responded === d.week;
}

/** What someone shows, for the matchmaker writing an introduction: no name, photo, birthday, city or anything Private. */
function shownOf(p) {
  const v = P.visible(p), { about: a, aboutShare: ash } = P.aboutOf(p), out = {};
  for (const k of ['character', 'patterns', 'interests', 'motivations', 'motivationLines', 'loveLanguages', 'mbti', 'work', 'qualification', 'pets']) if (v[k] !== undefined) out[k] = v[k];
  if (out.motivations) out.motivations = out.motivations.map(m => P.MOTIVATION_LABELS[m] || m);
  if (out.interests) out.interests = out.interests.map(t => (t.detail ? { word: t.word, heading: t.heading, detail: t.detail } : t.word));
  for (const k of ['languages', 'drinking', 'smoking', 'marriage', 'kids']) if (a[k] !== undefined && (ash || {})[k] === 'show') out[k] = a[k];
  if (p.prefs && p.prefs.intent) out.looking = p.prefs.intent;
  return out;
}

/** Why the two of them and openers, written by code: from what both show and what each shows. */
function introByCode(pa, pb) {
  const va = P.visible(pa), vb = P.visible(pb);
  const words = v => (v.interests || []).map(t => t.word);
  const both = words(va).filter(w => words(vb).some(x => x.toLowerCase() === w.toLowerCase()));
  const top = (va.motivations || []).filter(m => (vb.motivations || []).includes(m)).map(m => P.MOTIVATION_LABELS[m] || m);
  const why = both.length && top.length ? `You both love ${both[0]} and rank ${top[0]} in your top 3.` : both.length > 1 ? `You both love ${both[0]} and ${both[1]}.`
    : both.length ? `You both love ${both[0]}.` : top.length ? `You both rank ${top[0]} in your top 3.` : 'You fit on what matters most to each of you.';
  const openersFor = (mine, theirs) => {
    const out = [], shared = words(mine).filter(w => words(theirs).some(x => x.toLowerCase() === w.toLowerCase()));
    if (shared[0]) out.push(`We both love ${shared[0]}. What got you into it?`);
    const lined = (theirs.interests || []).filter(t => t.detail && !shared.includes(t.word));
    for (const t of lined.slice(0, 2)) out.push(`I saw ${t.word} on your profile. What do you love most about it?`);
    if (theirs.character && out.length < 3) out.push(`Your profile says you're most like ${theirs.character.name}. Would your friends agree?`);
    for (const w of words(theirs)) { if (out.length >= 3) break; if (!shared.includes(w) && !lined.some(t => t.word === w)) out.push(`What's the best thing about ${w} for you?`); }
    for (const t of ['What does a good weekend look like for you?', 'What are you most looking forward to this year?', 'What have you got into lately?']) if (out.length < 3) out.push(t);
    return out.slice(0, 3);
  };
  return { why, a: openersFor(va, vb), b: openersFor(vb, va) };
}

/** Why the two of them and three openers each: Gemini's, checked, or code's. */
async function introduce(pa, pb) {
  return (await notemap.introduce(shownOf(pa), shownOf(pb)).catch(() => null)) || introByCode(pa, pb);
}

/**
 * Who is introduced to whom: lists { id: [{ id, score, moved }] } in, [[a, b], …] out. A pair needs each in the other's
 * top PER_WEEK and MOTW_MIN both ways; best pairs first, with RESPONSIVE_BONUS each for someone who answered last time.
 * A sample (a tester's run only) needs only to be in their top PER_WEEK at MOTW_MIN and to be free.
 */
function pairUp(lists, users) {
  const samples = require('./pairsamples');
  const top = id => (lists[id] || []).slice(0, S.PER_WEEK), edges = [];
  for (const id of Object.keys(lists)) for (const p of top(id)) {
    if (p.score < MOTW_MIN) continue;
    const other = users[p.id] || store.getUser(p.id);
    if (!other) continue;
    const back = samples.isSample(other) ? { score: p.score, moved: 0 } : top(p.id).find(q => q.id === id);
    if (!back || back.score < MOTW_MIN || (!samples.isSample(other) && id > p.id)) continue;
    const bonus = RESPONSIVE_BONUS * ((responsive(users[id] || store.getUser(id)) ? 1 : 0) + (responsive(other) ? 1 : 0));
    edges.push({ a: id, b: p.id, w: p.score + p.moved + back.score + back.moved + bonus });
  }
  edges.sort((x, y) => y.w - x.w || (x.a + x.b < y.a + y.b ? -1 : 1));
  const taken = new Set(), pairs = [];
  for (const e of edges) if (!taken.has(e.a) && !taken.has(e.b)) { taken.add(e.a); taken.add(e.b); pairs.push([e.a, e.b]); }
  return pairs;
}

/**
 * Save one person's week: their match of the week (with why and openers), or nobody. Keeps who last week's match was
 * (`past`) for one tap on how it went.
 */
function saveWeek(user, week, seen, now, { motw = null, intro = null, fresh = false } = {}) {
  const pw = pairOf(store.getUser(user.id) || user);
  const ids = motw ? [motw] : [];
  const past = pw.drop && pw.drop.week !== week && pw.drop.motw ? { week: pw.drop.week, id: pw.drop.motw } : pw.past;
  const drop = { week, ids, at: now, ...(motw ? { motw, why: intro.why, openers: intro.openers } : {}), ...(motw && intro.unchecked && intro.unchecked.length ? { unchecked: intro.unchecked } : {}) };
  // Why the two of them stays on their profile after the week turns (pair release 47, Jared: "keep it on the profile"),
  // for the last 20 introductions.
  const whys = motw && intro.why ? Object.fromEntries([...Object.entries(pw.whys || {}).filter(([id]) => id !== motw), [motw, intro.why]].slice(-20)) : pw.whys;
  setPair(user, { drop, seen: [...new Set([...seen, ...ids])].slice(-1000), ...(past ? { past } : {}), ...(whys ? { whys } : {}),
    ...(fresh ? { picks: { week, ids: [] }, passed: { week, ids: [] } } : {}) });
  return ids;
}

/**
 * One person's drop for this week (a tester's run again, from the matches page): their samples may be introduced; a match
 * of the week with a real person already this week is kept, so nobody else's introduction changes.
 */
async function dropOne(user, all, now = Date.now(), { fresh = false } = {}) {
  const M = require('./pairmatches'), notify = require('./notify');
  const week = M.pairWeek(now), pw = pairOf(user);
  const { picks, seen } = await listFor(user, all, now, { fresh });
  const keep = pw.drop && pw.drop.week === week && pw.drop.motw && !(pairOf(store.getUser(pw.drop.motw)) || {}).sample ? pw.drop.motw : null;
  let motw = keep, intro = keep ? { why: pw.drop.why, openers: pw.drop.openers } : null;
  if (!keep) {
    // A sample that said Not for me this week isn't introduced again on the same run.
    const free = p => { const sp = pairOf(store.getUser(p.id)) || {}; return sp.sample && !(sp.passed && sp.passed.week === week && sp.passed.ids.includes(user.id)); };
    const pair = pairUp({ [user.id]: picks.filter(free) }, { [user.id]: user })[0];
    if (pair) { motw = pair[1]; const t = await introduce(pw.profile, pairOf(store.getUser(motw)).profile); intro = { why: t.why, openers: t.a }; }
  }
  const ids = saveWeek(user, week, seen, now, { motw, intro, fresh });
  if (motw && !fresh) notify.note(user.id, 'pairMotw', {}, now);
  return ids;
}

/** Everyone's week, once a week (server.js checks each hour), then the day-2 reminders. Samples never get one. */
async function runWeek(now = Date.now()) {
  const M = require('./pairmatches'), notify = require('./notify');
  const week = M.pairWeek(now);
  const all = store.allUsers();
  // The one version Undo needs is dropped after two weeks even if they never come back (pair release 39).
  const app = require('./pairapp');
  for (const u of all) if (pairOf(u).undo || pairOf(u).lastChange || (pairOf(u).sharedAt && (pairOf(u).reads || []).length)) app.expireUndo(u, now);
  await askEarly(all, now);
  const due = all.filter(u => pairOf(u).profile && pairOf(u).sharedAt && !pairOf(u).paused && !pairOf(u).sample && require('./pairmatches').pictured(u) && (pairOf(u).drop || {}).week !== week);
  const lists = {}, seens = {}, users = {};
  for (const u of due) {
    const cur = store.getUser(u.id);
    const r = await listFor(cur, all, now);
    // Only people due this week can be introduced to each other here.
    lists[u.id] = r.picks.filter(p => due.some(d => d.id === p.id));
    seens[u.id] = { picks: r.picks, seen: r.seen };
    users[u.id] = cur;
  }
  const partner = {}, intros = {};
  for (const [a, b] of pairUp(lists, users)) {
    const t = await introduce(pairOf(users[a]).profile, pairOf(users[b]).profile);
    partner[a] = b; partner[b] = a;
    intros[a] = { why: t.why, openers: t.a, unchecked: await uncheckedFor(users[a], users[b], now) };
    intros[b] = { why: t.why, openers: t.b, unchecked: await uncheckedFor(users[b], users[a], now) };
  }
  let made = 0;
  for (const u of due) {
    saveWeek(users[u.id], week, seens[u.id].seen, now, { motw: partner[u.id] || null, intro: intros[u.id] });
    if (partner[u.id]) notify.note(u.id, 'pairMotw', {}, now);
    made++;
  }
  const reminded = M.remind(now);
  return { week, made, introduced: Object.keys(partner).length / 2, reminded };
}

module.exports = { askEarly, uncheckedFor, queueAsks, MOTW_MIN, RESPONSIVE_BONUS, pairUp, introduce, introByCode, shownOf, responsive, dropFor, dropOne, runWeek, wishesFor, noteRead, summary, POOL, BONUS, alikeFor, lookMark, LOOK_POOL, LOOK_BONUS, LOOK, APPEAL, appealMark };
