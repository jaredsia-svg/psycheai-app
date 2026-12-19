'use strict';
// Psyche Sync's page (PLAN.md "Psyche Sync", README "Psyche Sync: quiz each other"): two people each take a 10-question
// quiz about the other, then see how they sync. One invite, many friends: each friend who joins gets their own
// one-to-one Sync with the starter.
//
// Nothing here can be read by this server. The starter's Muse makes an invite key (I) and an owner key (O); both stay
// after the # in links, which browsers never send. The starter's quiz is locked under I; twenty pair keys are made at
// once, each locked twice: as a ticket under I (for a friend) and under O (for the starter). A friend who joins is handed
// one ticket, once, and never another, so friends can't open each other's Syncs. A pair's quiz and the Sync text are
// locked under its pair key. What the server holds in the clear: hashes of the proofs each side sends, how many
// questions each quiz has, and answers as option numbers (the right answers are inside the locked quizzes).
//
// Each side sees the other's answers only once both are done. Since 18 Dec 2026 the Sync lives on its page: it stays here,
// still unreadable, until either person removes it, or a year after either last opened it; Muse's My Syncs links to each
// page. An unfinished Sync goes after 30 days. An invite takes friends for 7 days, at most 20.

const crypto = require('node:crypto');
const store = require('./store');

const TABLE = 'syncroom';
const HEX = /^[0-9a-f]{64}$/;
const B64 = /^[A-Za-z0-9_-]+$/;
const QUESTIONS = 10;              // each quiz, exactly
const FRIENDS_MOST = 20;           // friends one invite takes
const JOIN_MS = 7 * 24 * 3600000;  // an invite takes friends for 7 days
const KEEP_MS = 30 * 24 * 3600000; // a Sync not finished by then goes, as Sync links have always lasted 30 days; a finished
                                   // one's locked contents wait this long for both Muses to keep a copy
const RESULT_MS = 24 * 3600000;    // before 18 Dec 2026, how long the page showed a finished Sync
// 18 Dec 2026 (asked by Jared, README "The Sync lives on its page"): a finished Sync stays on its page, still locked, until
// either of you removes it, or a year after either of you last opened it.
const IDLE_MS = 365 * 24 * 3600000;
const SEEN_MS = 24 * 3600000;      // how often opening it is noted
const QUIZ_BOX_MAX = 160000;       // a quiz: first name, the Sync card and 10 questions with their facts
const READ_BOX_MAX = 120000;       // the Sync text and both cards
const TICKET_BOX_MAX = 400;        // one pair key, locked
const COMING_MS = 30 * 60000;      // how long "their questions are coming" holds without questions
const STARTS_PER_IP = 10, JOINS_PER_IP = 30, WINDOW_MS = 600000;

const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');
const now_ = () => Date.now();

function box(b, max) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.v !== 'e2e1') return null;
  const { n, c, t } = b;
  if (![n, c, t].every(x => typeof x === 'string' && B64.test(x)) || n.length !== 22 || t.length !== 43 || c.length > max) return null;
  return { v: 'e2e1', n, c, t };
}
const proof = p => (typeof p === 'string' && HEX.test(p) ? p : null);

// Tries from one address, in memory only (never stored).
const tries = new Map();
function tooMany(kind, ip, most, now) {
  const k = kind + '|' + String(ip || '?'), t = (tries.get(k) || []).filter(x => now - x < WINDOW_MS);
  if (t.length >= most) { tries.set(k, t); return true; }
  t.push(now); tries.set(k, t);
  return false;
}

// Every change goes through here, so a page waiting on it can be answered at once.
const watchers = new Set();
function save(id, room) {
  store.kvSet(TABLE, id, room);
  for (const f of watchers) { try { f(id); } catch { /* a watcher never breaks a change */ } }
}
const onChange = fn => { watchers.add(fn); return () => watchers.delete(fn); };

function load(id, now) {
  if (!HEX.test(String(id || ''))) return null;
  const room = store.kvGet(TABLE, id);
  if (!room) return null;
  if (now > lastsUntil(room)) { store.kvDel(TABLE, id); return null; }
  return room;
}

// An invite lasts 30 days from opening, and as long as any of its finished Syncs is kept.
const lastSeen = p => Math.max(p.doneAt || 0, p.seenAt || 0);
const lastsUntil = room => Math.max(room.at + KEEP_MS, ...(room.pairs || []).map(p => (p && !p.gone && p.doneAt ? lastSeen(p) + IDLE_MS : 0)));

const isOwner = (room, o) => Boolean(proof(o) && sha(o) === room.owner);
const pairOf = (room, i, f, w) => {
  const p = Number.isInteger(i) && room.pairs ? room.pairs[i] : null;
  if (!p || p.gone) return null;
  if (proof(f) && sha(f) === p.seat) return p;
  return proof(w) && sha(w) === p.write ? p : null;      // their own line (stage 5): the place opens from My Syncs on any device
};
const writer = (room, i, w) => {
  const p = Number.isInteger(i) && room.pairs ? room.pairs[i] : null;
  return p && !p.gone && proof(w) && sha(w) === p.write ? p : null;
};
const done = p => Array.isArray(p.toA) && Array.isArray(p.toB);
const closed = (p, now) => Boolean(p.doneAt && now - lastSeen(p) > IDLE_MS);
const spent = closed;      // a finished Sync's locked contents go a year after either of you last opened it
const open = (room, now) => !room.closedAt && now - room.at < JOIN_MS && room.tickets.some(Boolean);
const picks = (v, n) => (Array.isArray(v) && v.length === n && v.every(x => Number.isInteger(x) && x >= 0 && x < 4) ? v.slice() : null);

/** The starter's Muse makes an invite (stage 2): its id, the owner proof's hash, their quiz, and 20 tickets locked twice. */
function create(body = {}, ip = null, now = now_()) {
  const id = String(body.id || ''), owner = String(body.owner || '');
  if (!HEX.test(id) || !HEX.test(owner)) return { error: 'That Sync isn\'t complete.' };
  if (tooMany('start', ip, STARTS_PER_IP, now)) return { error: 'Too many Syncs started from here just now. Try again in a few minutes.' };
  if (store.kvGet(TABLE, id)) return { error: 'That Sync is already open.' };
  const quiz = box(body.quiz, QUIZ_BOX_MAX);
  const tickets = Array.isArray(body.tickets) ? body.tickets.map(b => box(b, TICKET_BOX_MAX)) : [];
  const mine = Array.isArray(body.mine) ? body.mine.map(b => box(b, TICKET_BOX_MAX)) : [];
  const writes = Array.isArray(body.writes) ? body.writes.map(w => (HEX.test(String(w || '')) ? String(w) : null)) : [];
  if (tickets.length !== FRIENDS_MOST || mine.length !== FRIENDS_MOST || writes.length !== FRIENDS_MOST || [...tickets, ...mine, ...writes].some(x => !x)) {
    return { error: 'A Sync opens with ' + FRIENDS_MOST + ' places.' };
  }
  const card = box(body.card, READ_BOX_MAX);      // the starter's Sync card, for each friend's Muse to write their Sync from
  const room = { at: now, owner, quiz, card, n: quiz ? QUESTIONS : 0, coming: quiz ? 0 : now, tickets, mine, writes, pairs: [] };
  save(id, room);
  return { ok: true, until: now + JOIN_MS };
}

/** The starter's quiz, once their Muse has written it (stage 2 writes it in the background). */
function putOwnQuiz(id, body = {}, now = now_()) {
  const room = load(id, now);
  if (!room || !isOwner(room, body.o)) return { error: 'That Sync couldn\'t be found.' };
  const quiz = box(body.quiz, QUIZ_BOX_MAX);
  if (!quiz) return { error: 'Those questions couldn\'t be read.' };
  if (room.pairs.some(p => Array.isArray(p.toA))) return { error: 'A friend has already answered these questions.' };
  room.quiz = quiz; room.n = QUESTIONS; room.coming = 0;
  save(id, room);
  return { ok: true };
}

/** A friend joins: one ticket, handed once, and their own seat (the hash of a proof only their page holds). */
function join(id, body = {}, ip = null, now = now_()) {
  const room = load(id, now);
  if (!room) return { error: 'This Sync has closed.' };
  const seat = proof(body.seat);
  if (!seat) return { error: 'That join isn\'t complete.' };
  const again = room.pairs.findIndex(p => p && !p.gone && p.seat === sha(seat));
  if (again >= 0) return { ok: true, i: again, ticket: room.pairs[again].ticket };      // the same page, again
  if (!open(room, now)) return { error: room.closedAt ? 'This Sync invite has been closed.' : 'This Sync invite is full or has expired. Ask for a new one.' };
  if (tooMany('join', ip, JOINS_PER_IP, now)) return { error: 'Too many joins from here just now. Try again in a few minutes.' };
  const i = room.tickets.findIndex(Boolean);
  const ticket = room.tickets[i];
  room.tickets[i] = null;
  room.pairs[i] = { at: now, seat: sha(seat), write: room.writes[i], ticket, quiz: null, n: 0, coming: 0, toA: null, toB: null, read: null, doneAt: 0 };
  room.writes[i] = null;
  save(id, room);
  return { ok: true, i, ticket };
}

/** The friend's Muse (stage 3): their questions are coming, their quiz, the Sync text. Proven with the pair's write proof. */
function put(id, body = {}, now = now_()) {
  const room = load(id, now);
  const i = Number(body.i);
  const p = room && writer(room, i, body.w);
  if (!p) return { error: 'That Sync couldn\'t be found.' };
  if (closed(p, now)) return { error: 'This Sync has closed.' };
  if (body.coming === true) { if (!p.quiz) p.coming = now; save(id, room); return { ok: true }; }
  if (body.quiz !== undefined) {
    const quiz = box(body.quiz, QUIZ_BOX_MAX);
    if (!quiz) return { error: 'Those questions couldn\'t be read.' };
    if (Array.isArray(p.toB)) return { error: 'These questions have already been answered.' };
    p.quiz = quiz; p.n = QUESTIONS; p.coming = 0;
  }
  if (body.read !== undefined) {
    const read = box(body.read, READ_BOX_MAX);
    if (!read) return { error: 'That Sync couldn\'t be read.' };
    p.read = read;
  }
  // README "The Sync in Muse": the report, locked so only the two Muses can open it, and the friend's Muse's public half for it.
  if (body.deep !== undefined) {
    const deep = box(body.deep, READ_BOX_MAX);
    if (!deep || typeof body.ek !== 'string' || !/^[0-9a-f]{64}$/.test(body.ek)) return { error: 'That Sync couldn\'t be read.' };
    p.deep = deep; p.ek = body.ek;
  }
  save(id, room);
  return { ok: true };
}

/** One side's answers, once: the friend's to the starter's quiz (toA), or the starter's to that friend's (toB). */
function answer(id, body = {}, now = now_()) {
  const room = load(id, now);
  if (!room) return { error: 'This Sync has closed.' };
  const i = Number(body.i);
  const owner = isOwner(room, body.o);
  const p = owner ? (Number.isInteger(i) && room.pairs[i] && !room.pairs[i].gone ? room.pairs[i] : null) : pairOf(room, i, body.f, body.w);
  if (!p) return { error: 'That Sync couldn\'t be found.' };
  const key = owner ? 'toB' : 'toA', n = owner ? p.n : room.n;
  if (!n) return { error: 'Those questions aren\'t ready yet.' };
  if (Array.isArray(p[key])) return { error: 'You\'ve already answered these.' };
  const got = picks(body.picks, n);
  if (!got) return { error: 'Those answers couldn\'t be read.' };
  p[key] = got;
  if (done(p) && !p.doneAt) p.doneAt = now;
  save(id, room);
  return { ok: true };
}

/** The starter closes the invite to new friends, or removes one friend's Sync (it is deleted); a friend removes their own. */
function manage(id, body = {}, now = now_()) {
  const room = load(id, now);
  if (room && !isOwner(room, body.o) && body.do === 'remove') {
    const i = Number(body.i), p = pairOf(room, i, body.f, body.w);
    if (!p) return { error: 'That Sync couldn\'t be found.' };
    room.pairs[i] = { gone: true };
    save(id, room);
    return { ok: true };
  }
  if (!room || !isOwner(room, body.o)) return { error: 'That Sync couldn\'t be found.' };
  if (body.do === 'close') { room.closedAt = room.closedAt || now; room.tickets = room.tickets.map(() => null); room.writes = room.writes.map(() => null); }
  else if (body.do === 'remove') {
    const i = Number(body.i);
    if (!Number.isInteger(i) || !room.pairs[i] || room.pairs[i].gone) return { error: 'That friend isn\'t in this Sync.' };
    room.pairs[i] = { gone: true };
  } else return { error: 'That isn\'t something a Sync does.' };
  save(id, room);
  return { ok: true };
}

const coming = (at, now) => Boolean(at && now - at < COMING_MS);

/** What a page may see. Anyone with the invite: the starter's quiz and whether it takes friends. The starter: every
 * friend's place. A friend: their own place only. The other side's answers only once both are done; a finished Sync
 * stays until either removes it, or a year after either last opened it (each opening is noted once a day). */
function data(id, q = {}, now = now_()) {
  const room = load(id, now);
  if (!room) return { error: 'This Sync has closed.' };
  const out = { quiz: room.quiz || null, card: room.card || null, n: room.n, coming: coming(room.coming, now), open: open(room, now), until: room.at + JOIN_MS,
    closed: Boolean(room.closedAt) };
  let seen = false;
  const view = (p, i, mine) => {
    if (!p || p.gone) return mine ? { i, gone: true } : null;
    if (closed(p, now)) return { i, closed: true, doneAt: p.doneAt };
    const both = done(p);
    if (p.doneAt && now - (p.seenAt || 0) > SEEN_MS) { p.seenAt = now; seen = true; }
    const v = { i, at: p.at, ticket: p.ticket, quiz: p.quiz, n: p.n, coming: coming(p.coming, now), read: p.read, doneAt: p.doneAt || 0,
      closesAt: p.doneAt ? lastSeen(p) + IDLE_MS : 0, answeredA: Array.isArray(p.toA), answeredB: Array.isArray(p.toB) };
    if (mine === 'owner') { v.toB = p.toB; if (both) v.toA = p.toA; }
    else { v.toA = p.toA; if (both) v.toB = p.toB; }
    return v;
  };
  if (isOwner(room, q.o)) {
    out.owner = true;
    out.mine = room.mine;
    out.places = FRIENDS_MOST - room.tickets.filter(Boolean).length;
    out.pairs = room.pairs.map((p, i) => (p && !p.gone ? view(p, i, 'owner') : null)).filter(Boolean);
    if (seen) store.kvSet(TABLE, id, room);      // noted quietly: no page is woken for it
    return out;
  }
  const i = Number(q.i);
  const p = Number.isInteger(i) ? pairOf(room, i, q.f, q.w) : null;
  if (p) out.pair = view(p, i, 'friend');
  else if ((q.f !== undefined || q.w !== undefined) && Number.isInteger(i) && room.pairs[i] && room.pairs[i].gone) out.pair = { i, gone: true };
  if (seen) store.kvSet(TABLE, id, room);
  return out;
}

/** Muse's copy (stage 4): the starter's Muse (owner proof) gets every friend's Sync, a friend's Muse (write proof) its own,
 * with both sides' answers once both are done, for as long as the locked contents are here (the page keeps them too, 18 Dec 2026).
 * `kept` says which this Muse has already saved with both answers in (the starter's: friends' places; a friend's: true),
 * so the contents can go once both have. Nothing here can be opened by this server. */
function take(id, body = {}, now = now_()) {
  const room = load(id, now);
  if (!room) return { error: 'This Sync has closed.' };
  const view = (p, i, side) => {
    if (!p || p.gone) return { i, gone: true };
    if (spent(p, now) || (p.doneAt && !p.quiz && !p.read && !p.deep)) return { i, closed: true, doneAt: p.doneAt };      // its contents have gone
    const both = done(p);
    return { i, quiz: p.quiz || null, read: p.read || null, deep: p.deep || null, ek: p.ek || null, n: p.n, doneAt: p.doneAt || 0, coming: coming(p.coming, now),
      answeredA: Array.isArray(p.toA), answeredB: Array.isArray(p.toB),
      toA: side === 'A' && !both ? null : p.toA || null, toB: side === 'B' && !both ? null : p.toB || null };
  };
  const mark = (p, k) => { if (p && !p.gone && done(p) && !p[k]) { p[k] = now; return true; } return false; };
  const out = { quiz: room.quiz || null, card: room.card || null, coming: coming(room.coming, now), open: open(room, now), until: room.at + JOIN_MS };
  let changed = false;
  if (isOwner(room, body.o)) {
    const kept = new Set(Array.isArray(body.kept) ? body.kept.filter(Number.isInteger) : []);
    room.pairs.forEach((p, i) => { if (kept.has(i)) changed = mark(p, 'keptA') || changed; });
    out.mine = room.mine;
    out.pairs = room.pairs.map((p, i) => (p ? view(p, i, 'A') : null)).filter(Boolean);
  } else {
    const i = Number(body.i), raw = Number.isInteger(i) && room.pairs ? room.pairs[i] : null;
    if (raw && raw.gone && proof(body.w)) out.pair = { i, gone: true };
    else {
      const p = writer(room, i, body.w);
      if (!p) return { error: 'That Sync couldn\'t be found.' };
      if (body.kept === true) changed = mark(p, 'keptB');
      out.pair = view(p, i, 'B');
    }
  }
  if (changed) store.kvSet(TABLE, id, room);
  return out;
}

/** Hourly: a finished Sync's contents go a year after either of you last opened it; an unfinished Sync goes 30 days
 * after it started; an invite goes once none of its Syncs needs it. */
function sweep(now = now_()) {
  for (const [id, room] of store.kvAll(TABLE)) {
    if (!room || now > lastsUntil(room)) { store.kvDel(TABLE, id); continue; }
    let changed = false;
    room.pairs = (room.pairs || []).map(p => {
      if (p && !p.gone && spent(p, now) && (p.quiz || p.read || p.toA)) { changed = true; return { at: p.at, seat: p.seat, write: p.write, doneAt: p.doneAt, keptA: p.keptA, keptB: p.keptB }; }
      if (p && !p.gone && !p.doneAt && now - p.at > KEEP_MS && (p.quiz || p.read || p.toA || p.toB)) { changed = true; return { gone: true }; }
      return p;
    });
    if (changed) store.kvSet(TABLE, id, room);
  }
  for (const [k, t] of tries) { const left = t.filter(x => now - x < WINDOW_MS); if (left.length) tries.set(k, left); else tries.delete(k); }
}

module.exports = { create, putOwnQuiz, join, put, answer, manage, data, take, sweep, onChange,
  QUESTIONS, FRIENDS_MOST, JOIN_MS, RESULT_MS, KEEP_MS, IDLE_MS, TABLE };
