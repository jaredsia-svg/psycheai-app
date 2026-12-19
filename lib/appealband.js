// Photo appeal by Gemini, a test for testers only (pair release 64, Jared, 19 Dec 2026: "Gemini rating for photos. Just
// 3 hotness bands high, average, low. Maybe use the word appeal is better. Build smth for me to test. Idea is we would
// like to match people together within the same band."). One person's face photo and head-to-feet photo go to Gemini
// (Vertex AI with psycheai.io's service account, or a paid API key: lib/notemap.js target), which answers with one band,
// high, average or low, and a short reason. It runs RUNS times at once so a tester can see how steady it is. Nothing is
// kept or logged: not the photos, not the band, not the reason. Matching does not use it yet.
const notemap = require('./notemap');

const BANDS = ['high', 'average', 'low'];
const RUNS = 3, TIMEOUT = 25000, PHOTOS_MOST = 2, BYTES_MOST = 600 * 1024, WHY_MAX = 160;

const PROMPT = 'These are photos of one adult on a dating app: a face photo and, where there is one, a head-to-feet photo. ' +
  'Place them in one of three bands of photo appeal, as dating app users in general would likely see these photos: ' +
  '"high" (about the top quarter), "average" (the middle half) or "low" (about the bottom quarter). ' +
  'Judge how they come across in these photos: expression, grooming, style, how they carry themselves, and the photos themselves (light, focus, framing). ' +
  'Never let ethnicity, skin colour, age, disability or body size decide the band, and never guess any of them. ' +
  'Answer with JSON only: {"band": "high" | "average" | "low", "why": "one short sentence on the photos, never naming a body part"}.';

/** A JPEG data URL from the phone as a Buffer, or null. */
function jpegOf(u) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(typeof u === 'string' ? u : '');
  if (!m) return null;
  const b = Buffer.from(m[1], 'base64');
  return b.length > 3 && b.length <= BYTES_MOST && b[0] === 0xff && b[1] === 0xd8 ? b : null;
}

let caller = null;
/** For the selftest: stand in for Gemini (null to restore). */
const setCaller = fn => { caller = fn; };

/** One run: { band, why } or { error }, with Gemini's own reason when it declined. */
async function once(images) {
  if (caller) return check(await caller(PROMPT, images));
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const to = await notemap.target();
    if (!to) return { error: 'Gemini isn\'t set up on this server.' };
    const parts = [...images.map(b => ({ inlineData: { mimeType: 'image/jpeg', data: b.toString('base64') } })), { text: PROMPT }];
    const r = await fetch(to.url, {
      method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...to.headers },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: notemap.genConfig() }),
    });
    if (!r.ok) return { error: 'Gemini answered ' + r.status + '.' };
    const j = await r.json(), c = (j.candidates || [])[0] || {};
    if (!c.content) return { error: 'Gemini declined (' + ((j.promptFeedback || {}).blockReason || c.finishReason || 'no answer') + ').' };
    return check((c.content.parts || []).map(p => p.text || '').join(''));
  } catch (e) {
    return { error: e.name === 'AbortError' ? 'Gemini took too long.' : 'Gemini couldn\'t be reached.' };
  } finally {
    clearTimeout(t);
  }
}

function check(text) {
  let o = null;
  try { o = JSON.parse(String(text || '').replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { /* below */ }
  if (!o || !BANDS.includes(o.band)) return { error: 'Gemini gave no band.' };
  return { band: o.band, why: typeof o.why === 'string' ? o.why.replace(/\s+/g, ' ').trim().slice(0, WHY_MAX) : '' };
}

/** POST /pair/web/appeal-test (testers): { photos: [data URLs] } → { runs: [{ band, why } | { error }], band, steady }. */
async function test(body) {
  const images = (Array.isArray(body && body.photos) ? body.photos : []).slice(0, PHOTOS_MOST).map(jpegOf);
  if (!images.length || images.some(b => !b)) return { status: 400, body: { error: 'Choose a face photo, and a head-to-feet photo if you have one.' } };
  if (!notemap.enabled() && !caller) return { status: 503, body: { error: 'Gemini isn\'t set up on this server.' } };
  const runs = await Promise.all(Array.from({ length: RUNS }, () => once(images)));
  const bands = runs.filter(r => r.band).map(r => r.band), count = b => bands.filter(x => x === b).length;
  const band = bands.length ? BANDS.slice().sort((a, b) => count(b) - count(a))[0] : null;
  return { status: 200, body: { runs, band, steady: bands.length === RUNS && count(band) === RUNS } };
}

module.exports = { BANDS, RUNS, PROMPT, jpegOf, test, setCaller, check };
