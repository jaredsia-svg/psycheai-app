'use strict';
// Psyche Party (README "Psyche Party"): a party game for two or more friends (no upper limit since release 294). Each player's
// skill locks their pop quiz's questions, first name and character in a box only the party's players can open (the key
// is in the party link after the #, which browsers never send); this server keeps the boxes and the game's turns, and
// sees only who answered which option number. One question per hot seat, the hot seat moving round every turn; the hot
// seat may change their question; the round waits for everyone unless the host skips; wild cards between questions.
// Release 293 (asked by Jared): a party can be started on the website too (webStart: the host is a browser player like
// any friend), every party has a room code to type at psycheai.io/party (a knock, which a player's page answers with the
// party's code locked to the knocking page, so the server never sees it), and the game is scored in points, not drinks.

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
const MIN_Q = 1, MAX_Q = 30;      // 12 Dec 2026: 30, so ➕ More questions can add to a place mid-game
      // 10 Dec 2026: a thin party read (one post) can go in with one question; Muse's helpers stop sooner
const KEEP_MS = 12 * 3600 * 1000;
const VOTE_EVERY = 3;          // a group round (README "Psyche Party": "Group rounds") after every this many hot-seat rounds (12 Dec 2026, asked by Jared: was 2)
const VOTE_MIN = 2;            // "who here" with at least this many players here (15 Dec 2026, asked by Jared: two can play it too, now that you can vote for yourself)
const CARD_EVERY = 4;          // (before 10 Dec 2026) a card after every this many questions; now two a game, see 'next'
const MOVE_ON_MS = 10000;      // after a reveal or a wild card has been up this long, anyone may move the game on
const COMING_MS = 20 * 60 * 1000;   // how long Muse's "questions coming" mark holds without questions (9 Dec 2026)
const AWAY_MS = 180000;        // a page that hasn't reached the server at all for this long is closed (a phone switched off)
const CODES = 'partyroom';     // a room code → the party's id (never its code, which opens the boxes)
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';      // no 0/O, 1/I/L: easy to read out and type
const CODE_LEN = 5;
const CODE_RX = new RegExp('^[' + CODE_ABC + ']{' + CODE_LEN + '}$');
const KNOCK_MS = 120000;       // a knock not let in by then is dropped
const KNOCKS_MAX = 8;          // knocks waiting on one party at once
const KNOCKS_PER_IP = 20, KNOCK_WINDOW_MS = 600000;      // tries of a room code from one address, every ten minutes
const STARTS_PER_IP = 10;      // web parties started from one address, every ten minutes
const PLAYERS_MOST = 40;       // 15 Dec 2026 (security review): places in one party, so a party link can't be flooded
const JOINS_PER_IP = 30;       // browser joins from one address, every ten minutes
const BAD_KNOCKS_MOST = 600;   // wrong room codes typed from anywhere, every ten minutes, before knocks pause for everyone
const SLOT_BOX_MAX = 16000;    // one gifted friend's questions, sealed again by the host's page once matched
const PUB = /^[A-Za-z0-9_-]{80,100}$/;      // a P-256 public key, raw and base64url (65 bytes: 87 characters)
const FRIENDS_BOX_MAX = 90000; // the host's questions about friends, locked (eight friends, six questions each)
const HAND_BOX_MAX = 8000;     // a player's answers to the prompts, locked (24 answers of 40 characters at most)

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

// 11 Dec 2026 (asked by Jared: faster): every change to a party goes through here, so a phone waiting on it (server.js,
// /party/data with w=1) is answered at once, whether the change came from a phone or from someone's Muse.
const watchers = new Set();
function setRoom(id, room) {
  store.kvSet(ROOMS, id, room);
  for (const f of watchers) { try { f(String(id)); } catch { /* a watcher never breaks a move */ } }
}
function onChange(fn) { watchers.add(fn); return () => watchers.delete(fn); }

function box(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.v !== 'e2e1') return null;
  const { n, c, t } = b;
  if (![n, c, t].every(x => typeof x === 'string' && B64.test(x)) || n.length !== 22 || t.length !== 43 || c.length > BOX_MAX) return null;
  return { v: 'e2e1', n, c, t };
}
const skillOnly = user => (user && user.via === 'skill' ? null : { error: 'Psyche Party is started in the PsycheAI skill, which locks it on the device.' });
// Tries from one address, in memory only (never stored): room codes typed, web parties started.
const tries = new Map();
function tooMany(kind, ip, most, now) {
  const k = kind + '|' + String(ip || '?'), t = (tries.get(k) || []).filter(x => now - x < KNOCK_WINDOW_MS);
  if (t.length >= most) { tries.set(k, t); return true; }
  t.push(now); tries.set(k, t);
  return false;
}
/** A new room code, not in use by a live party. */
function newCode(now) {
  for (let i = 0; i < 50; i++) {
    let c = '';
    for (let j = 0; j < CODE_LEN; j++) c += CODE_ABC[crypto.randomInt(CODE_ABC.length)];
    const was = store.kvGet(CODES, c);
    if (!was || !load(was, now)) return c;
  }
  return null;
}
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
  // nums: their box carries counts for "By the numbers" (1), and their ten motivations too (2); never the counts themselves.
  return { box: b, n, tok, nums: e.s === 1 || e.s === 2 ? e.s : 0 };
}

/** The host's skill opens a party: its id (a hash of the code), the host's locked box and their token's hash. */
function put(user, args = {}, now = Date.now()) {
  const no = skillOnly(user);
  if (no) return no;
  const id = ID.test(String((args.e2e || {}).id || '')) ? String(args.e2e.id) : null;
  // Release 293 (stage 5): the room opens at once, before the host's questions are written; their own join fills it.
  const p = player(args, true);
  if (!id || !p) return { error: 'The party is not valid: update PsycheAI and try again.' };
  if (load(id, now)) return { error: 'That party id is taken: start the party again.' };
  // One open party per host: a new one ends the last they started.
  for (const [k, room] of store.kvAll(ROOMS)) if (room && room.players && room.players[0] && room.players[0].user === user.id) store.kvDel(ROOMS, k);
  const code = newCode(now);
  if (code) store.kvSet(CODES, code, id);
  setRoom(id, { at: now, spicy: false, code, players: [{ pid: 'p1', user: user.id, ...p, at: now }], st: { phase: 'lobby', ver: 1, turn: -1, since: 0, history: [], used: {} } });
  return { ok: true, pid: 'p1' };
}

/** Questions about friends (release 294, asked by Jared): the host's skill adds a locked box of up to eight friends,
 *  each an Instagram handle, a first name and two questions, written by the host's Muse; only how many questions each
 *  friend has is in the clear. Added to only, so a friend's place in the list never moves. A player who picks their
 *  handle on the party page gets that friend's questions once they keep them. */
function friends(user, args = {}, now = Date.now()) {
  const no = skillOnly(user);
  if (no) return no;
  const e = args.e2e || {};
  const room = load(String(e.id || ''), now);
  if (!room || room.st.phase === 'end') return { error: 'This party has ended. Start a new one, then add your friends.' };
  const host = room.players[0];
  // A host who started on the website has the skill's token beside their page's once their Muse line is in (tok2, release 295).
  const t = String(args.tok || '');
  if (!host || host.user !== user.id || !t || (host.tok !== t && host.tok2 !== t)) return { error: 'Only the host can add questions about friends.' };
  const b = box(e.box), n = Array.isArray(e.n) ? e.n.map(Number) : null, was = (room.fr && room.fr.n) || [];
  if (!b || b.c.length > FRIENDS_BOX_MAX || !n || !n.length || n.length > deck.FRIENDS_MOST || n.length < was.length ||
      !n.every(x => Number.isInteger(x) && x >= 1 && x <= deck.FRIEND_QS) || was.some((x, i) => n[i] !== x)) return { error: 'Your friends\' questions could not be added: update PsycheAI and try again.' };
  room.fr = { box: b, n, by: (room.fr && room.fr.by) || {}, keep: (room.fr && room.fr.keep) || {}, slots: (room.fr && room.fr.slots) || {} };
  room.st.ver += 1;
  setRoom(String(e.id), room);
  return { ok: true, friends: n.length };
}
/** The friend a player picked as themselves (one each), and whether they kept the questions. */
const slotOf = (room, pid) => { const by = (room.fr && room.fr.by) || {}; const k = Object.keys(by).find(s => by[s] === pid); return k === undefined ? -1 : Number(k); };
// 11 Dec 2026 (asked by Jared): the host's questions about a player are stand-ins: once that player's own questions from
// Instagram are in, these are no longer asked (one already asked stays in the game's history); typed ones add to either.
const friendQs = (room, p) => { const s = p ? slotOf(room, p.pid) : -1; return s >= 0 && room.fr.keep[s] === true && !(p.n > 0) ? room.fr.n[s] : 0; };

/** A party started on the website (release 293, asked by Jared): the host is a browser player like any friend, their
 *  first name locked in their browser under the party's code, with no questions yet; their page makes the code. */
function webStart(body = {}, ip = null, now = Date.now()) {
  const id = String(body.id || '');
  const b = box(body.box);
  const tok = String(body.tok || ''), claim = String(body.claim || '');
  if (!ID.test(id) || !b || b.c.length > NAME_BOX_MAX || !TOK.test(tok) || !TOK.test(claim)) return { error: 'That didn\'t work. Reload the page and try again.' };
  if (tooMany('start', ip, STARTS_PER_IP, now)) return { error: 'Too many parties started from here. Try again in a few minutes.' };
  if (load(id, now)) return { error: 'That party id is taken: try again.' };
  const code = newCode(now);
  if (code) store.kvSet(CODES, code, id);
  setRoom(id, { at: now, spicy: false, code, players: [{ pid: 'p1', user: null, web: true, box: b, n: 0, tok: hash(tok), claim: hash(claim), at: now }],
                           st: { phase: 'lobby', ver: 1, turn: -1, since: 0, history: [], used: {} } });
  return { ok: true, pid: 'p1', room: code };
}

/** A room code typed at psycheai.io/party: a knock on the party, with the knocking page's public key. A page already in
 *  the party answers it (letin) with the party's code locked to that key, so the server never holds the code. */
function knock(room, body = {}, ip = null, now = Date.now()) {
  const c = String(room || '').toUpperCase();
  if (tooMany('knock', ip, KNOCKS_PER_IP, now)) return { error: 'Too many tries. Wait a few minutes and try again.' };
  if (((tries.get('knockbad|*') || []).filter(x => now - x < KNOCK_WINDOW_MS)).length >= BAD_KNOCKS_MOST) return { error: 'Too many tries right now. Wait a few minutes and try again.' };
  const id = CODE_RX.test(c) ? store.kvGet(CODES, c) : null;
  const r = id && load(id, now);
  if (!r || r.code !== c || r.st.phase === 'end') {
    // 15 Dec 2026 (security review): wrong codes from everywhere together are capped too, so trying every code from
    // many addresses runs out long before it finds a party. (Each join by code also needs the host's tap: letin.)
    tooMany('knockbad', '*', BAD_KNOCKS_MOST, now);
    return { error: 'No party has that code. Check it with the host.' };
  }
  const pub = String(body.pub || '');
  if (!PUB.test(pub)) return { error: 'That didn\'t work. Reload the page and try again.' };
  const ks = (r.knocks || []).filter(k => now - k.at < KNOCK_MS);
  if (ks.filter(k => !k.ans).length >= KNOCKS_MAX) return { error: 'Lots of people are joining right now. Try again in a moment.' };
  const k = crypto.randomBytes(16).toString('base64url');
  ks.push({ k, pub, at: now, ans: null });
  r.knocks = ks;
  r.st.ver += 1;
  setRoom(id, r);
  // 15 Dec 2026 (asked by Jared): the host's page key, so the knocking page can lock its first name to the host alone.
  return { ok: true, k, hpub: r.hpub || null };
}

/** The knocking page's first name, locked to the host's page key (hpub): the host sees who is joining. Once a knock. */
function knockName(room, k, body = {}, now = Date.now()) {
  const c = String(room || '').toUpperCase();
  const id = CODE_RX.test(c) ? store.kvGet(CODES, c) : null;
  const r = id && load(id, now);
  const kn = r && (r.knocks || []).find(x => x.k === String(k || '') && !x.ans && now - x.at < KNOCK_MS);
  const nb = box(body.nb);
  if (!kn || kn.nb || !nb || nb.c.length > 200) return { error: 'That didn\'t work. Type the code again.' };
  kn.nb = nb;
  r.st.ver += 1;
  setRoom(id, r);
  return { ok: true };
}

/** The knocking page asks whether it was let in: the party's code, locked to its key, once a player's page has. */
function knocked(room, k, now = Date.now()) {
  const c = String(room || '').toUpperCase();
  const id = CODE_RX.test(c) ? store.kvGet(CODES, c) : null;
  const r = id && load(id, now);
  const kn = r && (r.knocks || []).find(x => x.k === String(k || '') && now - x.at < KNOCK_MS);
  if (!kn) return { error: 'That try has run out. Type the code again.' };
  if (kn.ans && kn.ans.no) return { error: 'The host didn\'t let you in.' };
  return kn.ans ? { ok: true, ans: kn.ans } : { ok: true, wait: true };
}

/** A friend's skill joins: their locked box and token's hash. Joining again (a retry) keeps their place. */
function join(user, args = {}, now = Date.now()) {
  const no = skillOnly(user);
  if (no) return no;
  const id = String((args.e2e || {}).id || '');
  const room = load(id, now);
  if (!room || room.st.phase === 'end') return { error: 'This party has ended or the link is wrong. Ask your friend for a new one.' };
  // 9 Dec 2026 (asked by Jared): Muse has started writing their questions. Their place says so, and the game waits for
  // them, until the full set comes in (below), the mark is cleared (false), or COMING_MS passes. Nothing else changes.
  if (typeof args.coming === 'boolean') {
    const c0 = args.claim && typeof args.claim === 'object' ? args.claim : null;
    const at = (c0 && room.players.find(x => x.pid === String(c0.pid || '') && x.claim && x.claim === hash(String(c0.key || ''))))
      || room.players.find(x => x.user === user.id);
    if (!at) return { error: 'That place in the party couldn\'t be found. Paste the line from the party page again.' };
    at.coming = args.coming ? now : 0;
    room.st.ver += 1;
    setRoom(id, room);
    return { ok: true, pid: at.pid };
  }
  const p = player(args, true);
  if (!p) return { error: 'Your questions could not be added: update PsycheAI and try again.' };
  // The full set clears the mark; the quick first questions (args.quick) keep it, since more are on the way.
  const more = args.quick === true ? null : 0;
  // A browser guest making their Psyche (README "Psyche Party", release 281): their questions go to the place they have,
  // found by the one-time claim their page made, so their page, sips and score stay theirs.
  // A line pasted again after its place was claimed finds them by their account, as any rejoin does.
  const c = args.claim && typeof args.claim === 'object' ? args.claim : null;
  const seat = c && room.players.find(x => x.pid === String(c.pid || '') && x.claim && x.claim === hash(String(c.key || '')));
  if (c && !seat && !room.players.some(x => x.user === user.id)) return { error: 'That place in the party couldn\'t be found. Paste the line from the party page again.' };
  if (seat) {
    Object.assign(seat, { box: p.box, n: p.n, nums: p.nums, tok2: p.tok, user: user.id, claim: null, gone: false }, more === 0 ? { coming: 0 } : {});
    room.st.ver += 1;
    setRoom(id, room);
    return { ok: true, pid: seat.pid, claimed: true, host: seat === room.players[0] };
  }
  const mine = room.players.find(x => x.user === user.id);
  // A retry, or back after leaving. A place from the party page keeps its page's token: the skill's is beside it (tok2).
  if (mine) Object.assign(mine, { box: p.box, n: p.n, nums: p.nums, gone: false }, mine.web ? { tok2: p.tok } : { tok: p.tok }, more === 0 ? { coming: 0 } : {});
  else {
    if (room.players.length >= PLAYERS_MOST) return { error: 'This party is full.' };
    room.players.push({ pid: 'p' + (room.players.length + 1), user: user.id, ...p, at: now });
  }
  room.st.ver += 1;
  setRoom(id, room);
  return { ok: true, pid: (mine || room.players[room.players.length - 1]).pid, host: mine === room.players[0] };
}

/** A friend joining from the party page, with no PsycheAI: their first name, locked in their browser, and no questions,
 *  so they guess but never take the hot seat until their Psyche adds questions (a claim, above). */
function webJoin(id, body = {}, now = Date.now(), ip = null) {
  const room = load(id, now);
  if (!room || room.st.phase === 'end') return { error: 'This party has ended or the link is wrong. Ask your friend for a new one.' };
  if (room.players.length >= PLAYERS_MOST) return { error: 'This party is full.' };
  if (ip && tooMany('join', ip, JOINS_PER_IP, now)) return { error: 'Too many joins from here. Try again in a few minutes.' };
  const b = box(body.box);
  const tok = String(body.tok || ''), claim = String(body.claim || '');
  if (!b || b.c.length > NAME_BOX_MAX || !TOK.test(tok) || !TOK.test(claim)) return { error: 'That didn\'t work. Reload the page and try again.' };
  const pid = 'p' + (room.players.length + 1);
  room.players.push({ pid, user: null, web: true, box: b, n: 0, tok: hash(tok), claim: hash(claim), at: now });
  room.st.ver += 1;
  setRoom(id, room);
  return { ok: true, pid };
}

/** What every phone polls: the boxes, the game's state and the wild-card deck's size. Never a user id or a token. */
/** 15 Dec 2026 (security review): a page counts its player as here only with proof it holds their link: the first 16
 *  characters of its token's hash, which the server already keeps (never the token). Anyone else's pid is ignored. */
function presence(id, pid, k, now = Date.now()) {
  const room = load(id, now), p = room && pid && room.players.find(x => x.pid === pid);
  const ok = p && /^[0-9a-f]{16}$/.test(String(k || '')) && [p.tok, p.tok2].some(t => typeof t === 'string' && t.slice(0, 16) === k);
  return ok ? pid : null;
}

function data(id, now = Date.now(), pid = null) {
  const room = load(id, now);
  if (!room) return { error: 'This party has ended or the link is wrong.' };
  if (pid && room.players.some(p => p.pid === pid)) seen.set(id + '|' + pid, now);
  if (tidy(room, id, now)) { room.st.ver += 1; room.st.t = now; setRoom(id, room); }
  const st = room.st;
  const shown = { byHost: !!st.byHost, settled: st.phase !== 'question' || st.settled !== false || now - (st.qAt || 0) > 4000, over: !!st.over, game: st.game || 1, turns: [hotTurns(st), TURNS(playing(room).length)], phase: st.phase, ver: st.ver, lap: st.lap || 0, hot: st.hot || null, q: st.q === undefined ? null : st.q, g: st.phase === 'vote' ? st.g : null, final: (st.phase === 'vote' || st.phase === 'ww') && !!st.final, ww: st.phase === 'ww' ? st.ww : null, cd: st.cd || 0, history: st.history, card: st.card || null, cards: st.cards || [], grouped: !!st.roomed,
                  answered: Object.keys(st.answers || {}), answers: st.phase === 'reveal' ? st.answers : null,
                  left: st.phase === 'question' && st.hot ? unasked(room, room.players.find(p => p.pid === st.hot)).length : 0,
                  // 10 Dec 2026: the hot seat's unasked question numbers, so their own phone can pick one (written before
                  // built; light and deep laps went on 12 Dec 2026): numbers only, the server never learns a kind
                  leftK: st.phase === 'question' && st.hot ? unasked(room, room.players.find(p => p.pid === st.hot)) : [] };
  const knocks = (room.knocks || []).filter(k => !k.ans && now - k.at < KNOCK_MS).map(k => ({ k: k.k, pub: k.pub, nb: k.nb || null }));
  // A player's answers to the prompts (release 293): their own locked box (hbox), how many (hn), when each came in (hs,
  // which fixes the other answers and players its question is built from) and which were taken out (drop).
  return { players: room.players.map(p => ({ pid: p.pid, box: p.box, n: p.n, hbox: p.hbox || null, hn: p.hn || 0, hs: p.hs || [], drop: p.drop || [], at: p.at || 0,
                                             gone: !!p.gone, web: !!p.web, away: !p.gone && !here(id, p, now),
                                             card: !!p.card, coming: coming(p, now) || (!!p.copied && !p.n && now - p.copied < 600000), stale: !!p.coming && !coming(p, now) && !questionsOf(room, p),
                                             left: unasked(room, p).length })), host: hostOf(room).pid,      // left: how many of their questions are still to ask (release 295)
           spicy: room.spicy, mode: deck.modeOf(room.mode), stage: room.stage || null, state: shown, deck: { normal: deck.NORMAL.length, spicy: deck.SPICY.length, rounds: deck.ROUNDS.length }, ends: room.at + KEEP_MS,
           room: room.code || null, knocks, hpub: room.hpub || null, usf: room.usf || [],
           // Questions about friends (release 294): how many questions each, who is matched to which and kept them.
           // 15 Dec 2026 (security review): never the host's whole list, which only the host's page fetches (act 'fbox');
           // a friend's questions reach the other phones once the host matches them (slots, sealed again by the host's page).
           friends: room.fr ? { v: room.fr.box.t, n: room.fr.n, by: room.fr.by, keep: room.fr.keep, slots: room.fr.slots || {} } : null };
}

function playing(room) {
  return room.players.filter(p => !p.gone);
}

/** Players at the party now: in it, with its page open (lib/party.js AWAY_MS). */
function present(room, now = Date.now()) {
  return room.players.filter(p => !p.gone && here(ids.get(room), p, now));
}

/** 13 Dec 2026 (asked by Jared): a round waits for everyone in the game, away or not (a phone put down or switched
 *  off), until they answer or the host reveals; only someone who left isn't waited on. */
function waitFor(room) { return playing(room); }

/** A round is revealed once everyone it waits for has answered. True when it changed something. */
function tidy(room, id, now) {
  const st = room.st;
  ids.set(room, id);
  if (st.phase === 'ww') { const all = waitFor(room); if (all.length && all.every(p => st.answers[p.pid] !== undefined)) { wwReveal(room); return true; } return false; }
  if (st.phase !== 'question' && st.phase !== 'vote') return false;
  const want = waitFor(room).filter(p => p.pid !== st.hot);
  if (st.phase === 'vote') { if (want.length && want.every(p => st.answers[p.pid] !== undefined)) { tallyVote(room); return true; } return false; }
  if (want.length && want.every(p => st.answers[p.pid] !== undefined)) { reveal(room); return true; }
  return false;
}

/** 9 Dec 2026 (asked by Jared): the finale. Players with a Psyche character say so from their own page (act 'card'):
 *  the server holds only that yes, never the character, which stays in their locked box. */
const WW_MAX = 5;               // characters in "Who's who?"
// 9 Dec 2026 (asked by Jared: "can we just set total number of turns?"): a game has at most this many hot-seat turns,
// by the number playing, so a big group still finishes in about half an hour; questions left over are kept for
// "Play again".
// 12 Dec 2026 (asked by Jared): laps instead, a lap being one hot-seat turn each: six laps for two or three players,
// four for four to eight, three for nine to twelve, two for thirteen to twenty (so a big group still ends in under an hour).
const LAPS = n => n <= 3 ? 6 : n <= 8 ? 4 : n <= 12 ? 3 : 2;
const TURNS = n => Math.max(1, n) * LAPS(n);
const hotTurns = st => st.history.filter(r => r.hot && r.g === undefined && !r.ww).length;
const FINALE_MIN = 12;          // rounds played (questions, group rounds, wild cards) before the finale can start
const FINALE_COUNT = 2;         // group rounds of "🏁 Finale in N rounds" when someone still has no questions
const FINALE_WAIT_MS = 5 * 60 * 1000;   // the finale waits at most this long for questions Muse is writing
const writing = (p, now) => coming(p, now) && now - p.coming < FINALE_WAIT_MS;
/** Up to five players with a card, here now, in a random order. */
function wwCards(room, now) {
  const c = present(room, now).filter(p => p.card).map(p => p.pid);
  if (c.length < 2) return null;
  for (let j = c.length - 1; j > 0; j--) { const k = pick(j + 1); [c[j], c[k]] = [c[k], c[j]]; }
  return c.slice(0, WW_MAX);
}
function wwReveal(room) {
  const st = room.st;
  st.phase = 'reveal';
  st.history.push({ ww: st.ww, a: st.answers });
  st.answers = {};
}

/** The next hot seat, from the one after the last, with a question of theirs not yet asked; the end when none is left. */
function nextTurn(room, now = Date.now()) {
  const st = room.st, order = playing(room), there = new Set(present(room, now).map(p => p.pid));
  // 15 Dec 2026: turns go round by each player's place in the party (room.players, which never shrinks), so someone
  // leaving never moves the others along and makes the next one miss a turn.
  const all = room.players;
  const wasFinal = !!st.final;
  st.final = false;
  // 9 Dec 2026 (asked by Jared): the finale. Once every question has been asked, nobody's are still being written
  // (FINALE_WAIT_MS at most) and FINALE_MIN rounds have been played: if anyone still has no questions, FINALE_COUNT
  // group rounds of "🏁 Finale in N rounds" first (questions arriving meanwhile are asked, and the count starts again
  // after); then "Who's who?" with two or more characters in the room, else one last group round; then the end.
  // The host can start it any time (act 'finale').
  const played = st.history.length + (st.cards || []).length;
  const capped = hotTurns(st) >= TURNS(order.length);
  const asked = capped || !order.some(p => unasked(room, p).length || writing(p, now));
  if (!asked) st.cd = null;
  if (st.phase !== 'lobby' && order.length >= 2 && (wasFinal || st.finaleNow || (asked && played >= FINALE_MIN))) {
    const none = !capped && order.some(p => questionsOf(room, p) === 0);
    if (!wasFinal && !st.finaleNow && none && st.cd !== 0) {
      st.cd = st.cd == null ? FINALE_COUNT : st.cd - 1;
      const g = st.cd > 0 && there.size >= 2 ? nextGroup(room, there.size) : null;
      if (g !== null) { Object.assign(st, { phase: 'vote', hot: null, q: null, g, answers: {}, card: null, sinceVote: 0, filler: false }); return; }
      st.cd = 0;
    }
    // 13 Dec 2026 (asked by Jared): the game's one group question (Real talk, or Round the room with their Instagram)
    // comes last, just before the finale, once the questions run out. 15 Dec 2026 (asked by Jared): when the host
    // starts the finale, it goes straight to the characters, with no talk question first.
    if (!wasFinal && !st.finaleNow && !st.roomed && !st.talked && there.size >= 2) {
      const who = present(room, now);
      const i = couple(room) ? coupleCard(room, 3) ?? dealCard(room, 'room') : dealCard(room, pick(2) === 1 ? 'talk' : 'room');
      if (i !== undefined) {
        st.talked = true; st.roomed = st.history.length || 1;      // one a game, whichever it was
        Object.assign(st, { phase: 'card', card: { i, who: who[pick(who.length)].pid }, since: 0 });
        return;
      }
    }
    st.finaleNow = false;
    const ww = !wasFinal && !st.wwDone && there.size >= 2 ? wwCards(room, now) : null;
    if (ww) { Object.assign(st, { phase: 'ww', hot: null, q: null, ww, answers: {}, card: null, final: true, wwDone: true, cd: null }); return; }
    const g = !wasFinal && there.size >= 2 ? nextGroup(room, there.size) : null;
    if (g !== null) { Object.assign(st, { phase: 'vote', hot: null, q: null, g, answers: {}, card: null, sinceVote: 0, filler: false, final: true, cd: null }); return; }
    // 14 Dec 2026 (asked by Jared): a date night ends on one last card, after the characters: one thing you love about
    // each other that you've never said out loud.
    if (couple(room) && !st.loved && there.size >= 2) {
      const i = coupleCard(room, 4);
      st.loved = true;
      if (i !== undefined) {
        const who = present(room, now);
        Object.assign(st, { phase: 'card', hot: null, q: null, card: { i, who: who[pick(who.length)].pid }, answers: {}, final: true, cd: null });
        return;
      }
    }
    Object.assign(st, { phase: 'end', hot: null, q: null, answers: {}, card: null, cd: null });
    return;
  }
  if (st.phase !== 'lobby' && (st.sinceVote || 0) >= (couple(room) ? COUPLE_EVERY : VOTE_EVERY) && there.size >= 2) {
    // 14 Dec 2026 (asked by Jared: a date night): couples get a group round every two turns, and every second one is a
    // talk card (deck COUPLE_TALK), from the set that fits how far the night has gone, so it gets closer as it goes.
    // Every other one, so a night of two (six laps) has 💞 Us or a numbers round, then a card, by turns.
    if (couple(room)) {
      st.cgTurn = (st.cgTurn || 0) + 1;
      const i = st.cgTurn % 2 === 0 ? coupleCard(room, setNow(room)) : undefined;
      if (i !== undefined) {
        const who = present(room, now);
        Object.assign(st, { phase: 'card', hot: null, q: null, card: { i, who: who[pick(who.length)].pid }, answers: {}, sinceVote: 0, since: 0 });
        return;
      }
    }
    const g = nextGroup(room, there.size);
    if (g !== null) { Object.assign(st, { phase: 'vote', hot: null, q: null, g, answers: {}, card: null, sinceVote: 0, filler: false }); return; }
  }
  // 13 Dec 2026 (asked by Jared): every player keeps their hot-seat turns, away or not; the round waits for the
  // others' answers as usual, and the host can reveal.
  const ok = () => true;
  for (let i = 1; i <= (capped ? 0 : all.length); i++) {
    const idx = ((st.turn < 0 ? -1 : st.turn) + i) % all.length;
    const p = all[idx];
    if (p.gone || !ok(p)) continue;
    const q = nextQuestion(room, p);
    if (q !== null) {
      // 10 Dec 2026 (asked by Jared): nobody sees a question swapped in front of them. Until the hot seat's phone has
      // settled it ('pick' or 'keep'), or 4 seconds pass, phones show the turn without the question.
      // 11 Dec 2026 (asked by Jared): a lap is one turn round everyone; the phones ask light questions on even laps, deep
      // on odd ones, so the whole room goes light, then deep, then light again.
      const lap = (st.lap || 0) + (st.turn >= 0 && idx <= st.turn ? 1 : 0);
      // oAt: when the options show (the hot seat settles it, or 4 seconds pass); aT: when each answer came in, for the
      // first right answer's bonus (15 Dec 2026).
      const qAt = Date.now();
      Object.assign(st, { phase: 'question', turn: idx, lap, hot: p.pid, q, answers: {}, card: null, settled: false, qAt, oAt: qAt + 4000, aT: {} });
      return;
    }
  }
  // Nobody has questions left (release 293: none yet, or every one asked): the room plays group rounds and wild cards
  // until someone's questions arrive (from Muse, or added by hand any time), and goes on so until the host ends it.
  const g = there.size >= 2 ? nextGroup(room, there.size) : null;
  if (g !== null) { Object.assign(st, { phase: 'vote', hot: null, q: null, g, answers: {}, card: null, sinceVote: 0, filler: true }); return; }
  Object.assign(st, { phase: 'end', hot: null, q: null, answers: {}, card: null });
}

/** A card of this kind (room or talk) from the top of the deck, best first, never twice, never an idea already dealt
 *  this party while another is left; never the one being swapped out. Marked used. */
function dealCard(room, type, not) {
  const st = room.st, cn = deck.NORMAL.length, cs = deck.SPICY.length, cfit = k => deck.fits('c', k, room.mode, room.spicy, room.stage);
  const deal = deck.interleave(order(room, 'c', range(0, cn).concat(range(cn + cs, CARDS.length - cn - cs)).filter(cfit)),
                               room.spicy ? order(room, 'cs', range(cn, cs).filter(cfit)) : []);
  let used = st.cUsed || (st.cUsed = []);
  const want = k => CARDS[k][0] === type && k !== not && CARDS[k][2] === undefined;      // a date night's sets go through coupleCard
  if (!deal.some(k => want(k) && !used.includes(k))) used = st.cUsed = used.filter(k => k === not);
  const seen = ideasDealt(st);      // release 295: an idea already dealt this party waits for another
  const i = deal.find(k => want(k) && !used.includes(k) && fresh(seen, CARDS[k][1])) ?? deal.find(k => want(k) && !used.includes(k)) ?? deal.find(want);
  if (i !== undefined) used.push(i);
  return i;
}

const couple = room => deck.modeOf(room.mode) === 'couple';
const COUPLE_EVERY = 2;
/** How close the night has got: set 1 for the first 40% of the turns, set 2 to 75%, then set 3. */
function setNow(room) {
  const f = hotTurns(room.st) / TURNS(playing(room).length);
  return f < 0.4 ? 1 : f < 0.75 ? 2 : 3;
}
/** A couples talk card of this set (deck COUPLE_TALK), in order, never twice; for sets 1 to 3, the next set's when this
 *  one is used up. Marked used. */
function coupleCard(room, set_, only = false) {
  const used = room.st.cUsed || (room.st.cUsed = []);
  for (let s_ = set_; s_ <= (set_ === 4 || only ? set_ : 3); s_++) {
    // The love card closes every date night, a second game's too (15 Dec 2026), so it is never used up.
    const i = CARDS.findIndex((c, k) => c[0] === 'talk' && c[2] === s_ && deck.fits('c', k, room.mode, false, room.stage) && (s_ === 4 || !used.includes(k)));
    if (i >= 0) { used.push(i); return i; }
  }
  return undefined;
}

/** Every group question, the spicy ones last (lib/partydeck.js ROUNDS). */
const ROUNDS = deck.ALL_ROUNDS;
const kindOf = g => (ROUNDS[g] || [])[0];
const CARDS = deck.ALL_CARDS;
/** The ideas already dealt this party, from its group rounds and wild cards (lib/partydeck.js ALIKE, release 295). */
function ideasDealt(st) {
  const out = new Set();
  for (const g of st.gUsed || []) for (const k of deck.alike((ROUNDS[g] || [])[1])) out.add(k);
  for (const c of st.cUsed || []) for (const k of deck.alike((CARDS[c] || [])[1])) out.add(k);
  return out;
}
const fresh = (seen, text) => !deck.alike(text).some(k => seen.has(k));
const TWISTS = ['small', 'small', 'big', 'a', 'b'];     // who scores after a choice of two, drawn after the votes

/** Best first, shuffled within each five (asked by Jared): this party's order of a list of indices, drawn once and kept
 *  on the room, so every phone and every round sees the same one. */
function order(room, key, idxs, fixed = 0) {
  const p = room.st.perm || (room.st.perm = {});
  if (!Array.isArray(p[key]) || p[key].length !== idxs.length || !idxs.every(i => p[key].includes(i))) {
    const out = idxs.slice(0, fixed);      // 12 Dec 2026: the ones Jared picked come first, in order
    for (let i = fixed; i < idxs.length; i += 5) {
      const chunk = idxs.slice(i, i + 5);
      for (let j = chunk.length - 1; j > 0; j--) { const k = pick(j + 1); [chunk[j], chunk[k]] = [chunk[k], chunk[j]]; }
      out.push(...chunk);
    }
    p[key] = out;
  }
  return p[key];
}
const range = (from, n) => Array.from({ length: n }, (_, i) => from + i);

/** The next group question not yet asked this party: the kinds in turn (who, rather, take), best first, from the
 *  everyday list and, with the spicy deck on, the spicy one by turns; another kind when one runs out. */
function nextGroup(room, here = VOTE_MIN, swap = false) {
  const st = room.st;
  const used = st.gUsed || (st.gUsed = []);
  // Dealt from the top of each kind's list, best first and shuffled within each five: the first unused of this turn's
  // kind, or of the next kind that has one left.
  // 10 Dec 2026: only the rounds that suit who's playing (deck.fits: Friends, Family, Colleagues, Couples), the spicy
  // ones by turns when that's on, and the group's own rounds after the everyday ones of each kind.
  const n = deck.ROUNDS.length, sp = deck.ROUNDS_SPICY.length, fit = i => deck.fits('g', i, room.mode, room.spicy, room.stage);
  const of = k => deck.interleave(order(room, 'g' + k, range(0, n).concat(range(n + sp, ROUNDS.length - n - sp)).filter(i => kindOf(i) === k && fit(i)), k === 'guess' ? deck.GUESS_FIXED : 0),
                                   room.spicy ? order(room, 's' + k, range(n, sp).filter(i => kindOf(i) === k && fit(i))) : []);
  const turn = st.gTurn || 0;
  st.gTurn = turn + 1;
  // 10 Dec 2026 (asked by Jared, README "By the numbers"): with three or more playing whose boxes carry counts, every
  // other group round is one of these, in order: night owl and both motivations (each ends on a chart), then most
  // posts and globetrotter, which a short game shows on the rhythm board instead (10 Dec 2026, asked by Jared).
  if (turn % 2 === 0 && !swap) {
    const has = lv => playing(room).filter(p => (p.nums || 0) >= lv && !p.gone).length >= NUMS_MIN;
    const gN = deck.NUMS.map((x, i) => deck.NUMS_AT + i).find(i => !used.includes(i) && has(/^mot/.test(ROUNDS[i][1]) ? 2 : 1));
    if (gN !== undefined) {
      used.push(gN);
      return gN;
    }
  }
  let g = null;
  // 14 Dec 2026 (asked by Jared): a date night plays 💞 Us rounds, the spicy ones by turns with the spicy deck on.
  if (couple(room)) {
    // 14 Dec 2026: with the rounds for their stage (deck.US_STAGE), and only those that fit it.
    const us = deck.interleave(order(room, 'us', range(deck.US_AT, deck.US.length).concat(range(deck.US_STAGE_AT, deck.US_STAGE.length))).filter(fit),
                               room.spicy ? order(room, 'uss', range(deck.US_SPICY_AT, deck.US_SPICY.length)).filter(fit) : []);
    // 15 Dec 2026: the second and third Us rounds are from Instagram, when the phones found who posts whom (act 'usf').
    const uf = (room.usf || []).filter(i => !used.includes(i) && fit(i)), usDone = used.filter(i => ['us', 'usf'].includes(kindOf(i))).length;
    if (uf.length && usDone >= 1) { used.push(uf[0]); return uf[0]; }
    g = us.find(i => !used.includes(i)) ?? null;
    if (g !== null) { used.push(g); return g; }
  }
  // 12 Dec 2026 (asked by Jared): each kind at most KIND_CAP times a game; then would you rather (deck.FALLBACK).
  const dealt = k => st.history.filter(r => r.g !== undefined && !r.ww && kindOf(r.g) === k).length;
  const open_ = deck.KINDS.filter((k, i, a) => a.indexOf(k) === i && (k !== 'who' || here >= VOTE_MIN) && dealt(k) < deck.KIND_CAP);      // with two, each could only vote for the other
  const ks = open_.length ? deck.KINDS.filter(k => open_.includes(k)) : [deck.FALLBACK];
  // Release 295 (asked by Jared): never an idea already dealt this party (ALIKE); only when none is left, any unused one.
  const seen = ideasDealt(st);
  for (const ok of [i => fresh(seen, ROUNDS[i][1]), () => true]) {
    for (let t = 0; t < ks.length && g === null; t++) {
      const k = ks[((st.kTurn || 0) + t) % ks.length];      // the usual kinds keep their own turn, so all four come up
      g = of(k).find(i => !used.includes(i) && ok(i)) ?? null;
    }
    if (g !== null) break;
  }
  if (g === null && !ks.includes(deck.FALLBACK)) g = of(deck.FALLBACK).find(i => !used.includes(i)) ?? null;
  // 12 Dec 2026: with only who here and closest guess, two players waiting for their questions could use up all six
  // closest guesses; the lists then start again, as the wild cards do, rather than ending the party.
  const any_ = ks.concat(deck.FALLBACK);
  if (g === null && !swap && used.some(i => any_.includes(kindOf(i)))) {
    st.gUsed = used.filter(i => !any_.includes(kindOf(i)));
    st.gTurn = turn;
    return nextGroup(room, here, swap);
  }
  if (g === null) return null;
  used.push(g);
  st.kTurn = (st.kTurn || 0) + 1;
  return g;
}

/** A "who here" count (votes per player): whoever got the most votes scores a point (a tie, all of them). */
const NUMS_MIN = 2;      // 11 Dec 2026 (asked by Jared): two players are enough (was 3)
/** A "By the numbers" round's answer is in the players' locked boxes, which only their phones open: the page scores it. */
function topVoted(n = {}) {
  const most = Math.max(0, ...Object.values(n));
  return most ? Object.keys(n).filter(k => n[k] === most) : [];
}

/** Who scores a point after a group round: nobody for "who here" (15 Dec 2026); for a choice of two, the side the twist
 *  picks (the smaller side, the bigger side, or one by the dice), everyone who voted on a tie, nobody when all agree;
 *  in "think like the room", whoever picked the most popular choice (two or more of them); in "closest guess", whoever
 *  guessed nearest the room's average. */
function groupScorers(r) {
  if (!r || r.g === undefined || kindOf(r.g) === 'nums' || kindOf(r.g) === 'usf') return [];      // the page scores it, from the locked boxes
  if (kindOf(r.g) === 'who') return [];      // 15 Dec 2026 (asked by Jared): just for fun, no points; anyone can vote for themselves
  if (kindOf(r.g) === 'us') {      // in sync: both picked the same one, +1 each
    const by = r.by || {}, ps = Object.keys(by);
    return ps.length >= 2 && ps.every(p => by[p] === by[ps[0]]) ? ps : [];
  }
  if (kindOf(r.g) === 'crowd') {
    const by = r.by || {}, n = {};
    Object.values(by).forEach(v => { n[v] = (n[v] || 0) + 1; });
    const most = Math.max(0, ...Object.values(n));
    return most < 2 ? [] : Object.keys(by).filter(p => n[by[p]] === most);
  }
  if (kindOf(r.g) === 'guess') {
    const by = r.by || {}, ps = Object.keys(by);
    if (!ps.length) return [];
    const avg = ps.reduce((a, p) => a + by[p][0], 0) / ps.length;
    const off = p => Math.abs(by[p][1] - avg), best = Math.min(...ps.map(off));
    return ps.filter(p => off(p) === best);
  }
  // Which side scores is drawn once all the votes are in (r.d), so nobody can play it safe: the smaller side, the bigger
  // side, or one side by the dice. A tie in size means everyone, for the first two; all on one side, the smaller is nobody.
  // (10 Dec 2026, asked by Jared: back to this, after trying a second call of which side most people pick.)
  const by = r.by || {}, a = Object.keys(by).filter(p => by[p] === 'a'), b = Object.keys(by).filter(p => by[p] === 'b');
  const d = r.d || 'small';
  if (d === 'a') return a;
  if (d === 'b') return b;
  if (a.length === b.length) return a.concat(b);
  if (d === 'big') return a.length > b.length ? a : b;
  return !a.length || !b.length ? [] : a.length < b.length ? a : b;
}

function tallyVote(room) {
  const st = room.st;
  const n = {};
  for (const v of Object.values(st.answers || {})) n[v] = (n[v] || 0) + 1;
  st.phase = 'reveal';
  // A "who here" round keeps only the count and who voted: who voted for whom is never stored or shown ("Nobody sees
  // who voted for whom"). A choice of two keeps each side, since a side scores and the room sees who chose what.
  const k = kindOf(st.g), who = Object.keys(st.answers || {});
  // "Think like the room" and "closest guess" keep each answer, which the reveal needs (the room's average, the choices).
  // 15 Dec 2026: a numbers round keeps who was in the game (ps), so its answer, worked out on the phones from their
  // locked counts, never changes when someone joins or leaves later.
  st.history.push(k === 'who' ? { g: st.g, n, who } : k === 'rather' ? { g: st.g, n, by: st.answers, who, d: TWISTS[pick(TWISTS.length)] } :
    k === 'nums' ? { g: st.g, by: st.answers, who, ps: playing(room).map(p => p.pid) } : { g: st.g, by: st.answers, who });
  // A filler round (nobody here has questions yet) counts towards the next wild card, two to a round.
  if (st.filler) st.since = (st.since || 0) + 2;
  st.answers = {};
}

/** Muse is writing their questions (lib/party.js join, coming). */
const coming = (p, now) => !!(p && p.coming && now - p.coming < COMING_MS);

/** How many questions a player has in all: their own, typed by hand and about them as a friend. */
function questionsOf(room, p) {
  return ((p && p.n) || 0) + ((p && p.hn) || 0) + friendQs(room, p);
}

function unasked(room, p) {
  const used = (p && room.st.used[p.pid]) || [];
  const left = [];
  for (let k = 0; k < ((p && p.n) || 0); k++) if (!used.includes(k)) left.push(k);
  for (let k = deck.HAND_AT; k < deck.HAND_AT + ((p && p.hn) || 0); k++) if (!used.includes(k)) left.push(k);
  for (let k = deck.FRIEND_AT; k < deck.FRIEND_AT + friendQs(room, p); k++) if (!used.includes(k)) left.push(k);
  return left;
}

function nextQuestion(room, p) {
  const used = room.st.used[p.pid] || (room.st.used[p.pid] = []);
  const left = unasked(room, p);
  if (!left.length) return null;
  // 9 Dec 2026 (asked by Jared: "mix up the type of questions asked every round"): the skill lays each box out with
  // its kinds taking turns (party_box), and each player starts at their own point in it, spread over the list by
  // their place in the party, then goes on in order: players in a row get different kinds, and a game covers many.
  // The server never learns a kind: only the order of numbers it already had.
  const order = playing(room), o = Math.max(0, order.findIndex(x => x.pid === p.pid));
  const stride = Math.max(1, Math.floor(((p.n || 0) || left.length) / Math.max(1, order.length)));
  const q = left[(o * stride) % left.length];
  used.push(q);
  return q;
}

function reveal(room) {
  const st = room.st;
  st.phase = 'reveal';
  // ms: how long after the options showed each answer came in (15 Dec 2026, asked by Jared: the first right answer
  // scores 2). Times only: the server can't read which answer is right; the page finds the first right one.
  const t0 = st.oAt || 0, ms = {};
  for (const p of Object.keys(st.answers || {})) ms[p] = Math.max(0, ((st.aT || {})[p] ?? t0) - t0);
  st.history.push({ hot: st.hot, q: st.q, a: st.answers, ms });
  st.aT = {};
  st.since += 1;
  st.sinceVote = (st.sinceVote || 0) + 1;
}

/** A player out of the game: their turn passes, and a round waiting only on them is revealed. */
// 14 Dec 2026 (asked by Jared): the host can leave mid-game and hand the host's buttons to another player. The
// party's starter stays players[0] (their Muse adds questions about friends); the buttons follow hostPid.
function hostOf(room) {
  return (room.hostPid && room.players.find(x => x.pid === room.hostPid)) || room.players[0];
}

function gone(room, p) {
  const st = room.st;
  p.gone = true;
  if (st.phase === 'vote') {
    // Their vote, if any, still counts; votes for them stand too (they were voted for before leaving).
    const rest = waitFor(room);
    if (rest.length && rest.every(x => st.answers[x.pid] !== undefined)) tallyVote(room);
    return;
  }
  if (st.phase === 'ww') {
    const rest = waitFor(room);
    if (rest.length && rest.every(x => st.answers[x.pid] !== undefined)) wwReveal(room);
    return;
  }
  if (st.phase !== 'question') return;
  if (st.hot === p.pid) return nextTurn(room);
  const rest = waitFor(room).filter(x => x.pid !== st.hot);
  if (rest.length && rest.every(x => st.answers[x.pid] !== undefined)) reveal(room);
}

/** One player's move. Who they are is their pid and token; the host is the first player. */
function act(id, body = {}, now = Date.now()) {
  const room = load(id, now);
  if (!room) return { error: 'This party has ended.' };
  const me = room.players.find(p => p.pid === body.pid);
  const h = hash(body.tok || '');
  if (!me || (me.tok !== h && me.tok2 !== h)) return { error: 'This link is not one of the party\'s players.' };
  const st = room.st, host = me.pid === hostOf(room).pid, a = String(body.act || ''), was = st.phase;
  ids.set(room, id);
  // Their page closing: they're no longer waited on (the next poll reveals a round waiting only on them). Not a move.
  if (a === 'bye') { closed.set(id + '|' + me.pid, now); return { ok: true }; }
  // 15 Dec 2026 (security review): the host's whole list of gifted friends goes only to the host's own page.
  if (a === 'fbox') return host && room.fr ? { ok: true, box: room.fr.box } : { error: 'That can\'t be done right now.' };
  seen.set(id + '|' + me.pid, now + 1);
  // Someone who left only comes back ("Rejoin"); a place emptied by "Delete everything" never does.
  if (me.gone && !(a === 'back' && me.box)) return { error: 'You left this party.', state: data(id, now).state };
  // The game never waits on the host's phone alone: the hot seat skips waiting and moves on from their own round,
  // and whoever a wild card names clears it. The host can do all of it.
  // A phone put down never stalls it either: once a reveal or a wild card has been up MOVE_ON_MS, anyone moves it on.
  // Nor on anyone whose page has closed: the host gone, anyone here starts; the one whose move it is gone, anyone moves on.
  const last = st.history[st.history.length - 1];
  const gonePid = pid => { const p = room.players.find(x => x.pid === pid); return !p || p.gone || !here(id, p, now); };
  const hostAway = gonePid(hostOf(room).pid);
  const mayNext = host || (last && last.hot === me.pid) || (st.phase === 'reveal' && last && last.g !== undefined && (kindOf(last.g) === 'who' ? topVoted(last.n) : groupScorers(last)).includes(me.pid)) || (st.phase === 'card' && st.card && st.card.who === me.pid) || now - (st.t || 0) >= MOVE_ON_MS ||
    (st.phase === 'reveal' && last && (last.g !== undefined ? groupScorers(last).every(gonePid) : gonePid(last.hot)) && hostAway) || (st.phase === 'card' && st.card && gonePid(st.card.who) && (!last || gonePid(last.hot)) && hostAway);
  const others = () => waitFor(room).filter(p => p.pid !== st.hot);
  if (a === 'start' && (host || hostAway) && st.phase === 'lobby') {
    if (present(room, now).length < 2) return { error: 'Psyche Party needs at least two players.' };
    nextTurn(room, now);
  } else if (a === 'answer' && st.phase === 'question' && me.pid !== st.hot) {
    const k = Number(body.k);
    if (!Number.isInteger(k) || k < 0 || k > 9) return { error: 'Pick one of the answers.' };
    // An answer to the question before the hot seat changed it is not an answer to this one.
    if (body.q !== undefined && Number(body.q) !== st.q) return { error: 'The question just changed.', state: data(id, now).state };
    st.answers[me.pid] = k;
    (st.aT || (st.aT = {}))[me.pid] = now;      // a changed answer counts from its last change
    if (others().every(p => st.answers[p.pid] !== undefined)) reveal(room);
  } else if (a === 'vote' && st.phase === 'vote') {
    // A group round: a vote for someone else playing, one of the two choices, one of six, or two numbers (their own, and
    // their guess at the room's average). Changing it before the reveal is fine.
    const k = kindOf(st.g), R = ROUNDS[st.g] || [];
    if (body.g !== undefined && Number(body.g) !== st.g) return { error: 'The question just changed.', state: data(id, now).state };
    let v;
    if (k === 'guess') {
      if (st.answers[me.pid] !== undefined) return { error: 'Your numbers are locked in.', state: data(id, now).state };      // 11 Dec 2026 (asked by Jared)
      const x = body.v && typeof body.v === 'object' ? body.v : {}, own = Number(x.own), est = Number(x.guess), top = Number(R[2]) || 100;
      if (![own, est].every(n => Number.isInteger(n) && n >= 0 && n <= top)) return { error: 'Type two whole numbers from 0 to ' + top + '.' };
      v = [own, est];
    } else {
      v = String(body.v || '');
      if (k === 'nums' ? !playing(room).some(p => p.pid === v) : k === 'us' || k === 'usf' ? !playing(room).some(p => p.pid === v) :      // 13 Dec 2026: anyone in the game can be picked in a numbers round
         k === 'who' ? !playing(room).some(p => p.pid === v) : k === 'crowd' ? !/^[0-5]$/.test(v) || Number(v) >= (R[2] || []).length : v !== 'a' && v !== 'b')
        return { error: k === 'nums' || k === 'us' || k === 'usf' ? 'Pick one of the players shown.' : k === 'who' ? 'Pick one of the players shown.' : k === 'crowd' ? 'Pick one of the six.' : 'Pick one of the two.' };
    }
    st.answers[me.pid] = v;
    const all = waitFor(room);
    if (all.every(p => st.answers[p.pid] !== undefined)) tallyVote(room);
  } else if (a === 'change' && st.phase === 'question' && me.pid === st.hot) {
    // A change never costs the hot seat their turn: with no other question left, this one stays.
    const q = nextQuestion(room, me);
    if (q === null) return { error: 'No other questions left: this one is your last.', state: data(id, now).state };
    Object.assign(st, { q, answers: {}, settled: true, oAt: now, aT: {} });
  } else if (a === 'pick' && st.phase === 'question' && me.pid === st.hot && !Object.keys(st.answers || {}).length) {
    // 10 Dec 2026 (asked by Jared: light and deep take turns): the hot seat's own phone, which can read their questions,
    // swaps the one drawn for another of theirs still unasked, of the turn's level. Only a number crosses: the one it
    // replaces goes back to unasked.
    const k = Number(body.k), left = unasked(room, me);
    if (!Number.isInteger(k) || !left.includes(k)) return { error: 'That question can\'t be picked now.', state: data(id, now).state };
    const used = st.used[me.pid] || (st.used[me.pid] = []), at = used.lastIndexOf(st.q);
    if (at >= 0) used.splice(at, 1);
    used.push(k);
    st.q = k; st.settled = true; st.oAt = Math.min(st.oAt || now, now);
  } else if (a === 'unfit' && st.phase === 'question' && me.pid === st.hot && !Object.keys(st.answers || {}).length) {
    // 14 Dec 2026 (asked by Jared): who's playing decides what's asked. The hot seat's phone, which alone can read their
    // questions, finds none left that suits this party (Family, Colleagues, Couples) and sends which ones: they're set
    // aside for this party, uncounted, and the turn passes. Only numbers cross.
    const left = unasked(room, me), v = Array.isArray(body.v) ? body.v.map(Number) : [];
    if (!v.every(k => Number.isInteger(k) && (left.includes(k) || k === st.q))) return { error: 'Those questions can\'t be set aside now.', state: data(id, now).state };
    const used = st.used[me.pid] || (st.used[me.pid] = []);
    for (const k of v) if (!used.includes(k)) used.push(k);
    nextTurn(room, now);
  } else if (a === 'keep' && st.phase === 'question' && me.pid === st.hot) {
    st.settled = true; st.oAt = Math.min(st.oAt || now, now);
  } else if (a === 'skip' && (host || hostAway || me.pid === st.hot) && st.phase === 'question') {
    reveal(room);
  } else if (a === 'skip' && (host || hostAway) && st.phase === 'vote') {
    tallyVote(room);
  } else if (a === 'finale' && host && st.phase !== 'lobby' && st.phase !== 'end' && !st.final && !(last && last.ww && st.phase === 'reveal')) {
    // The host starts the finale now: "Who's who?" or one last group round, then the end.
    st.finaleNow = true;
    nextTurn(room, now);
  } else if (a === 'card' && body.k === true) {
    // Their own page found a Psyche character in their own locked box: only this yes reaches the server.
    me.card = true;
  } else if (a === 'ww' && st.phase === 'ww') {
    // "Who's who?": one pick per character, a friend's pid, or null for their own character (never theirs to guess).
    // 13 Dec 2026 (asked by Jared): their own character is theirs to guess too, and they can pick themselves for any.
    const v = Array.isArray(body.v) ? body.v : null, ok = pid => playing(room).some(p => p.pid === pid);
    if (!v || v.length !== st.ww.length || v.some(x => !(x === null || ok(x)))) return { error: 'Pick a player for each character.' };
    st.answers[me.pid] = v.map(x => x === null ? null : String(x));
    if (waitFor(room).every(p => st.answers[p.pid] !== undefined)) wwReveal(room);
  } else if (a === 'skip' && (host || hostAway) && st.phase === 'ww') {
    wwReveal(room);
  } else if (a === 'next' && mayNext && (st.phase === 'reveal' || st.phase === 'card')) {
    // 12 Dec 2026 (asked by Jared: "only 1 group question in each game"): one a game, either 🔄 Round the room (their
    // Instagram) or 💬 Real talk, at random; since 13 Dec 2026 it comes last, before the finale (nextTurn).
    nextTurn(room, now);
  } else if (a === 'swapcard' && host && st.phase === 'card' && st.card) {
    // 11 Dec 2026 (asked by Jared): the host swaps a group question the room doesn't like. Since 13 Dec 2026 a swap
    // alternates: Real talk for Round the room (show and tell, from their Instagram) and back, else another of its kind.
    const kind_ = (CARDS[st.card.i] || [])[0] || 'room', other_ = kind_ === 'talk' ? 'room' : kind_ === 'room' ? 'talk' : kind_;
    // 15 Dec 2026: a date night's talk card swaps for the next one of its own set, never a later set or the love card.
    const set_ = (CARDS[st.card.i] || [])[2];
    const i = set_ !== undefined ? coupleCard(room, set_, true) ?? dealCard(room, 'room', st.card.i)
      : couple(room) && other_ === 'talk' ? coupleCard(room, setNow(room)) ?? dealCard(room, kind_, st.card.i)
      : dealCard(room, other_, st.card.i) ?? dealCard(room, kind_, st.card.i);
    if (i === undefined || i === st.card.i) return { error: 'No other card of this kind left.', state: data(id, now).state };
    st.card = { i, who: st.card.who };
  } else if (a === 'swapg' && host && st.phase === 'vote' && !Object.keys(st.answers || {}).length && kindOf(st.g) !== 'nums') {
    // 11 Dec 2026 (asked by Jared): the host swaps a group round before anyone has answered it.
    const g = nextGroup(room, present(room, now).length, true);
    if (g === null) return { error: 'No other group round left.', state: data(id, now).state };
    st.g = g;
  } else if ((a === 'done' || a === 'pass') && st.phase === 'card' && st.card && (st.card.who === me.pid || host) && !['rule', 'room', 'talk'].includes((CARDS[st.card.i] || [])[0])) {
    // A wild card (release 293, asked by Jared; Show & tell since 10 Dec 2026): done is +1, skipped is −1, then the next question.
    (st.cards || (st.cards = [])).push({ i: st.card.i, who: st.card.who, ok: a === 'done' });
    nextTurn(room, now);
  } else if (a === 'usf' && host && Array.isArray(body.k) && body.k.length <= deck.US_FACT.length &&
             body.k.every(i => Number.isInteger(i) && i >= deck.US_FACT_AT && i < deck.US_FACT_AT + deck.US_FACT.length)) {
    // 15 Dec 2026 (asked by Jared): which Us rounds from Instagram have an answer, worked out on the host's page from both
    // players' locked boxes. Only round numbers: never who posted whom.
    room.usf = [...new Set(body.k)];
  } else if (a === 'hpub' && host && PUB.test(String(body.k || ''))) {
    // 15 Dec 2026 (asked by Jared): the host's page key, for the names of friends joining by room code (knockName).
    room.hpub = String(body.k);
  } else if (a === 'deny' && host) {
    // 15 Dec 2026 (asked by Jared): a join by room code needs the host's tap; No tells the knocking page so.
    const kn = (room.knocks || []).find(x => x.k === String(body.k || '') && !x.ans && now - x.at < KNOCK_MS);
    if (kn) kn.ans = { no: true };
  } else if (a === 'letin' && host && st.phase !== 'end') {
    // A room code typed (knock): the host's page, once the host taps Let in (15 Dec 2026, asked by Jared: before, any
    // page answered at once), answers with the party's code, locked to the knocking page's key.
    const kn = (room.knocks || []).find(x => x.k === String(body.k || '') && !x.ans && now - x.at < KNOCK_MS);
    const ans = body.ans && typeof body.ans === 'object' ? body.ans : null;
    if (!kn) return { ok: true, state: data(id, now).state };      // let in already, by another page
    if (!ans || !PUB.test(String(ans.pub || '')) || !box(ans.box) || ans.box.c.length > 200) return { error: 'That didn\'t work.' };
    kn.ans = { pub: String(ans.pub), box: box(ans.box) };
  } else if (a === 'hand') {
    // Their answers to the prompts, locked in their browser (release 293): only ever more of them, 24 at most.
    const hb = box(body.box), hn = Number(body.n), was = me.hn || 0;
    if (!hb || hb.c.length > HAND_BOX_MAX || !Number.isInteger(hn) || hn < was || hn > deck.HAND_MOST) return { error: 'That answer couldn\'t be added. Reload the page and try again.' };
    me.hbox = hb; me.hn = hn; me.hs = (me.hs || []).concat(Array.from({ length: hn - was }, () => now));
  } else if (a === 'drop') {
    // An answer taken out (release 293): by whoever wrote it, any time; by the host, when its question is on screen (a
    // typed answer can be anything). It is never asked, nor used as anyone's wrong option.
    const k = Number(body.k), who = host && body.who ? room.players.find(p => p.pid === String(body.who)) : me;
    // Release 294: the host can take out a question about a friend the same way, when it's on screen.
    const fq = who && who !== me && k >= deck.FRIEND_AT && k < deck.FRIEND_AT + friendQs(room, who);
    // 12 Dec 2026 (asked by Jared): a player can take out any question about themselves from 👀 Preview (after a
    // confirm on the page): their own, a gifted one or a typed one, for this party only. The server only notes its number.
    const own = who === me && Number.isInteger(k) && ((k >= 0 && k < (me.n || 0)) || (k >= deck.FRIEND_AT && k < deck.FRIEND_AT + friendQs(room, me)));
    if (!who || !Number.isInteger(k) || (!fq && !own && (k < deck.HAND_AT || k >= deck.HAND_AT + (who.hn || 0)))) return { error: 'That can\'t be done right now.', state: data(id, now).state };
    if (who !== me && !(st.phase === 'question' && st.hot === who.pid && st.q === k)) return { error: 'That can\'t be done right now.', state: data(id, now).state };
    const used = st.used[who.pid] || (st.used[who.pid] = []);
    if (!used.includes(k)) used.push(k);
    if (!fq) who.drop = (who.drop || []).concat(who.drop && who.drop.includes(k) ? [] : [k]);      // own ones too: Preview leaves them out
    if (st.phase === 'question' && st.hot === who.pid && st.q === k) nextTurn(room, now);
  } else if (a === 'friend' && room.fr && host) {
    // 11 Dec 2026 (asked by Jared): the host, who added the handles, matches each to a player; players never pick.
    // A handle once each, one each; the host can still take any one question out during the game.
    const x = body.k && typeof body.k === 'object' ? body.k : {}, k = Number(x.s), who = playing(room).find(p => p.pid === String(x.p || '') && p.pid !== me.pid);
    const sb = box(body.box);
    if (!who || !Number.isInteger(k) || k < 0 || k >= room.fr.n.length || room.fr.by[k] !== undefined || slotOf(room, who.pid) >= 0) return { error: 'That handle or player is already matched.', state: data(id, now).state };
    if (!sb || sb.c.length > SLOT_BOX_MAX) return { error: 'That didn\'t work. Reload the page and try again.' };
    room.fr.by[k] = who.pid;
    room.fr.keep[k] = true;
    (room.fr.slots || (room.fr.slots = {}))[k] = sb;      // 15 Dec 2026: that friend's questions alone, for every phone
  } else if (a === 'fslot' && room.fr && host) {
    // A match made before 15 Dec 2026, with no questions of its own yet: the host's page seals them in.
    const s = Number(body.k), sb = box(body.box);
    if (!Number.isInteger(s) || room.fr.by[s] === undefined || !sb || sb.c.length > SLOT_BOX_MAX) return { error: 'That can\'t be done right now.', state: data(id, now).state };
    (room.fr.slots || (room.fr.slots = {}))[s] = sb;
  } else if (a === 'copied' && me.web && !me.n) {
    // 11 Dec 2026 (asked by Jared): their page copied the line for Muse, so the room shows them loading before Muse
    // reaches the server (which it does only after "Always allow"). Shown for 10 minutes at most, and never waited on.
    me.copied = now;
  } else if (a === 'unfriend' && host && room.fr) {
    // The host undoes a wrong pick: the handle is free again, and the questions not yet asked go back to it.
    // Only before any of them has been asked.
    const s = Number(body.k);
    if (!Number.isInteger(s) || room.fr.by[s] === undefined || room.fr.keep[s] === false || (st.used[room.fr.by[s]] || []).some(q => q >= deck.FRIEND_AT)) return { error: 'That can\'t be done right now.', state: data(id, now).state };
    delete room.fr.by[s]; delete room.fr.keep[s]; if (room.fr.slots) delete room.fr.slots[s];
  } else if (a === 'end' && host) {
    if (st.phase === 'lobby') st.over = true;   // 10 Dec 2026 (asked by Jared): the host started over before the game began
    else if (st.phase !== 'end') st.byHost = true;   // 15 Dec 2026: New party mid-game; the others' end screen says so
    Object.assign(st, { phase: 'end', hot: null, q: null, answers: {}, card: null });
  } else if (a === 'again' && host && st.phase !== 'lobby') {      // 14 Dec 2026 (asked by Jared): also New game, mid-game
    // 9 Dec 2026 (asked by Jared): "Play again" in the same party: everyone stays, scores start from zero, and the
    // questions, group rounds and wild cards already played stay played (st.used, gUsed, cUsed), so the next game
    // picks up where this one stopped. "Who's who?" isn't played twice: the characters are known now.
    Object.assign(st, { phase: 'lobby', turn: -1, lap: 0, since: 0, sinceVote: 0, history: [], cards: [], hot: null, q: null, g: null, answers: {}, card: null,
                        ww: null, final: false, finaleNow: false, cd: null, filler: false, game: (st.game || 1) + 1,
                        // 15 Dec 2026: each game has its own talk question, and a date night its own love card
                        talked: false, roomed: 0, loved: false, cgTurn: 0, byHost: false });
  } else if (a === 'spicy' && host) {
    room.spicy = !!body.k && deck.MODE_SPICY.includes(deck.modeOf(room.mode));
  } else if (a === 'mode' && host && st.phase === 'lobby') {
    // Who's playing (10 Dec 2026): Friends, Family, Colleagues or Couples; spicy only stays on with friends or couples.
    if (!deck.MODES.includes(body.k)) return { error: 'Pick who\'s playing.' };
    room.mode = body.k;
    if (!deck.MODE_SPICY.includes(body.k)) room.spicy = false;
  } else if (a === 'stage' && host && st.phase === 'lobby') {
    // 14 Dec 2026 (asked by Jared): where the couple is (deck.STAGES), picked with 💞 Couples.
    if (!deck.STAGE_IDS.includes(body.k)) return { error: 'Pick where you two are.' };
    room.stage = body.k;
  } else if (a === 'leave' && !host) {
    gone(room, me);
  } else if (a === 'leave' && host && st.phase !== 'lobby' && st.phase !== 'end') {
    // The host leaves only by naming who hosts next: someone still in the game.
    const to = room.players.find(x => x.pid === String(body.k || '') && x.pid !== me.pid && !x.gone && here(id, x, now));      // 15 Dec 2026: never someone away
    if (!to) return { error: 'Pick who hosts next.' };
    room.hostPid = to.pid;
    gone(room, me);
  } else if (a === 'back' && me.gone) {
    me.gone = false;
    me.back = now;
  } else {
    return { error: 'That can\'t be done right now.', state: data(id, now).state };
  }
  if (st.phase !== was) st.t = now;
  st.ver += 1;
  setRoom(id, room);
  return { ok: true, state: data(id, now).state };
}

/** "Delete everything": the parties they started go, and they leave the others. */
function forget(userId) {
  for (const [id, room] of store.kvAll(ROOMS)) {
    if (!room || !Array.isArray(room.players)) continue;
    if (room.players[0] && room.players[0].user === userId) { store.kvDel(ROOMS, id); continue; }
    const p = room.players.find(x => x.user === userId);
    ids.set(room, id);
    if (p) { gone(room, p); p.box = null; p.user = null; room.st.ver += 1; setRoom(id, room); }
  }
}

function sweep(now = Date.now()) {
  for (const [id, room] of store.kvAll(ROOMS)) if (!live(room, now)) store.kvDel(ROOMS, id);
  // 15 Dec 2026 (security review): what's kept in memory only goes with its party, and old tries go.
  for (const m of [seen, closed]) for (const k of m.keys()) if (!load(k.split('|')[0], now)) m.delete(k);
  for (const [k, t] of tries) if (!t.some(x => now - x < KNOCK_WINDOW_MS)) tries.delete(k);
  for (const [c, id] of store.kvAll(CODES)) if (!load(id, now)) store.kvDel(CODES, c);
}

module.exports = {
  onChange,
  presence, PLAYERS_MOST, BAD_KNOCKS_MOST, SLOT_BOX_MAX, TURNS, LAPS, WW_MAX, FINALE_MIN, FINALE_COUNT, FINALE_WAIT_MS, COMING_MS, put, join, friends, webJoin, webStart, knock, knockName, knocked, data, act, sweep, forget, hash, KEEP_MS, CARD_EVERY, VOTE_EVERY, VOTE_MIN, MOVE_ON_MS, AWAY_MS, KNOCK_MS, CODE_RX, topVoted, groupScorers, kindOf };
