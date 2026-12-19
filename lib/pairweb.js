// Psyche Pair from the website, build step 0 (PLAN.md "Psyche Pair from the website", docs/pair-principles.md):
// the one line from the website installs the Pair skill in Muse, and a read comes back to that person's own page,
// locked with the public half of a key pair their browser made. The private half never leaves the browser, so this
// server holds only blocks it can't open, under the hash of the line's code. One line per browser, used again for every
// read (17 Dec 2026, asked by Jared: "make the process more seamless"): it lasts 30 days from its last use; a locked read
// waits a day at most, and photos an hour, in memory.
// Off unless PSYCHE_PAIR_WEB=1 (PSYCHE_PAIR is the Muse connector's Pair).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./store');
const { BASE_URL } = require('./config');

const enabled = () => process.env.PSYCHE_PAIR_WEB === '1';
const DIR = path.join(__dirname, '..', 'pair');
// bin/psyche.py is PsycheAI's own reader, the same bytes as PsycheAI's skill and Psyche Party's (build step 2).
const FILES = ['SKILL.md', 'READ.md', 'bin/pair.py', 'bin/psyche.py', 'bin/photos.py'];
const PATHS = { 'bin/psyche.py': path.join(__dirname, '..', 'skill', 'bin', 'psyche.py') };
const TYPES = { 'SKILL.md': 'text/markdown; charset=utf-8', 'READ.md': 'text/markdown; charset=utf-8', 'bin/pair.py': 'text/x-python; charset=utf-8', 'bin/psyche.py': 'text/x-python; charset=utf-8', 'bin/photos.py': 'text/x-python; charset=utf-8' };
const TABLE = 'pairweb';
const READ_GIVES_UP = 30 * 60 * 1000;
const HOUR = 60 * 60 * 1000, TTL = 30 * 24 * HOUR, READ_WAITS = 24 * HOUR, PHOTOS_WAIT = HOUR;
const MAX_OPEN = 5000;
const MAX_BLOCKS = 64;
const CODE = /^[A-Za-z0-9_-]{22}$/;
const BLOCK = /^[A-Za-z0-9_-]{500,700}$/;      // one RSA-OAEP block of a 3072- or 4096-bit key, base64url
const base = () => BASE_URL.replace(/\/$/, '');

function file(name) {
  if (!FILES.includes(name)) return null;
  try {
    return { body: fs.readFileSync(PATHS[name] || path.join(DIR, name), 'utf8'), type: TYPES[name] };
  } catch (err) {
    return null;
  }
}

/** GET /pair/skill: what the skill is and where its files are, nothing to follow (as Psyche Together's). */
const bootstrap = () => `# Psyche Pair skill for Muse

Psyche Pair is a dating app on its website. Muse's part is only to read; everything else happens on the website.

- Skill file: ${base()}/pair/skill/SKILL.md
- How the read is written: ${base()}/pair/skill/READ.md
- Its scripts: ${base()}/pair/skill/bin/pair.py and ${base()}/pair/skill/bin/psyche.py (PsycheAI's own Instagram reader), standard-library Python, and ${base()}/pair/skill/bin/photos.py, which picks photos of them only after they tap Pick my photos
- Folder: ~/workspace/skills/psyche-pair/
- These five files are the whole skill: ${FILES.join(', ')}, each at the same path in the folder.
- Its SKILL.md says what it does with a line from the Psyche Pair website.
`;

// ---------- the one-time code and the locked read ----------

const lastUse = v => Math.max(v.at || 0, v.seen || 0);
function sweep(now) {
  for (const [k, v] of store.kvAll(TABLE)) if (!v || now - lastUse(v) > TTL) store.kvDel(TABLE, k);
}
function open_(code, now) {
  if (!CODE.test(String(code || ''))) return null;
  const rec = store.kvGet(TABLE, store.hash(code));
  if (!rec || now - lastUse(rec) > TTL) return null;
  return rec.blocks && now - (rec.sealedAt || rec.at) > READ_WAITS ? { ...rec, blocks: null } : rec;
}

/** The browser's public key in, the line's code out. Only the code's hash is kept. */
function begin(body, now = Date.now()) {
  sweep(now);
  if (store.kvAll(TABLE).length >= MAX_OPEN) return { status: 503, body: { error: 'Psyche Pair is busy. Try again in a few minutes.' } };
  let pub;
  try {
    const der = Buffer.from(String(body.publicKey || ''), 'base64url');
    const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 3072 || der.length > 800) throw new Error('weak');
    pub = der.toString('base64url');
  } catch (err) {
    return { status: 400, body: { error: 'That key could not be used.' } };
  }
  const code = crypto.randomBytes(16).toString('base64url');
  store.kvSet(TABLE, store.hash(code), { at: now, pub, blocks: null });
  return { status: 200, body: { code } };
}

/** The skill asks for the key to lock with; it checks the key against the fingerprint in the line. */
/**
 * The lists the read is written from, sent with the key (pair.py release 15): one copy of each, here, so the skill never
 * holds its own (Jared's review, 16 Dec 2026).
 */
function lists() {
  const P = require('./pairschema');
  return { motivations: P.MOTIVATIONS, interests: P.INTEREST_ITEMS, care: P.CARE, traits: P.TRAITS_READ, characters: require('./characters').NAMES,
    women: require('./characters').allowedFor('woman'), men: require('./characters').allowedFor('man'),
    does: P.DOES, qualifications: P.QUALIFICATIONS, languages: P.LANGUAGES, interestWords: P.INTEREST_WORDS };
}

/**
 * The MBTI rubric the read weighs each letter against (17 Dec 2026, asked by Jared: "For mbti, use the same methodology as
 * the psyche report"): the Psyche report's own, from skill/guide.json, so there is one copy. Sent with the key.
 */
let rubricKept = null;
function rubric() {
  if (rubricKept === null) {
    try { rubricKept = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'skill', 'guide.json'), 'utf8')).read.rubric || ''; } catch { rubricKept = ''; }
  }
  return rubricKept;
}

function key(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'This line has expired. Open your Psyche Pair page again and copy the line there.' } };
  // Muse has the line: the page says so while it reads (17 Dec 2026, asked by Jared: "more intuitive … what's going on").
  store.kvSet(TABLE, store.hash(body.code), { ...rec, started: now, seen: now });
  return { status: 200, body: { publicKey: rec.pub, lists: lists(), rubric: rubric() } };
}

/** The skill puts the locked read on the page; a newer read takes the place of one still waiting. */
function seal(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'This line has expired. Open your Psyche Pair page again and copy the line there.' } };
  const blocks = body.blocks;
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > MAX_BLOCKS || !blocks.every(b => typeof b === 'string' && BLOCK.test(b))) {
    return { status: 400, body: { error: 'That read could not be taken.' } };
  }
  store.kvSet(TABLE, store.hash(body.code), { ...rec, blocks, sealedAt: now, seen: now });
  return { status: 200, body: { ok: true } };
}

/**
 * The browser collects a read: the blocks are deleted as they're handed over, and the line stays for the next read and for
 * photos. started: Muse took the key since the last read was collected. The page asks every few seconds, so its use is
 * written at most once an hour.
 */
function collect(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'expired' } };
  const h = store.hash(body.code);
  if (!rec.blocks) {
    if (now - lastUse(rec) > HOUR) store.kvSet(TABLE, h, { ...rec, seen: now });
    // Muse took the line and hasn't sent a read yet; after READ_GIVES_UP Muse has stopped, so the page stops saying it's
    // reading (pair release 41, 19 Dec 2026, Jared: "if i didn't run the muse analysis eventually, will it disappear?").
    const on = !!rec.started && rec.started > (rec.got || 0) && now - rec.started < READ_GIVES_UP;
    return { status: 200, body: { ready: false, started: on, ...(on ? { startedAgo: now - rec.started } : {}) } };
  }
  store.kvSet(TABLE, h, { at: rec.at, pub: rec.pub, blocks: null, seen: now, got: now, ...(rec.started ? { started: rec.started } : {}) });
  return { status: 200, body: { ready: true, blocks: rec.blocks } };
}

// ---------- photos Muse picked, only after they tapped Pick my photos (16 Dec 2026, asked by Jared) ----------
// Each photo is locked in Muse with a fresh AES-256-GCM key, and that key with their browser's public key (RSA-OAEP), so
// this server holds only what it can't open. They are kept in memory only, never in the store, for an hour from the
// first one at most, and deleted as the browser collects them. The next time Muse picks, the line takes new ones.
const BOX = new Map();          // hash(code) -> { at, of, items: [], taken }
const PHOTOS_MOST = 6, BOXES_MOST = 40;
const IV = /^[A-Za-z0-9_-]{16}$/;           // 12 bytes
const SEALED = /^[A-Za-z0-9_-]{1000,560000}$/;  // one photo, JPEG, locked, base64url

function boxSweep(now) {
  for (const [k, v] of BOX) if (now - v.at > PHOTOS_WAIT) BOX.delete(k);
}

/** One locked photo from Muse, i of `of`. */
function photo(body, now = Date.now()) {
  boxSweep(now);
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'This line has expired. Open your Psyche Pair page again and copy the line there.' } };
  const h = store.hash(body.code);
  const i = body.i, of = body.of;
  if (!Number.isInteger(of) || of < 1 || of > PHOTOS_MOST || !Number.isInteger(i) || i < 0 || i >= of ||
      typeof body.key !== 'string' || !BLOCK.test(body.key) || typeof body.iv !== 'string' || !IV.test(body.iv) ||
      typeof body.data !== 'string' || !SEALED.test(body.data) ||
      (body.mark !== undefined && (typeof body.mark !== 'object' || !body.mark || Object.keys(body.mark).some(k => !['face', 'full'].includes(k) || typeof body.mark[k] !== 'boolean')))) {
    return { status: 400, body: { error: 'That photo could not be taken.' } };
  }
  let box = BOX.get(h);
  if (box && (box.taken || box.of !== of)) { BOX.delete(h); box = null; }      // a new set: the newest wins
  if (!box) {
    if (BOX.size >= BOXES_MOST) return { status: 503, body: { error: 'Psyche Pair is busy. Try again in a few minutes.' } };
    box = { at: now, of, items: [] };
    BOX.set(h, box);
  }
  // Muse's own marks (face, head to feet) come beside the locked photo: two yes-or-nos, nothing about who is in it.
  box.items[i] = { key: body.key, iv: body.iv, data: body.data, mark: { face: !!(body.mark && body.mark.face), full: !!(body.mark && body.mark.full) } };
  return { status: 200, body: { ok: true } };
}

/** The browser collects the photos, once, when all have come: they are deleted as they're handed over. */
function photosCollect(body, now = Date.now()) {
  boxSweep(now);
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'expired' } };
  const h = store.hash(body.code), box = BOX.get(h);
  if (!box || box.taken) return { status: 200, body: { ready: false } };
  const items = box.items.filter(Boolean);
  if (items.length < box.of) return { status: 200, body: { ready: false, came: items.length, of: box.of } };
  BOX.set(h, { at: box.at, of: box.of, items: [], taken: true });
  return { status: 200, body: { ready: true, photos: items } };
}

const bodyLimit = pathname => (pathname === '/pair/web/sealed-photo' ? 600 * 1024 : 64 * 1024);

// ---------- routes ----------

// The skill's files and the locked read; /pair itself is the app (lib/pairapp.js). Build step 0's read test page is gone
// (Jared's review, 16 Dec 2026). psycheai.io's Worker passes on psycheai.io/pair and psycheai.io/pair/*.
const handles = pathname => /^\/pair\/(skill|web)(\/|$)/.test(pathname);

/** For server.js: { status, body, type }. body is the parsed JSON body for a POST. */
function route(pathname, method, body = {}, now = Date.now()) {
  if (!enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'POST') {
    const fn = { '/pair/web/begin': begin, '/pair/web/key': key, '/pair/web/sealed': seal, '/pair/web/collect': collect,
      '/pair/web/sealed-photo': photo, '/pair/web/photos-collect': photosCollect }[pathname];
    return fn ? fn(body || {}, now) : { status: 404, body: { error: 'Not found' } };
  }
  if (method !== 'GET' && method !== 'HEAD') return { status: 405, body: { error: 'GET or POST only' } };
  if (pathname === '/pair/skill' || pathname === '/pair/skill/') return { status: 200, body: bootstrap(), type: 'text/markdown' };
  const f = pathname.startsWith('/pair/skill/') ? file(pathname.slice('/pair/skill/'.length)) : null;
  return f ? { status: 200, body: f.body, type: f.type } : { status: 404, body: { error: 'Not found' } };
}

module.exports = { enabled, handles, route, begin, key, lists, rubric, seal, collect, photo, photosCollect, bodyLimit, bootstrap, FILES, DIR, TTL, HOUR, READ_WAITS, PHOTOS_WAIT, PHOTOS_MOST };
