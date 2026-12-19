// Psyche Pair's matches page (PLAN.md build step 5, 16 Dec 2026, asked by Jared: "proceed… for matches pages").
//
// Each week lib/pairdrop.js runWeek gives each person a few matches (the drop). On the matches page at /pair they see
// each one as a card: photos, first name, age, city, what they're looking for, and only what that person set to
// Visible, with the interests they share. They pick up to PICKS_PER_WEEK a week, or pass. A pick shows that person's
// Things about me. When two people have picked each other it's mutual. No Instagram handle or other contact is asked
// for or shown (16 Dec 2026, Jared: "too personal and should only be given at their own choice / accord later"). Nobody is told who picked them: a pick only adds the picker to the other's
// drop for the week if they weren't in it, so the other can pick back. Every card has Report and Block; blocking
// removes them from each other's drops, picks and mutuals for good.
//
// What a card carries is built here, never in the page: never a Private or Don't use field, never the note, never
// what they want in a partner, never their position, never the read's confidence or source.

const pairchat = require('./pairchat');
const store = require('./store');
const P = require('./pairschema');
const S = require('./pairscore');
const photos = require('./photos');
const samples = require('./pairsamples');
const notify = require('./notify');
/** ISO week, e.g. '2026-W44'. Drops turn over on Monday 00:00 UTC (from the old lib/weekly.js, pair release 61). */
function weekKey(now = Date.now()) {
  const d = new Date(now);
  const day = (d.getUTCDay() + 6) % 7;
  const thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((thursday - yearStart) / 86400000 - 3 + ((yearStart.getUTCDay() + 6) % 7)) / 7);
  return thursday.getUTCFullYear() + '-W' + String(week).padStart(2, '0');
}

// One pick a week (19 Dec 2026, asked by Jared: "once he selected the one match, the rest will disappear and he can chat").
const PICKS_PER_WEEK = 1;
// The match of the week (18 Dec 2026, asked by Jared: "build the match of the week release"). Each person gets one
// introduction, paired both ways (lib/pairdrop.js runWeek), shown to both at the same time. Either may say hi with one
// opening line; the other's reply opens the chat. INTRO_DAYS to start it, a reminder at REMIND_DAYS; when it ends
// (no reply, Not for me, a block) their backups come back, with the second chance as before.
// The week turns on Sunday at 7pm Singapore time (11:00 UTC), one time for everyone for now: TURN_SHIFT moves the ISO
// week's Monday 00:00 UTC back to then.
const TURN_SHIFT = 13 * 3600000;
const pairWeek = (now = Date.now()) => weekKey(now + TURN_SHIFT);
const DAY = 86400000, INTRO_DAYS = 3, REMIND_DAYS = 2;
const EXTRA_MAX = 2;           // people added to someone's week because they picked them

const pairOf = u => (u && u.pairWeb) || {};
const setPair = (id, patch) => { const u = store.getUser(id); return u && store.updateUser(id, { pairWeb: { ...pairOf(u), ...patch } }); };
const live = u => !!(u && pairOf(u).profile && pairOf(u).sharedAt);
// In anyone's pool only with their photos in (pair release 58: a profile can go live while Muse's photos are on their way).
// Before it, Share needed photos, so only a profile live with photos later (photosLater) can be without them.
const pictured = u => !!(pairOf(u).sample || !pairOf(u).photosLater || photos.countOf(u) >= photos.COUNT);
const blockedEither = (a, b) => (pairOf(a).blocked || []).includes(b.id) || (pairOf(b).blocked || []).includes(a.id);
const picksThisWeek = (pw, week) => (pw.picks && pw.picks.week === week ? pw.picks.ids : []);
const isMutual = (a, b) => !!((pairOf(a).yes || {})[b.id] && (pairOf(b).yes || {})[a.id]);

// A second chance (20 Dec 2026, asked by Jared: "if you made your pick and its not mutual, what happens? any backup?"):
// a pick that can't become mutual this week is released, and they may pick once more from the rest of their week. A pick is
// released when the other person passed on them, used their own pick on someone else, left, or blocked; a sample that
// doesn't pick back counts as passing. Nobody is told who; the page says only that it didn't work out this week.
const SECOND_CHANCES = 1;
function released(user, id, week, now = Date.now()) {
  const other = store.getUser(id);
  if (!other || !live(other) || blockedEither(user, other)) return true;
  if (isMutual(user, other)) return false;
  const it = introOf(user, now);
  if (it && it.id === id && now >= it.ends) return true;
  const op = pairOf(other);
  if (samples.isSample(other)) return !op.sample.likesBack;
  if ((op.passed && op.passed.week === week ? op.passed.ids : []).includes(user.id)) return true;
  return picksThisWeek(op, week).some(x => x !== user.id);
}
const releasedOf = (user, week, now = Date.now()) => picksThisWeek(pairOf(user), week).filter(id => released(user, id, week, now));
const allowance = (user, week, now = Date.now()) => PICKS_PER_WEEK + Math.min(SECOND_CHANCES, releasedOf(user, week, now).length);

/** Why the two of them, as their introduction said it (pair release 47), or ''. */
const whyOf = (pw, id) => (pw.whys || {})[id] || (pw.drop && pw.drop.motw === id && pw.drop.why) || '';
/** Their match of the week, if they have one this week: { id, at, ends, why, openers }. */
function introOf(user, now = Date.now()) {
  const d = pairOf(user).drop;
  if (!d || d.week !== pairWeek(now) || !d.motw) return null;
  return { id: d.motw, at: d.at || now, ends: (d.at || now) + INTRO_DAYS * DAY, why: d.why || '', openers: d.openers || [], unchecked: d.unchecked || [] };
}
/**
 * Where their match of the week stands: open (nobody has said hi), waiting (they said hi), theirs (the other said hi),
 * mutual (the chat is open), ended (no reply in time, Not for me either way, a block, or they left), or null.
 */
function introState(user, now = Date.now()) {
  const it = introOf(user, now);
  if (!it) return null;
  const other = store.getUser(it.id), week = pairWeek(now);
  if (!other || !live(other) || blockedEither(user, other)) return { ...it, state: 'ended' };
  if (isMutual(user, other)) return { ...it, state: 'mutual' };
  const passedBy = u => { const p = pairOf(u).passed; return p && p.week === week ? p.ids : []; };
  if (passedBy(user).includes(other.id) || passedBy(other).includes(user.id) || now >= it.ends) return { ...it, state: 'ended' };
  const mine = (pairOf(user).yes || {})[other.id] >= it.at, theirs = (pairOf(other).yes || {})[user.id] >= it.at;
  return { ...it, state: mine ? 'waiting' : theirs ? 'theirs' : 'open' };
}

/** Who someone may be matched with: shared, not themselves, not blocked either way; their own samples only if any. */
function poolFor(user, all = store.allUsers()) {
  // Paused (pair release 38): in nobody's pool and given no drop until they turn matching back on; chats and an
  // introduction already made carry on.
  return all.filter(u => u.id !== user.id && live(u) && pictured(u) && !pairOf(u).paused && !blockedEither(user, u) &&
    (!samples.isSample(u) || pairOf(u).sample.owner === user.id));
}

/** Who they can see a card for: this week's drop, anyone they picked, and their mutuals. */
function canSee(user, id, now = Date.now()) {
  const pw = pairOf(user), other = store.getUser(id);
  if (!other || !live(other) || blockedEither(user, other)) return false;
  const drop = pw.drop && pw.drop.week === pairWeek(now) ? pw.drop.ids : [];
  return drop.includes(id) || !!(pw.yes || {})[id];
}

/** One person, as the viewer may see them now. */
function cardFor(viewer, other, now = Date.now()) {
  const vp = pairOf(viewer), op = pairOf(other), prof = op.profile, { about: a, aboutShare: ash } = P.aboutOf(prof);
  const picked = !!(vp.yes || {})[other.id], mutual = isMutual(viewer, other);
  const shown = P.visible(prof, picked ? 'picked' : 'drop');
  const about = {};
  for (const k of P.ABOUT_KEYS) if (a[k] !== undefined && ash[k] === 'show') about[k] = a[k];
  if (about.kids && a.hasKids) about.hasKids = true;
  if (shown.work && a.does === 'other' && a.doesOther) shown.workWords = a.doesOther;
  const r = vp.profile ? S.scorePair(vp.profile, prof) : null;
  // Shared interests, only as far as the other person shows their interests.
  const theirs = new Set((shown.interests || []).map(t => t.word.toLowerCase()));
  const together = r ? r.spark.words.filter(w => theirs.has(w.toLowerCase())) : [];
  const togetherStrong = r ? r.spark.strong.filter(w => theirs.has(w.toLowerCase())) : [];
  // A life well lived (17 Dec 2026, asked by Jared): what both put in their top 3 motivations, only as far as the other
  // person shows theirs. The viewer's own top 3 are their own to see.
  const mine = ((vp.profile && vp.profile.read.motivations) || {}).value || [];
  const lifeBoth = (shown.motivations || []).filter(x => mine.slice(0, P.PUBLIC_MOTIVATIONS).includes(x));
  return {
    id: other.id, name: a.name, age: P.ageOf(a.born, now), city: a.city, intent: prof.prefs && prof.prefs.intent,
    sign: prof.prefs && prof.prefs.stars ? P.starSign(a.born) : null,
    photos: photos.countOf(other), sample: samples.isSample(other), about, shown, together, togetherStrong, score: r ? r.score : null,
    lifeBoth, picked, mutual,
  };
}

/**
 * Their own profile, all of it, for "My profile" after Share (16 Dec 2026, asked by Jared: "after completed allow me to go
 * see all the details"): the card as someone they pick sees it (Visible only), then what is Private, kept for matching.
 * Hidden fields (P.HIDDEN: their top traits) are scored and never shown to anyone else; since 18 Dec 2026 they see
 * their own in `own`, to remove any.
 */
function selfView(user, now = Date.now()) {
  const pw = pairOf(user), prof = pw.profile;
  if (!prof) return null;
  const { about: a, aboutShare: as } = P.aboutOf(prof);
  const shown = P.visible(prof, 'picked'), about = {}, privAbout = {}, privRead = {};
  for (const k of P.ABOUT_KEYS) if (a[k] !== undefined) (as[k] === 'show' ? about : as[k] === 'match' ? privAbout : {})[k] = a[k];
  if (about.kids && a.hasKids) about.hasKids = true;
  if (shown.work && a.does === 'other' && a.doesOther) shown.workWords = a.doesOther;
  for (const k of [...P.READ_FIELDS, ...P.WRITTEN, ...P.STATED_FIELDS]) {
    if (P.HIDDEN.includes(k) || (prof.share || {})[k] !== 'match') continue;
    if (k === 'character') { const ch = P.characterFor(prof.character, a.gender); if (ch) privRead.character = ch.name; continue; }
    if (k === 'patterns') { if ((prof.patterns || []).length) privRead.patterns = prof.patterns.map(x => x.name); continue; }
    const c = P.READ_FIELDS.includes(k) ? prof.read[k] : P.statedOf(prof, k);
    if (c) privRead[k] = k === 'mbti' ? P.mbtiShown(c.value) : k === 'pets' ? c.value.have : c.value;
  }
  return {
    card: { id: user.id, self: true, name: a.name, age: P.ageOf(a.born, now), city: a.city, intent: prof.prefs && prof.prefs.intent, sign: prof.prefs && prof.prefs.stars ? P.starSign(a.born) : null, photos: photos.countOf(user), about, shown },
    private: { about: privAbout, read: privRead }, sharedAt: pw.sharedAt || null,
    // Their profile as they edit it on Profile (17 Dec 2026, asked by Jared: "still not intuitive to edit the profile"):
    // their own words and who sees each part, sent back to them alone. Their top traits too since 18 Dec 2026 (Jared),
    // under Private, to remove any: still never on anyone else's view.
    own: {
      read: Object.fromEntries(Object.entries(prof.read).map(([k, c]) => [k, k === 'traits' ? { ...c, value: P.traitWords(c.value).filter(t => P.TRAITS.includes(t)) } : c])),
      share: { ...(prof.share || {}) },
      aboutShare: as,
      ...(prof.character ? { character: prof.character } : {}),
      ...(prof.patterns ? { patterns: prof.patterns } : {}),
    },
  };
}

/** The matches page: this week's drop, picks left, mutuals, and, for a tester, how matching saw their samples. */
function view(user, now = Date.now()) {
  const pw = pairOf(user), week = pairWeek(now);
  const passed = new Set(pw.passed && pw.passed.week === week ? pw.passed.ids : []);
  const ids = pw.drop && pw.drop.week === week ? pw.drop.ids : [];
  const gone = new Set(releasedOf(user, week, now));
  const it = introState(user, now);
  // The match of the week is all they see: no one else, before it or after it ends. A week made before it (no `at`)
  // still shows its three, until the next Sunday.
  const shownIds = pw.drop && pw.drop.at ? [] : ids;
  const cards = shownIds.map(id => store.getUser(id)).filter(u => u && live(u) && !blockedEither(user, u) && !passed.has(u.id) && !isMutual(user, u) && !gone.has(u.id))
    .map(u => cardFor(user, u, now));
  const mutual = Object.keys(pw.yes || {}).map(id => store.getUser(id)).filter(u => u && live(u) && !blockedEither(user, u) && isMutual(user, u))
    .map(u => ({ ...cardFor(user, u, now), chat: pairchat.status(user, u.id), why: whyOf(pw, u.id) })).sort((x, y) => (y.chat.last || 0) - (x.chat.last || 0));
  const out = { week, drop: cards, picksLeft: Math.max(0, allowance(user, week, now) - picksThisWeek(pw, week).length), released: gone.size, mutual,
    dropped: !!(pw.drop && pw.drop.week === week) };
  if (it && it.state !== 'ended' && it.state !== 'mutual') out.motw = introCard(user, it, now);
  else if (it) out.motwDone = it.state;
  else if (out.dropped && pw.drop.at) out.noMotw = true;
  if (out.noMotw && !pw.past) out.firstWeek = true;     // a week made before the match of the week has no `at`
  // One tap on how last week's match went, once (lib/pairdrop.js keeps who it was in `past`).
  if (pw.past && pw.past.week !== week && !(pw.feedback || []).some(f => f.week === pw.past.week)) out.feedback = pw.past.week;
  if (samples.isTester(user)) out.tester = testerView(user, now);
  return out;
}

/** Their match of the week as a card, with why the two of them, three openers, when it ends, and the opening line said. */
function introCard(user, it, now = Date.now()) {
  const other = store.getUser(it.id);
  const c = { ...cardFor(user, other, now), motw: true, state: it.state, ends: it.ends, why: it.why, openers: it.openers };
  // Their own Must-have lines this match hasn't answered the question for (pair release 48, Jared: "could we note to the
  // someone that that must have requirement wasn't addressed this week. Only the someone can see this note privately").
  const note = (pairOf(user).prefs || {}).note || [];
  const unchecked = (it.unchecked || []).map(n => note[n - 1]).filter(Boolean);
  if (unchecked.length) c.unchecked = unchecked;
  const first = pairchat.firstFrom(it.state === 'theirs' ? other : user, it.state === 'theirs' ? user : other);
  if ((it.state === 'theirs' || it.state === 'waiting') && first) c.hello = { text: first.text, at: first.at, mine: it.state === 'waiting' };
  return c;
}

/**
 * Say hi to their match of the week with one opening line (18 Dec 2026, Jared): it counts as their pick for the week. When
 * the other has already said hi, this is the reply and the chat opens. Only while the introduction is open, one line each.
 */
function hello(user, id, text, now = Date.now()) {
  const it = introState(user, now);
  if (!it || it.id !== id) return { status: 404, body: { error: 'That isn\'t your match of the week.' } };
  if (it.state === 'waiting') return { status: 400, body: { error: 'You\'ve said hi. Their reply opens the chat.' } };
  if (it.state !== 'open' && it.state !== 'theirs') return { status: 400, body: { error: it.state === 'mutual' ? 'Your chat is open.' : 'This introduction has ended.' } };
  const body = pairchat.clean(text);
  if (body.error) return { status: 400, body };
  const pw = pairOf(user), week = pairWeek(now), other = store.getUser(id);
  setPair(user.id, { yes: { ...(pw.yes || {}), [id]: now }, picks: { week, ids: [...picksThisWeek(pw, week).filter(x => x !== id), id] }, responded: week });
  // A sample answers at once, so a tester sees both ends: one that picks back replies, one that doesn't says Not for me.
  if (samples.isSample(other)) {
    const op = pairOf(other);
    if (op.sample.likesBack) setPair(id, { yes: { ...(op.yes || {}), [user.id]: now } });
    else setPair(id, { passed: { week, ids: [...(op.passed && op.passed.week === week ? op.passed.ids : []), user.id] } });
  }
  const me = store.getUser(user.id), them = store.getUser(id), mutual = isMutual(me, them);
  pairchat.opening(me, them, body.text, now);
  if (!samples.isSample(them)) notify.note(them.id, mutual ? 'pairMutual' : 'pairHello', { name: pairOf(me).basics.name }, now);
  return { status: 200, body: { ok: true, mutual } };
}

/** How last week's match went, in one tap: kept for us to read, never shown to anyone. */
const FEEDBACK = ['good', 'notquite', 'no'];
function feedback(user, value, now = Date.now()) {
  const pw = pairOf(user);
  if (!pw.past || !FEEDBACK.includes(value)) return { status: 400, body: { error: 'Nothing to rate.' } };
  const list = (pw.feedback || []).filter(f => f.week !== pw.past.week);
  setPair(user.id, { feedback: [...list, { week: pw.past.week, value, at: now }].slice(-26) });
  return { status: 200, body: { ok: true } };
}

/** The day-2 reminder: one email nudge to anyone whose match of the week is still open and who hasn't said hi. */
function remind(now = Date.now()) {
  let n = 0;
  for (const u of store.allUsers()) {
    const pw = pairOf(u);
    if (pw.sample || !pw.drop || pw.drop.reminded) continue;
    const it = introState(u, now);
    if (!it || (it.state !== 'open' && it.state !== 'theirs') || now < it.at + REMIND_DAYS * DAY) continue;
    setPair(u.id, { drop: { ...pw.drop, reminded: now } });
    notify.note(u.id, 'pairLastDay', {}, now);
    n++;
  }
  return n;
}

/** For a tester: every sample, and what matching made of it (the rule it failed, or its score and parts). */
function testerView(user, now = Date.now()) {
  const me = pairOf(user).profile, pw = pairOf(user), week = pairWeek(now);
  const inDrop = new Set(pw.drop && pw.drop.week === week ? pw.drop.ids : []);
  const list = samples.samplesOf(user.id).map(u => {
    const sp = pairOf(u), prof = sp.profile;
    const ruled = me ? S.ruledOut(me, prof) : 'no profile';
    const r = me && !ruled ? S.scorePair(me, prof) : null;
    return { id: u.id, name: sp.basics.name, plan: sp.sample.plan, fails: sp.sample.fails, likesBack: sp.sample.likesBack, ruledOut: ruled,
      score: r ? r.score : null, fit: r ? r.fit : null, spark: r ? r.spark.points : null, wanted: r && r.wanted ? r.wanted.points : null, alike: r && r.alike ? r.alike.points : null,
      fields: r ? r.fields : null, below: r ? r.below : null, together: r ? r.spark.words : [], inDrop: inDrop.has(u.id),
      enough: !ruled && !r ? 'fewer than ' + S.MIN_FIELDS + ' fields to compare' : null };
  }).sort((x, y) => (y.score ?? -1) - (x.score ?? -1));
  return { samples: list, count: list.length };
}

/** Pick someone from this week's drop. Mutual when they picked them too; else they join the other's week. */
function pickMatch(user, id, now = Date.now()) {
  const pw = pairOf(user), week = pairWeek(now), other = store.getUser(id);
  const drop = pw.drop && pw.drop.week === week ? pw.drop.ids : [];
  if (!other || !drop.includes(id) || !live(other) || blockedEither(user, other)) return { status: 404, body: { error: 'That match isn\'t in your week.' } };
  if ((pw.yes || {})[id]) return { status: 200, body: { ok: true, mutual: isMutual(user, other) } };
  const picks = picksThisWeek(pw, week);
  if (picks.length >= allowance(user, week, now)) return { status: 400, body: { error: 'You\'ve made your pick this week. New matches come next week.' } };
  const it = introState(user, now);
  if (it && it.id === id) return { status: 400, body: { error: 'Say hi to your match of the week instead.' } };
  if (it && it.state !== 'ended') return { status: 400, body: { error: 'Your match of the week comes first.' } };
  if (releasedOf(user, week, now).includes(id)) return { status: 400, body: { error: 'That one didn\'t work out this week.' } };
  setPair(user.id, { yes: { ...(pw.yes || {}), [id]: now }, picks: { week, ids: [...picks, id] } });
  const op = pairOf(other);
  if (samples.isSample(other) && op.sample.likesBack) setPair(id, { yes: { ...(op.yes || {}), [user.id]: now } });
  const me = store.getUser(user.id), them = store.getUser(id);
  const mutual = isMutual(me, them);
  if (mutual && !samples.isSample(them)) {
    notify.note(them.id, 'pairMutual', { name: pairOf(me).basics.name }, now);
    notify.note(me.id, 'pairMutual', { name: pairOf(them).basics.name }, now);
  }
  // Not mutual yet: put them in the other's week so they can pick back, if the rules allow it. Nobody is told.
  if (!mutual && !samples.isSample(them)) {
    const tp = pairOf(them), tDrop = tp.drop && tp.drop.week === week ? tp.drop : { week, ids: [] };
    const extra = tDrop.extra || 0;
    if (!tDrop.ids.includes(me.id) && extra < EXTRA_MAX && !S.ruledOut(tp.profile, pairOf(me).profile))
      setPair(them.id, { drop: { ...tDrop, ids: [...tDrop.ids, me.id], extra: extra + 1 } });
  }
  return { status: 200, body: { ok: true, mutual } };
}

function pass(user, id, now = Date.now()) {
  const pw = pairOf(user), week = pairWeek(now);
  const ids = pw.passed && pw.passed.week === week ? pw.passed.ids : [];
  const it = introOf(user, now);
  if (!ids.includes(id)) setPair(user.id, { passed: { week, ids: [...ids, id] }, ...(it && it.id === id ? { responded: week } : {}) });
  return { status: 200, body: { ok: true } };
}

/** Block, and report if asked: gone from each other's drops, picks and mutuals for good. A report keeps no words. */
function block(user, id, report = false, now = Date.now()) {
  const other = store.getUser(id);
  if (!other) return { status: 404, body: { error: 'Not found' } };
  const pw = pairOf(user);
  if (!(pw.blocked || []).includes(id)) setPair(user.id, { blocked: [...(pw.blocked || []), id] });
  pairchat.onBlock(user.id, id, report && !samples.isSample(other), now);
  if (report && !samples.isSample(other)) store.addReport({ kind: 'pair', from: user.id, about: id });
  return { status: 200, body: { ok: true } };
}

/** A photo of someone they can see a card for: a drawn one for a sample. */
async function photoFor(user, id, n, now = Date.now()) {
  if (!user || !canSee(user, id, now)) return null;
  const other = store.getUser(id);
  if (samples.isSample(other)) return Number(n) < 3 ? { body: samples.photo(other, Number(n)), type: 'image/svg+xml' } : null;
  const img = await photos.get(id, n);
  return img ? { body: img, type: 'image/jpeg' } : null;
}

module.exports = { weekKey, pictured, pairWeek, TURN_SHIFT, INTRO_DAYS, REMIND_DAYS, introOf, introState, hello, feedback, FEEDBACK, remind, SECOND_CHANCES, released, PICKS_PER_WEEK, EXTRA_MAX, poolFor, canSee, cardFor, selfView, view, testerView, pickMatch, pass, block, photoFor };
