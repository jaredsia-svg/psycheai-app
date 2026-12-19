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
// after the server ran out of its 512 MB: SFace's worker holds about 210 MB).
const memLog = what => require('./memlog').note(what, child && child.pid);

async function ask(needs, msg) {
  const dir = await vision.onDisk(needs);
  const c = worker(dir);
  clearTimeout(idle);
  const id = ++seq;
  const p = new Promise((ok, no) => waiting.set(id, { ok, no }));
  c.send({ id, ...msg });
  try { return await p; } finally {
    memLog('face');
    idle = setTimeout(() => { if (child && !waiting.size) child.kill(); }, IDLE_MS);
    if (idle.unref) idle.unref();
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

module.exports = { same, sims, crop, SAME, SIDE, BYTES, REFS_MOST };
