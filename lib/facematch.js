// Same person in every photo (17 Dec 2026, asked by Jared: "i still can upload photos of other people … it does not match
// across the photos i uploaded"; then "do we really need to download this?"). The phone finds the main person's eyes, nose
// and mouth (lib/vision.js, MediaPipe) and sends only small 112 x 112 face crops, lined up the way OpenCV's SFace wants
// them: the new photo's, and one from each of their photos already added. This server turns each into 128 numbers with
// SFace (ONNX Runtime Web, in a child process that exits when idle, so its memory goes back) and says only whether the new
// face is close enough (cosine 0.363, SFace's own threshold) to any of the others. Nothing is kept: not the crops, not the
// numbers, not the answer. It tells whether two of their own photos show the same person; it never judges a face.
const path = require('node:path');
const { fork } = require('node:child_process');
const vision = require('./vision');

const SAME = 0.363;
const SIDE = 112, BYTES = SIDE * SIDE * 3;
const REFS_MOST = 6;
const IDLE_MS = 90 * 1000;
const WORKER = path.join(__dirname, 'facematch-worker.mjs');
const NEEDS = ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'sface.onnx'];
const APPEAL_NEEDS = [...NEEDS, 'clip.onnx'];

let child = null, idle = null, seq = 0;
const waiting = new Map();

function worker(dir) {
  if (child) return child;
  child = fork(WORKER, [dir], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], execArgv: [] });
  child.on('message', m => { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.no(new Error(m.error)) : w.ok(m.sims); } });
  child.on('exit', () => { child = null; for (const [, w] of waiting) w.no(new Error('the face check stopped')); waiting.clear(); });
  return child;
}

/** Cosines between the first crop and each of the others, from the child process. */
async function sims(crops) { return ask(NEEDS, { crops: crops.map(b => b.toString('base64')) }); }

// Memory in MB from /proc (Linux, as on Render), for the [mem] log line: the server's and the worker's (pair release 59,
// after the server ran out of its 512 MB: SFace's worker holds about 210 MB, and CLIP takes it to about 390).
const memLog = what => require('./memlog').note(what, child && child.pid);

async function ask(needs, msg, { once = false } = {}) {
  const dir = await vision.onDisk(needs);
  const c = worker(dir);
  clearTimeout(idle);
  const id = ++seq;
  const p = new Promise((ok, no) => waiting.set(id, { ok, no }));
  c.send({ id, ...msg });
  try { return await p; } finally {
    memLog(msg.kind || 'face');
    // CLIP's memory never stays: the worker goes as soon as an appeal is answered, not after the idle wait.
    if (once && child && !waiting.size) child.kill();
    else {
      idle = setTimeout(() => { if (child && !waiting.size) child.kill(); }, IDLE_MS);
      if (idle.unref) idle.unref();
    }
  }
}

const crop = s => {
  if (typeof s !== 'string' || s.length > BYTES * 2) return null;
  const b = Buffer.from(s, 'base64');
  return b.length === BYTES ? b : null;
};

/** POST /pair/web/same: { face, refs: [] } as base64 RGB crops. { same } and nothing else; nothing is kept. */
async function same(body) {
  const face = crop(body && body.face), refs = Array.isArray(body && body.refs) ? body.refs.slice(0, REFS_MOST + 1).map(crop) : null;
  if (!face || !refs || refs.length > REFS_MOST || refs.some(r => !r)) return { status: 400, body: { error: 'That photo couldn\'t be checked.' } };
  if (!refs.length) return { status: 200, body: { same: true } };
  try {
    const s = await sims([face, ...refs]);
    return { status: 200, body: { same: s.some(x => x >= SAME) } };
  } catch (err) {
    console.error('[facematch]', err.message);
    return { status: 503, body: { error: 'The photo check couldn\'t run just now. Try again in a minute.' } };
  }
}

/**
 * How alike two people's first photos are, for the weekly drop (pair release 52, Jared, 19 Dec 2026: "People who look
 * similar more likely to match, especially if physical attraction is important"; opt-out "Use photos for my matches").
 * The crop of one person's first photo against each candidate's, worked out in memory and thrown away: { id: cosine }.
 * Never kept, logged or shown, and never a judgement of anyone's looks; only between two people who both left it on.
 */
// Since pair release 53 each person has one or two crops (their face photo's, and the face in their head-to-feet photo):
// every crop of theirs against every crop of each candidate's, averaged, so one misread counts for less.
const okCrop = b => Buffer.isBuffer(b) && b.length === BYTES;
async function alike(mine, theirs, run = sims) {
  mine = (Array.isArray(mine) ? mine : [mine]).filter(okCrop);
  const ids = Object.keys(theirs || {}).filter(id => (Array.isArray(theirs[id]) ? theirs[id] : [theirs[id]]).some(okCrop));
  if (!mine.length || !ids.length) return {};
  const flat = [], owner = [];
  for (const id of ids) for (const b of (Array.isArray(theirs[id]) ? theirs[id] : [theirs[id]]).filter(okCrop)) { flat.push(b); owner.push(id); }
  const sum = {}, n = {};
  for (const m of mine) {
    const s = await run([m, ...flat]);
    owner.forEach((id, i) => { sum[id] = (sum[id] || 0) + (Number(s[i]) || 0); n[id] = (n[id] || 0) + 1; });
  }
  return Object.fromEntries(ids.map(id => [id, sum[id] / n[id]]));
}

/** For testers: every cosine between two people's crops (each one or two), and their average. Nothing kept. */
async function compare(a, b, run = sims) {
  a = a.filter(okCrop); b = b.filter(okCrop);
  if (!a.length || !b.length) return null;
  const pairs = [];
  for (const m of a) { const s = await run([m, ...b]); s.forEach((x, j) => pairs.push({ a: a.indexOf(m), b: j, cos: Number(x) || 0 })); }
  return { pairs, mean: pairs.reduce((t, p) => t + p.cos, 0) / pairs.length };
}

/**
 * Photo appeal (pair release 54, Jared, 19 Dec 2026: "Find a decent attractiveness analyser to incorporate. If user
 * chooses physical attraction as top 3, then use it"). Facial-beauty models are licensed for research only, so this is
 * LAION's aesthetic predictor (MIT) on OpenAI's CLIP (MIT): how appealing a photo is as a photo, light, framing and
 * presentation included, on about 1 to 10. Each of a person's two photos once, when they are added, while Use photos for
 * my matches is on; their average is kept sealed beside their photos and read only by the weekly drop, for someone who
 * values physical attraction. Never shown, logged or told to anyone, and never leaves anyone out.
 */
const LOOK_SIDE = 224, LOOK_BYTES = LOOK_SIDE * LOOK_SIDE * 3;
const lookImage = s => {
  if (typeof s !== 'string' || s.length > LOOK_BYTES * 2) return null;
  const b = Buffer.from(s, 'base64');
  return b.length === LOOK_BYTES ? b : null;
};
async function appeal(images, run) {
  const list = images.filter(b => Buffer.isBuffer(b) && b.length === LOOK_BYTES);
  if (!list.length) return [];
  if (run) return run(list);
  // Off unless PSYCHE_APPEAL=1 (pair release 59): CLIP alone needs about 390 MB, too much beside the server on 512 MB.
  if (!appealOn()) return [];
  return ask(APPEAL_NEEDS, { kind: 'appeal', images: list.map(b => b.toString('base64')) }, { once: true });
}

const appealOn = () => process.env.PSYCHE_APPEAL === '1';

module.exports = { appealOn, same, sims, alike, compare, crop, appeal, lookImage, SAME, SIDE, BYTES, REFS_MOST, LOOK_SIDE, LOOK_BYTES };
