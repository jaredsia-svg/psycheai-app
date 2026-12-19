// The child process for lib/facematch.js: SFace on ONNX Runtime Web, files from lib/vision.js's folder (argv[2]).
// It answers cosines between the first crop and the others, keeps nothing, and exits when lib/facematch.js says so.
// Since pair release 54 it also answers photo appeal (CLIP ViT-B/32 and LAION's aesthetic head), loading CLIP only the
// first time it is asked, so the weekly drop's face checks never carry its memory.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2];
const ort = await import(pathToFileURL(path.join(dir, 'ort.wasm.min.mjs')).href);
ort.env.wasm.numThreads = 1;
// Each model loads only when first asked for (pair release 59: memory), so an appeal-only process never carries SFace.
let session = null;
const LEAN = { enableCpuMemArena: false, enableMemPattern: false };
const SIDE = 112, N = SIDE * SIDE;

async function numbers(rgb) {
  session = session || await ort.InferenceSession.create(fs.readFileSync(path.join(dir, 'sface.onnx')), LEAN);
  const x = new Float32Array(3 * N);
  for (let i = 0; i < N; i++) { x[i] = rgb[i * 3]; x[i + N] = rgb[i * 3 + 1]; x[i + 2 * N] = rgb[i * 3 + 2]; }
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, SIDE, SIDE]) });
  const v = out[session.outputNames[0]].data;
  let s = 0;
  for (const z of v) s += z * z;
  s = Math.sqrt(s) || 1;
  return Array.from(v, z => z / s);
}

// Photo appeal: a 224 x 224 RGB copy of a photo (shortest side 224, centre), CLIP's own preparation, then LAION's line.
const PX = 224, PN = PX * PX, MEAN = [0.48145466, 0.4578275, 0.40821073], SD = [0.26862954, 0.26130258, 0.27577711];
let clip = null;
const head = JSON.parse(fs.readFileSync(new URL('./appeal.json', import.meta.url)));
async function appeal(rgb) {
  clip = clip || await ort.InferenceSession.create(fs.readFileSync(path.join(dir, 'clip.onnx')), LEAN);
  const x = new Float32Array(3 * PN);
  for (let i = 0; i < PN; i++) for (let c = 0; c < 3; c++) x[c * PN + i] = (rgb[i * 3 + c] / 255 - MEAN[c]) / SD[c];
  const out = await clip.run({ [clip.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, PX, PX]) });
  const e = out[clip.outputNames[0]].data;
  let n = 0;
  for (const z of e) n += z * z;
  n = Math.sqrt(n) || 1;
  let y = head.b;
  for (let i = 0; i < head.w.length; i++) y += head.w[i] * e[i] / n;
  return y;
}

process.on('message', async m => {
  try {
    if (m.kind === 'appeal') {
      const all = [];
      for (const c of m.images) all.push(await appeal(Buffer.from(c, 'base64')));
      process.send({ id: m.id, sims: all });
      return;
    }
    const all = [];
    for (const c of m.crops) all.push(await numbers(Buffer.from(c, 'base64')));
    const [a, ...rest] = all;
    process.send({ id: m.id, sims: rest.map(b => a.reduce((t, z, i) => t + z * b[i], 0)) });
  } catch (err) {
    process.send({ id: m.id, error: String(err && err.message || err) });
  }
});
