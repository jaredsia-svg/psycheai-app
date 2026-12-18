// Psyche Pair's chat (19 Dec 2026, asked by Jared: "once he selected the one match, the rest will disappear and he can
// chat"): once two people pick each other, they talk on the matches page, without handing over a handle or a number.
//
// The same rules as lib/chat.js, whose sealing it uses:
//   - each message is sealed with AES-256-GCM under PSYCHE_CHAT_KEY; the store only ever holds the sealed box, and
//     nothing here logs a message;
//   - a thread opens only for the two people in it, while they are mutual and neither has blocked the other (a match of
//     the week's opening line, one from each, is written before: lib/pairmatches.js hello; the other sees it on the card,
//     never anyone else); a report
//     holds it for review (chat.holdForReport), a block without one deletes it, and so does deleting an account;
//   - messages go after chat.RETENTION_DAYS (chat.sweep runs over every thread, these included).

const store = require('./store');
const chat = require('./chat');
const notify = require('./notify');

const pairOf = u => (u && u.pairWeb) || {};
const RATE_PER_HOUR = 30;
// Live (20 Dec 2026, asked by Jared: "as seamless and fast as telegram or whatsapp"): an open chat asks for what's newer
// than its last message and the server holds the question up to WAIT_MS, answering the moment a message lands in that
// thread. Only the thread id is held here, in this process's memory, never a message; a second server instance would
// answer at the end of the wait instead, which the page simply asks again.
const WAIT_MS = 25000;
const waiting = new Map();   // thread id -> Set of wake functions
function wake(tid) { const w = waiting.get(tid); if (!w) return; waiting.delete(tid); for (const f of w) f(); }

/** One thread per two people, the same whoever opens it. Pair ids are random, never an email or a handle. */
const threadId = (a, b) => 'pair:' + [a, b].sort().join(':');

/** The other person if these two are mutual, both still on Pair and neither has blocked the other; else null. */
function openWith(user, id) {
  const other = store.getUser(id);
  if (!user || !other || other.id === user.id) return null;
  const me = pairOf(user), them = pairOf(other);
  if (!me.profile || !them.profile) return null;
  if ((me.blocked || []).includes(id) || (them.blocked || []).includes(user.id)) return null;
  if (!((me.yes || {})[id] && (them.yes || {})[user.id])) return null;
  return other;
}

const empty = () => ({ messages: [], lastRead: {}, heldUntil: null, ended: false });

/** Their thread with this match, oldest first, marked read. */
function read(user, id, now = Date.now()) {
  const other = openWith(user, id);
  if (!other) return { status: 404, body: { error: 'No chat with that match.' } };
  const tid = threadId(user.id, id), c = store.getChat(tid) || empty();
  const messages = c.messages.map(m => ({ mine: m.from === user.id, at: m.at, text: chat.open(m.box, tid) }));
  if (c.messages.length) { c.lastRead[user.id] = now; store.setChat(tid, c); }
  return { status: 200, body: { ok: true, name: pairOf(other).basics.name, messages } };
}

/** A message as typed, or { error }. */
function clean(text) {
  const body = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!body) return { error: 'Write something first.' };
  if (body.length > chat.TEXT_MAX) return { error: `Keep it under ${chat.TEXT_MAX} characters.` };
  return { text: body };
}

/** A match of the week's opening line (lib/pairmatches.js hello checks the introduction): sealed like every message. */
function opening(user, other, text, now = Date.now()) {
  const tid = threadId(user.id, other.id), c = store.getChat(tid) || empty();
  c.messages.push({ from: user.id, at: now, box: chat.seal(text, tid) });
  c.lastRead[user.id] = now;
  store.setChat(tid, c);
  wake(tid);
}

/** The first line `from` wrote to `to`, for the two of them only: { text, at } or null. */
function firstFrom(from, to) {
  const tid = threadId(from.id, to.id), c = store.getChat(tid), m = c && c.messages.find(x => x.from === from.id);
  return m ? { text: chat.open(m.box, tid), at: m.at } : null;
}

function send(user, id, text, now = Date.now()) {
  const other = openWith(user, id);
  if (!other) return { status: 404, body: { error: 'No chat with that match.' } };
  const cl = clean(text);
  if (cl.error) return { status: 400, body: { error: cl.error } };
  const body = cl.text;
  const tid = threadId(user.id, id), c = store.getChat(tid) || empty();
  if (c.messages.filter(m => m.from === user.id && now - m.at < 3600000).length >= RATE_PER_HOUR) return { status: 429, body: { error: 'Slow down a little: try again in a while.' } };
  c.messages.push({ from: user.id, at: now, box: chat.seal(body, tid) });
  c.lastRead[user.id] = now;
  store.setChat(tid, c);
  wake(tid);
  // The nudge names who wrote, never what (lib/notify.js: email is a nudge, not a channel).
  if (!pairOf(other).sample) notify.note(other.id, 'pairMessage', { name: pairOf(user).basics.name }, now);
  return read(user, id, now);
}

/**
 * Their thread once there is anything newer than `after` (a message time): at once if there is, else when one lands or
 * after `ms`, whichever comes first. The answer is read() as it stands then.
 */
function waitFor(user, id, after, ms = WAIT_MS) {
  if (!openWith(user, id)) return Promise.resolve(read(user, id));
  const tid = threadId(user.id, id), c = store.getChat(tid);
  const newest = c && c.messages.length ? c.messages[c.messages.length - 1].at : 0;
  if (!(Number(after) >= 0) || newest > Number(after)) return Promise.resolve(read(user, id));
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (done) return; done = true; clearTimeout(t); const w = waiting.get(tid); if (w) { w.delete(finish); if (!w.size) waiting.delete(tid); } resolve(read(user, id, Date.now())); };
    const t = setTimeout(finish, Math.max(0, Math.min(ms, WAIT_MS)));
    if (!waiting.has(tid)) waiting.set(tid, new Set());
    waiting.get(tid).add(finish);
  });
}

/** How many messages wait unread from this match, and the newest one's time, for the matches page. */
function status(user, id) {
  const c = store.getChat(threadId(user.id, id));
  if (!c) return { unread: 0, last: null };
  const since = c.lastRead[user.id] || 0;
  return { unread: c.messages.filter(m => m.from !== user.id && m.at > since).length, last: c.messages.length ? c.messages[c.messages.length - 1].at : null };
}

/** A block: the thread goes, unless a report holds it for review. */
function onBlock(userId, id, report, now = Date.now()) {
  const tid = threadId(userId, id);
  if (report) chat.holdForReport(tid, now); else chat.dropUnlessHeld(tid, now);
}

/** Deleting an account: every thread it is in goes, unless a report holds it. */
function forget(userId, now = Date.now()) {
  for (const [tid] of store.allChats()) if (tid.startsWith('pair:') && tid.split(':').slice(1).includes(userId)) chat.dropUnlessHeld(tid, now);
}

module.exports = { clean, opening, firstFrom, threadId, openWith, read, send, waitFor, status, onBlock, forget, RATE_PER_HOUR, WAIT_MS };
