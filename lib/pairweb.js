// Psyche Pair from the website, build step 0 (PLAN.md "Psyche Pair from the website", docs/pair-principles.md):
// the one line from the website installs the Pair skill in Muse, and a read comes back to that person's own page,
// locked with the public half of a key pair their browser made. The private half never leaves the browser, so this
// server holds only blocks it can't open, under the hash of a one-time code, for an hour at most.
// Off unless PSYCHE_PAIR_WEB=1 (PSYCHE_PAIR is the Muse connector's Pair).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./store');
const { BASE_URL } = require('./config');

const enabled = () => process.env.PSYCHE_PAIR_WEB === '1';
const DIR = path.join(__dirname, '..', 'pair');
// bin/psyche.py is PsycheAI's own reader, the same bytes as PsycheAI's skill and Psyche Party's (build step 2).
const FILES = ['SKILL.md', 'READ.md', 'bin/pair.py', 'bin/psyche.py'];
const PATHS = { 'bin/psyche.py': path.join(__dirname, '..', 'skill', 'bin', 'psyche.py') };
const TYPES = { 'SKILL.md': 'text/markdown; charset=utf-8', 'READ.md': 'text/markdown; charset=utf-8', 'bin/pair.py': 'text/x-python; charset=utf-8', 'bin/psyche.py': 'text/x-python; charset=utf-8' };
const TABLE = 'pairweb';
const TTL = 60 * 60 * 1000;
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
- Its scripts: ${base()}/pair/skill/bin/pair.py and ${base()}/pair/skill/bin/psyche.py (PsycheAI's own Instagram reader), standard-library Python
- Folder: ~/workspace/skills/psyche-pair/
- These four files are the whole skill: ${FILES.join(', ')}, each at the same path in the folder.
- Its SKILL.md says what it does with a line from the Psyche Pair website.
`;

// ---------- the one-time code and the locked read ----------

function sweep(now) {
  for (const [k, v] of store.kvAll(TABLE)) if (!v || now - v.at > TTL) store.kvDel(TABLE, k);
}
function open_(code, now) {
  if (!CODE.test(String(code || ''))) return null;
  const rec = store.kvGet(TABLE, store.hash(code));
  return rec && now - rec.at <= TTL ? rec : null;
}

/** The browser's public key in, a one-time code out. Only the code's hash is kept. */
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
  return { motivations: P.MOTIVATIONS, interests: P.INTEREST_ITEMS, kinds: P.FACT_KINDS, care: P.CARE, traits: P.TRAITS_READ, prompts: P.PROMPTS,
    does: P.DOES, qualifications: P.QUALIFICATIONS, languages: P.LANGUAGES };
}

function key(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec || rec.blocks) return { status: 404, body: { error: 'This line has expired or was already used. Open your Psyche Pair page again and copy a new line.' } };
  return { status: 200, body: { publicKey: rec.pub, lists: lists() } };
}

/** The skill puts the locked read on the page, once. */
function seal(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'This line has expired. Open your Psyche Pair page again and copy a new line.' } };
  if (rec.blocks) return { status: 409, body: { error: 'This line was already used.' } };
  const blocks = body.blocks;
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > MAX_BLOCKS || !blocks.every(b => typeof b === 'string' && BLOCK.test(b))) {
    return { status: 400, body: { error: 'That read could not be taken.' } };
  }
  store.kvSet(TABLE, store.hash(body.code), { ...rec, blocks });
  return { status: 200, body: { ok: true } };
}

/** The browser collects it, once: the blocks are deleted as they're handed over. */
function collect(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec) return { status: 404, body: { error: 'expired' } };
  if (!rec.blocks) return { status: 200, body: { ready: false } };
  store.kvDel(TABLE, store.hash(body.code));
  return { status: 200, body: { ready: true, blocks: rec.blocks } };
}

// ---------- routes ----------

// The skill's files and the locked read; /pair itself is the app (lib/pairapp.js). Build step 0's read test page is gone
// (Jared's review, 16 Dec 2026). psycheai.io's Worker passes on psycheai.io/pair and psycheai.io/pair/*.
const handles = pathname => /^\/pair\/(skill|web)(\/|$)/.test(pathname);

/** For server.js: { status, body, type }. body is the parsed JSON body for a POST. */
function route(pathname, method, body = {}, now = Date.now()) {
  if (!enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'POST') {
    const fn = { '/pair/web/begin': begin, '/pair/web/key': key, '/pair/web/sealed': seal, '/pair/web/collect': collect }[pathname];
    return fn ? fn(body || {}, now) : { status: 404, body: { error: 'Not found' } };
  }
  if (method !== 'GET' && method !== 'HEAD') return { status: 405, body: { error: 'GET or POST only' } };
  if (pathname === '/pair/skill' || pathname === '/pair/skill/') return { status: 200, body: bootstrap(), type: 'text/markdown' };
  const f = pathname.startsWith('/pair/skill/') ? file(pathname.slice('/pair/skill/'.length)) : null;
  return f ? { status: 200, body: f.body, type: f.type } : { status: 404, body: { error: 'Not found' } };
}

module.exports = { enabled, handles, route, begin, key, lists, seal, collect, bootstrap, FILES, DIR, TTL };
