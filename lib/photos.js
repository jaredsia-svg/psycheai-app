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

/**
 * Add one photo, as their phone checked it (`mark`: { one, face, full }; one: they are the main person in focus).
 * The first with a clear face leads, so a match sees their face first; the rest keep the order they were added in.
 */
async function add(userId, buf, mark, now = Date.now()) {
  if (!Buffer.isBuffer(buf) || !isJpeg(buf) || buf.length > MAX_BYTES) return { error: 'That photo couldn\'t be added. Try another.' };
  const m = { one: mark && mark.one === true, face: !!(mark && mark.face === true), full: !!(mark && mark.full === true) };
  if (!m.one) return { error: 'Choose a photo where you\'re the main person in focus.' };
  const user = store.getUser(userId), n = countOf(user);
  if (n >= MAX) return { error: `Up to ${MAX} photos. Remove one first.` };
  const marks = marksOf(user), bufs = [];
  for (let i = 0; i < n; i++) bufs.push(await store.getBlob(key(userId, i)));
  const lead = m.face && !marks.some(x => x.face);
  if (lead) { bufs.unshift(buf); marks.unshift(m); } else { bufs.push(buf); marks.push(m); }
  for (let i = 0; i < bufs.length; i++) await store.putBlob(key(userId, i), bufs[i]);
  store.updateUser(userId, { photos: { count: bufs.length, at: now, marks } });
  return { ok: true, count: bufs.length, marks };
}

/** Remove one photo; the rest move up. */
async function remove(userId, i, now = Date.now()) {
  const user = store.getUser(userId), n = countOf(user), at = Number(i);
  if (!Number.isInteger(at) || at < 0 || at >= n) return { error: 'No such photo.' };
  const marks = marksOf(user);
  for (let k = at; k < n - 1; k++) await store.putBlob(key(userId, k), await store.getBlob(key(userId, k + 1)));
  await store.delBlob(key(userId, n - 1));
  marks.splice(at, 1);
  store.updateUser(userId, { photos: { count: n - 1, at: now, marks } });
  return { ok: true, count: n - 1, marks };
}

/** One photo as a Buffer, or null. */
async function get(userId, i) {
  const n = Number(i);
  if (!Number.isInteger(n) || n < 0 || n >= countOf(store.getUser(userId))) return null;
  return store.getBlob(key(userId, n));
}

// Use photos for my matches (pair release 52): the small 112 x 112 face crop of their first photo, from their phone, kept
// sealed beside their photos and only while it is of the first photo they have now (faceAt is the photos' time). Read
// only by the weekly drop, in memory; gone when they turn the switch off, change their photos or delete their data.
const faceKey = userId => 'face:' + userId;
// Since pair release 53 (Jared: "one photo of the face. And one full body photo"): up to FACES crops, the face photo's and
// the face in their head-to-feet photo when it is big enough, kept as one blob.
const FACES = 2;
async function putFace(userId, bufs) {
  const user = store.getUser(userId), list = (Array.isArray(bufs) ? bufs : [bufs]).filter(Buffer.isBuffer).slice(0, FACES);
  if (!countOf(user)) return { error: 'Add a photo first.' };
  if (!list.length) return { error: 'No face to use.' };
  await store.putBlob(faceKey(userId), Buffer.concat(list));
  store.updateUser(userId, { photos: { ...user.photos, faceAt: user.photos.at } });
  return { ok: true };
}
const faceCurrent = user => !!(user && user.photos && user.photos.faceAt && user.photos.faceAt === user.photos.at && countOf(user));
/** Their face crops as a list of Buffers (one or two), or null. */
async function getFace(user) {
  if (!faceCurrent(user)) return null;
  const b = await store.getBlob(faceKey(user.id)), side = require('./facematch').BYTES;
  if (!b || !b.length || b.length % side) return null;
  return Array.from({ length: b.length / side }, (_, i) => b.subarray(i * side, (i + 1) * side));
}
// Photo appeal (pair release 54): one number, the average of LAION's score for their face photo and their head-to-feet
// photo (lib/facematch.js appeal), sealed as a blob of its own and only while it is of the photos they have now. Read
// only by the weekly drop for someone who values physical attraction; never shown, logged or told to anyone.
const appealKey = userId => 'appeal:' + userId;
async function putAppeal(userId, score, at) {
  if (!Number.isFinite(score)) return;
  await store.putBlob(appealKey(userId), Buffer.from(JSON.stringify({ at, score: Math.round(score * 100) / 100 })));
}
async function getAppeal(user) {
  if (!user || !user.photos || !user.photos.at || !countOf(user)) return null;
  const b = await store.getBlob(appealKey(user.id));
  try { const a = b && JSON.parse(b.toString()); return a && a.at === user.photos.at && Number.isFinite(a.score) ? a.score : null; } catch { return null; }
}
async function dropFace(userId) {
  await store.delBlob(faceKey(userId));
  await store.delBlob(appealKey(userId));
  const user = store.getUser(userId);
  if (user && user.photos && user.photos.faceAt) { const { faceAt, ...rest } = user.photos; store.updateUser(userId, { photos: rest }); }
}

/** Everything photo-shaped about a person, for delete_my_data. */
async function forget(userId) {
  for (let i = 0; i < MAX; i++) await store.delBlob(key(userId, i));
  await store.delBlob(faceKey(userId));
  await store.delBlob(appealKey(userId));
}

module.exports = { COUNT, MAX, MAX_BYTES, fromDataUrl, save, add, remove, countOf, checked, marksOf, get, forget, putFace, getFace, dropFace, faceCurrent, FACES, putAppeal, getAppeal };
