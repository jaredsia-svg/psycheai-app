'use strict';
// Psyche Party (README "Psyche Party"): a drinking game for two to ten friends who each have their Psyche. Each player's
// skill locks their pop quiz's questions, first name and character in a box only the party's players can open (the key
// is in the party link after the #, which browsers never send); this server keeps the boxes and the game's turns, and
// sees only who answered which option number. One question per hot seat, the hot seat moving round every turn; the hot
// seat may change their question; the round waits for everyone unless the host skips; wild cards between questions.

const crypto = require('node:crypto');
const store = require('./store');
const deck = require('./partydeck');

const ROOMS = 'party';
const ID = /^[0-9a-f]{64}$/;
const HASH = /^[0-9a-f]{64}$/;
const B64 = /^[A-Za-z0-9_-]+$/;
const TOK = /^[A-Za-z0-9_-]{22}$/;
const NAME_BOX_MAX = 600;      // a browser guest's box: their first name only
const BOX_MAX = 120000;        // a player's questions, name and character, locked
const MAX_PLAYERS = 10;
const MIN_Q = 3, MAX_Q = 15;
const KEEP_MS = 12 * 3600 * 1000;
const CARD_EVERY = 3;          // a wild card may come once at least this many questions have passed since the last
const MOVE_ON_MS = 10000;      // after a reveal or a wild card has been up this long, anyone may move the game on
const AWAY_MS = 180000;        // a page that hasn't reached the server at all for this long is closed (a phone switched off)

// Who has the party open (README "Psyche Party": closed pages): every open page polls, in front or not, with its
// player's place, and a page being closed says so ("bye"). Nobody is waited on once their page is closed; a page in
// the background still counts. Kept in memory only, never stored; after a restart everyone counts as here.
const BOOT = Date.now();
const seen = new Map();
const closed = new Map();
const ids = new WeakMap();        // a room object → its id, for present() (never stored on the room)
const here = (id, p, now) => {
  const k = id + '|' + p.pid, last = Math.max(seen.get(k) || 0, p.at || 0, BOOT, p.back || 0);
  return !(closed.get(k) >= last) && now - last < AWAY_MS;
};

function box(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.v !== 'e2e1') return null;
  const { n, c, t } = b;
  if (![n, c, t].every(x => typeof x === 'string' && B64.test(x)) || n.length !== 22 || t.length !== 43 || c.length > BOX_MAX) return null;
  return { v: 'e2e1', n, c, t };
}
const skillOnly = user => (user && user.via === 'skill' ? null : { error: 'Psyche Party is started in the PsycheAI skill, which locks it on the device.' });
const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const live = (room, now) => room && now - room.at < KEEP_MS;
const pick = n => crypto.randomInt(n);

function load(id, now = Date.now()) {
  if (!ID.test(String(id || ''))) return null;
  const room = store.kvGet(ROOMS, id);
  return live(room, now) ? room : null;
}

function player(args, waiting = false) {
  const e = args.e2e || {};
  const b = box(e.box);
  const n = Number(e.n);
  const tok = String(args.tok || '');
  // waiting (a join only): a friend's place the moment they tap Join, their name and no questions yet (README "Psyche
  // Party": "⏳ getting ready" in the lobby); the same join with their questions fills it.
  const empty = waiting && n === 0 && b && b.c.length <= NAME_BOX_MAX;
  if (!b || !Number.isInteger(n) || (!empty && (n < MIN_Q || n > MAX_Q)) || !HASH.test(tok)) return null;
  return { box: b, n, tok };
}

/** The host's skill opens a party: its id (a hash of the code), the host's locked box and their token's hash. */
function put(user, args = {}, now = Date.now()) {
  const no = skillOnly(user);
  if (no) return no;
  const id = ID.test(String((args.e2e || {}).id || '')) ? String(args.e2e.id) : null;
  const p = player(args);
  if (!id || !p) return { error: 'The party is not valid: update PsycheAI and try again.' };
  if (load(id, now)) return { error: 'That party id is taken: start the party again.' };
  // One open party per host: a new one ends the last they started.
  for (const [k, room] of store.kvAll(ROOMS)) if (room && room.players && room.players[0] && room.players[0].user === user.id) store.kvDel(ROOMS, k);
  store.kvSet(ROOMS, id, { at: now, spicy: false, players: [{ pid: 'p1', user: user.id, ...p, at: now }], st: { phase: 'lobby', ver: 1, turn: -1, since: 0, history: [], used: {} } });
  return { ok: true, pid: 'p1' };
}

/** A friend's skill joins: their locked box and token's hash. Joining again (a retry) keeps their place. */
function join(user, args = {}, now = Date.now()) {
  const no = skillOnly(user);
  if (no) return no;
  const id = String((args.e2e || {}).id || '');
  const room = load(id, now);
  const p = player(args, true);
  if (!room || room.st.phase === 'end') return { error: 'This party has ended or the link is wrong. Ask your friend for a new one.' };
  if (!p) return { error: 'Your questions could not be added: update PsycheAI and try again.' };
  // A browser guest making their Psyche (README "Psyche Party", release 281): their questions go to the place they have,
  // found by the one-time claim their page made, so their page, sips and score stay theirs.
  // A line pasted again after its place was claimed finds them by their account, as any rejoin does.
  const c = args.claim && typeof args.claim === 'object' ? args.claim : null;
  const seat = c && room.players.find(x => x.pid === String(c.pid || '') && x.claim && x.claim === hash(String(c.key || '')));
  if (c && !seat && !room.players.some(x => x.user === user.id)) return { error: 'That place in the party couldn\'t be found. Paste the line from the party page again.' };
  if (seat) {
    Object.assign(seat, { box: p.box, n: p.n, tok2: p.tok, user: user.id, claim: null, gone: false });
    room.st.ver += 1;
    store.kvSet(ROOMS, id, room);
    return { ok: true, pid: seat.pid, claimed: true };
  }
  const mine = room.players.find(x => x.user === user.id);
  if (mine) Object.assign(mine, p, { gone: false });      // a retry, or back after leaving
  else {
    if (room.players.filter(x => !x.gone).length >= MAX_PLAYERS) return { error: 'This party is full (' + MAX_PLAYERS + ' players).' };
    room.players.push({ pid: 'p' + (room.players.length + 1), user: user.id, ...p, at: now });
  }
  room.st.ver += 1;
  store.kvSet(ROOMS, id, room);
  return { ok: true, pid: (mine || room.players[room.players.length - 1]).pid };
}

/** A friend joining from the party page, with no PsycheAI: their first name, locked in their browser, and no questions,
 *  so they guess but never take the hot seat until their Psyche adds questions (a claim, above). */
function webJoin(id, body = {}, now = Date.now()) {
  const room = load(id, now);
  if (!room || room.st.phase === 'end') return { error: 'This party has ended or the link is wrong. Ask your friend for a new one.' };
  const b = box(body.box);
  const tok = String(body.tok || ''), claim = String(body.claim || '');
  if (!b || b.c.length > NAME_BOX_MAX || !TOK.test(tok) || !TOK.test(claim)) return { error: 'That didn\'t work. Reload the page and try again.' };
  if (room.players.filter(x => !x.gone).length >= MAX_PLAYERS) return { error: 'This party is full (' + MAX_PLAYERS + ' players).' };
  const pid = 'p' + (room.players.length + 1);
  room.players.push({ pid, user: null, web: true, box: b, n: 0, tok: hash(tok), claim: hash(claim), at: now });
  room.st.ver += 1;
  store.kvSet(ROOMS, id, room);
  return { ok: true, pid };
}

/** What every phone polls: the boxes, the game's state and the wild-card deck's size. Never a user id or a token. */
function data(id, now = Date.now(), pid = null) {
  const room = load(id, now);
  if (!room) return { error: 'This party has ended or the link is wrong.' };
  if (pid && room.players.some(p => p.pid === pid)) seen.set(id + '|' + pid, now);
  if (tidy(room, id, now)) { room.st.ver += 1; room.st.t = now; store.kvSet(ROOMS, id, room); }
  const st = room.st;
  const shown = { phase: st.phase, ver: st.ver, hot: st.hot || null, q: st.q === undefined ? null : st.q, history: st.history, card: st.card || null,
                  answered: Object.keys(st.answers || {}), answers: st.phase === 'reveal' ? st.answers : null,
                  left: st.phase === 'question' && st.hot ? unasked(room, room.players.find(p => p.pid === st.hot)).length : 0 };
  return { players: room.players.map(p => ({ pid: p.pid, box: p.box, n: p.n, gone: !!p.gone, web: !!p.web, away: !p.gone && !here(id, p, now) })), host: room.players[0].pid,
           spicy: room.spicy, state: shown, deck: { normal: deck.NORMAL.length, spicy: deck.SPICY.length }, ends: room.at + KEEP_MS };
}

function playing(room) {
  return room.players.filter(p => !p.gone);
}

/** Players at the party now: in it, with its page open (lib/party.js AWAY_MS). */
function present(room, now = Date.now()) {
  return room.players.filter(p => !p.gone && here(ids.get(room), p, now));
}

/** A round waits only for the guessers who are here: once they have all answered, it's revealed (nobody waits on a
 *  closed page). True when it changed something. */
function tidy(room, id, now) {
  const st = room.st;
  ids.set(room, id);
  if (st.phase !== 'question') return false;
  const want = present(room, now).filter(p => p.pid !== st.hot);
  if (want.length && want.every(p => st.answers[p.pid] !== undefined)) { reveal(room); return true; }
  return false;
}

/** The next hot seat, from the one after the last, with a question of theirs not yet asked; the end when none is left. */
function nextTurn(room, now = Date.now()) {
  const st = room.st, order = playing(room), there = new Set(present(room, now).map(p => p.pid));
  // The hot seat goes to someone who is here; only when nobody here has a question left does anyone else get it.
  const ok = p => there.has(p.pid) || !order.some(x => there.has(x.pid) && unasked(room, x).length);
  for (let i = 1; i <= order.length; i++) {
    const idx = ((st.turn < 0 ? -1 : st.turn) + i) % order.length;
    const p = order[idx];
    if (!ok(p)) continue;
    const q = nextQuestion(room, p);
    if (q !== null) {
      Object.assign(st, { phase: 'question', turn: idx, hot: p.pid, q, answers: {}, card: null });
      return;
    }
  }
  Object.assign(st, { phase: 'end', hot: null, q: null, answers: {}, card: null });
}

function unasked(room, p) {
  const used = (p && room.st.used[p.pid]) || [];
  const left = [];
  for (let k = 0; k < ((p && p.n) || 0); k++) if (!used.includes(k)) left.push(k);
  return left;
}

function nextQuestion(room, p) {
  const used = room.st.used[p.pid] || (room.st.used[p.pid] = []);
  const left = unasked(room, p);
  if (!left.length) return null;
  const q = left[pick(left.length)];
  used.push(q);
  return q;
}

function reveal(room) {
  const st = room.st;
  st.phase = 'reveal';
  st.history.push({ hot: st.hot, q: st.q, a: st.answers });
  st.since += 1;
}

/** A player out of the game: their turn passes, and a round waiting only on them is revealed. */
function gone(room, p) {
  const st = room.st;
  p.gone = true;
  if (st.phase !== 'question') return;
  if (st.hot === p.pid) return nextTurn(room);
  const rest = present(room).filter(x => x.pid !== st.hot);
  if (rest.length && rest.every(x => st.answers[x.pid] !== undefined)) reveal(room);
}

/** One player's move. Who they are is their pid and token; the host is the first player. */
function act(id, body = {}, now = Date.now()) {
  const room = load(id, now);
  if (!room) return { error: 'This party has ended.' };
  const me = room.players.find(p => p.pid === body.pid);
  const h = hash(body.tok || '');
  if (!me || (me.tok !== h && me.tok2 !== h)) return { error: 'This link is not one of the party\'s players.' };
  const st = room.st, host = me.pid === room.players[0].pid, a = String(body.act || ''), was = st.phase;
  ids.set(room, id);
  // Their page closing: they're no longer waited on (the next poll reveals a round waiting only on them). Not a move.
  if (a === 'bye') { closed.set(id + '|' + me.pid, now); return { ok: true }; }
  seen.set(id + '|' + me.pid, now + 1);
  // Someone who left only comes back ("Rejoin"); a place emptied by "Delete everything" never does.
  if (me.gone && !(a === 'back' && me.box)) return { error: 'You left this party.', state: data(id, now).state };
  // The game never waits on the host's phone alone: the hot seat skips waiting and moves on from their own round,
  // and whoever a wild card names clears it. The host can do all of it.
  // A phone put down never stalls it either: once a reveal or a wild card has been up MOVE_ON_MS, anyone moves it on.
  // Nor on anyone whose page has closed: the host gone, anyone here starts; the one whose move it is gone, anyone moves on.
  const last = st.history[st.history.length - 1];
  const gonePid = pid => { const p = room.players.find(x => x.pid === pid); return !p || p.gone || !here(id, p, now); };
  const hostAway = gonePid(room.players[0].pid);
  const mayNext = host || (last && last.hot === me.pid) || (st.phase === 'card' && st.card && st.card.who === me.pid) || now - (st.t || 0) >= MOVE_ON_MS ||
    (st.phase === 'reveal' && last && gonePid(last.hot) && hostAway) || (st.phase === 'card' && st.card && gonePid(st.card.who) && (!last || gonePid(last.hot)) && hostAway);
  const others = () => present(room, now).filter(p => p.pid !== st.hot);
  if (a === 'start' && (host || hostAway) && st.phase === 'lobby') {
    if (present(room, now).length < 2) return { error: 'Psyche Party needs at least two players.' };
    nextTurn(room, now);
  } else if (a === 'answer' && st.phase === 'question' && me.pid !== st.hot) {
    const k = Number(body.k);
    if (!Number.isInteger(k) || k < 0 || k > 9) return { error: 'Pick one of the answers.' };
    // An answer to the question before the hot seat changed it is not an answer to this one.
    if (body.q !== undefined && Number(body.q) !== st.q) return { error: 'The question just changed.', state: data(id, now).state };
    st.answers[me.pid] = k;
    if (others().every(p => st.answers[p.pid] !== undefined)) reveal(room);
  } else if (a === 'change' && st.phase === 'question' && me.pid === st.hot) {
    // A change never costs the hot seat their turn: with no other question left, this one stays.
    const q = nextQuestion(room, me);
    if (q === null) return { error: 'No other questions left: this one is your last.', state: data(id, now).state };
    Object.assign(st, { q, answers: {} });
  } else if (a === 'skip' && (host || me.pid === st.hot) && st.phase === 'question') {
    reveal(room);
  } else if (a === 'next' && mayNext && (st.phase === 'reveal' || st.phase === 'card')) {
    if (st.phase === 'reveal' && st.since >= CARD_EVERY && pick(100) < 45) {
      const size = deck.NORMAL.length + (room.spicy ? deck.SPICY.length : 0);
      const order = present(room, now).length ? present(room, now) : playing(room);
      Object.assign(st, { phase: 'card', card: { i: pick(size), who: order[pick(order.length)].pid }, since: 0 });
    } else nextTurn(room, now);
  } else if (a === 'end' && host) {
    Object.assign(st, { phase: 'end', hot: null, q: null, answers: {}, card: null });
  } else if (a === 'spicy' && host) {
    room.spicy = !!body.k;
  } else if (a === 'leave' && !host) {
    gone(room, me);
  } else if (a === 'back' && me.gone) {
    me.gone = false;
    me.back = now;
  } else {
    return { error: 'That can\'t be done right now.', state: data(id, now).state };
  }
  if (st.phase !== was) st.t = now;
  st.ver += 1;
  store.kvSet(ROOMS, id, room);
  return { ok: true, state: data(id, now).state };
}

/** "Delete everything": the parties they started go, and they leave the others. */
function forget(userId) {
  for (const [id, room] of store.kvAll(ROOMS)) {
    if (!room || !Array.isArray(room.players)) continue;
    if (room.players[0] && room.players[0].user === userId) { store.kvDel(ROOMS, id); continue; }
    const p = room.players.find(x => x.user === userId);
    ids.set(room, id);
    if (p) { gone(room, p); p.box = null; p.user = null; room.st.ver += 1; store.kvSet(ROOMS, id, room); }
  }
}

function sweep(now = Date.now()) {
  for (const [id, room] of store.kvAll(ROOMS)) if (!live(room, now)) store.kvDel(ROOMS, id);
}

module.exports = { put, join, webJoin, data, act, sweep, forget, hash, KEEP_MS, MAX_PLAYERS, CARD_EVERY, MOVE_ON_MS, AWAY_MS };
