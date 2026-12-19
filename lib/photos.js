// The photos someone adds for Psyche Pair: three to six, added one by one (16 Dec 2026), at least three to join, chosen by them on the website (lib/pairapp.js)
// and never by Muse. Before they're sent, their phone checks that one shows a clear face and another the whole of them
// (lib/vision.js, 16 Dec 2026, asked by Jared): that check only finds a face and a body, never judges looks, and runs
// on the phone; the face photo comes first. Nothing on this server reads a photo. The page shrinks each in the browser
// to a JPEG of about 900 px; here each is checked (a real JPEG, at most MAX_BYTES) and kept as its own sealed blob
// (store.putBlob), never in the records loaded at boot. A photo is served only to its owner and to someone it's shown
// to, and deleted with the rest of their data.

const store = require('./store');

const COUNT = 3;          // at least this many to join
const MAX = 6;            // one by one, up to this many (16 Dec 2026, asked by Jared)
const MAX_BYTES = 400 * 1024;
const key = (userId, i) => 'photo:' + userId + ':' + i;
const isJpeg = buf => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

/** A data: URL from the form, as a JPEG Buffer, or null. */
function fromDataUrl(text) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(text || '').trim());
  if (!m) return null;
  const buf = Buffer.from(m[1], 'base64');
  return isJpeg(buf) && buf.length <= MAX_BYTES ? buf : null;
}

/** Replace someone's photos with these (exactly COUNT JPEG Buffers). */
async function save(userId, buffers, now = Date.now(), checked = false) {
  if (buffers.length !== COUNT || !buffers.every(b => Buffer.isBuffer(b) && isJpeg(b) && b.length <= MAX_BYTES)) return { error: `Add ${COUNT} photos.` };
  for (let i = 0; i < COUNT; i++) await store.putBlob(key(userId, i), buffers[i]);
  for (let i = COUNT; i < MAX; i++) await store.delBlob(key(userId, i));
  store.updateUser(userId, { photos: { count: COUNT, at: now, ...(checked ? { checked: { face: 0, full: 1 } } : {}) } });
  return { ok: true };
}

const countOf = user => (user && user.photos && user.photos.count) || 0;
/**
 * Whether their phone checked these photos: added one by one, each with them as the main person in focus, with at least COUNT, a clear
 * face in one and the whole of them, head to feet, in one (`marks`, one per photo); or the three added together before.
 */
const checked = user => {
  const ph = user && user.photos;
  if (!ph) return false;
  if (Array.isArray(ph.marks)) return ph.count >= COUNT && ph.marks.length === ph.count && ph.marks.every(m => m.one) && ph.marks.some(m => m.face) && ph.marks.some(m => m.full);
  return !!ph.checked;
};
const marksOf = user => {
  const ph = (user && user.photos) || {}, n = ph.count || 0;
  if (Array.isArray(ph.marks)) return ph.marks.slice(0, n);
  return Array.from({ length: n }, (_, i) => ({ one: !!ph.checked, face: !!ph.checked && i === 0, full: !!ph.checked && i === 1 }));
};

// Tips on their own photos (pair release 63, Jared: "build 1 and 2"): their phone measures each photo as it is added,
// how sharp, how light and, for a face photo, how much of it the face fills (lib/pairapp.js quality). Only these flags
// are kept, shown only to them, never to a match and never scored. They are about the photo, never the person in it.
const TIPS = ['blurry', 'dark', 'small'];
const markOf = mark => {
  const m = { one: !!(mark && mark.one === true), face: !!(mark && mark.face === true), full: !!(mark && mark.full === true) };
  const tips = Array.isArray(mark && mark.tips) ? TIPS.filter(t => mark.tips.includes(t)) : [];
  if (tips.length) m.tips = tips;
  const fw = Number(mark && mark.fw);
  if (m.face && fw > 0 && fw <= 1) m.fw = Math.round(fw * 100) / 100;
  return m;
};
/**
 * The best photo first (pair release 63): their clearest face photo (fewest tips, then the face filling most of it) is
 * Main, so a match sees their face first; their clearest head-to-feet photo comes next; the rest keep their order.
 * Returns the old positions in their new order.
 */
function order(marks) {
  const idx = marks.map((_, i) => i), tipsOf = i => (marks[i].tips || []).length;
  const best = list => list.sort((a, b) => tipsOf(a) - tipsOf(b) || (marks[b].fw || 0) - (marks[a].fw || 0) || a - b)[0];
  const first = best(idx.filter(i => marks[i].face));
  const second = best(idx.filter(i => i !== first && marks[i].full));
  const lead = [first, second].filter(i => i !== undefined);
  return lead.concat(idx.filter(i => !lead.includes(i)));
}
async function arrange(userId, bufs, marks, now) {
  const from = order(marks);
  for (let i = 0; i < from.length; i++) await store.putBlob(key(userId, i), bufs[from[i]]);
  const kept = from.map(i => marks[i]);
  store.updateUser(userId, { photos: { count: kept.length, at: now, marks: kept } });
  return { ok: true, count: kept.length, marks: kept, from };
}

/**
 * Add one photo, as their phone checked it (`mark`: { one, face, full, tips, fw }; one: they are the main person in
 * focus), then put the best first (order). `from`: each photo's place before, the new one's being the old count.
 */
async function add(userId, buf, mark, now = Date.now()) {
  if (!Buffer.isBuffer(buf) || !isJpeg(buf) || buf.length > MAX_BYTES) return { error: 'That photo couldn\'t be added. Try another.' };
  const m = markOf(mark);
  if (!m.one) return { error: 'Choose a photo where you\'re the main person in focus.' };
  const user = store.getUser(userId), n = countOf(user);
  if (n >= MAX) return { error: `Up to ${MAX} photos. Remove one first.` };
  const marks = marksOf(user), bufs = [];
  for (let i = 0; i < n; i++) bufs.push(await store.getBlob(key(userId, i)));
  bufs.push(buf); marks.push(m);
  return arrange(userId, bufs, marks, now);
}

/** Remove one photo; the best of the rest goes first again. `from`: each photo's place after the removal, before ordering. */
async function remove(userId, i, now = Date.now()) {
  const user = store.getUser(userId), n = countOf(user), at = Number(i);
  if (!Number.isInteger(at) || at < 0 || at >= n) return { error: 'No such photo.' };
  const marks = marksOf(user), bufs = [];
  for (let k = 0; k < n; k++) if (k !== at) bufs.push(await store.getBlob(key(userId, k)));
  await store.delBlob(key(userId, n - 1));
  marks.splice(at, 1);
  return arrange(userId, bufs, marks, now);
}

/** One photo as a Buffer, or null. */
async function get(userId, i) {
  const n = Number(i);
  if (!Number.isInteger(n) || n < 0 || n >= countOf(store.getUser(userId))) return null;
  return store.getBlob(key(userId, n));
}

// Use photos for my matches and photo appeal went in pair release 63 (Jared, 19 Dec 2026: "remove "Use photos for my
// matches", the face test page, photo appeal"): what they kept (a face crop, an appeal score) is deleted at each start.
const faceKey = userId => 'face:' + userId, appealKey = userId => 'appeal:' + userId;
async function dropFace(userId) {
  await store.delBlob(faceKey(userId));
  await store.delBlob(appealKey(userId));
  const user = store.getUser(userId);
  if (user && user.photos && user.photos.faceAt) { const { faceAt, ...rest } = user.photos; store.updateUser(userId, { photos: rest }); }
}
async function dropFaces() {
  let n = 0;
  for (const u of store.allUsers()) if (u.photos && u.photos.faceAt) { await dropFace(u.id); n++; }
  return n;
}

/** Everything photo-shaped about a person, for delete_my_data. */
async function forget(userId) {
  for (let i = 0; i < MAX; i++) await store.delBlob(key(userId, i));
  await store.delBlob(faceKey(userId));
  await store.delBlob(appealKey(userId));
}

module.exports = { COUNT, MAX, MAX_BYTES, fromDataUrl, save, add, remove, countOf, checked, marksOf, get, forget, dropFace, dropFaces, order, TIPS };
