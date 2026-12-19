// The child process for lib/facematch.js: SFace on ONNX Runtime Web, files from lib/vision.js's folder (argv[2]).
// It answers cosines between the first crop and the others, keeps nothing, and exits when lib/facematch.js says so.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2];
const ort = await import(pathToFileURL(path.join(dir, 'ort.wasm.min.mjs')).href);
ort.env.wasm.numThreads = 1;
// SFace loads only when first asked for (pair release 59: memory).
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

process.on('message', async m => {
  try {
    const all = [];
    for (const c of m.crops) all.push(await numbers(Buffer.from(c, 'base64')));
    const [a, ...rest] = all;
    process.send({ id: m.id, sims: rest.map(b => a.reduce((t, z, i) => t + z * b[i], 0)) });
  } catch (err) {
    process.send({ id: m.id, error: String(err && err.message || err) });
  }
});
