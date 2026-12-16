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

const store = require('./store');
const P = require('./pairschema');
const S = require('./pairscore');
const notemap = require('./notemap');
const Q = require('./pairquestions');
const { weekKey } = require('./weekly');

const POOL = { broad: 10, specific: 25, rare: 60 };
const BONUS = { broad: 4, specific: 8, rare: 15 };
const ANSWER_MARK = { yes: 1, maybe: 0.5, no: -1 };

const ACT = ['', 'rarely active', 'active now and then', 'fairly active', 'active', 'very active'];
const TRV = ['', 'rarely travels', 'about a trip a year', 'about 2 trips a year', '3 or 4 trips a year', '5 or more trips a year'];
const FAMILY = { both: 'wants marriage and kids', marriage: 'wants marriage, not kids', open: 'open on marriage and kids', neither: 'wants neither marriage nor kids' };

/** What the matchmaker may read about someone: their shared fields in words, never who they are. */
function summary(p) {
  const r = p.read || {}, a = p.about || {}, out = {};
  const age = P.ageOf(a.born);
  if (age) out.age = age;
  for (const k of ['height', 'religion', 'drinking', 'smoking', 'languages', 'qualification']) if (a[k] !== undefined) out[k] = a[k];
  if (a.marital) out.marital = a.marital.replace('_', ' ');
  if (a.family) out.family = FAMILY[a.family] + (a.hasKids ? ', has kids' : '');
  const work = P.statedOf(p, 'work'), pets = P.statedOf(p, 'pets');
  if (work) out.work = work.value.status === 'studying' ? 'student' : work.value.kind || 'working';
  if (work && a.does === 'other' && a.doesOther) out.work = a.doesOther;
  if (pets) out.pets = pets.value.have === 'none' ? 'no pet' : 'has a pet';
  if (r.motivations) out.values = r.motivations.value.slice(0, 5);
  if (r.mbti) out.personality = P.mbtiShown(r.mbti.value);
  if (r.activity) out.activity = ACT[r.activity.value];
  if (r.travel) out.travel = TRV[r.travel.value];
  if (r.care) out.care = r.care.value;
  if (r.traits) out.traits = r.traits.value;
  const words = [...(r.interests ? r.interests.value : []), ...(p.facts || []).flatMap(f => f.tags || [])].map(t => t.word);
  if (words.length) out.interests = [...new Set(words)];
  const kinds = [...new Set((p.facts || []).map(f => f.kind).filter(k => k !== 'faith'))];
  if (kinds.length) out.things = kinds;
  if (p.prefs && p.prefs.intent) out.looking = p.prefs.intent;
  return out;
}

/**
 * One person's drop. me: their profile; candidates: [{ id, profile, answers }]; wishes from their note. Returns
 * { picks: [{ id, score, moved }], asks: [{ key, ids }] }: who to show, and who to ask which question.
 */
async function dropFor(me, candidates, { wishes = [], judge = notemap.judge, n = S.PER_WEEK } = {}) {
  const base = candidates.map(c => ({ ...c, result: S.scorePair(me, c.profile) })).filter(c => S.isMatch(c.result))
    .sort((x, y) => y.result.score - x.result.score || y.result.fit - x.result.fit || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const active = (wishes || []).filter(w => (w.kind === 'profile' || (w.kind === 'ask' && w.question)) && w.niche in POOL);
  if (!active.length) return { picks: base.slice(0, n).map(c => ({ id: c.id, score: c.result.score, moved: 0 })), asks: [] };
  const pool = base.slice(0, Math.max(...active.map(w => POOL[w.niche])));
  const looks = active.filter(w => w.kind === 'profile');
  const people = pool.map((c, i) => ['p' + (i + 1), summary(c.profile)]);
  let marks = {};
  if (looks.length) {
    try { marks = (await judge(looks, people)) || {}; } catch (e) { marks = {}; }
  }
  const moved = pool.map((c, i) => {
    let m = 0;
    looks.forEach((w, j) => { m += ((marks['p' + (i + 1)] || [])[j] || 0) * BONUS[w.niche]; });
    for (const w of active) if (w.kind === 'ask') m += (ANSWER_MARK[(c.answers || {})[w.question]] || 0) * BONUS[w.niche];
    return { c, m };
  });
  moved.sort((x, y) => (y.c.result.score + y.m) - (x.c.result.score + x.m) || y.c.result.score - x.c.result.score || (x.c.id < y.c.id ? -1 : 1));
  const asks = active.filter(w => w.kind === 'ask').map(w => ({ key: w.question, ids: pool.filter(c => !(c.answers || {})[w.question]).map(c => c.id) }));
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
  const read = await noteRead(user, now);
  return (read && read.wishes) || [];
}

/**
 * One person's drop for this week from their pool (lib/pairmatches.js poolFor: shared, not blocked, their own samples
 * only), leaving out anyone already shown to them in an earlier week. Saves it, queues the matchmaker's questions and
 * an email nudge when there's someone to see.
 */
async function dropOne(user, all, now = Date.now(), { fresh = false } = {}) {
  const M = require('./pairmatches'), notify = require('./notify');
  const week = weekKey(now), pw = pairOf(user);
  const thisWeek = pw.drop && pw.drop.week === week ? pw.drop.ids : [];
  const seen = new Set((pw.seen || []).filter(id => !(fresh && thisWeek.includes(id))));
  const pool = M.poolFor(user, all).filter(u => !seen.has(u.id))
    .map(u => ({ id: u.id, profile: pairOf(u).profile, answers: (pairOf(u).ask || {}).answers || {} }));
  const wishes = await wishesFor(user, now);
  const r = await dropFor(pw.profile, pool, { wishes });
  const ids = r.picks.map(p => p.id);
  setPair(user, { drop: { week, ids }, seen: [...new Set([...seen, ...ids])].slice(-1000), ...(fresh ? { picks: { week, ids: [] }, passed: { week, ids: [] } } : {}) });
  for (const { key, ids: who } of r.asks) for (const id of who) {
    const t = store.getUser(id);
    if (t && !(t.pairWeb || {}).sample) setPair(t, { ask: Q.enqueue(pairOf(t), key) });
  }
  if (ids.length && !fresh) notify.note(user.id, 'pairDrop', {}, now);
  return ids;
}

/** Everyone's drop for this week, once a week (server.js checks each hour). Samples never get one. */
async function runWeek(now = Date.now()) {
  const week = weekKey(now);
  const all = store.allUsers();
  const shared = all.filter(u => pairOf(u).profile && pairOf(u).sharedAt && !pairOf(u).sample);
  let made = 0;
  for (const u of shared) {
    const cur = store.getUser(u.id);
    if (!cur || (pairOf(cur).drop || {}).week === week) continue;
    await dropOne(cur, all, now);
    made++;
  }
  return { week, made };
}

module.exports = { dropFor, dropOne, runWeek, wishesFor, noteRead, summary, POOL, BONUS };
