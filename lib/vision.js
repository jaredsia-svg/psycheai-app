// Psyche Pair's photo check (16 Dec 2026, asked by Jared: "photos need to show their full face in one. full frontal
// photo in at least another… do automatic checking (without tokens wasted, something scripted)").
//
// The check runs on their phone, in the page, with Google's open-source MediaPipe (Apache 2.0): a face detector, a
// body-pose model and a person counter. It answers three questions about each photo and nothing else: how many people
// are in it, is there one clear face, facing the camera, and is there one whole body, head to feet. It never judges a face, a body or looks, never names anyone, and
// sends nothing but the photos themselves (as before) and which one passed which check.
//
// This server hands the phone the check's files from its own address, so no third party sees who is checking. They
// aren't kept in the repository (about 20 MB): each is fetched once from where it is published (the npm registry and
// Google's model storage), checked against the fingerprint below, kept on disk for the next start, and refused if it
// doesn't match. Plain Node: the npm package is a gzipped tar, read here with zlib.

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const VERSION = '1.4.0';
const ORT = '1.31.1';
const TARBALLS = {
  mediapipe: { url: `https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-${VERSION}.tgz`, sha256: '90c7f13f997d961821da79409f9bfa4c943641e5786d2142da26970a74adfae1' },
  ort: { url: `https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-${ORT}.tgz`, sha256: 'bdccdb9fbb9ab537247c0c734e9b1d2b1b338b4f2a09faa58f0dc1cfa27c312c' },
};
const FILES = {
  'vision.mjs': { type: 'text/javascript', tar: 'package/vision_bundle.mjs', sha256: '17897aaa970254b67480e15e574a07eefff881b837e64e686e0b09ccd1db80e6' },
  'vision_wasm_internal.js': { type: 'text/javascript', tar: 'package/wasm/vision_wasm_internal.js', sha256: '6923fb81cd329cc178bf6431810b075a5318ed82d4727ed0c14b99b4657159bb' },
  'vision_wasm_internal.wasm': { type: 'application/wasm', tar: 'package/wasm/vision_wasm_internal.wasm', sha256: 'f576c8eb51efd419e700b13c5802cfb9df1d150e1ada442a73eb1194bb2683e3' },
  'face.tflite': { type: 'application/octet-stream', url: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', sha256: 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f' },
  // Counts the people in a photo, so each has only them in it (16 Dec 2026, asked by Jared: "Don't allow more than one
  // person in the photo"). Only its "person" boxes are used.
  'people.tflite': { type: 'application/octet-stream', url: 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite', sha256: '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb' },
  // Same person in every photo (17 Dec 2026, asked by Jared: "i still can upload photos of other people … it does not match
  // across the photos i uploaded"): OpenCV's SFace (Apache 2.0, int8) run by ONNX Runtime Web (MIT). Run by this server
  // (lib/facematch.js), never sent to the phone ("do we really need to download this?", 17 Dec 2026): serverOnly.
  'ort.wasm.min.mjs': { type: 'text/javascript', serverOnly: true, tarball: 'ort', tar: 'package/dist/ort.wasm.min.mjs', sha256: 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234' },
  'ort-wasm-simd-threaded.mjs': { type: 'text/javascript', serverOnly: true, tarball: 'ort', tar: 'package/dist/ort-wasm-simd-threaded.mjs', sha256: '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3' },
  'ort-wasm-simd-threaded.wasm': { type: 'application/wasm', serverOnly: true, tarball: 'ort', tar: 'package/dist/ort-wasm-simd-threaded.wasm', sha256: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d' },
  'sface.onnx': { type: 'application/octet-stream', serverOnly: true, url: 'https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_recognition_sface/face_recognition_sface_2021dec_int8.onnx', sha256: '2b0e941e6f16cc048c20aee0c8e31f569118f65d702914540f7bfdc14048d78a' },
  // Photo appeal (pair release 54, Jared, 19 Dec 2026: "Find a decent attractiveness analyser to incorporate. If user
  // chooses physical attraction as top 3, then use it"): OpenAI's CLIP ViT-B/32 image model (MIT), Xenova's 4-bit ONNX
  // (64 MB; closer to the full model than the 8-bit one and half its memory), read by LAION's aesthetic head (MIT,
  // lib/appeal.json). Server only, and lazy: fetched straight to disk the first time it's needed, never held here.
  'clip.onnx': { type: 'application/octet-stream', serverOnly: true, lazy: true, url: 'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_q4.onnx', sha256: '0769eb1d2f6f68927bbfa6e5330df4c4c3c112f89cd43eae28baafa9e6bd34b4' },
  'pose.task': { type: 'application/octet-stream', url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a' },
};
const LICENSE = 'MediaPipe Tasks Vision ' + VERSION + ' and its models: Apache License 2.0, Copyright Google LLC. ONNX Runtime Web ' + ORT + ': MIT License, Copyright Microsoft Corporation. OpenCV SFace: Apache License 2.0. OpenAI CLIP and LAION aesthetic predictor: MIT License.';

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const dir = () => process.env.PSYCHE_VISION_DIR || path.join(os.tmpdir(), 'psyche-vision-' + VERSION);
const mem = new Map();          // name -> { body, gz }
let pending = null;              // one fetch of everything at a time

/** The files of a tar (ustar), by name. */
function untar(buf) {
  const out = new Map();
  for (let off = 0; off + 512 <= buf.length;) {
    const head = buf.subarray(off, off + 512);
    if (head.every(b => b === 0)) break;
    const str = (a, n) => head.subarray(a, a + n).toString('utf8').replace(/\0.*$/s, '');
    const name = (str(345, 155) ? str(345, 155) + '/' : '') + str(0, 100);
    const size = parseInt(str(124, 12).trim() || '0', 8);
    const type = String.fromCharCode(head[156] || 48);
    if (type === '0' || type === '\0') out.set(name, buf.subarray(off + 512, off + 512 + size));
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

async function download(url, want) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('photo check file: ' + res.status + ' from ' + new URL(url).host);
  const buf = Buffer.from(await res.arrayBuffer());
  if (want && sha(buf) !== want) throw new Error('photo check file: fingerprint mismatch from ' + new URL(url).host);
  return buf;
}

function keep(name, body) {
  const f = FILES[name];
  if (sha(body) !== f.sha256) throw new Error('photo check file: fingerprint mismatch for ' + name);
  // Everything the phone takes is gzipped, the models too (17 Dec 2026: pose.task and people.tflite shrink by a fifth).
  const gz = f.serverOnly ? null : zlib.gzipSync(body, { level: 6 });
  mem.set(name, { body, gz });
  try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(path.join(dir(), name), body); } catch { /* memory is enough */ }
}

/** Every file in memory: from disk if it's there and right, else fetched once and checked. */
const EAGER = () => Object.keys(FILES).filter(n => !FILES[n].lazy);
async function ready() {
  if (EAGER().every(n => mem.has(n))) return;
  if (pending) return pending;
  pending = (async () => {
    for (const name of EAGER()) {
      if (mem.has(name)) continue;
      try { keep(name, fs.readFileSync(path.join(dir(), name))); } catch { /* not on disk yet */ }
    }
    const need = EAGER().filter(n => !mem.has(n));
    for (const [t, tb] of Object.entries(TARBALLS)) {
      const mine = need.filter(n => FILES[n].tar && (FILES[n].tarball || 'mediapipe') === t);
      if (!mine.length) continue;
      const files = untar(zlib.gunzipSync(await download(tb.url, tb.sha256)));
      for (const n of mine) keep(n, files.get(FILES[n].tar) || Buffer.alloc(0));
    }
    for (const n of need) if (FILES[n].url) keep(n, await download(FILES[n].url, FILES[n].sha256));
  })().finally(() => { pending = null; });
  return pending;
}

/** For lib/pairapp.js: one file, gzipped where the phone takes it, cached for a year (its name never changes content). */
async function serve(name, acceptEncoding = '') {
  if (!FILES[name] || FILES[name].serverOnly) return { status: 404, body: { error: 'Not found' } };
  try { await ready(); } catch (e) { console.error(e.message); return { status: 503, body: { error: 'The photo check couldn\'t start. Try again in a minute.' } }; }
  const f = mem.get(name), gz = f.gz && /\bgzip\b/.test(acceptEncoding);
  return { status: 200, body: gz ? f.gz : f.body, type: FILES[name].type,
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable', 'Vary': 'Accept-Encoding', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) } };
}

/** At start, when /pair is on: fetch the files in the background so the first person doesn't wait. */
function warm() { ready().catch(e => console.error(e.message)); }

/** For lib/facematch.js: the folder holding the server's own files, each written there once it's checked. */
const lazyAt = new Map(), onDiskOk = new Set();      // checked once a process, so 64 MB isn't read again each time
async function onDisk(names) {
  await ready();
  const d = dir();
  fs.mkdirSync(d, { recursive: true });
  for (const n of names) {
    const p = path.join(d, n);
    let ok = onDiskOk.has(p);
    try { ok = ok || sha(fs.readFileSync(p)) === FILES[n].sha256; } catch { /* not there */ }
    if (ok) { onDiskOk.add(p); continue; }
    // A lazy file (clip.onnx) goes from its download straight to disk, so the server never holds it.
    if (FILES[n].lazy) { lazyAt.set(n, lazyAt.get(n) || download(FILES[n].url, FILES[n].sha256).then(b => fs.writeFileSync(p, b)).finally(() => lazyAt.delete(n))); await lazyAt.get(n); }
    else fs.writeFileSync(p, mem.get(n).body);
  }
  return d;
}

module.exports = { onDisk, FILES, VERSION, ORT, TARBALLS, LICENSE, serve, warm, ready, untar, _mem: mem };
