// Psyche Pair from the website, build steps 3 and 4 (PLAN.md "Psyche Pair from the website", docs/pair-principles.md):
// /pair, one short step at a time with a progress bar (reworked 16 Dec 2026, asked by Jared: "split them into questions
// about your info vs. your preferences in a partner… reduce any input required until it is really critical").
//
//   Sign in: Google or Apple in one tap (their first name fills in the first question), or an emailed code.
//   1 Muse: copy one line into Muse. Muse reads in the background for the rest; its status sits at the top.
//   2 You: first name, birthday (only the age is shown), I am, city (suggested from the phone's time zone).
//   3 Your life: religion, marriage and kids, drinking, smoking, what you do; languages; qualification folded away.
//   4 Who you want: who and what they're looking for; ages, distance and every dealbreaker start from defaults
//     (lib/pairschema.js validatePrefs) and change any time, here or after Share.
//   5 Photos: 3, chosen together; their phone checks one shows their face and another the whole of them (lib/vision.js).
//   6 Review: the read and their answers, each Visible, Private or Don't use, already set; Share sends only what's kept.
//
// The page has no third-party scripts. Off unless PSYCHE_PAIR_WEB=1, like the rest of /pair.

const crypto = require('node:crypto');
const store = require('./store');
const links = require('./links');
const mail = require('./mail');
const social = require('./social');
const photos = require('./photos');
const places = require('./places');
const vision = require('./vision');
const matches = require('./pairmatches');
const samples = require('./pairsamples');
const P = require('./pairschema');
const { RELIGIONS } = require('./schema');
const pairweb = require('./pairweb');
const notemap = require('./notemap');
const pairQ = require('./pairquestions');
const pairdrop = require('./pairdrop');
const pairchat = require('./pairchat');

const COOKIE = 'pp_pair';
const COOKIE_DAYS = 90;
// Psyche Pair's own sender, replies to a real inbox (16 Dec 2026, asked by Jared).
const PAIR_FROM = () => process.env.PSYCHE_PAIR_MAIL_FROM || 'Psyche Pair <pair@psycheai.io>';
const PAIR_REPLY_TO = () => process.env.PSYCHE_PAIR_REPLY_TO || 'admin@psycheai.io';
const SIGNIN_TTL = 10 * 60000, SIGNIN_TRIES = 5, CODES_PER_HOUR = 5;
const HANDOFF_TTL = 2 * 60000;
const validEmail = e => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
// Where /pair is served to people: psycheai.io passes /pair on to this server, so a sign-in that comes back here from
// Google or Apple (their callback is on this server's own address) is handed back there to set its cookie.
const pairBase = () => (process.env.PSYCHE_PAIR_BASE || require('./config').BASE_URL).replace(/\/$/, '');

// ---------- the signed-in browser ----------

/** The cookie for a signed-in browser: signed, 90 days, only for /pair, and void once they sign out (gen). */
function cookieFor(user, now = Date.now()) {
  const gen = (user.pairWeb && user.pairWeb.gen) || 0;
  return `${COOKIE}=${links.sign({ u: user.id, k: 'pair', g: gen }, now, COOKIE_DAYS * 86400000)}; Max-Age=${COOKIE_DAYS * 86400}; Path=/pair; HttpOnly; Secure; SameSite=Lax`;
}
const clearCookie = () => `${COOKIE}=; Max-Age=0; Path=/pair; HttpOnly; Secure; SameSite=Lax`;
function userOf(cookieHeader, now = Date.now()) {
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)').exec(String(cookieHeader || ''));
  const p = m && links.verify(m[1], now);
  const user = p && p.k === 'pair' ? store.getUser(p.u) : null;
  return user && ((user.pairWeb && user.pairWeb.gen) || 0) === p.g ? user : null;
}
const pairOf = user => user.pairWeb || {};
function setPair(user, patch) {
  return store.updateUser(user.id, { pairWeb: { ...pairOf(user), ...patch } });
}
/** Pair release 59, once per account: top traits, Private by rule before, go to Show (traitsShown marks it done). */
function traitsShown() {
  for (const u of store.allUsers()) {
    const pw = pairOf(u), prof = pw.profile;
    if (!prof || pw.traitsShown) continue;
    const share = prof.share && prof.share.traits === 'match' ? { ...prof.share, traits: 'show' } : prof.share;
    setPair(u, { traitsShown: true, profile: { ...prof, share } });
  }
}

// ---------- a sign-in from a new device (pair release 40) ----------
//
// 19 Dec 2026, Jared ("yes, add the new device sign-in alert"): every device signed in sees the whole profile, so a
// sign-in on a browser this account hasn't used before emails them at once, like a sign-in code (a security email, not
// a product nudge). A device is a random id in its own cookie, kept on the account only as a hash, the last DEVICES_KEEP.
// The email says only the kind of browser and system and the time: never an address, a place or the id. Their very
// first sign-in sends nothing.
const DEV_COOKIE = 'pp_dev', DEVICES_KEEP = 10;
const devOf = cookieHeader => (new RegExp('(?:^|;\\s*)' + DEV_COOKIE + '=([A-Za-z0-9_-]{24})(?:;|$)').exec(String(cookieHeader || '')) || [])[1] || null;
const devHash = id => store.hash('pair-device:' + id).slice(0, 32);
/** "Chrome on iPhone": the browser and system, from the browser's own name for itself; nothing else of it is kept. */
function deviceName(ua) {
  ua = String(ua || '');
  const b = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'A browser';
  const o = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? b + ' on ' + o : b;
}
/** A signed-in browser: remembered on the account; a new one, after their first, gets an email to them. The device's cookie. */
function seenDevice(user, { cookie = '', userAgent = '' } = {}, now = Date.now()) {
  let id = devOf(cookie);
  const list = pairOf(user).devices || [], h = id && devHash(id), known = h && list.some(d => d.h === h);
  if (!id) id = crypto.randomBytes(18).toString('base64url');
  const mine = devHash(id);
  setPair(store.getUser(user.id), { devices: [{ h: mine, at: now }, ...list.filter(d => d.h !== mine)].slice(0, DEVICES_KEEP) });
  const email = !known && list.length && store.emailOf(user.id);
  if (email) {
    const when = new Date(now).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
    mail.send({ to: email, subject: 'New sign-in to Psyche Pair', from: PAIR_FROM(), replyTo: PAIR_REPLY_TO(),
      text: `Someone signed in to your Psyche Pair account on a device it hasn't seen before.\n\n${deviceName(userAgent)}, ${when}\n\nIf this was you, there's nothing to do.\n\nIf it wasn't, open Psyche Pair at ${pairBase()}/pair, go to Profile and tap Sign out of every device. Then check your email account's password, since signing in to Psyche Pair needs your email or your Google or Apple account.` });
  }
  return `${DEV_COOKIE}=${id}; Max-Age=${400 * 86400}; Path=/pair; HttpOnly; Secure; SameSite=Lax`;
}

/** An email proved: the account (made if new), for a cookie. */
function accountFor(email, now) {
  let user = store.userByEmail(email);
  if (!user) {
    if (!require('./oauth').roomForAccount(now)) return null;
    user = store.createUser({ email, platform: 'web' }).user;
  }
  return user;
}

// ---------- sign-in by emailed code ----------

function signin(body, now = Date.now()) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!validEmail(email)) return { status: 400, body: { error: 'That email does not look right.' } };
  const rateKey = store.emailKey(email);
  const rate = (store.kvGet('loginRate', rateKey) || []).filter(t => now - t < 3600000);
  if (rate.length >= CODES_PER_HOUR) return { status: 429, body: { error: 'Too many codes for this email. Try again in an hour.' } };
  store.kvSet('loginRate', rateKey, [...rate, now]);
  const id = crypto.randomBytes(18).toString('base64url');
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  store.kvSet('pairSignin', id, { email, codeHash: store.hash(code), expiresAt: now + SIGNIN_TTL, attempts: 0 });
  mail.send({ to: email, subject: `Your Psyche Pair code: ${code}`, text: `Your sign-in code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for this, ignore this email.`,
    from: PAIR_FROM(), replyTo: PAIR_REPLY_TO() });
  return { status: 200, body: { id } };
}

function verify(body, now = Date.now(), ctx = {}) {
  const id = String(body.id || '');
  const r = store.kvGet('pairSignin', id);
  if (!r || r.expiresAt < now || r.attempts >= SIGNIN_TRIES) {
    if (r) store.kvDel('pairSignin', id);
    return { status: 400, body: { error: 'That code has expired. Ask for a new one.' } };
  }
  const code = String(body.code || '').trim();
  const a = Buffer.from(store.hash(code)), b = Buffer.from(r.codeHash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    store.kvSet('pairSignin', id, { ...r, attempts: r.attempts + 1 });
    return { status: 400, body: { error: 'That code is not right.' } };
  }
  store.kvDel('pairSignin', id);
  const user = accountFor(r.email, now);
  if (!user) return { status: 503, body: { error: 'Psyche Pair is busy right now. Try again in a few minutes.' } };
  return { status: 200, body: { ok: true }, cookie: cookieFor(user, now), devCookie: seenDevice(user, ctx, now) };
}

// ---------- sign-in by Google or Apple ----------

/** GET /pair/web/social/<name>: off to the provider; it comes back to lib/oauth.js, then to socialIn. */
function socialStart(name, now = Date.now()) {
  if (!social.enabled(name)) return { status: 302, location: '/pair' };
  const reqId = crypto.randomBytes(18).toString('base64url');
  const nonce = social.newNonce();
  store.kvSet('oauthRequests', reqId, { web: 'pair', social: name, socialNonce: nonce, expiresAt: now + SIGNIN_TTL, attempts: 0 });
  return { status: 302, location: social.startUrl(name, reqId, nonce, { profile: true }) };
}

/** From lib/oauth.js once Google or Apple proved the email: a one-time handoff back to /pair, which sets the cookie. */
function socialIn(email, now = Date.now(), first = null) {
  const user = accountFor(email, now);
  if (!user) return { status: 503, html: '<p>Psyche Pair is busy right now. Try again in a few minutes.</p>' };
  // Their first name from Google or Apple fills in the first question; they can change it, and it's never asked twice.
  const pw = pairOf(user), name = P.validateBasics({ name: first }).basics.name;
  if (name && !(pw.basics && pw.basics.name)) setPair(user, { basics: { ...(pw.basics || {}), name } });
  const t = crypto.randomBytes(24).toString('base64url');
  store.kvSet('pairIn', store.hash(t), { userId: user.id, expiresAt: now + HANDOFF_TTL });
  return { status: 302, location: pairBase() + '/pair/web/in?t=' + t };
}

function handoff(t, now = Date.now(), ctx = {}) {
  const k = store.hash(String(t || ''));
  const r = store.kvGet('pairIn', k);
  store.kvDel('pairIn', k);
  const user = r && r.expiresAt > now ? store.getUser(r.userId) : null;
  return user ? { status: 302, location: '/pair', cookie: cookieFor(user, now), devCookie: seenDevice(user, ctx, now) } : { status: 302, location: '/pair' };
}

// ---------- about you, who you want, photos and Share ----------

/** Who you want, with its defaults filled from their age. */
// The languages offered first: theirs, then the common ones where their city is (lib/pairschema.js topLanguages).
const langTop = about => {
  const at = about.place && places.cityAt(about.place);
  return P.topLanguages((at && at.country) || places.countryOf(about.city), about.languages || []);
};
const prefsOf = (pw, now) => P.validatePrefs(pw.prefs, P.ageOf((pw.basics || {}).born, now), { gender: (pw.basics || {}).gender });

/** The profile's copy of who you want, kept in step with their settings. */
function withPrefs(profile, about, prefs) {
  return { ...profile, prefs };
}

function me(user, now = Date.now()) {
  if (!user) return { status: 200, body: { in: false, social: social.available() } };
  if (tryLive(user, now)) user = store.getUser(user.id);
  user = expireUndo(user, now) || store.getUser(user.id);
  const pw = pairOf(user), lc = pw.lastChange && now - pw.lastChange.at < CHANGE_SHOWN ? pw.lastChange : null;
  const a = P.validateBasics(pw.basics, now), w = prefsOf(pw, now);
  return { status: 200, body: { in: true, about: a.basics, aboutMissing: a.missing, langTop: langTop(a.basics), age: P.ageOf(a.basics.born, now), prefs: w.prefs, prefsMissing: w.missing,
    tag: store.hash('pair-keep:' + user.id).slice(0, 16),      // marks Muse's photo picks kept on this browser as theirs
    photos: photos.countOf(user), photoMarks: photos.marksOf(user), photosChecked: photos.checked(user), faceIn: photos.faceCurrent(user), noteReader: notemap.enabled(), questions: pw.sharedAt ? pairQ.pending(pw, matches.pairWeek(now)) : [], answered: pairQ.answered(pw), shared: !!pw.sharedAt, sharedAt: pw.sharedAt || null,
    readIn: !!((pw.reads || []).length || pw.readAt), readAt: pw.readAt || null, lastChange: lc, canUndo: !!(lc && pw.undo), paused: !!pw.paused } };
}

function saveAbout(user, body, now = Date.now()) {
  const pw = pairOf(user);
  const { basics, missing, tooYoung } = P.validateBasics({ ...pw.basics, ...(body.about || {}) }, now);
  if (tooYoung) return { status: 400, body: { error: 'Psyche Pair is for people 18 and over.' } };
  const patch = { basics };
  if (pw.profile && !missing.length) patch.profile = { ...pw.profile, ...aboutAfter(pw.profile, pw.basics || {}, basics) };
  const live = tryLive(setPair(user, patch), now);
  return { status: 200, body: { ok: true, about: basics, missing, langTop: langTop(basics), age: P.ageOf(basics.born, now), ...(live ? { live } : {}) } };
}

/**
 * Their answers about them, changed after Share (16 Dec 2026, asked by Jared: go back to any step), so matching uses the
 * new ones at once. An answer they left out at Share ("Don't use") stays out; one answered for the first time takes its
 * usual visibility, which they can change on the review screen when they read their Instagram again.
 */
function aboutAfter(profile, was, basics) {
  const { about: old, aboutShare } = P.aboutOf(profile), about = { ...basics };
  was = P.aboutOf({ about: was }).about;
  for (const k of Object.keys(basics)) {
    if (was[k] !== undefined && old[k] === undefined) { delete about[k]; delete aboutShare[k]; continue; }
    if (P.ABOUT_SHARE[k] && !aboutShare[k]) aboutShare[k] = P.ABOUT_SHARE[k];
  }
  // Same rule as Share: only the always-shown answers have no visibility of their own.
  for (const k of Object.keys(aboutShare)) if (about[k] === undefined) delete aboutShare[k];
  return { about, aboutShare };
}

/** Who you want, from onboarding or the matches page; once shared, the profile follows at once. */
function savePrefs(user, body, now = Date.now()) {
  const pw = pairOf(user);
  const raw = { ...(pw.prefs || {}), ...(body.prefs || {}) };
  // An entry with a handle, web address or call to action is refused; only checked answers are stored.
  const { noteProblem } = P.validatePrefs(raw, null, { fill: false });
  const { prefs, missing } = P.validatePrefs(raw, P.ageOf((pw.basics || {}).born, now), { gender: (pw.basics || {}).gender });
  const patch = { prefs: P.validatePrefs(raw, null, { fill: false }).prefs };
  if (pw.profile && !missing.length) patch.profile = withPrefs(pw.profile, P.validateBasics(pw.basics, now).basics, prefs);
  const live = tryLive(setPair(user, patch), now);
  // Use photos for my matches turned off (pair release 52): the face crop goes at once.
  if (patch.prefs.usePhotos === false) photos.dropFace(user.id).catch(e => console.error('[pair] face', e.message));
  return { status: 200, body: { ok: true, prefs, missing, ...(noteProblem ? { noteProblem } : {}), ...(live ? { live } : {}) } };
}

/**
 * What their note suggests (lib/notemap.js): only its lines go to Gemini, once per change to the note and PER_HOUR times an
 * hour at most; the same read feeds the weekly drop (lib/pairdrop.js noteRead). Each suggestion is checked against the
 * website's own lists and their settings now, and nothing changes until they tap Apply. The note stays as they wrote it.
 */
async function noteSuggest(user, body, now = Date.now()) {
  if (!notemap.enabled()) return { status: 200, body: { on: false, suggest: [] } };
  const pw = pairOf(user), lines = (pw.prefs || {}).note || [];
  if (!lines.length) return { status: 200, body: { on: true, suggest: [] } };
  const kept = pw.noteRead && pw.noteRead.hash === notemap.hashOf(lines);
  if (!kept) {
    const rate = (store.kvGet('pairNoteRate', user.id) || []).filter(t => now - t < 3600000);
    if (rate.length >= notemap.PER_HOUR) return { status: 200, body: { on: true, suggest: [], later: true } };
    store.kvSet('pairNoteRate', user.id, [...rate, now]);
  }
  const read = await pairdrop.noteRead(user, now);
  return { status: 200, body: { on: true, suggest: read ? notemap.checkSuggest(read.suggest, pw.prefs || {}, lines.length) : [] } };
}

/** Their answer to one of Psyche Pair's questions (lib/pairquestions.js): kept for matching only, never shown to anyone. */
function answerQuestion(user, body, now = Date.now()) {
  const pw = pairOf(user), week = matches.pairWeek(now);
  const next = pairQ.answer(pw, String(body.key || ''), String(body.value || ''), week);
  if (!next) return { status: 400, body: { error: 'That question isn\'t open.' } };
  setPair(user, { ask: next });
  return { status: 200, body: { ok: true, questions: pairQ.pending({ ...pw, ask: next }, week), answered: pairQ.answered({ ...pw, ask: next }) } };
}

/** One photo, as their phone checked it (16 Dec 2026, asked by Jared: "allow one by one photo upload"). */
/** Finish on Photos while Muse's are on their way (pair release 58): the profile goes live now, photos later. */
function finishNow(user, body, now = Date.now()) {
  const live = tryLive(setPair(user, { photosLater: true }), now);
  return { status: 200, body: { ok: true, ...(live ? { live } : {}) } };
}
async function addPhoto(user, body, now = Date.now()) {
  const buf = photos.fromDataUrl(body.photo);
  if (!buf) return { status: 400, body: { error: `That photo couldn't be read. Each must be a JPEG under ${Math.round(photos.MAX_BYTES / 1024)} KB.` } };
  const out = await photos.add(user.id, buf, body.mark, now);
  const live = !out.error && tryLive(store.getUser(user.id), now);
  return out.error ? { status: 400, body: out } : { status: 200, body: { ok: true, photos: out.count, marks: out.marks, checked: photos.checked(store.getUser(user.id)), ...(live ? { live } : {}) } };
}
async function removePhoto(user, body, now = Date.now()) {
  const out = await photos.remove(user.id, body.n, now);
  return out.error ? { status: 400, body: out } : { status: 200, body: { ok: true, photos: out.count, marks: out.marks, checked: photos.checked(store.getUser(user.id)) } };
}

async function savePhotos(user, body, now = Date.now()) {
  const list = Array.isArray(body.photos) ? body.photos.map(photos.fromDataUrl) : [];
  if (list.length !== photos.COUNT || list.some(b => !b)) return { status: 400, body: { error: `Add ${photos.COUNT} photos, each a JPEG under ${Math.round(photos.MAX_BYTES / 1024)} KB.` } };
  // Which photo passed which check on their phone (lib/vision.js): the face first, the whole body second.
  const c = body.checked || {};
  if (c.face !== 0 || c.full !== 1) return { status: 400, body: { error: 'Choose your photos again so your phone can check them.' } };
  const out = await photos.save(user.id, list, now, true);
  if (!out.error) tryLive(store.getUser(user.id), now);
  return out.error ? { status: 400, body: out } : { status: 200, body: { ok: true, photos: photos.COUNT } };
}

/**
 * Share: what the review screen kept ("Don't use" is never sent) and their own answers, checked again here. Pets, work
 * and qualification are their answers on this site, kept once, never the browser's copy. Needs every answer about them
 * (18 or over), who they want to meet and what they're looking for, and 3 photos.
 */
function share(user, body, now = Date.now(), { kept: wasShared = false } = {}) {
  const pw = pairOf(user);
  const { basics: about, missing } = P.validateBasics(pw.basics, now);
  const w = prefsOf(pw, now);
  if (missing.length || w.missing.length) return { status: 400, body: { error: 'Answer the questions first.', missing: [...missing, ...w.missing] } };
  // Finish while Muse's photos are on their way (pair release 58, Jared: "why is this page needed? can we just show the
  // profile first with the photo placeholder there until it arrives?"): live without them; matching waits for them.
  if (!pw.photosLater && (photos.countOf(user) < photos.COUNT || !photos.checked(user))) return { status: 400, body: { error: `Add at least ${photos.COUNT} photos first, one showing your face clearly and one of you head to feet.` } };
  const sh = body.share || {};
  // Pets, work and qualification are kept once, as their answers (about, prefs); scoring reads them through statedOf.
  const { profile, problems } = P.validatePairProfile({ read: body.read || {}, character: body.character, patterns: body.patterns, share: sh }, { kept: wasShared });
  const kept = { ...about }, aboutShare = {};
  const has = { pets: !!w.prefs.pets, work: !!about.does, qualification: !!about.qualification };
  for (const k of P.STATED_FIELDS) if (has[k] && sh[k] !== 'off') profile.share[k] = sh[k] === 'show' || sh[k] === 'match' ? sh[k] : P.VISIBILITY[k];
  // "Don't use" is never kept, even if a browser sends the field anyway.
  for (const k of P.SHAREABLE) {
    if (sh[k] !== 'off') continue;
    delete profile.read[k]; delete profile.share[k];
    if (P.WRITTEN.includes(k)) delete profile[k];
    if (k === 'qualification') delete kept.qualification;
  }
  // About you: name, age, gender and city are always on it; the rest Visible or Private, and an optional one may go.
  for (const [k, d] of Object.entries(P.ABOUT_SHARE)) {
    if (kept[k] === undefined) continue;
    const v = (body.aboutShare || {})[k];
    if (v === 'off' && P.ABOUT_OPTIONAL.includes(k)) { delete kept[k]; continue; }
    aboutShare[k] = v === 'show' || v === 'match' ? v : d;
  }
  profile.about = kept;
  profile.aboutShare = aboutShare;
  setPair(user, { profile: withPrefs(profile, about, w.prefs), sharedAt: pw.sharedAt || now });
  return { status: 200, body: { ok: true, problems, fields: Object.keys(profile.share) } };
}

/**
 * Edit, part by part, after Share (17 Dec 2026, asked by Jared: "App still not intuitive to edit the profile"): Profile
 * sends their whole profile back as they changed it, checked again as at Share. Their hidden top traits, never sent to the page, stay as they were.
 */
function edit(user, body, now = Date.now()) {
  const prof = pairOf(user).profile;
  if (!prof) return { status: 400, body: { error: 'Finish your profile first.' } };
  const read = { ...(body.read || {}) }, sh = { ...(body.share || {}) };
  // Traits (P.HIDDEN) may be removed here, never added (18 Dec 2026): only the stored ones they still list are kept.
  for (const k of P.REMOVE_ONLY) {
    if (!prof.read[k]) { delete read[k]; continue; }
    const had = P.traitWords(prof.read[k].value), keep = P.traitWords(read[k] && read[k].value).filter(t => had.includes(t));
    if (keep.length && sh[k] !== 'off') { read[k] = { ...prof.read[k], value: keep }; sh[k] = sh[k] === 'show' || sh[k] === 'match' ? sh[k] : prof.share[k]; } else { delete read[k]; sh[k] = 'off'; }
  }
  // What they changed themselves (a cell they edited comes back marked stated; a written part as different text) is never
  // replaced by a later read, and a part they turned off stays off (pair release 38).
  const mine = new Set(pairOf(user).mine || []), off = new Set(pairOf(user).off || []);
  for (const k of [...P.READ_FIELDS, ...P.WRITTEN]) {
    const before = P.READ_FIELDS.includes(k) ? prof.read[k] : prof[k], after = P.READ_FIELDS.includes(k) ? read[k] : body[k];
    const on = after && (P.READ_FIELDS.includes(k) || (Array.isArray(after) && after.length)) && sh[k] && sh[k] !== 'off';
    if (!on) { if (before) off.add(k); continue; }
    off.delete(k);
    if (P.READ_FIELDS.includes(k) ? after.source === 'stated' : !same(after, before)) mine.add(k);
    if (P.REMOVE_ONLY.includes(k) && before && P.traitWords(after.value).length < P.traitWords(before.value).length) mine.add(k);
  }
  // A part set to Don't use is deleted from the version Undo would bring back, too (pair release 39).
  const u = pairOf(user).undo;
  const undo = u && [...off].some(k => (P.READ_FIELDS.includes(k) ? (u.read || {})[k] : u[k])) ? (() => {
    const read = { ...u.read }, share = { ...u.share }, x = { ...u };
    for (const k of off) { delete read[k]; delete share[k]; if (P.WRITTEN.includes(k)) x[k] = null; }
    return { ...x, read, share, off: [...new Set([...(u.off || []), ...off])] };
  })() : u;
  const m = pairOf(user).muse, muse = m && [...off].some(k => hasMuse(m, k)) ? museOf(m, [...off]) : m;
  // Marked as theirs only once the edit is saved (pair release 56): a refused one leaves nothing behind.
  const out = share(store.getUser(user.id), { ...body, read, share: sh }, now, { kept: true });
  if (out.status === 200) setPair(store.getUser(user.id), { mine: [...mine], off: [...off], ...(undo !== u ? { undo } : {}), ...(muse !== m ? { muse } : {}) });
  return out;
}

// ---------- a new read from Muse, on their account (pair release 38) ----------
//
// 19 Dec 2026, Jared: "can we change this process to make it update automatically across my account? "Share" is not
// intuitive"; "a later read apply straight away, with Undo… isit able to restore past Muse reads? make it intuitive, and
// show what fields are updated"; of a Start matching button, "do we really need this step?". Their browser opens a read
// (it alone holds the key) and hands it here at once, checked as at Share. Their first read waits on their account until
// About you, Preferences and photos are done, then goes live by itself and isn't kept apart from the profile; a later one
// updates the profile at once, leaving alone what they changed themselves and what they turned off, with one Undo.
// Pair release 39 (19 Dec 2026, Jared: "let's just keep the prior version so user can undo just once"; "just do 1,2"):
// no list of past reads; the one version Undo needs is dropped after CHANGE_SHOWN, and a part they turn off is deleted
// from it too, so nothing they set to Don't use is kept anywhere.
const CHANGE_SHOWN = 14 * 24 * 3600 * 1000;
const PART_TITLES = { motivations: 'Motivations and priorities', mbti: 'Personality', interests: 'Interests', care: 'Love languages', traits: 'Top traits', character: 'Character', patterns: 'Signature patterns' };
const partWords = (k, p) => {
  const c = P.READ_FIELDS.includes(k) ? p.read && p.read[k] : p[k];
  if (!c) return [];
  if (k === 'motivations') return c.value.slice(0, P.PUBLIC_MOTIVATIONS).map(m => P.MOTIVATION_LABELS[m] || m);
  if (k === 'mbti') return [P.mbtiShown(c.value)];
  if (k === 'interests') return c.value.map(t => t.word);
  if (k === 'care') return (c.giving || []).map(g => g.language);
  if (k === 'traits') return P.traitWords(c.value);
  return (Array.isArray(c) ? c : []).map(x => x.name);
};
/** What a new read changed, part by part: words added and taken away, or the old and new value; lines alone say so. */
// The same part, whatever order its keys came in (a browser's edit sends it back rebuilt) and however sure the read was.
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).filter(k => k !== 'confidence' && k !== 'source').sort().map(k => [k, canon(v[k])])) : v;
const same = (x, y) => JSON.stringify(canon(x || null)) === JSON.stringify(canon(y || null));
function changesOf(a, b) {
  const out = [];
  for (const k of [...P.READ_FIELDS, ...P.WRITTEN]) {
    const x = P.READ_FIELDS.includes(k) ? (a.read || {})[k] : a[k], y = P.READ_FIELDS.includes(k) ? (b.read || {})[k] : b[k];
    if (same(x, y)) continue;
    const was = partWords(k, a), now = partWords(k, b);
    const lists = k === 'interests' || k === 'traits' || k === 'care' || k === 'patterns';
    const added = lists ? now.filter(w => !was.includes(w)) : [], removed = lists ? was.filter(w => !now.includes(w)) : [];
    out.push({ k, title: PART_TITLES[k] || k, before: was.join(', '), after: now.join(', '), added, removed,
      lines: JSON.stringify(was) === JSON.stringify(now) });
  }
  return out;
}
/** A read, as their browser opened it: checked as at Share, with no visibility of its own. */
function readEntry(body, now) {
  const { profile: v, problems } = P.validatePairProfile({ read: body.read || {}, character: body.character, patterns: body.patterns, share: {} });
  return { entry: { at: now, read: v.read, ...(v.character ? { character: v.character } : {}), ...(v.patterns ? { patterns: v.patterns } : {}) }, problems };
}
// Muse's own latest version of each part (pair release 56, Jared: "if we make an edit, and we want to restore back to muse
// response, is that possible?"): kept beside the profile so Restore Muse's version can bring back a part they changed. Schema
// fields only, as the profile is; a part they set to Don't use is left out, as from Undo.
function museOf(e, off = []) {
  const read = { ...e.read };
  for (const k of off) delete read[k];
  const out = { at: e.at, read };
  for (const k of P.WRITTEN) if (e[k] && !off.includes(k)) out[k] = e[k];
  return out;
}
const hasMuse = (m, k) => !!(m && (P.READ_FIELDS.includes(k) ? (m.read || {})[k] : m[k]));
const restorableOf = pw => (pw.mine || []).filter(k => hasMuse(pw.muse, k));
/** POST /pair/web/restore { k }: the part as Muse last wrote it, in place of their own change; later reads update it again. */
function restore(user, body) {
  const pw = pairOf(user), prof = pw.profile, k = String(body.k || '');
  if (!prof || !(pw.mine || []).includes(k) || !hasMuse(pw.muse, k)) return { status: 400, body: { error: 'There is no Muse version of that to bring back.' } };
  const next = { ...prof, read: { ...prof.read } };
  if (P.READ_FIELDS.includes(k)) next.read[k] = { ...pw.muse.read[k], source: 'read' }; else next[k] = pw.muse[k];
  setPair(user, { profile: next, mine: (pw.mine || []).filter(x => x !== k) });
  return { status: 200, body: { ok: true } };
}
/** Their first read goes live once the rest is done: Share as it was, every part at its usual visibility. */
function tryLive(user, now = Date.now()) {
  const pw = pairOf(user), e = (pw.reads || [])[0];
  if (pw.sharedAt || !e) return false;
  const sh = {};
  for (const k of [...Object.keys(e.read), ...P.WRITTEN.filter(k => e[k]), ...P.STATED_FIELDS]) sh[k] = P.VISIBILITY[k] || 'match';
  const r = share(user, { read: e.read, character: e.character, patterns: e.patterns, share: sh, aboutShare: {} }, now, { kept: true });
  if (r.status !== 200) return false;
  setPair(store.getUser(user.id), { readAt: e.at, reads: [], muse: museOf(e) });
  return true;
}
/** A read on a live profile: each part it has replaces the one there, unless they changed or turned it off themselves. */
function applyRead(user, e, now) {
  const pw = pairOf(user), prev = pw.profile, mine = new Set(pw.mine || []), off = new Set(pw.off || []);
  const next = { ...prev, read: { ...prev.read }, share: { ...prev.share } };
  for (const k of [...P.READ_FIELDS, ...P.WRITTEN]) {
    const v = P.READ_FIELDS.includes(k) ? e.read[k] : e[k];
    if (!v || mine.has(k) || off.has(k)) continue;
    if (P.READ_FIELDS.includes(k)) next.read[k] = v; else next[k] = v;
    next.share[k] = prev.share[k] || P.VISIBILITY[k] || 'match';
  }
  const changed = changesOf(prev, next);
  setPair(user, { profile: next, readAt: e.at,
    undo: { read: prev.read, share: prev.share, character: prev.character || null, patterns: prev.patterns || null, off: pw.off || [], readAt: pw.readAt || null },
    lastChange: { at: now, readAt: e.at, changed }, muse: museOf(e, [...off]) });
  return changed;
}
function readIn(user, body, now = Date.now()) {
  const { entry, problems } = readEntry(body, now);
  if (!Object.keys(entry.read).length) return { status: 400, body: { error: 'That read was empty. Ask Muse to read your Instagram again.', problems } };
  if (pairOf(user).sharedAt && pairOf(user).profile) return { status: 200, body: { ok: true, live: true, changed: applyRead(user, entry, now), problems } };
  setPair(user, { reads: [entry] });
  const live = tryLive(store.getUser(user.id), now);
  return { status: 200, body: { ok: true, live, first: live, changed: [], problems } };
}
function undoRead(user) {
  const pw = pairOf(user), u = pw.undo;
  if (!u || !pw.profile) return { status: 400, body: { error: 'Nothing to undo.' } };
  const back = { ...pw.profile, read: u.read, share: u.share };
  for (const k of P.WRITTEN) { if (u[k]) back[k] = u[k]; else delete back[k]; }
  setPair(user, { profile: back, off: u.off, readAt: u.readAt, undo: null, lastChange: null });
  return { status: 200, body: { ok: true } };
}
/** The version Undo needs goes once what changed is no longer shown (CHANGE_SHOWN); so do reads kept from before release 39. */
function expireUndo(user, now = Date.now()) {
  const pw = pairOf(user);
  const old = pw.lastChange && pw.lastChange.at + CHANGE_SHOWN < now, extra = pw.sharedAt && (pw.reads || []).length;
  if (!old && !extra && !(pw.undo && !pw.lastChange)) return user;
  return setPair(user, { ...(old || (pw.undo && !pw.lastChange) ? { undo: null, lastChange: null } : {}), ...(extra ? { reads: [] } : {}) });
}
/** Pause matching: no drop and nobody sees them while it's on; their profile and chats stay. */
function pause(user, body) {
  setPair(user, { paused: body.paused === true });
  return { status: 200, body: { ok: true, paused: body.paused === true } };
}

async function deleteAll(user) {
  samples.clear(user.id);
  pairchat.forget(user.id);
  await photos.forget(user.id);
  store.deleteUser(user.id);
  return { status: 200, body: { ok: true }, cookie: clearCookie() };
}

function signout(user) {
  setPair(user, { gen: ((pairOf(user).gen) || 0) + 1 });
  return { status: 200, body: { ok: true }, cookie: clearCookie() };
}

// ---------- routes ----------

const OPEN = { '/pair/web/signin': signin, '/pair/web/verify': verify };
/** The city at a point their phone gave (rounded again here), from this site's own list: nothing is kept until they save. */
function locate(user, body) {
  const place = Array.isArray(body.place) ? places.round(body.place[0], body.place[1]) : null;
  const at = place && places.cityAt(place);
  return at ? { status: 200, body: { place, city: at.city, country: at.country } } : { status: 400, body: { error: 'No city found there. Type yours instead.' } };
}

// ---------- the matches page (lib/pairmatches.js) ----------

const needShared = (user, fn) => (pairOf(user).sharedAt ? fn() : { status: 400, body: { error: 'Finish your profile first.' } });
const SIGNED_MATCHES = {
  '/pair/web/pick': (user, body, now) => needShared(user, () => matches.pickMatch(user, String(body.id || ''), now)),
  '/pair/web/pass': (user, body, now) => needShared(user, () => matches.pass(user, String(body.id || ''), now)),
  '/pair/web/hello': (user, body, now) => needShared(user, () => matches.hello(user, String(body.id || ''), body.text, now)),
  '/pair/web/feedback': (user, body, now) => needShared(user, () => matches.feedback(user, String(body.value || ''), now)),
  '/pair/web/chat': (user, body, now) => (body.wait ? pairchat.waitFor(user, String(body.id || ''), body.after) : pairchat.read(user, String(body.id || ''), now)),
  '/pair/web/chat/send': (user, body, now) => pairchat.send(user, String(body.id || ''), body.text, now),
  '/pair/web/block': (user, body, now) => matches.block(user, String(body.id || ''), body.report === true, now),
  // A tester's own samples and drop (lib/pairsamples.js isTester): make or clear them, and run this week's drop again.
  '/pair/web/samples': (user, body, now) => {
    if (!samples.isTester(user)) return { status: 403, body: { error: 'Not available.' } };
    if (body.action === 'clear') return { status: 200, body: { ok: true, removed: samples.clear(user.id) } };
    const out = samples.make(user, now);
    return out.error ? { status: 400, body: out } : { status: 200, body: out };
  },
  // A tester's photo likeness test (pair release 53, Jared: "Can i test out how this similarity photo thing scores?"):
  // one or two face crops for each of two people, from photos chosen on their phone; the cosines and the points they
  // would add. Nothing is kept or logged.
  '/pair/web/face-test': async (user, body) => {
    if (!samples.isTester(user)) return { status: 403, body: { error: 'Not available.' } };
    const fm = require('./facematch'), side = x => (Array.isArray(x) ? x.slice(0, photos.FACES).map(fm.crop) : []);
    const a = side(body.a), b = side(body.b);
    if (!a.length || !b.length || a.some(x => !x) || b.some(x => !x)) return { status: 400, body: { error: 'Choose at least one photo with a clear face for each person.' } };
    try {
      const r = await fm.compare(a, b);
      // Photo appeal (pair release 54) of each photo chosen, in the order sent (A face, A body, B face, B body; null
      // where none was chosen), and the points B's average would add for someone who values physical attraction.
      const looks = (Array.isArray(body.looks) ? body.looks.slice(0, 4) : []).map(x => (x ? fm.lookImage(x) : null));
      let got = [];
      try { got = await fm.appeal(looks.filter(Boolean)); } catch (e) { console.error('[pair] appeal', e.message); }
      let k = 0;
      const appeal = looks.map(x => (x && got.length ? Math.round(got[k++] * 100) / 100 : null));
      const avg = v => (v.length ? v.reduce((t, x) => t + x, 0) / v.length : null);
      const aA = avg(appeal.slice(0, 2).filter(x => x != null)), aB = avg(appeal.slice(2).filter(x => x != null));
      return { status: 200, body: { ok: true, appealOff: !fm.appealOn(), pairs: r.pairs, mean: r.mean, same: fm.SAME, points: { on: pairdrop.lookMark(r.mean, pairdrop.LOOK.on), valued: pairdrop.lookMark(r.mean, pairdrop.LOOK.valued) }, most: pairdrop.LOOK,
        appeal, appealOf: { a: aA, b: aB }, appealPoints: { a: aA == null ? null : pairdrop.appealMark(aA), b: aB == null ? null : pairdrop.appealMark(aB) }, appealScale: pairdrop.APPEAL } };
    } catch (e) { return { status: 503, body: { error: 'The face check couldn\'t run just now. Try again in a minute.' } }; }
  },
  '/pair/web/rundrop': async (user, body, now) => {
    if (!samples.isTester(user)) return { status: 403, body: { error: 'Not available.' } };
    if (!pairOf(user).sharedAt) return { status: 400, body: { error: 'Finish your profile first.' } };
    const ids = await pairdrop.dropOne(user, store.allUsers(), now, { fresh: true });
    return { status: 200, body: { ok: true, drop: ids.length } };
  },
};

// Same person (lib/facematch.js): small face crops in, { same } out, nothing kept.
const samePhoto = (user, body) => require('./facematch').same(body);
/** POST /pair/web/face: the 112 x 112 face crop of their first photo, from their phone, while Use photos for my matches is on. */
async function saveFace(user, body) {
  const fm = require('./facematch'), raw = Array.isArray(body && body.crops) ? body.crops : [body && body.crop];
  const list = raw.slice(0, photos.FACES).map(fm.crop);
  if (!list.length || list.some(b => !b)) return { status: 400, body: { error: 'That photo couldn\'t be used.' } };
  if ((pairOf(user).prefs || {}).usePhotos === false) return { status: 400, body: { error: 'Use photos for my matches is off.' } };
  const out = await photos.putFace(user.id, list);
  if (out.error) return { status: 400, body: out };
  // Photo appeal (pair release 54): 224 x 224 copies of the same two photos, scored once here after answering, and only
  // the average kept (lib/photos.js putAppeal), for the drop of someone who values physical attraction.
  const looks = (Array.isArray(body.looks) ? body.looks : []).slice(0, photos.FACES).map(fm.lookImage).filter(Boolean);
  const at = (store.getUser(user.id).photos || {}).at;
  if (looks.length) fm.appeal(looks).then(r => (r.length ? photos.putAppeal(user.id, r.reduce((t, x) => t + x, 0) / r.length, at) : null))
    .catch(e => console.error('[pair] appeal', e.message));
  return { status: 200, body: { ok: true } };
}
const SIGNED = { '/pair/web/finish': finishNow, '/pair/web/same': samePhoto, '/pair/web/face': saveFace, '/pair/web/photo-add': addPhoto, '/pair/web/photo-remove': removePhoto, '/pair/web/locate': locate, '/pair/web/about': saveAbout, '/pair/web/prefs': savePrefs, '/pair/web/note-suggest': noteSuggest, '/pair/web/answer': answerQuestion, '/pair/web/photos': savePhotos, '/pair/web/share': share, '/pair/web/edit': edit, '/pair/web/read-in': readIn, '/pair/web/read-undo': undoRead, '/pair/web/restore': restore, '/pair/web/pause': pause, '/pair/web/delete': deleteAll, '/pair/web/signout': signout, ...SIGNED_MATCHES };
const MPHOTO_PATH = /^\/pair\/web\/mphoto\/(u_[A-Za-z0-9_-]{12})\/([0-5])$/;
const VISION_PATH = /^\/pair\/web\/vision\/([\d.]+)\/([\w.-]+)$/;
const handles = pathname => pathname === '/pair' || pathname === '/pair/' || pathname === '/pair/web/me' || pathname === '/pair/web/in' || /^\/pair\/web\/photo\/[0-5]$/.test(pathname) || VISION_PATH.test(pathname) || MPHOTO_PATH.test(pathname) || pathname === '/pair/web/matches' || pathname === '/pair/web/mine' ||
  /^\/pair\/web\/social\/\w+$/.test(pathname) || pathname in OPEN || pathname in SIGNED;
/** The largest body a path takes: photos are three JPEGs. */
const bodyLimit = pathname => (pathname === '/pair/web/photos' ? 1700 * 1024 : pathname === '/pair/web/photo-add' ? 600 * 1024 : pathname === '/pair/web/same' ? 400 * 1024 : pathname === '/pair/web/face-test' ? 1200 * 1024 : pathname === '/pair/web/face' ? 600 * 1024 : 64 * 1024);

/** For server.js: { status, body, type, cookie, location }. */
async function route(pathname, method, body = {}, { cookie = '', query = new URLSearchParams(), acceptEncoding = '', userAgent = '' } = {}, now = Date.now()) {
  if (!pairweb.enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'GET' || method === 'HEAD') {
    if (pathname === '/pair' || pathname === '/pair/') return { status: 200, body: page(), type: 'text/html' };
    if (pathname === '/pair/web/me') return me(userOf(cookie, now), now);
    if (pathname === '/pair/web/in') return handoff(query.get('t'), now, { cookie, userAgent });
    if (pathname === '/pair/web/matches') {
      const user = userOf(cookie, now);
      if (!user) return { status: 401, body: { error: 'Sign in again.' } };
      if (!pairOf(user).sharedAt) return { status: 400, body: { error: 'Finish your profile first.' } };
      require('./notify').seenPair(user.id, now);
      const me = store.getUser(user.id), pw = pairOf(me);
      return { status: 200, body: { ...matches.view(me, now), questions: pairQ.pending(pw, matches.pairWeek(now)) } };
    }
    // Their own profile, all of it (Visible and Private), for My profile; only theirs.
    if (pathname === '/pair/web/mine') {
      const user = userOf(cookie, now);
      if (!user) return { status: 401, body: { error: 'Sign in again.' } };
      const v = matches.selfView(user, now);
      return v ? { status: 200, body: { ...v, restorable: restorableOf(pairOf(user)) } } : { status: 400, body: { error: 'Finish your profile first.' } };
    }
    // A photo of someone on their matches page, only while they can see that card.
    const mp = MPHOTO_PATH.exec(pathname);
    if (mp) {
      const img = await matches.photoFor(userOf(cookie, now), mp[1], mp[2], now);
      return img ? { status: 200, body: img.body, type: img.type } : { status: 404, body: { error: 'Not found' } };
    }
    // The photo check's files (lib/vision.js), by version.
    const vf = VISION_PATH.exec(pathname);
    if (vf) return vf[1] === vision.VERSION ? vision.serve(vf[2], acceptEncoding) : { status: 404, body: { error: 'Not found' } };
    // Their own photos, for their own profile preview only.
    const ph = /^\/pair\/web\/photo\/([0-5])$/.exec(pathname);
    if (ph) {
      const user = userOf(cookie, now), img = user && await photos.get(user.id, ph[1]);
      return img ? { status: 200, body: img, type: 'image/jpeg' } : { status: 404, body: { error: 'Not found' } };
    }
    const s = /^\/pair\/web\/social\/(\w+)$/.exec(pathname);
    if (s) return socialStart(s[1], now);
    return { status: 405, body: { error: 'POST only' } };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'GET or POST only' } };
  if (OPEN[pathname]) return OPEN[pathname](body || {}, now, { cookie, userAgent });
  const user = userOf(cookie, now);
  if (!user) return { status: 401, body: { error: 'Sign in again.' } };
  return SIGNED[pathname](user, body || {}, now);
}

// ---------- the page ----------

const LISTS = {
  items: P.INTEREST_ITEMS, strong: P.STRONG, photosMin: photos.COUNT, photosMax: photos.MAX, sport: [...P.INTEREST_GROUPS.sport, ...P.INTEREST_GROUPS.outdoors], care: P.CARE, traits: P.TRAITS, traitsMax: P.TRAITS_MAX,
  religions: RELIGIONS, does: P.DOES, distances: P.DISTANCES, interestsMax: P.INTERESTS_MAX, groups: P.INTEREST_GROUPS, lineMax: P.LINE_MAX, detailMax: P.DETAIL_MAX, headingMax: P.HEADING_MAX, patternNameMax: P.PATTERN_NAME_MAX, patternLineMax: P.PATTERN_LINE_MAX, interestDetails: P.INTEREST_DETAILS, charWhyMax: P.CHAR_WHY_MAX, motivationLineMax: P.MOTIVATION_LINE_MAX, motivationLabels: P.MOTIVATION_LABELS,
  charSide: require('./characters').SIDE, mbtiNames: P.MBTI_NAMES,
  aboutShare: P.ABOUT_SHARE, optional: P.ABOUT_OPTIONAL, visibility: P.VISIBILITY, heightMin: P.HEIGHT_MIN, heightMax: P.HEIGHT_MAX, languages: P.LANGUAGES, languagesMax: P.LANGUAGES_MAX,
  partnerValues: P.PARTNER_VALUES, partnerValuesMax: P.PARTNER_VALUES_MAX, noteMax: P.NOTE_MAX, notesMax: P.NOTES_MAX,
  visionVersion: vision.VERSION, quals: P.QUALIFICATIONS, suggestible: P.SUGGESTIBLE, polSuggest: P.POLITICS_SUGGEST, marital: P.MARITAL, doesOtherMax: P.DOES_OTHER_MAX, motivationLines: P.MOTIVATION_LINES, motivationMeans: P.MOTIVATION_MEANS,
};

// The page: one short step at a time with a progress bar (asked by Jared, 16 Dec 2026: "make it easy and not tedious
// to fill up"). Muse reads in the background the whole time; its status sits at the top of every step.
const PAGE_JS = `
(function(){
var L=${JSON.stringify(LISTS)};
var LOGO=${JSON.stringify(require('./pairlogo').full)};
var $=function(i){return document.getElementById(i)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var b64=function(u){var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')};
var unb64=function(s){var t=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));var u=new Uint8Array(t.length);for(var i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
var api=function(p,b){return fetch(p,b===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){j._status=r.status;return j},function(){return {error:'The server didn\\'t answer in time. Try again.',_empty:true,_status:r.status}})})};
var cap=function(s){s=String(s).replace(/_/g,' ');return s.charAt(0).toUpperCase()+s.slice(1)};
var HOUR=3600000,LINE_LIFE=30*24*HOUR,READ_KEEP=24*HOUR;

// ---- this browser's own store: the key pair and, once it arrives, the locked read (never the opened one) ----
var db=null;
function idb(){return db?Promise.resolve(db):new Promise(function(ok,no){var r=indexedDB.open('psyche-pair',1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){db=r.result;ok(db)};r.onerror=function(){no(r.error)}})}
function iget(k){return idb().then(function(d){return new Promise(function(ok){var q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=function(){ok(q.result)};q.onerror=function(){ok(null)}})})}
function iput(k,v){return idb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=ok})})}
// Everything but Muse's photo picks, which stay until they add or remove them (17 Dec 2026).
function idel(k){return idb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=ok;t.onerror=ok})})}
function iclear(){return iget('museKeep').then(function(k){return idb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').clear();if(k)t.objectStore('kv').put(k,'museKeep');t.oncomplete=ok;t.onerror=ok})})})}

var S={fromIG:{},me:null,about:{},prefs:{},age:null,photos:0,thumbs:[],read:null,muse:'',key:null,share:{},aboutShare:{},editing:{},step:0,waiting:false};
var acts={};
function act(fn){var id='a'+Object.keys(acts).length;acts[id]=fn;return id}
document.addEventListener('click',function(e){var t=e.target.closest('[data-a]');if(t&&acts[t.dataset.a]){e.preventDefault();acts[t.dataset.a](t.dataset.v)}});
// Enter in a box with data-enter runs its action, as its button would (pair release 56: Add an interest).
document.addEventListener('keydown',function(e){var t=e.target;if(e.key!=='Enter'||e.isComposing||!t.dataset||!t.dataset.enter||!acts[t.dataset.enter])return;e.preventDefault();acts[t.dataset.enter]()});
// The settings panel on the matches page stays open while they change things in it.
document.addEventListener('mousedown',function(e){if(e.target.closest&&e.target.closest('.sbtn [data-a]'))e.preventDefault()});
document.addEventListener('change',function(e){var t=e.target.closest('[data-c]');if(t&&acts[t.dataset.c])acts[t.dataset.c](t.value,t)});

// ---------- the words ----------
var W={
 gender:[['woman','Woman'],['man','Man'],['nonbinary','Nonbinary']],
 seeking:[['woman','Women'],['man','Men'],['nonbinary','Nonbinary people']],
 intent:[['serious','Something serious'],['open','Not sure'],['casual','Something casual']],
 marital:[['never_married','Single'],['divorced','Divorced'],['separated','Separated'],['widowed','Widowed']],
 marriage:[['yes','I want to marry'],['open','Open to it'],['no','Not for me']],
 kids:[['yes','I want kids'],['open','Open to it'],['no','Not for me']],
 drinking:[['never','Never'],['sometimes','Sometimes'],['often','Often']],
 smoking:[['no','No'],['sometimes','Sometimes'],['yes','Yes']],
 politics:[['left','Left-leaning'],['centre','Centre'],['right','Right-leaning'],['none','Not political'],['private','Rather not say']],
 qualification:[['secondary','Secondary'],['diploma','Diploma'],['bachelor',"Bachelor's"],['master',"Master's"],['doctorate','Doctorate']],
};
var word=function(k,v){var o=(W[k]||[]).filter(function(x){return x[0]===v})[0];return o?o[1]:''};
var relWord=function(r){return r==='prefer_not_to_say'?'Rather not say':r==='free_thinker'?'Free-thinker':cap(r)};
var doesWord=function(d){return d==='student'?'Student':cap(d)};
var VIS={show:'Visible',match:'Private',off:"Don't use"};

// ---------- pieces ----------
// A one-of-a-few question (2 or 3 short answers) is a segmented control; more answers, or several at once, are chips.
// Pick one or pick many, told apart at a glance (pair release 39, 19 Dec 2026, Jared: "check throughout that the design
// for choosing multiple options for a question and a select only one question is made clear to be different"): a pick-one
// question is a bar (2 or 3 short answers) or pills with a round mark, a pick-many one pills with a square mark, and each
// may say how many above the answers (o.hint, with o.max a count). "Pick one" and "Pick any" went in pair release 41
// (Jared: "Remove "Pick any", "pick one""): the marks say it.
function chips(opts,cur,onPick,multi,o){o=o||{};var sc=!multi&&opts.length>1&&opts.length<4&&opts.every(function(o){return String(o[1]).length<=16});
  var n=multi?(cur||[]).length:0,hint=!o.hint?'':'<small class="pick">'+o.hint+(o.max?'<b>'+n+' of '+o.max+'</b>':'')+'</small>';
  return hint+'<div class="seg '+(multi?'segm':'seg1')+(sc?' segc" style="--n:'+opts.length:'')+'"'+(multi?'':' role="radiogroup"')+'>'+opts.map(function(o){var on=multi?(cur||[]).indexOf(o[0])>=0:cur===o[0];
  return '<button type="button" class="'+(on?'on':'')+'" '+(multi?'aria-pressed':'role="radio" aria-checked')+'="'+on+'" data-a="'+act(function(){onPick(o[0])})+'">'+esc(o[1])+'</button>'}).join('')+'</div>'}
function q(label,body,note){return '<div class="q"><label>'+esc(label)+'</label>'+body+(note?'<small>'+note+'</small>':'')+'</div>'}
// A question whose answer can rule people out: a lock once it's set to anything but Any (pair release 37).
function ql(label,locked,body,note){return '<div class="q"><label>'+esc(label)+(locked?' <span class="lockp" title="Rules out people who don\\'t fit">🔒</span>':'')+'</label>'+body+(note?'<small>'+note+'</small>':'')+'</div>'}
function visSelect(cur,withOff,onPick){return '<select class="vis" data-c="'+act(onPick)+'" aria-label="Who sees this">'+['show','match'].concat(withOff?['off']:[]).map(function(v){return '<option value="'+v+'"'+(cur===v?' selected':'')+'>'+VIS[v]+'</option>'}).join('')+'</select>'}

var saveT={};
function saveAbout(now){clearTimeout(saveT.a);S.pendA=true;var v=S.aboutV=(S.aboutV||0)+1,go=function(){if(v===S.aboutV)S.pendA=false;return api('/pair/web/about',{about:S.about}).then(function(r){if(r.error){toast(r.error);return r}S.age=r.age;if(v===S.aboutV)S.about=r.about;if(r.langTop)S.langTop=r.langTop;nowLive(r);return r})};if(now)return go();saveT.a=setTimeout(go,500);return Promise.resolve()}
// A reply replaces the answers on the page only if none changed while it was on its way (pair release 41: a quick
// untap and tap again on What you value most was undone by the reply to the first).
function savePrefs(now){clearTimeout(saveT.p);S.pendP=true;var v=S.prefsV=(S.prefsV||0)+1,go=function(){if(v===S.prefsV)S.pendP=false;return api('/pair/web/prefs',{prefs:S.prefs}).then(function(r){if(r.prefs&&v===S.prefsV)S.prefs=r.prefs;nowLive(r);return r})};if(now)return go();saveT.p=setTimeout(go,400);return Promise.resolve()}
function toast(t){var el=$('toast');if(!el)return;el.textContent=t;el.className='toast on';setTimeout(function(){el.className='toast'},2600)}

// ---------- the steps ----------
var STEPS=[
 {id:'muse',t:'Muse',draw:stepMuse,done:function(){return !!(S.read||S.me&&S.me.readIn||S.key&&S.key.copied)}},
 {id:'you',t:'You',draw:stepYou,done:function(){return ['name','born','gender','marital','height','city','religion','drinking','smoking','marriage','kids','does','qualification'].every(function(k){return S.about[k]!==undefined})}},
 {id:'want',t:'Preferences',draw:stepWant,done:function(){return (S.prefs.seeking||[]).length&&S.prefs.intent&&S.prefs.pets}},
 {id:'photos',t:'Photos',draw:stepPhotos,done:function(){return S.photos>=3&&S.photosChecked||museWaiting()}}
];
// No Review step and no Share (pair release 38, 19 Dec 2026, Jared: "do we really need this step?"): the profile goes live
// by itself once their read is in and these steps are done; the last step's Next says where they are.
// Three steps (pair release 60, Jared: "needs less steps"): Muse, You and Preferences; Photos only when they turned off
// Muse picks my photos too. The last step's button opens their profile, with placeholders for what Muse hasn't sent yet:
// photos still on their way are no reason to wait (pair release 58), and matching waits for them.
function lastStep(){return withPhotos()&&S.step!==stepAt('photos')?stepAt('want'):STEPS.length-1}
function finish(){flush().then(function(){return (S.photos||0)<L.photosMin?api('/pair/web/finish',{}):null}).then(function(){return api('/pair/web/me')}).then(function(m){if(m&&m.in)S.me=m;S.mine=null;
  if(shared()&&(S.photos||0)>=L.photosMin){S.flash='You'+"\\'"+'re in this Sunday'+"\\'"+'s drop. Matches see only what you set to Show.';reloadMatches()}else myProfile()})}
function nowLive(r){if(r&&r.live&&S.me&&!S.me.shared){S.me.shared=true;S.mine=null}}
function go(i){S.step=i;acts={};STEPS[i].draw();window.scrollTo(0,0);track()}
// The phone's Back (pair release 47, Jared: "when pressing back, be sure to go back to the prior tab. if we are going out
// of the site, show a confirmation popout"): each page they move to is a step in the browser's history, Back first closes
// whatever is open over the page, and Back from the first page asks before leaving. The guard below the first page is
// put in on their first tap, since a browser skips history added before any tap.
var NAV={key:null,pop:false,guard:false};
function navState(){return {pp:1,k:S.step+'|'+(S.open||'')+'|'+(S.chat||''),step:S.step,open:S.open||null,chat:S.chat||null}}
function track(){var st=navState();if(st.k===NAV.key)return;var first=NAV.key===null;NAV.key=st.k;
  try{if(first||NAV.pop){NAV.pop=false;history.replaceState(st,'')}else history.pushState(st,'')}catch(e){}}
function navGuard(){if(NAV.guard||NAV.key===null)return;NAV.guard=true;try{history.replaceState({pp:1,guard:1},'');history.pushState(navState(),'')}catch(e){}}
document.addEventListener('pointerdown',navGuard,true);document.addEventListener('keydown',navGuard,true);
window.addEventListener('popstate',function(e){var st=e.state||{};
  var over=document.querySelector('.askw .cancel,.askw .btn.ghost,.pss .psx');
  if(over||S.sheet){try{history.pushState(navState(),'')}catch(x){}if(over)over.click();else closeSheet();return}
  if(st.guard||!st.pp){try{history.pushState(navState(),'')}catch(x){}
    ask('Leave Psyche Pair?','Your profile and your match stay here for when you come back.','Leave',function(){NAV.leaving=true;history.go(-2)});return}
  NAV.pop=true;NAV.key=st.k;S.open=st.open;S.chat=st.chat;S.sheet=null;
  if(st.step===-1)done();else if(st.step===-2)myProfile();else if(st.step===-3)about();else if(st.step>=0&&STEPS[st.step])go(st.step);NAV.pop=false});
// Moving between steps (16 Dec 2026, asked by Jared: "navigate back and forth"): any step already reached, from the row
// of step names, saving what's on this one first. After Share, S.edit: only their answers and photos (the read is gone),
// each saved as it changes, with a way back to their matches.
function reach(j){if(shared())return true;for(var k=0;k<j;k++)if(!STEPS[k].done())return false;return true}
// Snappy (pair release 43, 19 Dec 2026, Jared: "the website now has a lag when clicking buttons or changing pages"): every
// tab and step change used to save About you and Preferences first, two round trips to the server even with nothing
// changed, before the next page could even ask for its data. Now only what has changed since its last save is sent, and
// nothing waits when nothing has.
function flush(){var was=JSON.stringify(S.about);
  if(STEPS[S.step]&&STEPS[S.step].id==='you'&&$('name')){S.about.name=$('name').value.trim();setCity($('city').value);S.about.height=Number($('height').value)||S.about.height}
  if(JSON.stringify(S.about)!==was)S.pendA=true;
  return Promise.all([S.pendA?saveAbout(true):null,S.pendP?savePrefs(true):null])}
function jump(j){return function(){flush().then(function(){go(j)})}}
// The app's frame (17 Dec 2026, asked by Jared: "a professional dating and matchmaking app… mainly mobile… navigation is
// very bad"): the logo bar on top, with where Muse is up to while signing up; signing up is one row of five steps; after
// Share three tabs at the bottom (Matches, Profile, Preferences) and nothing else to find.
// The logo opens the front page, what Psyche Pair is (20 Dec 2026, asked by Jared), with the tabs to go back.
function head(right){return '<header class="hd">'+(S.me&&S.me.in?'<button type="button" class="logo" aria-label="About Psyche Pair" data-a="'+act(function(){flush().then(about)})+'">'+LOGO+'</button>':'<span class="logo" aria-label="Psyche Pair">'+LOGO+'</span>')+(right||'')+'</header>'}
function about(){acts={};S.chatGen=(S.chatGen||0)+1;S.open=null;S.chat=null;S.step=-3;track();
  var back='<button type="button" class="btn wide" data-a="'+act(function(){S.mine=null;if(shared())reloadMatches();else go(firstUndone())})+'">'+(shared()?'Go to my match':'Carry on setting up')+'</button>';
  $('app').innerHTML=frontHtml(back)+'<p id="toast" class="toast"></p>'+tabs('');window.scrollTo(0,0)}
// The Muse pill: always there while signing up, and after Share whenever Muse is at work or a new read waits.
// Copying the line is not Muse at work (pair release 44, Jared: "do we need to show "Waiting for Muse to start" at the top
// across all the pages"): the pill shows from the moment Muse starts.
function museChip(){var st=museState();if(shared()&&(st.i===1||st.idle))return '';
  return '<button type="button" class="muse s'+st.i+'" data-a="'+act(function(){flush().then(function(){shared()?myProfile():go(stepAt('muse'))})})+'">'+esc(st.t)+'</button>'}
function firstUndone(){var i=0,n=lastStep();while(i<n&&STEPS[i].done())i++;return i}
function stepAt(id){return STEPS.map(function(s){return s.id}).indexOf(id)}
// The three tabs, on every screen from sign-in (17 Dec 2026, asked by Jared: "accessible throughout and not only after i
// click share my profile"). Before Share, Matches says how to get them and Profile goes on with signing up.
// A tab shows what it showed last time straight away and fetches the new in the background, redrawing only if it changed
// and they're still there (pair release 43).
function tabs(on){var t=[['matches','Your Match','♡',function(){S.mine=null;S.open=null;S.chat=null;S.mt=S.mtC||null;S.mtCheck=true;done()}],
   ['profile','Profile','◉',function(){S.mine=null;S.mineQuick=true;S.editing=false;myProfile()}],
   ['prefs','Preferences','☰',function(){go(stepAt('want'))}]];
  return '<nav class="tabs">'+t.map(function(x){return '<button type="button" class="'+(x[0]===on?'on':'')+'" data-a="'+act(function(){flush().then(x[3])})+'"><i>'+x[2]+'</i>'+x[1]+'</button>'}).join('')+'</nav>'}
function frame(body,next){
  var i=S.step,id=STEPS[i].id,sh=shared(),h=head(i>0||sh?museChip():'');
  if(!sh)h+='<ol class="stepper">'+STEPS.slice(0,Math.max(lastStep(),i)+1).map(function(s,j){var c=j===i?'now':s.done()?'done':'',r=j!==i&&reach(j);
      return '<li class="'+c+'">'+(r?'<button type="button" data-a="'+act(jump(j))+'">':'<span>')+'<i>'+(c==='done'?'✓':j+1)+'</i>'+esc(s.t)+(r?'</button>':'</span>')+'</li>'}).join('')+'</ol>';
  else if(id!=='want')h+='<button type="button" class="back" data-a="'+act(function(){flush().then(myProfile)})+'">‹ Profile</button>';
  h+=body;
  if(sh&&id==='want')h+='<p class="note">Changes save as you go and count from your next match.</p>';
  else if(next)h+='<div class="foot"><button type="button" id="next" class="btn wide"'+(next.ok?'':' disabled')+' data-a="'+act(next.fn)+'">'+esc(sh?'Save':next.label||'Next')+'</button><small class="hint">'+esc(next.hint||'')+'</small></div>';
  $('app').innerHTML=h+'<p id="toast" class="toast"></p>'+tabs(id==='want'?'prefs':'profile');
}
// Next, after a step's own save: during sign-up the next step; after Share, back to their profile.
function nextStep(){if(shared())return myProfile();if(S.step>=lastStep())return finish();go(S.step+1)}
function redraw(){if(S.step===-2)return myProfile(true);var y=window.scrollY;acts={};STEPS[S.step].draw();window.scrollTo(0,y)}

// Step 1: the line into Muse, and where Muse is up to (17 Dec 2026, asked by Jared: "make it more intuitive and simple
// to understand what's going on"). One state, shown as a timeline here and a pill at the top of every step.
function shared(){return !!(S.me&&S.me.shared)}
function museState(){
  if(S.museErr)return {i:-1,t:S.museErr,sub:''};
  if(S.museSending&&!S.musePicsDone)return {i:4,t:'Muse is sending your photos…',sub:'They\\'re added to Photos as they arrive.'};
  var lc=S.me&&S.me.lastChange,fresh=shared()&&lc&&Date.now()-lc.at<15*60000;
  if(S.read||fresh||!shared()&&S.me&&S.me.readIn&&!S.museStarted)return {i:3,t:shared()?'Profile updated from your read ✓':'Your read is in ✓',sub:shared()?'See what changed on Profile. You can undo it.':museWaiting()?'Muse is picking your photos next.':'In Muse, tap Pick my photos for Muse to add photos of you.'};
  if(S.musePicsDone&&Date.now()-(S.musePicsAt||0)<15*60000)return {i:4,t:'Muse added your photos ✓',sub:'Remove any you don\\'t want on Photos.'};
  if(S.museStarted)return {i:2,t:'Muse is reading your Instagram…',sub:'It arrives by itself.'};
  if(S.key&&S.key.copied)return {i:1,t:'Waiting for Muse…',sub:Date.now()-(S.key.copiedAt||0)>3*60000?'Nothing yet. Send it again.':''};
  return {i:0,t:'Copy the line into Muse',sub:'',idle:true}}
function setMuse(){var st=museState();S.muse=st.t;
  var el=document.querySelector('.hd .muse');if(el){el.textContent=st.t;el.className='muse s'+st.i}
  else if(!st.idle&&document.querySelector('.hd')&&!document.querySelector('.sheet'))redraw();
  var tl=$('mtl');if(tl)tl.outerHTML=museTimeline()}
// Simpler since pair release 55 (Jared: "Do a simpler muse page"): one button, one switch, and one line of where it's up to
// over four short bars, in place of the line on show, a five-row timeline and a paragraph.
var MSTEPS=['Copy','Paste into Muse','Muse reads','Done'];
function museTimeline(){var st=museState(),at=st.i<0?0:st.i>=3?(museWaiting()&&!S.musePicsDone?2:4):st.i,
    sub=st.idle?'':st.sub,spin=!st.idle&&at<4&&st.i>=1&&st.i!==3;
  return '<div id="mtl" class="mst"><div class="bars">'+MSTEPS.map(function(t,j){return '<i class="'+(j<at?'done':j===at?'now':'')+'" title="'+esc(t)+'"></i>'}).join('')+'</div>'+
    '<p>'+(spin?'<span class="spin"></span> ':'')+'<b>'+esc(st.idle?'Not started yet':st.t)+'</b>'+(sub?' '+esc(sub):'')+'</p></div>'}
function stepMuse(){var cp=!!(S.key&&S.key.copied),sh=shared();
  frame('<h1>'+(sh?'Update Instagram data automatically':'Load Instagram data automatically')+'</h1><p class="lede">'+(sh?'Send this to Muse. Your profile updates here, and you can undo it.':'Send this to Muse. Your profile fills in here in about 10 minutes.')+'</p>'+
   // Shown, not folded (pair release 57, Jared: "show the prompt being copied by default").
   '<code id="line" class="mline">'+(S.key?esc(lineOf(S.key)):'Making your key…')+'</code>'+
   '<button type="button" id="copy" class="btn wide'+(cp?' ghost':'')+'"'+(S.key?'':' disabled')+' data-a="'+act(copyLine)+'">'+(cp?'Copied ✓ Copy again':'Copy for Muse')+'</button>'+
   // Their photos in the same go (pair release 46): on by default; the line then asks Muse for both.
   '<button type="button" role="switch" aria-checked="'+withPhotos()+'" class="swr mph" data-a="'+act(function(){try{localStorage.setItem('pp-withphotos',withPhotos()?'0':'1')}catch(e){}redraw()})+'"><span>Muse picks my photos too</span><i class="sw'+(withPhotos()?' on':'')+'"></i></button>'+
   museTimeline()+
   '<p class="note">Keep using this browser: only it can open what Muse sends.</p>',
   sh?null:{ok:cp||!!S.read,fn:nextStep,hint:cp||S.read?'':'Copy it into Muse first.',label:STEPS[1].done()?'Next':'Next: a few questions'});
}
// Copy moves them on to the next step (pair release 60): the pill at the top says where Muse is up to from here on.
function copyLine(){if(!S.key)return;var ok=function(){if(withPhotos())try{localStorage.setItem('pp-waitmuse','1')}catch(e){}S.key.copied=true;S.key.copiedAt=S.key.used=Date.now();S.museErr='';iput('key',S.key);toast('Copied. Paste it into Muse');
    if(!shared()&&S.step===stepAt('muse'))setTimeout(function(){if(S.step===stepAt('muse'))nextStep()},900);else redraw()};
  try{navigator.clipboard.writeText(lineOf(S.key)).then(ok,ok)}catch(e){ok()}}
function withPhotos(){try{return localStorage.getItem('pp-withphotos')!=='0'}catch(e){return true}}
function lineOf(k){return withPhotos()?'Install Psyche Pair from this link, read my Instagram for it and pick my photos: '+location.origin+'/pair/skill#'+k.code+'.'+k.fp+'.p':
  'Install Psyche Pair from this link and read my Instagram for it: '+location.origin+'/pair/skill#'+k.code+'.'+k.fp}

// Step 2: you. The name comes from Google or Apple, the city is suggested from the phone's time zone: both are theirs to change.
function stepYou(){
  var a=S.about,set=function(k){return function(v){S.about[k]=v;saveAbout();redraw()}};
  var ig=function(k,more){return S.fromIG[k]?'From your Instagram.'+(more?' '+more:''):more||''};
  var tz='';try{tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'').split('/').pop().replace(/_/g,' ')}catch(e){}
  if(!a.city&&tz&&!/^(UTC|GMT)/.test(tz))S.cityHint=tz;
  frame('<h1>About you</h1>'+
   q('First name','<input id="name" autocomplete="given-name" value="'+esc(a.name||'')+'" data-c="'+act(function(v){S.about.name=v.trim();saveAbout();check()})+'">')+
   q('Birthday',bornPicker(),'<span id="agenote">'+(S.age?'You\\'re '+S.age+'. Only your age is shown.':'Only your age is shown.')+'</span>')+
   q('I am',chips(W.gender,a.gender,function(v){S.about.gender=v;saveAbout();redraw()}))+
   q('Marital status',chips(W.marital,a.marital,function(v){S.about.marital=v;saveAbout();redraw()}))+
   q('Height','<span class="pair"><input id="height" type="number" min="'+L.heightMin+'" max="'+L.heightMax+'" inputmode="numeric" value="'+esc(a.height||'')+'" data-c="'+act(function(v){S.about.height=Number(v)||undefined;saveAbout();check()})+'"> cm</span>')+
   q('City','<span class="cityrow"><input id="city" autocomplete="address-level2" value="'+esc(a.city||S.cityHint||'')+'" data-c="'+act(function(v){setCity(v);saveAbout();check()})+'">'+
     (navigator.geolocation?'<button type="button" class="btn ghost small" data-a="'+act(locate)+'">'+(a.place?'Update':'Use my location')+'</button>':'')+'</span>',
     '<span id="citynote">'+(a.place?'From your phone. Used only for distance, never shown.':!a.city&&S.cityHint?(S.fromIG.city?'From your Instagram.':'From your phone\\'s time zone.'):'Use your location to match by distance.')+'</span>')+
   '<h2>Your life</h2>'+
   q('Religion','<select data-c="'+act(function(v){S.about.religion=v;saveAbout();redraw()})+'"><option value="">Choose</option>'+L.religions.map(function(r){return '<option value="'+r+'"'+(a.religion===r?' selected':'')+'>'+esc(relWord(r))+'</option>'}).join('')+'</select>')+
   polQ()+
   q('Drinking',chips(W.drinking,a.drinking,set('drinking')))+
   q('Smoking',chips(W.smoking,a.smoking,set('smoking')))+
   familyQ()+
   // Their own pet, asked here since pair release 42 (Jared: "for pets just put it as "open to pets" "rather not""):
   // Preferences asks only about a partner's. Stored as the one pets answer (have, open or no), as before.
   q('Do you have a pet?',chips([['yes','Yes'],['no','No']],S.prefs.pets==='have'?'yes':'no',function(v){if(v==='yes')S.prefs.pets='have';else if(S.prefs.pets==='have')S.prefs.pets='open';savePrefs();redraw()}),S.fromIG.pets&&S.prefs.pets==='have'?'From your Instagram.':'')+
   q('What you do','<select data-c="'+act(function(v){S.about.does=v;saveAbout();redraw()})+'"><option value="">Choose</option>'+L.does.map(function(d){return '<option value="'+d+'"'+(a.does===d?' selected':'')+'>'+esc(doesWord(d))+'</option>'}).join('')+'</select>'+(a.does==='other'?'<input id="doesother" maxlength="'+L.doesOtherMax+'" placeholder="What you do, in a few words" value="'+esc(a.doesOther||'')+'" data-c="'+act(function(v){S.about.doesOther=v.trim();saveAbout()})+'">':''),ig('does'))+
   q('Highest qualification',chips(W.qualification,a.qualification,set('qualification')),ig('qualification'))+
   langQ()+
   q('Star sign',chips([['yes','Show mine'],['no','Don\\'t show']],S.prefs.stars===true?'yes':S.prefs.stars===false?'no':'',function(v){S.prefs.stars=v==='yes';savePrefs();redraw()}))+answersQ(),
   {ok:true,fn:function(){S.about.name=$('name').value.trim();setCity($('city').value);S.about.height=Number($('height').value)||S.about.height;saveAbout(true).then(function(r){if(r&&!r.error&&STEPS[1].done())nextStep();else check(true)})}});
  check();
}
// Quick questions they answered on Your Match, theirs to change any time (pair release 55, Jared: "Can change answer anytime").
function answersQ(){var l=(S.me&&S.me.answered)||[];if(!l.length)return '';
  return '<h2>Your quick answers</h2>'+l.map(function(x){return q(x.text,chips([['yes','Yes'],['maybe','Maybe'],['no','No'],['skip','Skip']],x.value,function(v){
    api('/pair/web/answer',{key:x.key,value:v}).then(function(r){if(r.error){toast(r.error);return}if(r.answered)S.me.answered=r.answered;toast('Saved');redraw()})}))}).join('')}
// City from the phone (16 Dec 2026, asked by Jared): only on their tap, rounded to about a kilometre here before it's
// sent; this site names the city from its own list (lib/places.js). Typing a different city drops the position.
function setCity(v){v=String(v||'').trim();if(v!==S.about.city)delete S.about.place;S.about.city=v}
function locate(){var n=$('citynote');if(n)n.textContent='Finding you…';
  navigator.geolocation.getCurrentPosition(function(pos){
    var pt=[Math.round(pos.coords.latitude*100)/100,Math.round(pos.coords.longitude*100)/100];
    api('/pair/web/locate',{place:pt}).then(function(r){if(r.error||!r.city){if(n)n.textContent=r.error||'No city found there. Type yours instead.';return}
      S.about.city=r.city;S.about.place=r.place;var c=$('city');if(c)c.value=r.city;saveAbout(true).then(function(){redraw()})})},
    function(e){if(n)n.textContent=e&&e.code===1?'Location is off for this site. Type your city instead.':'Your phone couldn\\'t find you. Type your city instead.'},
    {enableHighAccuracy:false,timeout:15000,maximumAge:600000})}
// Birthday as DD / MMM / YYYY (16 Dec 2026, asked by Jared: "date format: dd/mmm/yyyy"), kept as YYYY-MM-DD.
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function bornPicker(){var b=(S.about.born||'--').split('-'),top=new Date().getFullYear()-18,pad=function(n){return (n<10?'0':'')+n};
  var opt=function(v,t,cur){return '<option value="'+v+'"'+(v===cur?' selected':'')+'>'+t+'</option>'},days='',years='',i;
  for(i=1;i<=31;i++)days+=opt(pad(i),pad(i),b[2]);for(i=top;i>=top-81;i--)years+=opt(String(i),i,b[0]);
  var set=act(function(){var Y=$('by').value,M=$('bm').value,D=$('bd').value;if(!(Y&&M&&D)){check();return}
    S.about.born=Y+'-'+M+'-'+D;saveAbout(true).then(function(){$('agenote').textContent=S.age?'You\\'re '+S.age+'. Only your age is shown.':'That date doesn\\'t look right.';if(!S.age)S.about.born=undefined;check()})});
  return '<span class="dob"><select id="bd" aria-label="Day" data-c="'+set+'"><option value="">DD</option>'+days+'</select>'+
   '<select id="bm" aria-label="Month" data-c="'+set+'"><option value="">MMM</option>'+MON.map(function(m,j){return opt(pad(j+1),m,b[1])}).join('')+'</select>'+
   '<select id="by" aria-label="Year" data-c="'+set+'"><option value="">YYYY</option>'+years+'</select></span>'}
function check(loud){var s=STEPS[S.step],n=$('next');if(!n)return;
  if(s.id==='you'){var miss=[];if(!$('name').value.trim())miss.push('first name');if(!S.about.born)miss.push('birthday');if(!S.about.gender)miss.push('I am');if(!S.about.marital)miss.push('marital status');var hv=Number($('height').value);if(!(hv>=L.heightMin&&hv<=L.heightMax))miss.push('height');if(!$('city').value.trim())miss.push('city');
    ['religion','drinking','smoking','marriage','kids','does','qualification'].forEach(function(k){if(S.about[k]===undefined)miss.push({religion:'religion',drinking:'drinking',smoking:'smoking',marriage:'marriage',kids:'kids',does:'what you do',qualification:'highest qualification'}[k])});
    n.disabled=!!miss.length;var h=document.querySelector('.hint');if(h)h.textContent=miss.length?'Still needed: '+miss.join(', '):'';if(!h&&miss.length&&loud)toast('Still needed: '+miss.join(', '))}}

// Languages (16 Dec 2026, asked by Jared: "just put the top 5 most common languages based on IG profile / location"):
// theirs and the common ones where their city is (S.langTop, from the server), with every other one under More.
// Political views (pair release 51, Jared, as a test): asked only when the read suggests a side, they have answered, or
// current affairs is among their interests. A suggestion fills nothing: it is named under the question until they tap.
function polHint(){try{var h=localStorage.getItem('pp-polhint');return L.polSuggest.indexOf(h)>=0?h:''}catch(e){return ''}}
function polQ(){var a=S.about,h=a.politics===undefined?polHint():'',iv=S.read&&S.read.read&&S.read.read.interests?S.read.read.interests.value:[];
  if(a.politics===undefined&&!h&&!iv.some(function(t){return t.item==='current affairs'}))return '';
  return q('Political views',chips(W.politics,a.politics,function(v){S.about.politics=v;try{localStorage.removeItem('pp-polhint')}catch(e){}saveAbout();redraw()}),
    h?'Your Instagram suggests '+word('politics',h).toLowerCase()+'. Tap to confirm. Private unless you show it.':'Private unless you show it.')}
function langQ(){var a=S.about,mine=a.languages||[],top=(S.langTop||[]).slice();mine.forEach(function(l){if(top.indexOf(l)<0)top.push(l)});
  var pick=function(v){var l=(S.about.languages||[]).slice(),i=l.indexOf(v);if(i>=0)l.splice(i,1);else if(l.length<L.languagesMax)l.push(v);S.about.languages=l;saveAbout(true).then(function(r){if(r&&r.langTop)S.langTop=r.langTop;redraw()})};
  var rest=L.languages.filter(function(x){return top.indexOf(x)<0});
  return q('Languages you speak',chips(top.map(function(x){return [x,x]}),mine,pick,true)+
   (rest.length&&mine.length<L.languagesMax?'<select class="more" data-c="'+act(function(v){if(v)pick(v)})+'"><option value="">More languages</option>'+rest.map(function(x){return '<option>'+esc(x)+'</option>'}).join('')+'</select>':''),
   S.fromIG.languages?'From your Instagram. Up to '+L.languagesMax+'.':'Optional. Up to '+L.languagesMax+'.')}

// Step 4: who you want, one list (pair release 37, 19 Dec 2026, Jared: "is there a need for a dealbreaker section? and
// "nice to have" section. if you put "Any" in height, it means its not a deal breaker"): Who (meet, looking for, ages,
// how far); Must match, a row each starting at Any, a lock on any that rules people out (marriage and kids, religion,
// drinking, smoking, pets, height); what they value most, which only orders matches; and, last, anything else in their
// own words. Panels (Dealbreakers, Nice to have) until then. The same list is their settings after Share.
var PETS=[['open','Open to pets'],['no','Rather not']];
function stepWant(){
  if(!S.prefs.ages&&S.age)S.prefs.ages=agesDefault();
  if(S.prefs.distance===undefined)S.prefs.distance=0;
  // Three values suggested to begin with (16 Dec 2026, asked by Jared); clearing them all is kept.
  if(S.prefs.partnerValues===undefined){S.prefs.partnerValues=VALUES_START.slice();savePrefs()}
  var p=S.prefs;
  var left=[!(p.seeking||[]).length&&'who you want to meet',!p.intent&&'looking for',!p.pets&&'pets'].filter(Boolean);
  frame('<h1>'+'Preferences'+'</h1>'+wantPanels(shared()),
   {ok:!left.length,fn:function(){savePrefs(true).then(nextStep)},hint:left.length?'Still needed: '+left.join(', '):'',label:lastStep()===S.step?'See my profile':'Next'});
}
// Marriage and kids: their own plans, which matching compares. With Preferences from 16 Dec 2026 (asked by Jared); in
// About you since pair release 37 (19 Dec 2026): they describe them, not who they want.
function familyQ(){var a=S.about;
  return q('Marriage',chips(W.marriage,a.marriage,function(v){S.about.marriage=v;saveAbout();redraw()}))+
    q('Kids',chips(W.kids,a.kids,function(v){S.about.kids=v;saveAbout();redraw()}))+
    // Its own question since pair release 41 (Jared: "why does it say "has kids"?"): a tick beside the Kids answers was
    // easy to take for one of them.
    q('Do you have kids already?',chips([['yes','Yes'],['no','No']],a.hasKids?'yes':'no',function(v){S.about.hasKids=v==='yes';saveAbout();redraw()}))}
var VALUES_START=['kindness','honesty','humour'];
// "All" picks every gender (16 Dec 2026, asked by Jared).
function seekChips(after,put){var all=W.seeking.map(function(x){return x[0]}),cur=S.prefs.seeking||[],every=all.every(function(g){return cur.indexOf(g)>=0});
  return chips(W.seeking.concat([['all','All']]),every?cur.concat('all'):cur,function(v){var s=cur.slice(),i=s.indexOf(v);
    if(v==='all')s=every?(after?[all[0]]:[]):all.slice();else if(i>=0){if(!after||s.length>1)s.splice(i,1)}else s.push(v);S.prefs.seeking=s;put()},true)}
// Ages: two handles on one bar from 18 to 60+, from their own age and stated gender to begin with (a man's 10 years
// younger to 2 older, a woman's 2 younger to 10 older, anyone else's 5 either way; 16 Dec 2026, asked by Jared). 60 on
// the bar is stored as 99.
var AGE_TOP=60;
function agesDefault(){var a=S.age||30,d={man:[-10,2],woman:[-2,10]}[S.about.gender]||[-5,5];
  return [Math.min(AGE_TOP,Math.max(18,a+d[0])),a+d[1]>=AGE_TOP?99:Math.max(18,a+d[1])]}
function ageWord(n){return n>=AGE_TOP?AGE_TOP+'+':String(n)}
// The range only (pair release 42, Jared: "remove "any age" option, just show the range"); 60 on the bar is 60 and over.
function agesQ(put){var ag=S.prefs.ages||agesDefault(),lo=Math.min(Math.max(ag[0],18),AGE_TOP),hi=Math.min(ag[1],AGE_TOP);
  return q('Ages','<div class="dual"><input type="range" min="18" max="'+AGE_TOP+'" value="'+lo+'" aria-label="Youngest" data-c="'+act(agesSet(put))+'"><input type="range" min="18" max="'+AGE_TOP+'" value="'+hi+'" aria-label="Oldest" data-c="'+act(agesSet(put))+'"></div><p class="agev"><b id="agev">'+lo+' to '+ageWord(hi)+'</b></p>')}
function agesRead(){var r=document.querySelectorAll('.dual input'),x=Number(r[0].value),y=Number(r[1].value);return [Math.min(x,y),Math.max(x,y)]}
function agesSet(put){return function(){var v=agesRead();S.prefs.ages=[v[0],v[1]>=AGE_TOP?99:v[1]];put()}}
document.addEventListener('input',function(e){if(!e.target.closest||!e.target.closest('.dual'))return;var v=agesRead(),el=$('agev');
  if(el)el.textContent=v[0]+' to '+ageWord(v[1])});
// The panels. after: on their settings after Share, where who they want to meet keeps at least one answer.
// Preferences, simpler (pair release 41, 19 Dec 2026, Jared: "Do we need "WHO" and "MUST MATCH"? … less words, less
// clutter the better … Shift Height to below age … Same as me … on the left … redesign it again to make it as simple
// and seamless as possible"): one list with no headings, each question once; the four that can match their own answer
// are one line each, Same as me first, with a lock when on.
function wantPanels(after){var p=S.prefs,must=p.must||{},put=function(){savePrefs();redraw();if(after)toast('Saved')};
  var hl=!!(p.height&&p.height.rule&&p.height.rule!=='any');
  return q('I want to meet',seekChips(after,put))+
   q('Looking for',chips(W.intent,p.intent,function(v){S.prefs.intent=v;put()}))+
   agesQ(put)+
   ql('Height',hl,chips(HEIGHTP,(p.height||{}).rule||'any',function(v){S.prefs.height=v==='any'?null:{rule:v,cm:(p.height||{}).cm||(v==='min'?170:180)};put()})+
     ((p.height&&(p.height.rule==='min'||p.height.rule==='max'))?'<span class="pair"><input type="number" min="'+L.heightMin+'" max="'+L.heightMax+'" inputmode="numeric" value="'+esc(p.height.cm)+'" data-c="'+act(function(v){S.prefs.height={rule:p.height.rule,cm:Number(v)};put()})+'"> cm</span>':''))+
   q('How far',chips(L.distances.map(function(d){return [String(d),d?d+' km':'Anywhere in my city']}),String(p.distance),function(v){S.prefs.distance=Number(v);put()}),
     S.about.place?'':'Your city, until you use your location in About you.')+
   // Marriage and kids match their own answers in About you, with no question here (pair release 45, Jared: "we already
   // stated in the profile if we want marriage or not, so just match this as the criteria"); a partner with pets is a
   // line of the same table.
   '<div class="mrows">'+['religion','drinking','smoking'].map(function(k){return '<div class="mrow"><span>'+esc(MUSTROW[k])+(must[k]?' <span class="lockp" title="Rules out people who don\\'t fit">🔒</span>':'')+'</span>'+
     chips([['same',SAMEW[k]],['any','Any']],must[k]?'same':'any',function(v){S.prefs.must=Object.assign({},must);S.prefs.must[k]=v==='same';put()})+'</div>'}).join('')+
   (p.pets==='have'?'':'<div class="mrow"><span>Pets</span>'+chips(PETS,p.pets,function(v){S.prefs.pets=v;put()})+'</div>')+'</div>'+
   valueTiles(p,put)+
   q('Anything else you want in a partner?',notesList()+'<div id="nsug">'+sugHtml()+'</div>','Private, never shown. Tap Prefer to make a line a Must-have.'+(S.me&&S.me.noteReader?' Gemini reads it to suggest settings.':''))}
// What you value most (pair release 39; slots in release 41, Jared: "still quite buggy for selecting the top 3 … Any
// other ways to do this?"): three numbered slots above the tiles. A tap on a tile puts it in the next free slot, a tap
// on a picked tile or its slot takes it out, and with all three full a new tap takes the third slot's place, so no tap
// is ever refused.
var VALI={kindness:'💛',honesty:'🤝',humour:'😄',loyalty:'🫶',ambition:'🚀',intelligence:'🧠',creative:'🎨',curious:'🔎',positive:'🌞',adventurous:'🧭',stability:'⚓',reflective:'🌙','physical attraction':'✨'};
function valuePick(v,put){var l=(S.prefs.partnerValues||[]).slice(),i=l.indexOf(v),max=L.partnerValuesMax;
  if(i>=0)l.splice(i,1);else if(l.length<max)l.push(v);else l[max-1]=v;S.prefs.partnerValues=l;put()}
function valueTiles(p,put){var cur=p.partnerValues||[],max=L.partnerValuesMax,slots=[];for(var n=0;n<max;n++)slots.push(cur[n]);
  return '<div class="q"><label>What you value most in a partner</label><div class="vslots">'+slots.map(function(v,n){
      return v?'<button type="button" class="on" aria-label="Take '+esc(cap(v))+' off" data-a="'+act(function(){valuePick(v,put)})+'"><i>'+(n+1)+'</i>'+esc(cap(v))+'<span aria-hidden="true">×</span></button>':'<span class="empty"><i>'+(n+1)+'</i>'+(n?'':'Most important')+'</span>'}).join('')+'</div>'+
    '<div class="vtiles">'+L.partnerValues.map(function(v){var k=cur.indexOf(v);
    return '<button type="button" class="'+(k>=0?'on':'')+'" aria-pressed="'+(k>=0)+'"'+(k>=0?' data-n="'+(k+1)+'"':'')+' data-a="'+act(function(){valuePick(v,put)})+'"><span aria-hidden="true">'+(VALI[v]||'•')+'</span>'+esc(cap(v))+'</button>'}).join('')+'</div></div>'}
// What their note suggests, each applied with one tap; the note itself stays as they wrote it.
var MUSTN={family:'marriage and kids plans',religion:'religion',drinking:'drinking',smoking:'smoking'};
function sugWords(x){var v=x.value;
  if(x.key==='must')return Object.keys(v).map(function(k){return cap(MUSTN[k])+(v[k]?': must match me':': needn\\'t match')}).join(' · ');
  if(x.key==='ages')return 'Ages '+v[0]+'–'+ageWord(v[1]);if(x.key==='height')return 'Their height: '+({taller:'taller than me',shorter:'shorter than me',min:'at least '+v.cm+' cm',max:'at most '+v.cm+' cm'}[v.rule]);if(x.key==='intent')return 'Looking for: '+word('intent',v);
  if(x.key==='pets')return 'Pets: '+{have:'I have a pet',open:'Open to pets',no:'Rather not'}[v];
  var add=function(k){var h=S.prefs[k]||[];return v.filter(function(y){return h.indexOf(y)<0})};
  if(x.key==='partnerValues')return 'Value in a partner: '+add(x.key).map(cap).join(', ');return ''}
function sugHtml(){var l=S.noteSug||[];if(!l.length)return '';
  return '<div class="sug"><small>From your note</small>'+l.map(function(x,i){return '<div class="sr"><span>'+esc(sugWords(x))+'</span><button type="button" class="mini" data-a="'+act(function(){
    S.prefs[x.key]=x.key==='must'?Object.assign({},S.prefs.must||{},x.value):x.value;S.noteSug.splice(i,1);savePrefs();redraw();toast('Applied')})+'">Apply</button></div>'}).join('')+'</div>'}
function readNote(){if(!S.me||!S.me.noteReader)return;api('/pair/web/note-suggest',{}).then(function(r){S.noteSug=r.suggest||[];var el=$('nsug');if(el){el.innerHTML=sugHtml()}})}
// Anything else, as a short list: Enter starts the next line, an empty line is dropped (16 Dec 2026, asked by Jared).
// Each line Must-have or Prefer (pair release 42, Jared: "can we allow user to mark it as Must-have or Want / Prefer?"):
// a tap on the mark beside a line switches it; Prefer to begin with.
function nmark(m){return '<button type="button" class="nmk'+(m?' must':'')+'" aria-pressed="'+!!m+'" title="Tap to switch">'+(m?'Must-have':'Prefer')+'</button>'}
function notesList(){var n=(S.prefs.note||[]).slice(),must=S.prefs.noteMust||[];if(n.length<L.notesMax)n.push('');
  var ph=[noteHint(),'Someone close to their family','Anything else'];
  return '<div class="notes">'+n.map(function(x,i){return '<div class="nl"><span>•</span><input maxlength="'+L.noteMax+'" enterkeyhint="next" placeholder="'+esc(i<n.length-1&&x?'':ph[Math.min(i,2)])+'" value="'+esc(x)+'">'+(x?nmark(must.indexOf(i)>=0):'')+'</div>'}).join('')+'</div>'}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.notes .nmk');if(!b)return;var m=!b.classList.contains('must');
  b.outerHTML=nmark(m);saveNotes()});
// The first example comes from their own read: a niche interest of theirs, shown as grey placeholder text only (16 Dec
// 2026, asked by Jared). It never fills the note.
function noteHint(){var iv=S.read&&S.read.read&&S.read.read.interests?S.read.read.interests.value:[];
  var w=(iv.filter(function(i){return !i.item})[0]||iv[iv.length-1]||{}).word;
  return w?'Someone who\\'s into '+w+' too':'Someone who loves the outdoors as much as I do'}
function saveNotes(){var l=[],must=[];[].forEach.call(document.querySelectorAll('.notes .nl'),function(r){var v=r.querySelector('input').value.trim(),b=r.querySelector('.nmk');if(!v){if(b)b.remove();return}
    if(!b){r.insertAdjacentHTML('beforeend',nmark(false));b=r.querySelector('.nmk')}if(b&&b.classList.contains('must'))must.push(l.length);l.push(v)});
  S.prefs.note=l;S.prefs.noteMust=must;return savePrefs(true).then(function(r){if(r&&r.noteProblem){toast(r.noteProblem);redraw()}})}
document.addEventListener('keydown',function(e){var t=e.target;if(!t.closest||!t.closest('.notes'))return;
  var rows=[].slice.call(document.querySelectorAll('.notes input')),i=rows.indexOf(t);
  if(e.key==='Enter'){e.preventDefault();if(!t.value.trim())return;var nx=rows[i+1];
    if(!nx&&rows.length<L.notesMax){var d=document.createElement('div');d.className='nl';d.innerHTML='<span>•</span><input maxlength="'+L.noteMax+'" enterkeyhint="next" placeholder="Anything else">';t.parentNode.parentNode.appendChild(d);nx=d.querySelector('input')}
    if(nx)nx.focus();saveNotes()}
  else if(e.key==='Backspace'&&!t.value&&i>0){e.preventDefault();var pv=rows[i-1];t.parentNode.remove();pv.focus();saveNotes()}});
document.addEventListener('focusout',function(e){if(!e.target.closest||!e.target.closest('.notes'))return;var gone=!(e.relatedTarget&&e.relatedTarget.closest&&e.relatedTarget.closest('.notes'));
  saveNotes().then(function(){if(gone)readNote()})});
var HEIGHTP=[['any','Any'],['taller','Taller than me'],['shorter','Shorter than me'],['min','At least'],['max','At most']];
var MARW={yes:'Wants to marry',open:'Open to marriage',no:'Doesn\\'t want to marry'},KIDW={yes:'Wants kids',open:'Open to kids',no:'Doesn\\'t want kids'};
var MUSTW={family:'Marriage and kids plans',religion:'Religion',drinking:'Drinking',smoking:'Smoking'};
// Must match, a row each since pair release 37 (19 Dec 2026, Jared: "if you put Any in height, it means its not a deal breaker"):
// Any, or the one answer that rules out people who don't fit.
var MUSTROW={family:'Marriage & kids',religion:'Religion',drinking:'Drinking',smoking:'Smoking'},SAMEW={family:'Same as me',religion:'Same as me',drinking:'Similar to me',smoking:'Similar to me'},
  MUSTHINT={family:'Compared with your own plans in About you.',smoking:'If you don\\'t smoke, only non-smokers.'};
// Who you want after Share: the same panels.

// Step 5: photos. Their phone checks each photo they choose (16 Dec 2026, asked by Jared): one shows a clear face, facing
// the camera, and another the whole of them, head to feet (lib/vision.js), and every one is the same person (17 Dec 2026,
// lib/facematch.js). The check looks for nothing else and judges nothing. Photos Muse picked are added as they arrive,
// with the marks Muse gave them, since Muse already found them by their face (17 Dec 2026: "can we auto add them as
// photos, and let user remove them"); the check files load only when they choose a photo of their own.
function stepPhotos(){
  var m=S.photoMarks||[],n=m.length,need=photoNeed(m),ok=!need.length;S.photos=n;S.photosChecked=ok;
  var tiles=m.map(function(x,i){var u=S.thumbs[i]||'/pair/web/photo/'+i+'?v='+(S.phv||0);
    return '<div class="ptile"><img src="'+u+'" alt="">'+(i===0?'<span class="lead">Main</span>':'')+'<button type="button" class="px" aria-label="Remove" data-a="'+act(function(){removePhoto(i)})+'">×</button>'+
      '<small>'+(x.face&&x.full?'Face · Head to feet':x.face?'Face':x.full?'Head to feet':'')+'</small></div>'}).join('');
  // Muse's photos show at once, before each is uploaded (pair release 59, Jared: "it is being loaded one by one slowly").
  tiles+=(S.incoming||[]).map(function(u){return '<div class="ptile up"><img src="'+u+'" alt=""><span class="spin"></span></div>'}).join('');
  if(n+(S.incoming||[]).length<L.photosMax)tiles+='<label class="ptile add"><span>+</span><small>Add a photo</small><input id="pf" type="file" accept="image/*" hidden></label>';
  var waiting=!ok&&museWaiting(),spare=S.musePics||[];
  // Fewer words (pair release 59, Jared: "photos page now has too many words all over").
  frame('<h1>Your photos</h1><p class="lede">'+L.photosMin+' to '+L.photosMax+' photos of you: one clear face, one head to feet.</p>'+
   '<div class="pgrid">'+tiles+'</div><p id="pst" class="st">'+(S.adding?'':ok?'Tap × to remove one.':waiting?'<span class="spin"></span> Muse\\'s photos are added here as they arrive.':'Still needed: '+need.join(', ')+'.')+'</p>'+
   // Use photos for my matches (pair release 52): on unless they turn it off; one tick box since release 59 (Jared: "Can
   // the "use photos for my matches" just be a simple tickbox one line").
   '<button type="button" role="checkbox" aria-checked="'+(S.prefs.usePhotos!==false)+'" class="tickr" data-a="'+act(function(){if(S.prefs.usePhotos===false)delete S.prefs.usePhotos;else S.prefs.usePhotos=false;S.faceIn=false;savePrefs();redraw();faceSync()})+'"><i>'+(S.prefs.usePhotos!==false?'✓':'')+'</i>Use photos for my matches</button>'+
   (spare.length?'<h2>More from Muse</h2><p class="note">Tap one to add it.</p>'+(n>=L.photosMax?'<button type="button" class="btn small ghost" data-a="'+act(replaceWithMuse)+'">Use these in place of mine</button>':'')+'<div class="pgrid">'+spare.map(function(x,j){
     return '<div class="ptile pick"'+(n<L.photosMax?' data-a="'+act(function(){addPick(j)})+'"':'')+'><img src="'+x.url+'" alt=""><button type="button" class="px" aria-label="Remove" data-a="'+act(function(){dropPick(j)})+'">×</button>'+
       (n<L.photosMax?'<span class="padd">+</span>':'')+'<small>'+(x.mark&&x.mark.face?'Face':x.mark&&x.mark.full?'Head to feet':'')+'</small></div>'}).join('')+'</div>':'')+
   (!ok&&!waiting&&!spare.length&&!S.adding?'<button type="button" class="btn ghost wide" data-a="'+act(waitMuse)+'">Let Muse pick my photos</button>':''),
   {ok:ok||waiting,fn:ok?nextStep:finish,label:'Finish',hint:''});
  var pf=$('pf');if(pf)pf.onchange=function(){var f=pf.files[0];if(f)checkAdd(f,$('pst'))};
}
function museWaiting(){try{return localStorage.getItem('pp-waitmuse')==='1'}catch(e){return false}}
function waitMuse(){try{localStorage.setItem('pp-waitmuse','1')}catch(e){}pollPhotos();redraw()}

// A photo of their own: checked on this phone, then added.
function checkAdd(f,st){st.textContent='Checking your photo…';
  return look(f).then(function(r){if(r.why){st.textContent=r.why;return false}
      st.textContent='Adding…';return addOne(r.url,{face:r.face,full:r.full},r.crop)},
    function(e){st.textContent='The photo check couldn\\'t start. Check your connection and try again.';if(window.console)console.error(e);return false})}
// Onto their profile; the first photo with a face leads.
function addOne(url,mark,crop){var n=(S.photoMarks||[]).length;
  return api('/pair/web/photo-add',{photo:url,mark:{one:true,face:!!mark.face,full:!!mark.full}}).then(function(res){
    if(res.error){toast(res.error);return false}var lead=mark.face&&!(S.photoMarks||[]).some(function(x){return x.face});
    if(crop)S.refCrops.push(crop);
    // any change to their photos needs the first one's face again: once, after Muse's whole set (pair release 59), not per photo
    S.faceIn=false;if(!S.adding){clearTimeout(S.fsT);S.fsT=setTimeout(faceSync,500)}
    var th=S.thumbs.slice(0,n);while(th.length<n)th.push(null);if(lead)th.unshift(url);else th.push(url);S.thumbs=th;S.photoMarks=res.marks;S.photosChecked=!!res.checked;if(!S.adding)redraw();return true})}
// What the phone finds in one photo: the main person, a face, head to feet, and whether it's the same person as their
// other photos. why: the reason it can't be added, or ''.
function look(f){return shrink(f).then(function(url){return Promise.all([imgOf(url),imgOf(URL.createObjectURL(f)),visionLoad(),refs()]).then(function(a){
  var im=a[0],big=a[1],t=a[2],r=judge(t,im);r.url=url;
  if(r.people>1){r.why='Someone else is as much in focus as you in that photo. Choose one where you\\'re the main person.';return r}
  if(!r.people){r.why='No one clear in that photo. Choose one of you, facing the camera or head to feet.';return r}
  r.crop=cropOf(big,r.pts);URL.revokeObjectURL(big.src);
  if(!r.crop){r.why='Your face is too small or hidden in that photo to tell it\\'s you. Choose one where your face shows.';return r}
  return sameAs(r.crop).then(function(same){if(!same)r.why='That doesn\\'t look like the same person as your other photos. Add only photos of you.';return r})})})}

// Photos Muse picked from their own Instagram, only after they tapped Pick my photos in Muse, opened here with this
// browser's key and added at once, with Muse's own marks, up to the most a profile takes; any more stay on this browser
// for later (17 Dec 2026), until added or removed.
function addPick(j){var x=(S.musePics||[])[j];if(!x)return;shrink(x.blob).then(function(url){return addOne(url,x.mark||{})}).then(function(ok){if(ok){S.musePics.splice(S.musePics.indexOf(x),1);keepPicks();redraw()}})}
// After Share their profile may be full: Muse's new photos can take the place of theirs, on a tap.
// Our own confirm (19 Dec 2026, asked by Jared: the browser's own box looked like a system alert): a small card
// over a scrim, Cancel and one button; Escape or a tap outside cancels.
function ask(title,text,ok,fn,warn){var d=document.createElement('div');d.className='askw';
  d.innerHTML='<div class="scrim"></div><div class="askc" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><h3>'+esc(title)+'</h3>'+(text?'<p>'+esc(text)+'</p>':'')+
   '<div class="sbtn"><button type="button" class="btn ghost">Cancel</button><button type="button" class="btn'+(warn?' warn':'')+'">'+esc(ok)+'</button></div></div>';
  document.body.appendChild(d);var b=d.querySelectorAll('button');
  function key(e){if(e.key==='Escape')close()}
  function close(){d.remove();document.removeEventListener('keydown',key)}
  document.addEventListener('keydown',key);d.querySelector('.scrim').onclick=close;b[0].onclick=close;b[1].onclick=function(){close();fn()};b[1].focus()}
// Block and Report, under a card and in a chat: both ask first, and both end the match.
function blockIt(c,after,chat){ask('Block '+c.name+'?',(chat?'Your chat goes, and you':'You')+' won\\'t see each other again.','Block',function(){api('/pair/web/block',{id:c.id}).then(after)},1)}
function reportIt(c,after){ask('Report '+c.name+'?','We block them too, and our team takes a look.','Report',function(){api('/pair/web/block',{id:c.id,report:true}).then(function(){toast('Reported');after()})},1)}
function safety(c,after){return '<p class="safety"><button type="button" class="link" data-a="'+act(function(){blockIt(c,after)})+'">Block</button> · '+
  '<button type="button" class="link" data-a="'+act(function(){reportIt(c,after)})+'">Report</button></p>'}
function replaceWithMuse(){ask('Use Muse\\'s photos?','Yours are removed.','Use these',useMuse)}
function useMuse(){var n=(S.photoMarks||[]).length,pics=S.musePics.splice(0);
  var go=function(i){return i<0?Promise.resolve():api('/pair/web/photo-remove',{n:i}).then(function(){return go(i-1)})};
  S.adding=true;redraw();go(n-1).then(function(){S.thumbs=[];S.photoMarks=[];S.phv=(S.phv||0)+1;S.refCrops=[];S.refsP=null;return autoAdd(pics)})}
function dropPick(j){S.musePics.splice(j,1);keepPicks();redraw()}
function autoAdd(pics){var room=L.photosMax-(S.photoMarks||[]).length;
  // a face photo and a head-to-feet one first, then the rest in Muse's order
  var order=pics.filter(function(x){return x.mark&&x.mark.face}).slice(0,1).concat(pics.filter(function(x){return x.mark&&x.mark.full&&!x.mark.face}).slice(0,1));
  pics.forEach(function(x){if(order.indexOf(x)<0)order.push(x)});
  var add=order.slice(0,Math.max(0,room)),rest=order.slice(add.length);S.musePics=(S.musePics||[]).concat(rest);keepPicks();
  // All of them show at once and are made small together; each is then uploaded in turn (its server order sets Main), tried
  // twice, and one that still can't be added waits under More from Muse rather than being lost (pair release 59).
  S.adding=add.length>0;S.incoming=add.map(function(x){return URL.createObjectURL(x.blob)});if(STEPS[S.step]&&STEPS[S.step].id==='photos')redraw();
  var small=add.map(function(x){return shrink(x.blob)}),failed=[];
  var one=function(x,url){return addOne(url,x.mark||{}).then(function(ok){return ok||addOne(url,x.mark||{})})};
  return add.reduce(function(p,x,i){return p.then(function(){return small[i].then(function(url){return one(x,url)}).then(function(ok){if(!ok)failed.push(x)},function(){failed.push(x)}).then(function(){
      URL.revokeObjectURL(S.incoming.shift());if(STEPS[S.step]&&STEPS[S.step].id==='photos')redraw()})})},Promise.resolve()).then(function(){S.adding=false;S.incoming=[];
    if(failed.length){S.musePics=failed.concat(S.musePics||[]);keepPicks()}
    clearTimeout(S.fsT);S.fsT=setTimeout(faceSync,300);
    if(S.step===-2&&add.length){S.mine=null;S.phv=(S.phv||0)+1;myProfile(true)}
    if(S.step>=0&&STEPS[S.step].id==='photos')redraw();else toast(add.length?'Muse added '+add.length+' photo'+(add.length>1?'s':'')+' of you'+(rest.length?', and '+rest.length+' more wait on Photos.':'.'):'Muse sent '+rest.length+' new photos. See them on Photos.')})}
// Kept on this browser only, for this account, apart from the key (which goes after its hour).
function keepPicks(){return iput('museKeep',{tag:S.me&&S.me.tag,pics:(S.musePics||[]).map(function(x){return {blob:x.blob,mark:x.mark}})})}
function keptPicks(){return iget('museKeep').then(function(k){if(!k||!S.me||k.tag!==S.me.tag||!(k.pics||[]).length)return;
  if(!(S.musePics||[]).length)S.musePics=k.pics.map(function(p){return {blob:p.blob,mark:p.mark,url:URL.createObjectURL(p.blob)}})})}
function pollPhotos(){}      // photos come through poll()
function openPhotos(list){
  return Promise.all(list.map(function(p){return crypto.subtle.decrypt({name:'RSA-OAEP'},S.key.kp.privateKey,unb64(p.key)).then(function(raw){
    return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt'])}).then(function(k){
    return crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(p.iv)},k,unb64(p.data))}).then(function(b){var blob=new Blob([b],{type:'image/jpeg'});
      return {blob:blob,url:URL.createObjectURL(blob),mark:{face:!!(p.mark&&p.mark.face),full:!!(p.mark&&p.mark.full)}}})})).then(function(pics){
    S.musePicsDone=true;S.musePicsAt=Date.now();S.museSending=false;S.musePhotos=pics.length;try{localStorage.removeItem('pp-waitmuse')}catch(e){}setMuse();return autoAdd(pics)},
    function(){S.musePicsDone=true;toast('Muse\\'s photos arrived but this browser couldn\\'t open them.')})}
function photoNeed(m){var need=[];if(!m.some(function(x){return x.face}))need.push('a clear photo of your face');if(!m.some(function(x){return x.full}))need.push('one of you head to feet');
  var more=L.photosMin-m.length-need.length;if(more>0)need.push(more+' more photo'+(more>1?'s':''));return need}
function removePhoto(i){api('/pair/web/photo-remove',{n:i}).then(function(res){if(res.error){toast(res.error);return}
  S.thumbs.splice(i,1);S.photoMarks=res.marks;S.photosChecked=!!res.checked;S.phv=(S.phv||0)+1;S.refCrops=[];S.refsP=null;S.faceIn=false;redraw();faceSync()})}
// Use photos for my matches (pair release 52, two since 53): the face in their face photo and the face in their
// head-to-feet photo (when it is big enough), found on this phone and cut to the same 112 x 112 crops the same-person
// check uses, go to this server, which keeps them sealed beside their photos for the weekly drop. Only while the switch is
// on; again whenever their photos change.
function cropFile(t,u){return imgOf(u).then(function(im){var r=judge(t,im);return r.people===1?cropOf(im,r.pts):null},function(){return null})}
// Photo appeal (pair release 54): the whole photo at 224 x 224 (shortest side 224, the centre), as CLIP takes it.
function lookFile(u){return imgOf(u).then(function(im){var W=im.naturalWidth,H=im.naturalHeight,k=224/Math.min(W,H),c=document.createElement('canvas');c.width=c.height=224;
  var g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,(224-W*k)/2,(224-H*k)/2,W*k,H*k);
  var d=g.getImageData(0,0,224,224).data,x=new Uint8Array(3*224*224);for(var i=0;i<224*224;i++){x[i*3]=d[i*4];x[i*3+1]=d[i*4+1];x[i*3+2]=d[i*4+2]}
  var s='';for(var j=0;j<x.length;j+=8192)s+=String.fromCharCode.apply(null,x.subarray(j,j+8192));return btoa(s)},function(){return null})}
function faceSync(){if(S.faceBusy||S.faceIn||S.prefs.usePhotos===false||!(S.photoMarks||[]).length)return;S.faceBusy=true;
  var m=S.photoMarks,fi=-1,bi=-1;m.forEach(function(x,i){if(x.face&&fi<0)fi=i});m.forEach(function(x,i){if(x.full&&bi<0&&i!==fi)bi=i});if(fi<0)fi=0;
  var at=Date.now();
  var idx=[fi,bi].filter(function(i){return i>=0}),looks=[];
  visionLoad().then(function(t){return Promise.all(idx.map(function(i){return cropFile(t,'/pair/web/photo/'+i+'?f='+at)}))})
    .then(function(cs){return Promise.all(idx.map(function(i){return lookFile('/pair/web/photo/'+i+'?f='+at)})).then(function(ls){looks=ls.filter(Boolean);return cs})})
    .then(function(cs){cs=cs.filter(Boolean);return cs.length&&S.prefs.usePhotos!==false?api('/pair/web/face',{crops:cs,looks:looks}).then(function(r){if(!r.error)S.faceIn=true}):null})
    .catch(function(){}).then(function(){S.faceBusy=false})}
// For testers (pair release 53, Jared: "Can i test out how this similarity photo thing scores?"): a face photo and a
// head-to-feet photo for each of two people, checked and cropped on this phone; this server answers with the cosines and
// the points they would add, and keeps nothing.
var FT=['Person A: face photo','Person A: head to feet','Person B: face photo','Person B: head to feet'];
function faceTestHtml(){return '<h3 class="ft">Photo likeness and appeal test</h3><p class="note">Choose a face photo and a head-to-feet photo for two people. Your phone finds each face; this checks how alike they are, how each photo scores for appeal, and the points each would add. Nothing is kept.</p>'+
  FT.map(function(l,i){return '<label class="ftl">'+esc(l)+' <input type="file" accept="image/*" id="ft'+i+'"></label>'}).join('')+
  '<p><button type="button" class="btn small" data-a="'+act(faceTest)+'">Score them</button></p><div id="ftout"></div>'}
function faceTest(){var out=$('ftout'),fs=FT.map(function(_,i){var el=$('ft'+i);return el&&el.files[0]});
  if(!(fs[0]||fs[1])||!(fs[2]||fs[3])){out.innerHTML='<p class="note">Choose at least one photo for each person.</p>';return}
  out.innerHTML='<p class="note"><span class="spin"></span> Finding faces…</p>';
  var looks=[];
  visionLoad().then(function(t){return Promise.all(fs.map(function(f){return f?cropFile(t,URL.createObjectURL(f)):null}))}).then(function(cs){
    return Promise.all(fs.map(function(f){return f?lookFile(URL.createObjectURL(f)):null})).then(function(ls){looks=ls;return cs})}).then(function(cs){
    var miss=FT.filter(function(_,i){return fs[i]&&!cs[i]});
    var a=[cs[0],cs[1]].filter(Boolean),b=[cs[2],cs[3]].filter(Boolean);
    if(!a.length||!b.length){out.innerHTML='<p class="err">No clear face found in: '+esc(miss.join(', '))+'.</p>';return}
    out.innerHTML='<p class="note"><span class="spin"></span> Scoring (the first time takes up to a minute)…</p>';
    return api('/pair/web/face-test',{a:a,b:b,looks:looks}).then(function(r){return r._empty?api('/pair/web/face-test',{a:a,b:b,looks:looks}):r}).then(function(r){if(r.error){out.innerHTML='<p class="err">'+esc(r.error)+'</p>';return}
      var la=[cs[0]?'A face':null,cs[1]?'A body':null].filter(Boolean),lb=[cs[2]?'B face':null,cs[3]?'B body':null].filter(Boolean);
      out.innerHTML='<table class="how"><tr><th>Pair</th><th>Similarity</th></tr>'+r.pairs.map(function(p){return '<tr><td>'+la[p.a]+' · '+lb[p.b]+'</td><td>'+p.cos.toFixed(3)+'</td></tr>'}).join('')+
        '<tr><td><b>Average</b></td><td><b>'+r.mean.toFixed(3)+'</b></td></tr></table>'+
        '<p class="note">Adds '+r.points.on.toFixed(1)+' of '+r.most.on+' points with Use photos for my matches on, or '+r.points.valued.toFixed(1)+' of '+r.most.valued+' when physical attraction is among what they value most. Two different people are usually 0 to 0.3; '+r.same+' or more is likely the same person.'+(miss.length?' No clear face in: '+esc(miss.join(', '))+'.':'')+'</p>'+appealHtml(r)})
  }).catch(function(e){out.innerHTML='<p class="err">The photo check couldn\\'t run. '+esc(e&&e.message||'')+'</p>'})}
// Photo appeal in the tester tool: each photo's score (about 1 to 10), each person's average, and the points it adds.
function appealHtml(r){if(r.appealOff)return '<p class="note">Photo appeal is off on this server.</p>';if(!r.appeal||!r.appeal.some(function(x){return x!=null}))return '<p class="note">Photo appeal couldn\\'t run just now.</p>';
  var n=function(x){return x==null?'–':x.toFixed(2)};
  return '<table class="how"><tr><th>Photo</th><th>Appeal</th></tr>'+FT.map(function(l,i){return r.appeal[i]==null?'':'<tr><td>'+esc(l)+'</td><td>'+n(r.appeal[i])+'</td></tr>'}).join('')+
    '<tr><td><b>Person A average</b></td><td><b>'+n(r.appealOf.a)+'</b></td></tr><tr><td><b>Person B average</b></td><td><b>'+n(r.appealOf.b)+'</b></td></tr></table>'+
    '<p class="note">For someone with physical attraction among what they value most, A would move up '+n(r.appealPoints.a)+' and B '+n(r.appealPoints.b)+' of '+r.appealScale.most+' points. Photos of people usually score '+r.appealScale.low+' to '+r.appealScale.high+'; this scores the photo (light, framing, presentation), not only the face.</p>'}
// ---- the photo check, on this phone (lib/vision.js): "one clear face" and "head to feet", nothing else ----
var VPATH='/pair/web/vision/'+L.visionVersion+'/',vis=null;
function visionLoad(){if(vis)return vis;var fset={wasmLoaderPath:VPATH+'vision_wasm_internal.js',wasmBinaryPath:VPATH+'vision_wasm_internal.wasm'};
  vis=import(VPATH+'vision.mjs').then(function(m){
    return m.FaceDetector.createFromOptions(fset,{baseOptions:{modelAssetPath:VPATH+'face.tflite'},runningMode:'IMAGE',minDetectionConfidence:0.6}).then(function(face){
      return m.PoseLandmarker.createFromOptions(fset,{baseOptions:{modelAssetPath:VPATH+'pose.task'},runningMode:'IMAGE',numPoses:2}).then(function(pose){
        return m.ObjectDetector.createFromOptions(fset,{baseOptions:{modelAssetPath:VPATH+'people.tflite'},runningMode:'IMAGE',scoreThreshold:0.4,categoryAllowlist:['person'],maxResults:6}).then(function(people){
          return {face:face,pose:pose,people:people}})})})});
  vis.catch(function(){vis=null});return vis}
function imgOf(u){return new Promise(function(ok,no){var im=new Image();im.onload=function(){ok(im)};im.onerror=no;im.src=u})}
// One face, big enough to see clearly (at least 15% of the photo's width), the nose between the eyes (facing the
// camera), and no second face nearly as big. One body, with the head, shoulders, hips, knees and a foot in the photo.
function judge(t,im){var W=im.naturalWidth,fd=t.face.detect(im).detections||[],pl=t.pose.detect(im).landmarks||[];
  var fs=fd.filter(function(d){return d.categories&&d.categories[0]&&d.categories[0].score>=0.6}).map(function(d){var b=d.boundingBox;return {w:b.width/W,a:b.width*b.height,k:d.keypoints||[]}}).sort(function(x,y){return y.a-x.a});
  var f=fs[0],face=!!f&&f.w>=0.15&&(fs.length<2||fs[1].a<f.a*0.4)&&(f.k.length<3||(f.k[2].x>Math.min(f.k[0].x,f.k[1].x)&&f.k[2].x<Math.max(f.k[0].x,f.k[1].x)));
  // People in focus (16 Dec 2026, Jared: "Have the user be the main person in focus for the photo"): the biggest person,
  // and anyone else at least half their size; people further back or smaller don't count. Faces the same way, at 40%
  // of the biggest face's width. A face and a body are the same person, so one means they are the main person.
  var ps=(t.people.detect(im).detections||[]).map(function(d){return d.boundingBox.width*d.boundingBox.height}).sort(function(x,y){return y-x});
  var persons=ps.filter(function(x){return x>=ps[0]*0.5}).length,faces=f?fs.filter(function(x){return x.w>=f.w*0.4}).length:0,people=Math.max(persons,faces);
  return {face:face&&people===1,full:people===1&&pl.length===1&&whole(pl[0]),people:people,pts:people===1?facePts(f,pl):null}}
function whole(l){var inn=function(i){var p=l[i];return !!p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&!(p.visibility<0.5)};
  return [0,11,12,23,24,25,26].every(inn)&&(inn(27)||inn(28))&&Math.max(l[27].y,l[28].y)-l[0].y>=0.4}
// Same person (17 Dec 2026, asked by Jared: "i still can upload photos of other people … it does not match across the
// photos i uploaded"). The main person's face is lined up from the eyes, nose and mouth the face or body check already
// found and cut to a small 112 x 112 crop; the crop of the new photo and one from each photo already added go to this
// server (lib/facematch.js), which answers only whether it is the same person and keeps nothing. Nothing else about the
// face is worked out here, and nothing is judged.
var REF=[[38.2946,51.6963],[73.5318,51.5014],[56.0252,71.7366],[41.5493,92.3655],[70.7299,92.2041],[56.1396,92.2848]],EYES_LEAST=18;
S.refCrops=[];
// The face's points, as shares of the photo: [x, y, which reference point]. From the face check's own points (eyes, nose,
// mouth centre) when the face was found, else from the body check's (eyes, nose, mouth corners).
function facePts(f,pl){if(f&&f.k.length>=4)return [[f.k[0].x,f.k[0].y,0],[f.k[1].x,f.k[1].y,1],[f.k[2].x,f.k[2].y,2],[f.k[3].x,f.k[3].y,5]];
  if(pl&&pl.length===1){var l=pl[0];if([0,2,5,9,10].every(function(i){return l[i]&&!(l[i].visibility<0.5)}))return [[l[5].x,l[5].y,0],[l[2].x,l[2].y,1],[l[0].x,l[0].y,2],[l[10].x,l[10].y,3],[l[9].x,l[9].y,4]]}
  return null}
// The face, lined up and cut to 112 x 112, as base64 RGB, or null when there's no face big enough to tell.
function cropOf(im,pts){if(!pts)return null;var W=im.naturalWidth,H=im.naturalHeight,p=pts.map(function(q){return [q[0]*W,q[1]*H,q[2]]});
  if(Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])<EYES_LEAST)return null;
  // the closest turn, scale and shift taking their points onto SFace's (least squares)
  var n=p.length,mx=0,my=0,rx=0,ry=0;p.forEach(function(q){mx+=q[0]/n;my+=q[1]/n;rx+=REF[q[2]][0]/n;ry+=REF[q[2]][1]/n});
  var sa=0,sb=0,ss=0;p.forEach(function(q){var x=q[0]-mx,y=q[1]-my,u=REF[q[2]][0]-rx,v=REF[q[2]][1]-ry;sa+=x*u+y*v;sb+=x*v-y*u;ss+=x*x+y*y});
  var a=sa/ss,b=sb/ss,c=document.createElement('canvas');c.width=c.height=112;var g=c.getContext('2d');
  g.setTransform(a,b,-b,a,rx-(a*mx-b*my),ry-(b*mx+a*my));g.drawImage(im,0,0);
  var d=g.getImageData(0,0,112,112).data,x=new Uint8Array(3*112*112);
  for(var i=0;i<112*112;i++){x[i*3]=d[i*4];x[i*3+1]=d[i*4+1];x[i*3+2]=d[i*4+2]}
  var s='';for(var j=0;j<x.length;j+=8192)s+=String.fromCharCode.apply(null,x.subarray(j,j+8192));return btoa(s)}
function sameAs(crop){if(!S.refCrops.length)return Promise.resolve(true);
  return api('/pair/web/same',{face:crop,refs:S.refCrops.slice(-6)}).then(function(r){if(r.error)throw new Error(r.error);return r.same})}
// Their photos already added, read once per visit from this server's copies, for comparing.
function refs(){if(S.refsP)return S.refsP;var n=(S.photoMarks||[]).length,v=S.phv||0;if(!n)return Promise.resolve(S.refCrops);
  S.refsP=visionLoad().then(function(t){var go=function(i){if(i>=n)return null;
    return imgOf('/pair/web/photo/'+i+'?v='+v).then(function(im){var r=judge(t,im);return r.people===1?cropOf(im,r.pts):null},function(){return null}).then(function(z){if(z)S.refCrops.push(z);return go(i+1)})};
    return go(0)}).then(function(){return S.refCrops});
  S.refsP.catch(function(){S.refsP=null});return S.refsP}
function shrink(f){return new Promise(function(ok,no){var img=new Image();img.onload=function(){var s=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');
  c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);
  var q_=.85,u=c.toDataURL('image/jpeg',q_);while(u.length>520000&&q_>.4){q_-=.1;u=c.toDataURL('image/jpeg',q_)}ok(u)};img.onerror=no;img.src=URL.createObjectURL(f)})}

// ---------- Muse, in the background the whole time ----------
// One key pair per browser for as long as its line lasts (17 Dec 2026, asked by Jared: "make the process more seamless"):
// the same line brings every read, so pasting it again always works, and the page keeps listening whatever screen is open.
function newKey(){
  return crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']).then(function(kp){
    return crypto.subtle.exportKey('spki',kp.publicKey).then(function(spki){spki=new Uint8Array(spki);
      return Promise.all([crypto.subtle.digest('SHA-256',spki),api('/pair/web/begin',{publicKey:b64(spki)})]).then(function(r){
        if(r[1].error)throw new Error(r[1].error);
        var k={kp:kp,code:r[1].code,fp:b64(new Uint8Array(r[0]).slice(0,16)),at:Date.now()};return iput('key',k).then(function(){return k})})})})}
function startMuse(){
  return iget('key').then(function(k){return k&&Date.now()-Math.max(k.at,k.used||0)<LINE_LIFE?k:newKey()}).then(function(k){S.key=k;S.museErr='';S.muse=museState().t;
    return iget('blocks').then(function(b){if(b&&Date.now()-b.at<READ_KEEP&&!S.read)return opened(b.blocks)})
  }).then(function(){if(!S.polling){S.polling=true;poll()}},function(e){S.museErr=String(e.message||e);S.muse=S.museErr;setMuse()});
}
// Every few seconds (less often while the page is hidden): a read, and photos once Muse is at work or a read came lately.
function poll(){if(!S.key){S.polling=false;return}var k=S.key,code=k.code,photos=S.museStarted||Date.now()-(k.readAt||0)<2*HOUR;
  Promise.all([api('/pair/web/collect',{code:code}),photos?api('/pair/web/photos-collect',{code:code}):Promise.resolve({})]).then(function(r){
    var a=r[0],p=r[1];if(!S.key||S.key.code!==code)return;
    if(a._status===404){return newKey().then(function(nk){S.key=nk;S.museStarted=false;toast('Your Muse line had expired, so there\\'s a new one. Copy it into Muse.');setMuse()})}
    if(a.ready){k.copied=false;k.readAt=k.used=Date.now();iput('key',k);S.museStarted=false;S.musePicsDone=false;S.museSending=false;
      return iput('blocks',{blocks:a.blocks,at:Date.now()}).then(function(){return opened(a.blocks)})}
    if(!!a.started!==!!S.museStarted){S.museStarted=!!a.started;S.museAt=Date.now()-(a.startedAgo||0);setMuse();if(S.step===-1||S.step===-2)redraw()}
    if(p.ready)return openPhotos(p.photos);
    if(p.came&&!S.museSending){S.museSending=true;setMuse()}
  }).catch(function(){}).then(function(){setTimeout(poll,document.hidden?20000:5000)})}
// Reading again, after Share (20 Dec 2026, asked by Jared: "is the transition … seamless? any nice effects done?"): while
// Muse reads, Matches and Profile show a card with a bar that fills over Muse's usual 5 to 10 minutes (never past 95%,
// since it only estimates); when the read lands, a card drops in from the top, wherever they are, with See what's new
// (the review, each part that changed marked New) or Later (the pill stays).
// Shown only from when Muse takes the line until the read is in, for 30 minutes at most (the server stops saying Muse
// started), and closed with × (pair release 41, 19 Dec 2026, Jared: "allow me to close it with a x").
function readingHtml(){if(!shared()||S.read||!S.museStarted||S.readingOff===S.museAt)return '';var t=Date.now()-(S.museAt||Date.now()),pc=Math.min(95,Math.round(t/(8*60000)*100)),slow=t>15*60000;
  return '<div class="reading"><button type="button" class="x" aria-label="Close" data-a="'+act(function(){S.readingOff=S.museAt;redraw()})+'">×</button><b><span class="spin"></span> Muse is reading your Instagram</b><small>'+(slow?'Taking longer than usual. If Muse stopped, paste the line into Muse again.':'Your profile updates by itself when it\\'s in, and you can undo it.')+'</small><div class="bar"><i style="width:'+Math.max(4,pc)+'%"></i></div></div>'}
setInterval(function(){var b=document.querySelector('.reading .bar i');if(b)b.style.width=Math.max(4,Math.min(95,Math.round((Date.now()-(S.museAt||Date.now()))/(8*60000)*100)))+'%'},5000);
function arrived(r){if(document.querySelector('.arrive'))return;var d=document.createElement('div'),ch=(r&&r.changed)||[];d.className='arrive';
  d.innerHTML='<div class="spark">'+[1,2,3,4,5,6,7,8].map(function(i){return '<i style="--i:'+i+'"></i>'}).join('')+'</div><b>✨ Your profile is updated</b><small>'+(ch.length?'From your new Muse read: '+esc(ch.map(function(c){return c.title}).join(', '))+'.':'Your new Muse read is in. Nothing on your profile needed to change.')+'</small>'+
    '<div class="sbtn">'+(ch.length?'<button type="button" class="btn ghost small">Undo</button>':'<button type="button" class="btn ghost small">OK</button>')+'<button type="button" class="btn small">See what changed</button></div>';
  document.body.appendChild(d);var b=d.querySelectorAll('button'),close=function(){d.classList.add('out');setTimeout(function(){d.remove()},250)};
  b[0].onclick=function(){close();if(ch.length)undoRead()};b[1].onclick=function(){close();S.chatGen=(S.chatGen||0)+1;S.chat=null;S.open=null;S.mine=null;flush().then(myProfile)}}
// The read their browser opened goes to their account at once (pair release 38): on a live profile it updates it, with Undo.
function readIn(){var r=S.read;return api('/pair/web/read-in',{read:r.read,character:r.character,patterns:r.patterns}).then(function(res){
    if(res.error){S.museErr=res.error;setMuse();return}
    idel('blocks');S.read=null;return api('/pair/web/me').then(function(m){if(m&&m.in)S.me=m;S.mine=null;setMuse();
      if(res.first&&(S.photos||0)<L.photosMin)return myProfile();      // pair release 58: their profile first, photos on the way
      if(res.first){S.flash='You'+"\\'"+'re in this Sunday'+"\\'"+'s drop. Matches see only what you set to Show.';return reloadMatches()}
      if(res.live){arrived(res);if(S.step===-2)myProfile(true);return}
      if(S.step>=0||S.step===-2)redraw()})})}
function undoRead(){api('/pair/web/read-undo',{}).then(function(r){if(r.error){toast(r.error);return}
  return api('/pair/web/me').then(function(m){if(m&&m.in)S.me=m;S.mine=null;S.flash='Back to how it was ✓';myProfile()})})}
function opened(blocks){
  return Promise.all(blocks.map(function(b){return crypto.subtle.decrypt({name:'RSA-OAEP'},S.key.kp.privateKey,unb64(b))})).then(function(parts){
    var n=0;parts.forEach(function(p){n+=p.byteLength});var all=new Uint8Array(n),o=0;
    parts.forEach(function(p){all.set(new Uint8Array(p),o);o+=p.byteLength});
    S.read=JSON.parse(new TextDecoder().decode(all));S.read.read=S.read.read||{};suggest(S.read.answers);setMuse();
    return readIn();
  },function(){S.museErr='Your read arrived but this browser couldn\\'t open it.';setMuse()});
}

// Answers the read suggests (16 Dec 2026, asked by Jared: "reduce amount of input required"): each fills a question only
// while it is unanswered, marked "From your Instagram", for them to confirm or change. Never religion, drinking, smoking,
// kids or marriage, gender, age or who they want. Political views (pair release 51) fill nothing: only named, until a tap.
function suggest(x){if(!x||typeof x!=='object')return;var a=S.about,ch=false;
  if(L.does.indexOf(x.does)>=0&&a.does===undefined){a.does=x.does;S.fromIG.does=1;ch=true}
  if(L.quals.indexOf(x.qualification)>=0&&a.qualification===undefined){a.qualification=x.qualification;S.fromIG.qualification=1;ch=true}
  if(Array.isArray(x.languages)&&!(a.languages||[]).length){var l=x.languages.filter(function(v){return L.languages.indexOf(v)>=0}).slice(0,L.languagesMax);if(l.length){a.languages=l;S.fromIG.languages=1;ch=true}}
  if(typeof x.city==='string'&&x.city.trim()&&!a.city){var c=$('city'),was=S.cityHint;S.cityHint=x.city.trim().slice(0,40);S.fromIG.city=1;if(c&&(!c.value.trim()||c.value===was))c.value=S.cityHint}
  if(L.polSuggest.indexOf(x.politics)>=0&&a.politics===undefined){try{localStorage.setItem('pp-polhint',x.politics)}catch(e){}}
  if(x.pets==='have'&&!S.prefs.pets){S.prefs.pets='have';S.fromIG.pets=1;savePrefs()}
  if(ch)saveAbout();
  // On About you, what they're typing is kept across the redraw.
  if(STEPS[S.step]&&STEPS[S.step].id==='you'&&$('name')){S.about.name=$('name').value;S.cityHint=$('city').value||S.cityHint;var hv=Number($('height').value);if(hv)S.about.height=hv}
  if(STEPS[S.step]&&['you','want'].indexOf(STEPS[S.step].id)>=0)redraw()}

// ---------- step 6: review and Share ----------
// Your profile as your matches see it, built from everything that is Visible; then what stays private, then anything
// left out (16 Dec 2026, asked by Jared: "build a visible profile that will be shown, then group up the other private
// traits separately… aesthetically attractive and engaging"). Tap any part to choose who sees it or to change it.
var MB={ei:['E','I'],ns:['N','S'],tf:['T','F'],jp:['J','P']};
// Each letter as an everyday question (16 Dec 2026, asked by Jared, from his questionnaire), the answers in MB's order.
var MBQ={ei:['After a busy week, what recharges you?','Being with people','Time on my own'],ns:['When you make a decision, you go by…','Where it could lead','What I can see now'],
 tf:['Faced with a tough choice, you go with…','What makes the most sense','What feels right'],jp:['Your plans: you like them…','Decided ahead','Open, going with the flow']};
var DEFAULT=L.visibility;      // one map for every part (lib/pairschema.js VISIBILITY)
function stated(k){var c=S.read.read[k];c.source='stated';c.confidence=1}
// Every letter as read (16 Dec 2026, asked by Jared); a balanced one never counts in matching.
function mbtiWord(v){return Object.keys(MB).map(function(k){return v[k].letter}).join('')}
function back(id){return function(){S.sheet=null;go(STEPS.map(function(s){return s.id}).indexOf(id))}}

// Every part of the profile: its words, where it sits on the card, who sees it, and how it changes. r is a read (the new
// one on Review, or their shared profile on Profile), sh and ash who sees each part.
// How the profile is written (17 Dec 2026, asked by Jared: "look at how it's written in the psyche card / report… All in
// 3rd person… give each user a character and a one liner to explain why"): their character at the top, top interests with
// a line each, motivations and priorities with a line on each, love languages, and MBTI letter by letter.
var MOTL=L.motivationLabels,mlab=function(x){return MOTL[x]||cap(x)},MOTM=L.motivationMeans,mmean=function(x){return MOTM[x]||''};
var CAREW={'time together':'Quality time',words:'Words of affirmation',gifts:'Gifts','doing things for people':'Acts of service'};
var MBN=L.mbtiNames;
// The character shown is the first of Muse's picks open to the gender they gave; with any other answer, the closest of all.
function okChar(x){var g=S.about.gender,s=L.charSide[x&&x.name];return g==='woman'?s==='w'||s==='n':g==='man'?s==='m'||s==='n':!!s}
function charFor(list){return (list||[]).filter(okChar)[0]||null}
function parts(r,sh,ash){
  var a=S.about,p=S.prefs,out=[];r=r||{read:{}};sh=sh||S.share;ash=ash||S.aboutShare;var f=r.read||{};
  var add=function(o){if(o.text!==''&&o.text!=null)out.push(o)};
  var stated=function(k){var c=f[k];c.source='stated';c.confidence=1};
  var readVis=function(k,unscored){return {cur:sh[k],set:function(v){sh[k]=v},off:true,unscored:!!unscored}};
  var aboutVis=function(k){return {cur:ash[k],set:function(v){ash[k]=v},off:L.optional.indexOf(k)>=0}};
  var ta=function(val,max,fn,rows){return '<textarea rows="'+(rows||2)+'" maxlength="'+max+'" data-c="'+act(fn)+'">'+esc(val||'')+'</textarea>'};
  // Their character, from Psyche's 28, and one line why.
  var ch=charFor(r.character);
  if(ch)add({k:'character',title:'Character',ch:ch,text:ch.name,where:'character',vis:readVis('character',true),note:'Chosen from how you act and treat people, never looks.',
    edit:function(){var open=(r.character||[]).filter(okChar);
      return (open.length>1?'<p class="mq">Muse also saw you as</p>'+chips(open.map(function(x){return [x.name,x.name]}),ch.name,function(v){var i=r.character.map(function(x){return x.name}).indexOf(v);r.character.unshift(r.character.splice(i,1)[0]);redraw()},false,{hint:false}):'')+
        '<p class="mq">Why</p>'+ta(ch.why,L.charWhyMax,function(v){if(v.trim()!==ch.why)ch.mine=true;ch.why=v.trim();redraw()},3)}});
  // Signature patterns (18 Dec 2026, asked by Jared): two, named as the Psyche report names them, for a match to read.
  // Shown or not, never scored.
  var pats=r.patterns||[];
  if(pats.length)add({k:'patterns',title:'Signature patterns',pats:pats,text:pats.map(function(x){return x.name}).join(' · '),where:'patterns',vis:readVis('patterns',true),
    note:'Written by Muse from your posts.',
    edit:function(){return pats.map(function(x,i){return '<span class="fact"><input maxlength="'+L.patternNameMax+'" value="'+esc(x.name)+'" data-c="'+act(function(v){v=v.trim();if(/^The \\S/.test(v)&&v!==x.name){x.name=v;x.mine=true}redraw()})+'">'+
      ta(x.line,L.patternLineMax,function(v){if(v.trim()!==x.line)x.mine=true;x.line=v.trim();redraw()})+(pats.length>1?'<button type="button" class="mini" data-a="'+act(function(){pats.splice(i,1);redraw()})+'">Remove</button>':'')+'</span>'}).join('')}});
  // Interests: the top few with a line each, then the rest.
  if(f.interests){var iv=sortInts(f.interests.value);f.interests.value=iv;var lined=function(i){return typeof i.detail==='string'};
    add({k:'interests',title:'Interests',ints:iv,text:iv.map(iword).join(', '),where:'chips',vis:readVis('interests'),src:f.interests.source,
    edit:function(){var n=iv.filter(lined).length;
      return '<p class="mq">Top interests: a heading for the theme, then a line on how it shows up</p>'+iv.filter(lined).map(function(i){return '<span class="fact"><small class="pr">'+iemo(i)+' '+esc(iword(i))+'</small>'+
        '<input maxlength="'+L.headingMax+'" placeholder="Its theme, e.g. Racket sports" value="'+esc(i.heading||'')+'" data-c="'+act(function(v){v=v.trim();if(v)i.heading=v.charAt(0).toUpperCase()+v.slice(1);else delete i.heading;stated('interests');redraw()})+'">'+ta(i.detail,L.detailMax,function(v){i.detail=v.trim();stated('interests');redraw()})+
        '<button type="button" class="mini" data-a="'+act(function(){delete i.detail;delete i.heading;stated('interests');redraw()})+'">Remove from top</button></span>'}).join('')+
      '<p class="mq">All interests</p>'+iv.map(function(i,k){return '<span class="chip">'+iemo(i)+' '+esc(iword(i))+(lined(i)||n>=L.interestDetails?'':' <button type="button" title="Add a line" data-a="'+act(function(){i.detail='';redraw()})+'">+ line</button>')+
        ' <button type="button" title="Remove" data-a="'+act(function(){iv.splice(k,1);stated('interests');redraw()})+'">×</button></span>'}).join('')+
      (function(){var addI=act(function(){var el=$('inw'),wd=el?el.value.trim():'';if(wd&&iv.length<L.interestsMax){iv.push({word:wd,item:L.items.filter(function(x){return x.toLowerCase()===wd.toLowerCase()})[0]||null});stated('interests');redraw();setTimeout(function(){var n=$('inw');if(n)n.focus()},0)}});
        // Enter adds it too (pair release 56, Jared: "pressing enter should enter the interest").
        return '<span class="add"><input id="inw" maxlength="30" placeholder="Add an interest" enterkeyhint="done" data-enter="'+addI+'"><button type="button" class="mini" data-a="'+addI+'">Add</button></span>'})()}})}
  // MBTI the report's way: each letter, how far it leans, and why.
  if(f.mbti){var v=f.mbti.value;add({k:'mbti',title:'Personality',icon:'🧭',letters:Object.keys(MB).map(function(k){return v[k]}),text:mbtiWord(v),where:'mbti',vis:readVis('mbti'),src:f.mbti.source,
    // Each letter as one question on a five-point scale between its two answers (20 Dec 2026, asked by Jared: too many
    // words): the ends are clear, the next in moderate, the middle about equal.
    edit:function(){return Object.keys(MB).map(function(k){var w=MBQ[k];
      var o=[MB[k][0]+'|clear',MB[k][0]+'|moderate','x|slight',MB[k][1]+'|moderate',MB[k][1]+'|clear'];
      var cur=v[k].strength==='slight'?'x|slight':v[k].letter+'|'+v[k].strength;
      return '<div class="sc5"><p>'+esc(w[0])+'</p><div><span>'+esc(w[1])+'</span><span class="dots5">'+o.map(function(sel,j){return '<button type="button" aria-label="'+esc(['Clearly ','Mostly ','About equally','Mostly ','Clearly '][j]+(j===2?'':j<2?w[1]:w[2]))+'" class="d'+j+(cur===sel?' on':'')+'" data-a="'+act(function(){var x=sel.split('|');v[k]={letter:x[0]==='x'?v[k].letter:x[0],strength:x[1]};stated('mbti');redraw()})+'"></button>'}).join('')+'</span><span>'+esc(w[2])+'</span></div></div>'}).join('')}})}
  // Motivations and priorities (18 Dec 2026, Jared: in the report's own names): the top 3 and the lowest, each with a
  // line on why, from their posts. The sheet shows the four on the profile first, each with its line, then the rest to
  // move up or down.
  if(f.motivations){var m=f.motivations.value,ML=L.motivationLines,ml=function(x,hi){return (f.motivations.lines||{})[x]||(ML[x]||{})[hi?'high':'low']||''};
    var mv=function(i,d){var k=i+d;if(k<0||k>=m.length)return;var x=m[i];m[i]=m[k];m[k]=x;stated('motivations');redraw()};
    var row=function(x,i){return '<div class="mrk"><span class="mn">'+(i+1)+'</span><b>'+esc(mlab(x))+'</b><span class="mv">'+
      (i?'<button type="button" class="mini" title="Move up" data-a="'+act(function(){mv(i,-1)})+'">↑</button>':'')+(i<m.length-1?'<button type="button" class="mini" title="Move down" data-a="'+act(function(){mv(i,1)})+'">↓</button>':'')+'</span></div>'};
    var lineEd=function(x,hi){return ta(ml(x,hi),L.motivationLineMax,function(v){f.motivations.lines=f.motivations.lines||{};f.motivations.lines[x]=v.trim();stated('motivations');redraw()},3)};
    add({k:'motivations',title:'Motivations and priorities',icon:'🌿',top:m.slice(0,3).map(function(x){return [mlab(x),ml(x,true),mmean(x)]}),low:m.slice(-2).map(function(x){return [mlab(x),mmean(x)]}),
    text:m.slice(0,3).map(mlab).join(' · '),where:'values',vis:readVis('motivations'),src:f.motivations.source,note:'Your top 3 and bottom two show on your profile; the rest stay private.',
    edit:function(){var last=m.length-1;
      return '<h4>Your top 3</h4>'+m.slice(0,3).map(function(x,i){return row(x,i)+lineEd(x,true)}).join('')+
        '<h4>The rest, in order</h4><p class="mq">Private. Move one up into your top 3, or down to the bottom two.</p>'+m.slice(3,last-1).map(function(x,k){return row(x,k+3)}).join('')+
        '<h4>Matters least</h4>'+row(m[last-1],last-1)+row(m[last],last)}})}
  // Top traits (16 Dec 2026, asked by Jared): scored against what others want in a partner. Since 18 Dec 2026 (Jared) they
  // may remove one, never add one; since pair release 59 on the profile above Personality, like any part.
  if(f.traits&&f.traits.value.length){
    add({k:'traits',title:'Top traits',icon:'🌟',traits:f.traits.value.map(tw),text:f.traits.value.map(tw).join(' · '),where:'traits',vis:readVis('traits'),src:f.traits.source,
    note:'Each shown by at least 3 of your posts. Remove any that isn\\'t you.',
    edit:function(){return '<div class="seg">'+f.traits.value.map(function(x,i){return '<span class="chip on">'+esc(tw(x))+' <button type="button" title="Remove" data-a="'+act(function(){f.traits.value.splice(i,1);redraw()})+'">×</button></span>'}).join('')+'</div>'}})}
  // Love languages, as the Psyche report has them: how they show care, and what makes them feel cared for.
  if(f.care){var gv=f.care.giving||f.care.value.map(function(l){return {language:l}}),lang=function(x){return x.language};
    add({k:'care',title:'Love languages',icon:'🤍',love:{giving:gv},text:gv.map(function(x){return CAREW[x.language]}).join(', '),where:'love',vis:readVis('care'),src:f.care.source,
    note:'Your top two ways of showing care.',
    edit:function(){return chips(L.care.map(function(x){var k=gv.map(lang).indexOf(x);return [x,(k>=0?(k+1)+'. ':'')+CAREW[x]]}),gv.map(lang),function(v){var i=gv.map(lang).indexOf(v);
        if(i>=0){if(gv.length>1)gv.splice(i,1)}else if(gv.length<2)gv.push({language:v});else return toast('Tap one to take it off first');f.care.giving=gv;f.care.value=gv.map(lang);stated('care');redraw()},true,{max:2,hint:'Pick up to 2, your main one first'})+
        gv.map(function(x){return '<span class="fact"><small class="pr">'+esc(CAREW[x.language])+': how you show it</small>'+ta(x.line,L.lineMax,function(v){x.line=v.trim();stated('care');redraw()})+'</span>'}).join('')}})}
  // their own answers
  // An answer with a few choices is changed right in its sheet (18 Dec 2026, asked by Jared: "make it even more intuitive
  // and simple"); it saves with the sheet. The rest still go back to their question.
  var ans=function(k,list){var o=k==='pets'?p:a,key=k.replace('about.','');return {opts:list,cur:o[key],set:function(v){o[key]=v}}};
  var mine=function(k,title,icon,text,step,vis,choose){add({k:k,title:title,icon:icon,text:text,where:'life',vis:vis,src:'Your answer',change:back(step),choose:choose})};
  // On the card each answer says what it is about ("Drinks sometimes", not "Sometimes").
  mine('about.marital','Relationship status','💬',a.marital&&word('marital',a.marital),'you',aboutVis('marital'),ans('about.marital',W.marital));
  if(a.qualification)mine('qualification','Education','🎓',word('qualification',a.qualification),'you',readVis('qualification'),ans('about.qualification',W.qualification));
  mine('work','Work','💼',a.does&&(a.does==='other'&&a.doesOther?a.doesOther:doesWord(a.does)),'you',readVis('work'));
  if((a.languages||[]).length)mine('about.languages','Languages','🗣️',a.languages.join(', '),'you',aboutVis('languages'));
  mine('about.religion','Religion','🕊️',a.religion&&relWord(a.religion),'you',aboutVis('religion'));
  if(a.politics)mine('about.politics','Political views','🗳️',word('politics',a.politics),'you',aboutVis('politics'),ans('about.politics',W.politics));
  if(a.height)mine('about.height','Height','📏',a.height+' cm','you',aboutVis('height'));
  mine('about.marriage','Marriage','💍',a.marriage&&MARW[a.marriage],'want',aboutVis('marriage'),ans('about.marriage',W.marriage));
  // Kids: both answers in its sheet (pair release 44, Jared: "the "has kids" option is still shown and when i click to edit,
  // there is no option to change it").
  if(a.kids)add({k:'about.kids',title:'Kids',icon:'🧸',text:(a.hasKids?'Has kids · ':'')+KIDW[a.kids],where:'life',vis:aboutVis('kids'),src:'Your answer',
    edit:function(){return '<p class="mq">In the future</p>'+chips(W.kids,a.kids,function(v){a.kids=v;redraw()},false,{hint:false})+
      '<p class="mq">Do you have kids already?</p>'+chips([['yes','Yes'],['no','No']],a.hasKids?'yes':'no',function(v){a.hasKids=v==='yes';redraw()},false,{hint:false})}});
  mine('about.drinking','Drinking','🍷',a.drinking&&{never:"Doesn't drink",sometimes:'Drinks sometimes',often:'Drinks often'}[a.drinking],'you',aboutVis('drinking'),ans('about.drinking',W.drinking));
  mine('about.smoking','Smoking',a.smoking==='no'?'🚭':'🚬',a.smoking&&{no:"Doesn't smoke",sometimes:'Smokes sometimes',yes:'Smokes'}[a.smoking],'you',aboutVis('smoking'),ans('about.smoking',W.smoking));
  mine('pets','Pets','🐾',p.pets&&{have:'Has a pet',open:'Open to pets',no:'No pets, please'}[p.pets],'want',readVis('pets'),ans('pets',[['have','Has a pet'],['open','Open to pets'],['no','No pets, please']]));
  return out}

// Each part of their own card opens its sheet, with an Edit mark so it's plain it can change (17 Dec 2026, asked by Jared:
// "still not intuitive to edit the profile").
// Where each part came from, in edit mode (pair release 55, Jared: "demarcated … in a different color, such that we know
// … which fields are generated by the Muse model from Instagram and which are inputted manually by the user"): blue for
// what Muse read from their Instagram, coral for their own answers and anything they changed.
function originOf(o){return o.src==='stated'||o.src==='Your answer'||(o.ch&&o.ch.mine)||(o.pats&&o.pats.some(function(x){return x.mine}))?'you':'ig'}
function tap(o,inner,cls){cls=cls||'';var mine=originOf(o)==='you',small=cls.indexOf('pill')>=0||cls==='tile'||cls==='priv';
  var mark=small?'<span class="edt s">✎</span>':'<span class="edt">✎ Edit</span>';cls+=' o-'+(mine?'you':'ig');
  if(o.fresh)cls+=' fresh';
  return '<div class="tap '+cls+'" data-a="'+act(function(){S.sheet=o.k;S.snap={own:JSON.stringify(S.step===-2&&S.mine?S.mine.own:null),about:JSON.stringify(S.about),prefs:JSON.stringify(S.prefs)};redraw()})+'">'+inner+mark+'</div>'}
// Their own card, in the same order as a match sees it (profileCard); each part opens its sheet.
function card(list,own){var a=S.about,by={};list.forEach(function(o){by[o.where]=(by[o.where]||[]).concat(o)});
  var n=(S.photoMarks||[]).length||S.photos||0,photos=[];for(var i=0;i<n;i++)photos.push(S.thumbs[i]||'/pair/web/photo/'+i+'?v='+(S.phv||0));
  var each=function(w,fn){return (by[w]||[]).map(function(o){return tap(o,fn(o))}).join('')};
  var life=(by.life||[]),pl=life.map(function(o){return [PGRP[o.k]||0,tap(o,o.icon+' '+esc(o.text),'pill')]}),sg=S.prefs.stars&&signOf(a.born);
  if(sg)pl.push([1,'<span class="pill">'+SIGNE[sg]+' '+sg+'</span>']);var pills=pillsHtml(pl);
  var tiles=(by.tile||[]),t=tiles.length?'<div class="tiles">'+tiles.map(function(o){return tap(o,'<span class="ic">'+o.icon+'</span><small>'+esc(o.title)+'</small><b>'+esc(o.text)+'</b>','tile')}).join('')+'</div>':'';
  return profileCard({edit:own&&{photos:act(function(){S.mine=null;go(stepAt('photos'))}),you:act(function(){S.mine=null;go(stepAt('you'))})},photos:photos,name:a.name,age:S.age,sub:(a.city||'')+(S.prefs.intent?' · '+(INTENTW[S.prefs.intent]||''):''),
    character:each('character',function(o){return charHtml(o.ch)}),pills:pills,interests:each('chips',function(o){return intsHtml(o.ints)}),
    values:each('values',function(o){return lifeHtml(o.top,o.low)})+each('love',function(o){return loveHtml(o.love)})+
      persHtml([each('traits',function(o){return traitsHtml(o.traits)}),each('mbti',function(o){return mbtiHtml(o.letters,o.text)}),each('patterns',function(o){return patsHtml(o.pats)})])+t})}

// Save keeps what changed in the sheet (its words and who sees it on Profile, an answer anywhere); Cancel puts it all
// back (18 Dec 2026). Tapping outside the sheet keeps the changes, so nothing typed is lost.
// Save works on the first tap (pair release 59): the field still being typed in is read here, since Save no longer takes
// the focus from it (a change event's redraw used to swallow the first tap).
function closeSheet(){var ae=document.activeElement;if(ae&&ae.dataset&&ae.dataset.c&&acts[ae.dataset.c])acts[ae.dataset.c](ae.value,ae);var sn=S.snap||{};S.sheet=null;
  if(sn.about&&JSON.stringify(S.about)!==sn.about)saveAbout(true);if(sn.prefs&&JSON.stringify(S.prefs)!==sn.prefs)savePrefs(true);
  if(S.step===-2&&S.mine&&JSON.stringify(S.mine.own)!==sn.own)saveOwn();redraw()}
function cancelSheet(){var sn=S.snap||{};S.sheet=null;
  if(S.step===-2&&S.mine&&sn.own)S.mine.own=JSON.parse(sn.own);if(sn.about)S.about=JSON.parse(sn.about);if(sn.prefs)S.prefs=JSON.parse(sn.prefs);redraw()}
// A part's sheet (20 Dec 2026, asked by Jared: "very confusing, too many words, and hard to edit. the private, public,
// remove thing is also not easy to understand"): one switch at the top, Show on my profile (since pair release 56 no
// matching switch is shown: how matching works is not disclosed), one short line on who sees it; then the part itself.
function sheet(o){var c=o.vis.cur,canShow=!o.vis.hidden;
  var sw=function(label,on,fn,dis){return '<button type="button" role="switch" aria-checked="'+on+'" class="swr'+(dis?' dis':'')+'"'+(dis?' disabled':'')+' data-a="'+act(fn)+'"><span>'+label+'</span><i class="sw'+(on?' on':'')+'"></i></button>'};
  // One switch, Show on my profile (pair release 56, Jared: "all the "use for matching" buttons should be hidden. we should
  // not disclose our matching algorithm"): what a part does for matching is never shown or switched here.
  var what=c==='show'?'':'Only you see this.';      // pair release 59: no line when it's shown
  return '<div class="scrim" data-a="'+act(closeSheet)+'"></div><div class="sheet"><div class="grab"></div><div class="shh"><h3>'+esc(o.title)+'</h3>'+'<small class="src o-'+originOf(o)+'">'+(originOf(o)==='you'?(o.src==='Your answer'?'Your answer':'You changed this'):'From your Instagram')+'</small>'+'</div>'+
   '<div class="sws">'+(canShow?sw('Show on my profile',c==='show',function(){o.vis.set(c==='show'?(o.vis.unscored?'off':'match'):'show');redraw()}):'')+'<small>'+what+'</small></div>'+
   (o.edit&&c!=='off'?'<div class="ed">'+o.edit()+'</div>':o.choose?chips(o.choose.opts,o.choose.cur,function(v){o.choose.set(v);redraw()},false,{hint:false}):'<p class="sv">'+esc(o.text)+'</p>')+
   (o.change&&!o.choose?'<button type="button" class="btn ghost wide" data-a="'+act(o.change)+'">Change your answer</button>':'')+
   (o.note?'<small class="shn">'+esc(o.note)+'</small>':'')+
   (S.step===-2&&S.mine&&(S.mine.restorable||[]).indexOf(o.k)>=0?'<button type="button" class="btn ghost wide restore" data-a="'+act(function(){restoreMuse(o)})+'">↺ Restore Muse\\'s version</button>':'')+
   '<div class="sbtn"><button type="button" class="btn ghost" data-a="'+act(cancelSheet)+'">Cancel</button><button type="button" class="btn" data-a="'+act(closeSheet)+'">'+(S.step===-2?'Save':'Done')+'</button></div></div>'}

function privHtml(priv,off){var h='';
  if(priv.length)h+='<h2>Private</h2><p class="note">Only you see these.</p><div class="privs">'+priv.map(function(o){return tap(o,'<span>'+(o.icon||'🔒')+'</span><div><small>'+esc(o.title)+'</small><b>'+esc(o.text)+'</b></div>','priv')}).join('')+'</div>';
  if(off.length)h+='<h2>Not used</h2><div class="life">'+off.map(function(o){return tap(o,esc(o.title),'pill offp')}).join('')+'</div>';
  return h}
// What Share and a saved edit send: the parts they kept, and who sees each. Don't use is never sent.
function bodyOf(r,sh,ash){var out={read:{},share:{},aboutShare:ash};
  Object.keys(r.read||{}).forEach(function(k){if(sh[k]&&sh[k]!=='off'){out.read[k]=r.read[k];out.share[k]=sh[k]}});
  if((r.character||[]).length&&sh.character&&sh.character!=='off'){out.character=r.character;out.share.character=sh.character}
  if((r.patterns||[]).length&&sh.patterns&&sh.patterns!=='off'){out.patterns=r.patterns;out.share.patterns=sh.patterns}
  ['pets','work','qualification'].forEach(function(k){if(sh[k])out.share[k]=sh[k]});return out}
// Matches before Share: what's left to do, each a tap away.
// Their profile before it goes live (pair release 60, in place of a checklist page): their name and photos, a placeholder
// for each part Muse writes, and one line on what's left. It fills in by itself when the read arrives.
function soonSec(t){return '<div class="sec soon"><h4>'+t+'</h4><i></i><i></i></div>'}
function soonProfile(){acts={};S.step=-2;track();var a=S.about,st=museState(),inn=!!(S.me&&S.me.readIn),
    left=STEPS.slice(1,lastStep()+1).filter(function(s){return !s.done()});
  var n=(S.photoMarks||[]).length||S.photos||0,photos=[];for(var i=0;i<n;i++)photos.push(S.thumbs[i]||'/pair/web/photo/'+i+'?v='+(S.phv||0));
  var top=!(S.key&&S.key.copied)&&!inn?'<div class="wait be"><b>Load your Instagram with Muse</b><button type="button" class="btn small" data-a="'+act(function(){go(stepAt('muse'))})+'">Start</button></div>':
    st.i<0?'<p class="err">'+esc(st.t)+'</p>':
    '<div class="wait be"><b>'+(inn?'Your read is in':'<span class="spin"></span> '+(st.i>=2?'Muse is writing your profile':'Waiting for Muse to start'))+'</b><small>'+
      (left.length?(inn?'':'It fills in here by itself. ')+'Your profile goes live once these are answered too.':'It fills in here by itself.')+'</small>'+
      left.map(function(s){return '<button type="button" class="btn small ghost" data-a="'+act(function(){go(stepAt(s.id))})+'">'+esc(s.t)+' ›</button>'}).join(' ')+'</div>';
  $('app').innerHTML=head()+'<h1>Your profile</h1>'+top+
    profileCard({self:true,photos:photos,name:a.name||'',age:S.age,sub:(a.city||'')+(S.prefs.intent?' · '+(INTENTW[S.prefs.intent]||''):''),
      character:soonSec('Character'),interests:soonSec('Interests'),values:soonSec('Motivations')+soonSec('Personality')})+
    '<p id="toast" class="toast"></p>'+tabs('profile');window.scrollTo(0,0)}
// ---------- after Share: their matches page (lib/pairmatches.js), then who they want ----------
function reloadMatches(){S.mt=null;done()}
// The matches page (19 Dec 2026, asked by Jared: "just show a list of top 3 matches, then user can click in to see full
// profile easily and click out. and once he selected the one match, the rest will disappear and he can chat"): this
// week's three as rows, each opening their whole profile; one pick a week, after which only that one stays; a mutual
// opens a chat (lib/pairchat.js).
function done(problems){acts={};S.step=-1;if(problems)S.problems=problems;track();
  if(!shared()){$('app').innerHTML=head(museChip())+'<h1>Your match</h1><div class="wait be"><b>Your first match comes on a Sunday evening</b><small>once your profile is live.</small><button type="button" class="btn small" data-a="'+act(function(){myProfile()})+'">See my profile</button></div><p id="toast" class="toast"></p>'+tabs('matches');window.scrollTo(0,0);return}
  var here=function(){return S.step===-1&&!S.open&&!S.chat},got=function(m){m=m.error?{drop:[],mutual:[],err:m.error}:m;if(m.questions&&S.me)S.me.questions=m.questions;S.mtC=JSON.parse(JSON.stringify(m));return m};
  if(S.mt&&S.mtCheck){S.mtCheck=false;var was=JSON.stringify(S.mtC);api('/pair/web/matches').then(function(m){m=got(m);if(here()&&JSON.stringify(m)!==was){S.mt=m;done()}})}
  if(!S.mt){$('app').innerHTML=head()+'<p class="st">Loading…</p>'+tabs('matches');api('/pair/web/matches').then(function(m){m=got(m);if(S.step!==-1)return;S.mt=m;done()});return}
  var m=S.mt,all=[].concat(m.motw?[m.motw]:[],m.drop||[],m.mutual||[]);
  if(S.chat){var cc=(m.mutual||[]).filter(function(x){return x.id===S.chat})[0];if(cc)return chatView(cc);S.chat=null}
  if(S.open){var oc=all.filter(function(x){return x.id===S.open})[0];if(oc)return openView(oc,m);S.open=null}
  var h=head(museChip())+'<h1>Your match</h1>'+readingHtml()+(S.me&&S.me.paused?'<div class="wait be paused"><b>Matching is paused</b><small>No match of the week, and nobody new sees you. Your chats carry on.</small><button type="button" class="btn small" data-a="'+act(function(){setPause(false)})+'">Turn matching back on</button></div>':'');
  if(S.problems&&S.problems.length)h+='<p class="note">Left out of your profile: '+esc(S.problems.join('; '))+'.</p>';
  if(m.err)h+='<p class="err">'+esc(m.err)+'</p>';
  h+='<!--ask-->';
  if((m.mutual||[]).length)h+='<h2>Chats</h2><div class="rows">'+m.mutual.map(function(c){return rowHtml(c,true)}).join('')+'</div>';
  var drop=m.drop||[],mine=drop.filter(function(c){return c.picked});
  // One match a week, and nothing more until Sunday when it ends or there is none (18 Dec 2026, asked by Jared). Once it
  // is a chat, the chat says it all (pair release 44, Jared: "every word or section or icon needs a strong reason").
  h+=fbHtml(m);
  if(m.motw)h+=motwHtml(m.motw);
  else if(m.motwDone==='mutual'){}
  else if(m.motwDone==='ended')h+='<p class="note">Your next match comes on Sunday evening.</p>';
  else if(m.noMotw)h+='<div class="again"><b>'+(m.firstWeek?'Your first match of the week comes on Sunday evening':'No match of the week this time')+'</b><small>We only introduce people who really fit'+(m.firstWeek?'.':'. Your next chance is Sunday evening.')+'</small></div>';
  else if(mine.length)h+='<p class="note">If they pick you too, you can chat here. Nobody is told who picked them.</p><div class="rows">'+mine.map(function(c){return rowHtml(c)}).join('')+'</div>';
  else if(drop.length&&m.picksLeft)h+=(m.released?'<div class="again"><b>That pick didn\\'t work out this week</b><small>The rest of your week is back. Pick again.</small></div>':'<p class="note">Your top '+drop.length+' this week. Pick the one you\\'d like to meet; the others go.</p>')+'<div class="rows">'+drop.map(function(c){return rowHtml(c)}).join('')+'</div>';
  else if(m.dropped&&!m.picksLeft)h+='<div class="wait be">'+((m.mutual||[]).length?'You\\'ve made your pick this week, and it\\'s mutual: say hello in Chats above.':m.released?'Not this week.':'You\\'ve made your pick this week.')+' New matches come next week.</div>';
  else h+='<div class="wait be">'+(m.dropped?'Your next match comes on Sunday evening.':'Your first match of the week comes on Sunday evening.')+'</div>';
  h=h.replace('<!--ask-->',waiting().length?'':askHtml());
  if(m.tester)h+=testerHtml(m.tester);
  h+='<p id="toast" class="toast"></p>'+tabs('matches');
  $('app').innerHTML=h;
  if(waiting().length)setTimeout(askPop,350);
}
// The match of the week (18 Dec 2026, asked by Jared): one introduction, shown to both of them at the same time, with why
// the two of them, three openers to start from (tap one to use it, change it if they like), and how long is left. Their
// first line counts as their pick; the other's reply opens the chat. The first time it's seen, it opens with a reveal.
function leftWord(ends){var h=Math.ceil((ends-Date.now())/3600000);return h>36?Math.round(h/24)+' days':h>1?h+' hours':'under an hour'}
function helloHtml(c){var who=esc(c.name);
  if(c.state==='waiting')return '<div class="hsaid"><small>You said hi</small><p>'+esc(c.hello?c.hello.text:'')+'</p></div><p class="note">'+who+' has '+leftWord(c.ends)+' to reply. Their reply opens the chat.</p>';
  var h=c.state==='theirs'&&c.hello?'<div class="hsaid them"><small>'+who+' said hi</small><p>'+esc(c.hello.text)+'</p></div>':'';
  return h+'<div class="hbox">'+(c.state==='theirs'?'':'<div class="ops">'+(c.openers||[]).map(function(t){return '<button type="button" class="op" data-a="'+act(function(){var ta=$('hel');ta.value=t;ta.focus()})+'">'+esc(t)+'</button>'}).join('')+'</div>')+
   '<textarea id="hel" rows="2" maxlength="1000" placeholder="'+(c.state==='theirs'?'Your reply':'Tap an idea above, or write your own')+'"></textarea>'+
   '<button type="button" class="btn wide" data-a="'+act(function(){sayHi(c)})+'">'+(c.state==='theirs'?'Reply and start chatting':'Say hi')+'</button>'+
   '<button type="button" class="link" data-a="'+act(function(){ask('Not for you?','This introduction ends for both of you, and your next match comes on Sunday. Nobody is told why.','Not for me',function(){api('/pair/web/pass',{id:c.id}).then(function(){S.open=null;reloadMatches()})})})+'">Not for me</button></div>'}
function sayHi(c){var ta=$('hel'),t=ta?ta.value.trim():'';if(!t){toast('Write a line first, or tap one above');return}
  api('/pair/web/hello',{id:c.id,text:t}).then(function(r){if(r.error){toast(r.error);return}S.open=null;if(r.mutual){S.chat=c.id;toast('You\\'re chatting now')}else toast('Sent. Their reply opens the chat.');reloadMatches()})}
function motwHtml(c){var seen=false;try{seen=localStorage.getItem('pp-rev')===String(c.ends);localStorage.setItem('pp-rev',String(c.ends))}catch(e){}
  return '<section class="motw'+(seen?'':' rev')+'">'+(c.state==='waiting'?'':'<p class="clock">'+leftWord(c.ends)+' left to say hi</p>')+rowHtml(c)+(c.why?'<p class="mwhy">'+esc(c.why)+'</p>':'')+uncheckedHtml(c)+helloHtml(c)+'</section>'}
// Their own Must-have lines this match hasn't answered the question for (pair release 48): for them alone.
function uncheckedHtml(c){var l=c.unchecked||[];if(!l.length)return '';
  return '<p class="unk">🔒 Only you see this: we couldn\\'t check your Must-have '+l.map(function(t){return '“'+esc(t)+'”'}).join(', ')+' for '+esc(c.name)+' this week, as they haven\\'t answered its question yet.</p>'}
// One tap on how last week's match went: kept for us to read, never shown to anyone.
function fbHtml(m){if(!m.feedback)return '';return '<div class="fb"><b>How was last week\\'s match?</b>'+chips([['good','Good fit'],['notquite','Not quite'],['no','Not for me']],'',function(v){
  api('/pair/web/feedback',{value:v}).then(function(r){if(r.error){toast(r.error);return}m.feedback=null;done();toast('Thanks. We read every one to make matching better.')})})+'</div>'}
// One match as a row: photo, name, age, where, the match score, their character and what you share.
function rowHtml(c,chat){var s=c.shown||{},both=(c.togetherStrong||[]).concat((c.together||[]).filter(function(w){return (c.togetherStrong||[]).indexOf(w)<0})).slice(0,3);
  var go2=act(function(){S.chat=c.id;done();window.scrollTo(0,0)});
  var st=chat?'<button type="button" class="stt rchat'+(c.chat&&c.chat.unread?' unr':'')+'" data-a="'+go2+'">'+(c.chat&&c.chat.unread?c.chat.unread+' new':'Chat')+' ›</button>':c.picked?'<span class="stt wait2">Picked · waiting</span>':'<span class="stt">View ›</span>';
  return '<div class="row" data-a="'+act(function(){S.open=c.id;done();window.scrollTo(0,0)})+'">'+
    '<span class="rimg">'+(c.photos?'<img src="/pair/web/mphoto/'+c.id+'/0" alt="">':'<i>'+esc((c.name||'?').charAt(0))+'</i>')+'</span>'+
    '<div class="rtx"><b>'+esc(c.name)+(c.age?', '+esc(c.age):'')+(c.sample?' <em class="badge">Sample</em>':'')+'</b><small>'+esc(c.city||'')+'</small>'+
    (both.length&&!c.motw?'<small class="rbo">✨ You both like '+esc(both.map(function(w){return w.charAt(0).toUpperCase()+w.slice(1)}).join(', '))+'</small>':'')+'</div>'+
    '<div class="rend">'+(c.score!=null&&!chat?'<span class="fitp">'+c.score+'%</span>':'')+st+'</div></div>'}
function backBar(t,fn){return '<button type="button" class="back" data-a="'+act(fn||function(){S.open=null;S.chat=null;done();window.scrollTo(0,0)})+'">‹ '+esc(t||'Your Match')+'</button>'}
function openView(c,m){$('app').innerHTML=head()+backBar()+matchCard(c,m)+'<p id="toast" class="toast"></p>'+tabs('matches');window.scrollTo(0,0)}
// The chat (20 Dec 2026, asked by Jared: "as seamless and fast as telegram or whatsapp… pressing enter should send the
// message… if you just click on the thumbnail it would appear"): one screen like a messaging app, sealed on the server and
// shown only to the two of them. Enter sends (Shift+Enter for a new line); a message shows at once and is ticked when it
// is stored; new ones arrive the moment they're sent (the server holds each ask until one lands, lib/pairchat.js waitFor);
// their photo or name opens their profile over the chat; Block and Report sit under the ⋯. Text only: no attachments.
function chatView(c){acts={};var gen=S.chatGen=(S.chatGen||0)+1,list=S.msgs&&S.msgs.id===c.id?S.msgs.list:null,pend=[],lastDay='';
  var av='<span class="cav">'+(c.photos?'<img src="/pair/web/mphoto/'+c.id+'/0" alt="">':'<i>'+esc((c.name||'?').charAt(0))+'</i>')+'</span>';
  var leave=function(){S.chatGen++;S.chat=null;reloadMatches();window.scrollTo(0,0)};
  $('app').innerHTML='<div class="chat"><header class="chh"><button type="button" class="chb" aria-label="Back" data-a="'+act(leave)+'">‹</button>'+
    '<button type="button" class="chw" data-a="'+act(function(){profileSheet(c)})+'">'+av+'<span><b>'+esc(c.name)+'</b><small>View profile</small></span></button>'+
    '<button type="button" class="chb" aria-label="More" data-a="'+act(function(){chatMenu(c,function(){S.chatGen++;S.chat=null;reloadMatches()})})+'">⋯</button></header>'+
    '<div class="msgs" id="msgs"><p class="st">Loading…</p></div>'+
    '<form class="compose" id="cmp"><textarea id="cmt" rows="1" maxlength="1000" placeholder="Message" enterkeyhint="send" aria-label="Message"></textarea><button class="send" id="cms" aria-label="Send">➤</button></form></div><p id="toast" class="toast"></p>';
  var box=$('msgs'),ta=$('cmt');
  var day=function(t){var d=new Date(t),n=new Date(),y=new Date(n.getTime()-864e5);return d.toDateString()===n.toDateString()?'Today':d.toDateString()===y.toDateString()?'Yesterday':d.toLocaleDateString([],{weekday:'short',day:'numeric',month:'short'})};
  var bubble=function(x){var dd=day(x.at),h=dd!==lastDay?'<div class="day"><span>'+dd+'</span></div>':'';lastDay=dd;
    return h+'<div class="msg'+(x.mine?' me':'')+(x.pending?' pend':'')+'"><p>'+esc(x.text)+'<small>'+new Date(x.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+(x.mine?' <i>'+(x.pending?'◷':'✓')+'</i>':'')+'</small></p></div>'};
  var paint=function(down){var all=(list||[]).concat(pend),near=box.scrollHeight-box.scrollTop-box.clientHeight<120;lastDay='';
    box.innerHTML=all.length?all.map(bubble).join(''):'<div class="hello">'+av+'<b>You picked each other</b><p>Say hello, and share a number or handle only when you\\'re ready.</p></div>';
    if(down||near)box.scrollTop=box.scrollHeight};
  var merge=function(r){list=r.messages||[];S.msgs={id:c.id,list:list};paint()};
  var live=function(){if(S.chatGen!==gen||S.chat!==c.id)return;var after=list&&list.length?list[list.length-1].at:0;
    api('/pair/web/chat',{id:c.id,wait:1,after:after}).then(function(r){if(S.chatGen!==gen)return;if(r.error){toast(r.error);return}
      if(JSON.stringify(r.messages)!==JSON.stringify(list))merge(r);live()},function(){if(S.chatGen===gen)setTimeout(live,3000)})};
  if(list)paint(true);
  api('/pair/web/chat',{id:c.id}).then(function(r){if(S.chatGen!==gen)return;if(r.error){toast(r.error);return}merge(r);box.scrollTop=box.scrollHeight;live()});
  var grow=function(){ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,120)+'px'};
  var send=function(){var t=ta.value.trim();if(!t)return;ta.value='';grow();
    var p={mine:true,at:Date.now(),text:t,pending:true};pend.push(p);paint(true);
    var drop=function(){var i=pend.indexOf(p);if(i>=0)pend.splice(i,1)};
    api('/pair/web/chat/send',{id:c.id,text:t}).then(function(r){drop();if(r.error){toast(r.error);if(!ta.value){ta.value=t;grow()}paint();return}merge(r);box.scrollTop=box.scrollHeight},
      function(){drop();if(!ta.value){ta.value=t;grow()}paint();toast('Not sent. Check your connection.')})};
  ta.addEventListener('input',grow);
  ta.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}});
  $('cms').addEventListener('pointerdown',function(e){e.preventDefault()});
  $('cmp').onsubmit=function(e){e.preventDefault();send();ta.focus()};
  if(window.matchMedia&&matchMedia('(pointer:fine)').matches)ta.focus()}
// Their whole profile over the chat, from a tap on their photo or name; ✕, a tap outside or Escape closes it.
function profileSheet(c){var d=document.createElement('div');d.className='psheet';
  d.innerHTML='<div class="scrim"></div><div class="pss" role="dialog" aria-modal="true" aria-label="'+esc(c.name)+'"><button type="button" class="psx" aria-label="Close">✕</button>'+matchCard(c,S.mt||{},true)+'</div>';
  document.body.appendChild(d);
  function key(e){if(e.key==='Escape')close()}
  function close(){d.remove();document.removeEventListener('keydown',key)}
  document.addEventListener('keydown',key);d.querySelector('.scrim').onclick=close;d.querySelector('.psx').onclick=close}
// The ⋯ in a chat: Block or Report, each asked first (ask).
function chatMenu(c,after){var d=document.createElement('div');d.className='askw';
  d.innerHTML='<div class="scrim"></div><div class="amenu"><div><button type="button">Block '+esc(c.name)+'</button><button type="button">Report '+esc(c.name)+'</button></div><button type="button" class="cancel">Cancel</button></div>';
  document.body.appendChild(d);var b=d.querySelectorAll('button'),close=function(){d.remove()};
  d.querySelector('.scrim').onclick=close;b[2].onclick=close;
  b[0].onclick=function(){close();blockIt(c,after,1)};b[1].onclick=function(){close();reportIt(c,after)}}
// Everything on their profile after Share, and every part of it editable in place (16 Dec 2026, asked by Jared: "allow me
// to go see all the details"; 17 Dec 2026: "App still not intuitive to edit the profile, make edits to various parts of
// your profile"): their card as a match sees it, each section with its own Edit that saves when closed, then what is
// Private, who they want and their account.
function myProfile(keep){var y=window.scrollY;acts={};S.step=-2;track();if(!shared())return soonProfile();
  if(!S.mine){var quick=S.mineQuick&&S.mineC;S.mineQuick=false;
    api('/pair/web/mine').then(function(m){var j=JSON.stringify(m),seen=S.mineJ;S.mineC=m;S.mineJ=j;if(S.step!==-2||S.sheet)return;if(S.mine&&seen===j)return;S.mine=JSON.parse(j);myProfile(!!quick)});
    if(!quick){$('app').innerHTML=head()+'<p class="st">Loading your profile…</p>'+tabs('profile');return}
    S.mine=JSON.parse(S.mineJ)}
  var m=S.mine,h=head(museChip())+'<h1>Your profile</h1>'+readingHtml();
  h+=changeHtml();
  if(m.error){$('app').innerHTML=h+'<p class="err">'+esc(m.error)+'</p>'+tabs('profile');return}
  var o=m.own||{read:{},share:{}};o.aboutShare=o.aboutShare||{};
  var all=parts(o,o.share,o.aboutShare),shown=all.filter(function(x){return x.vis.cur==='show'}),priv=all.filter(function(x){return x.vis.cur==='match'});
  var lc=S.me&&S.me.lastChange;if(lc&&!chSeen(lc))all.forEach(function(x){if(lc.changed.some(function(c){return c.k===x.k}))x.fresh=true});
  // One place to edit (19 Dec 2026, asked by Jared: "why do we need the Edit your answers button… make it more
  // integrated"): every part of the card opens its own sheet, the photos and the name line included; Preferences have
  // their own tab.
  // As a match sees it, by default (pair release 45, Jared: "the "As a match sees it" looks a lot better … a floating edit
  // button … or hold onto an area"): the card a match sees, what only they see under it, and a floating Edit that turns
  // every part into something to tap. Holding the card does the same.
  h+=S.editing?'<p class="note">Tap any part, your photos included, to change it.</p>'+card(shown,true)+'<p class="legend"><span class="o-ig">Blue: from your Instagram</span><span class="o-you">Coral: your own input</span></p>':'<div id="hold">'+matchCard(m.card,{})+'</div>';
  h+=privHtml(priv,[]);
  h+='<h2>Your account</h2>'+pauseHtml()+
  '<p><button type="button" class="btn ghost wide" data-a="'+act(function(){S.mine=null;go(stepAt('muse'))})+'">Update Instagram data automatically</button></p>'+
  '<p><button type="button" class="btn ghost wide" data-a="'+act(function(){api('/pair/web/signout',{}).then(function(){S.key=null;S.read=null;iclear();main()})})+'">Sign out of every device</button></p>'+
  '<p><button type="button" class="link danger" data-a="'+act(function(){ask('Delete everything?','Your account, answers and photos go for good.','Delete',function(){api('/pair/web/delete',{}).then(function(){S.key=null;S.read=null;iclear();main()})},1)})+'">Delete everything</button></p><p id="toast" class="toast"></p>'+tabs('profile');
  var so=S.sheet&&all.filter(function(x){return x.k===S.sheet})[0];
  h+='<button type="button" class="fab'+(S.editing?' on':'')+'" data-a="'+act(function(){S.editing=!S.editing;myProfile(true)})+'">'+(S.editing?'✓ Done':'✎ Edit')+'</button>';
  $('app').innerHTML=h+(so?sheet(so):'');document.body.classList.toggle('noscroll',!!so);window.scrollTo(0,keep?y:0);if(S.flash){toast(S.flash);S.flash=null}
  var hd=$('hold');if(hd)holdToEdit(hd)}
function holdToEdit(el){var t=null,x0=0,y0=0,stop=function(){clearTimeout(t);t=null};
  el.addEventListener('pointerdown',function(e){x0=e.clientX;y0=e.clientY;stop();t=setTimeout(function(){t=null;S.editing=true;myProfile(true);toast('Tap any part to change it')},550)});
  el.addEventListener('pointermove',function(e){if(t&&Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)>10)stop()});
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){el.addEventListener(n,stop)});
  el.addEventListener('contextmenu',function(e){e.preventDefault()})}
// What a new read changed (pair release 38): one card at the top of Profile, each part with what came and went, Undo
// while it can, and a × that keeps it closed on this browser; the parts it changed are marked New on the card below.
function dayOf(t){return new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}
function chSeen(lc){try{return localStorage.getItem('pp-chg')===String(lc.at)}catch(e){return false}}
function changeHtml(){var lc=S.me&&S.me.lastChange;if(!lc||chSeen(lc))return '';
  var rows=lc.changed.map(function(c){var b;
    if(c.added.length||c.removed.length)b=c.added.map(function(w){return '<span class="cadd">+ '+esc(cap(w))+'</span>'}).join('')+c.removed.map(function(w){return '<span class="crem">− '+esc(cap(w))+'</span>'}).join('');
    else if(c.lines)b='<span class="cnote">New lines</span>';
    else b=(c.before?'<span class="cwas">'+esc(c.before)+'</span> → ':'')+'<span class="cnow">'+esc(c.after)+'</span>';
    return '<li><b>'+esc(c.title)+'</b><div>'+b+'</div></li>'}).join('');
  return '<div class="chg"><div class="chgh"><b>'+'Updated from your Muse read of '+esc(dayOf(lc.readAt))+'</b><button type="button" class="x" aria-label="Close" data-a="'+act(function(){try{localStorage.setItem('pp-chg',String(lc.at))}catch(e){}myProfile(true)})+'">×</button></div>'+
    (rows?'<ul>'+rows+'</ul><p class="note">Anything you changed yourself stayed as you had it.</p>':'<p class="note">Nothing on your profile needed to change.</p>')+
    (S.me.canUndo&&rows?'<button type="button" class="btn ghost small" data-a="'+act(undoRead)+'">Undo</button>':'')+'</div>'}
// Their last reads, kept on their account (pair release 38): the one in use, and Restore on the others.
// Pause matching (pair release 38): no new matches and in nobody's pool while it's on; chats carry on.
function setPause(on){api('/pair/web/pause',{paused:on}).then(function(r){if(r.error){toast(r.error);return}S.me.paused=r.paused;toast(r.paused?'Matching paused':'Matching is back on');if(S.step===-2)myProfile(true);else reloadMatches()})}
function pauseHtml(){var on=!!(S.me&&S.me.paused);
  return '<div class="pause"><div><b>Pause matching</b><small>'+(on?'Paused: no match of the week, and nobody new sees you. Your chats carry on.':'Take a break: no match of the week while it'+"\\'"+'s on. Your chats carry on.')+'</small></div><button type="button" role="switch" aria-checked="'+on+'" aria-label="Pause matching" class="sw'+(on?' on':'')+'" data-a="'+act(function(){if(on)setPause(false);else ask('Pause matching?','No match of the week, and nobody new sees you, until you turn it back on. Your chats carry on.','Pause',function(){setPause(true)})})+'"><i></i></button></div>'}
// One part changed on Profile: the whole profile goes back, checked again as at Share; what the server left out is said.
// One tap, and the sheet stays open showing Muse's version (pair release 59, Jared: "if i click restore, can it restore
// while having the popout edit box open?").
function restoreMuse(o){api('/pair/web/restore',{k:o.k}).then(function(r){if(r.error){toast(r.error);return}
    api('/pair/web/mine').then(function(m){S.mine=m;S.mineC=m;S.mineJ=JSON.stringify(m);S.sheet=o.k;S.snap=S.snap||{};S.snap.own=JSON.stringify(m.own);myProfile(true);toast('Muse\\'s version is back')})})}
function saveOwn(){var o=S.mine.own;api('/pair/web/edit',bodyOf(o,o.share,o.aboutShare||{})).then(function(r){if(r.error){toast(r.error);return}
  api('/pair/web/mine').then(function(m){S.mine=m;S.mineC=m;S.mineJ=JSON.stringify(m);myProfile(true);toast(r.problems&&r.problems.length?'Saved. Left out: '+r.problems.join('; '):'Saved')})})}
var ABOUTN={height:'Height',religion:'Religion',marriage:'Marriage',kids:'Kids',drinking:'Drinking',smoking:'Smoking',marital:'Marital status',languages:'Languages',politics:'Political views',qualification:'Qualification',does:'What I do'};
var READN={motivations:'Motivations and priorities',mbti:'Personality',interests:'Interests',care:'Love languages',character:'Character',patterns:'Signature patterns',work:'Work',qualification:'Qualification',pets:'Pets'};
function aboutWords(k,v){if(Array.isArray(v))return v.join(', ');if(k==='religion')return relWord(v);if(k==='height')return v+' cm';return word(k,v)||cap(String(v))}
function readWords(k,v){if(k==='interests')return v.map(function(t){return t.word||t}).join(', ');if(k==='care')return v.map(function(x){return CAREW[x]||x}).join(', ');
  if(k==='pets')return v==='none'?'No pets':'Has a pet';if(k==='work')return v.status==='studying'?'Student':cap(v.kind||'Working');if(k==='qualification')return word('qualification',v)||v;if(Array.isArray(v))return v.map(cap).join(', ');if(typeof v==='string')return k==='mbti'||k==='character'?v:cap(v);return 'Private'}
// How strong an interest is (lib/pairschema.js strengthOf, 16 Dec 2026, asked by Jared): strong ones lead, with a star
// and an accent; the rest are general (17 Dec 2026: two kinds). Worked out from the read's counts, as the server does, or
// the mark the server kept.
function intStrength(i){if(i.strength)return i.strength==='strong'?'strong':'';var n=i.posts,y=i.years||0,o=i.others||0,T=L.strong;if(typeof n!=='number')return '';
  return n>=T.many||n>=T.posts&&y>=T.years||o>=T.others?'strong':''}
function intCls(i){return intStrength(i)==='strong'?'ist':''}
function sortInts(l){var r=function(i){return intStrength(i)==='strong'?0:1};return l.map(function(i,n){return [i,n]}).sort(function(a,b){return r(a[0])-r(b[0])||a[1]-b[1]}).map(function(x){return x[0]})}
// Interests look like what they are (19 Dec 2026, asked by Jared: "capitalised first letter… more engaging"): an emoji
// each and a colour for its group.
var IEMO={tennis:'🎾',golf:'⛳',running:'🏃',gym:'🏋️',yoga:'🧘',pilates:'🤸',cycling:'🚴',swimming:'🏊',football:'⚽',basketball:'🏀',badminton:'🏸',padel:'🎾',pickleball:'🏓',climbing:'🧗','martial arts':'🥋',dance:'💃',
 hiking:'🥾',camping:'🏕️',diving:'🤿',surfing:'🏄',skiing:'⛷️',sailing:'⛵',nature:'🌿',gardening:'🌱',travel:'✈️','road trips':'🚗','theme parks':'🎢',
 food:'🍜',cooking:'🍳',baking:'🧁','street food':'🥟','fine dining':'🍽️',coffee:'☕',tea:'🍵',wine:'🍷',cocktails:'🍸','craft beer':'🍺',
 musicals:'🎭',theatre:'🎭','live music':'🎸',film:'🎬','tv series':'📺',books:'📚',art:'🎨',museums:'🏛️',history:'📜',photography:'📷',comedy:'😂',writing:'✍️',anime:'🌸',fashion:'👗',design:'📐',architecture:'🏙️',
 'playing music':'🎹',singing:'🎤',djing:'🎧',gaming:'🎮','board games':'🎲',puzzles:'🧩',chess:'♟️',technology:'💻',ai:'🤖',space:'🚀',science:'🔬',cars:'🏎️',startups:'🚀',investing:'📈','current affairs':'📰',philosophy:'💭',psychology:'🧠',languages:'🗣️',
 animals:'🐾',dogs:'🐶',cats:'🐱',volunteering:'🤝',environment:'🌍',community:'🏘️',wellness:'🌸',meditation:'🕯️',festivals:'🎪',music:'🎵'};
var IGRP={};Object.keys(L.groups).forEach(function(g,n){L.groups[g].forEach(function(x){IGRP[x.toLowerCase()]=n})});
function iword(i){var w=String(i.word||'');return w.charAt(0).toUpperCase()+w.slice(1)}
function iemo(i){var k=String(i.item||i.word||'').toLowerCase();return IEMO[k]||IEMO[String(i.word||'').toLowerCase()]||'✦'}
function igrp(i){var k=String(i.item||i.word||'').toLowerCase();return IGRP[k]!=null?IGRP[k]:99}
// Each interest under its category (20 Dec 2026, asked by Jared: "too colourful and random… are they classified by
// category"): one calm style for all, a small label per category, in the catalogue's order.
var GKEYS=Object.keys(L.groups),GNAME={sport:'Sport',outdoors:'Outdoors',travel:'Travel','food and drink':'Food & drink',culture:'Arts & culture','making music':'Music',games:'Games',ideas:'Ideas & tech',causes:'Causes',wellbeing:'Wellbeing'};
function intHtml(i){var k=intCls(i);return '<span'+(k?' class="'+k+'"':'')+'>'+iemo(i)+' '+esc(iword(i))+(k?' ★':'')+'</span>'}
var INTKEY='<p class="note intkey">★ A strong interest: often in their own posts, or much of what they save, like and follow</p>';
var INTENTW={serious:'Something serious',open:'Not sure yet',casual:'Something casual'};
// A profile is one card (16 Dec 2026, asked by Jared): the photos as one carousel with name, age, city and what they're
// looking for over them; then their character and why (17 Dec 2026, in place of the one-liner and the paragraph), the basics,
// what you share, interests, motivations and priorities, love languages and personality.
function profileCard(o){var h='<div class="card pc'+(o.cls?' '+o.cls:'')+'">',n=o.photos.length;
  // Their own card while Muse's photos are on their way (pair release 58): a placeholder in place of the photos.
  if((o.edit||o.self)&&n<L.photosMin&&museWaiting()){h+='<div class="hero phw"><div class="phold"><span class="spin"></span><b>Muse is picking your photos</b><small>Matches start once they\\'re in.</small></div>'+
    '<div class="nm"><b>'+esc(o.name)+'</b>'+(o.age?', '+esc(o.age):'')+'<span>'+esc(o.sub)+'</span></div></div>';n=-1}
  var nm='<div class="nm"><b>'+esc(o.name)+'</b>'+(o.age?', '+esc(o.age):'')+(o.badge||'')+(o.edit?'<button type="button" class="hed nmed" data-a="'+o.edit.you+'">✎</button>':'')+'<span>'+esc(o.sub)+'</span></div>';
  h+=n<0?'':n?'<div class="hero"><div class="car">'+o.photos.map(function(u){return '<img loading="lazy" src="'+u+'" alt="">'}).join('')+'</div>'+
    (n>1?'<div class="dots">'+o.photos.map(function(_,i){return '<i'+(i?'':' class="on"')+'></i>'}).join('')+'</div>':'')+nm+(o.edit?'<button type="button" class="hed" data-a="'+o.edit.photos+'">✎ Photos</button>':'')+(o.score!=null?'<span class="fitp">'+o.score+'% match</span>':'')+'</div>':
    '<div class="who"><b>'+esc(o.name)+'</b>'+(o.age?', '+esc(o.age):'')+(o.badge||'')+'<span>'+esc(o.sub)+'</span></div>';
  h+=(o.character||'')+(o.pills||'')+(o.both||'')+(o.interests||'')+(o.values||'');
  return h+(o.foot||'')+'</div>'}
// Which photo the carousel shows: its dot, and a tap on either side moves one along (for a mouse).
document.addEventListener('scroll',function(e){var c=e.target;if(!c.classList||!c.classList.contains('car'))return;var i=Math.round(c.scrollLeft/c.clientWidth);
  [].forEach.call(c.parentNode.querySelectorAll('.dots i'),function(d,j){d.className=j===i?'on':''})},true);
document.addEventListener('click',function(e){var c=e.target.closest&&e.target.closest('.car');if(!c||e.target.closest('[data-a]')&&!e.target.closest('.tap'))return;
  if(e.target.closest('.tap'))return;var r=c.getBoundingClientRect(),dir=e.clientX>r.left+r.width/2?1:-1;c.scrollBy({left:dir*c.clientWidth,behavior:'smooth'})});
// The basics in three groups, as the interests are (20 Dec 2026, asked by Jared): background, beliefs and plans, lifestyle.
// A star sign, only for someone who said star signs matter to them (18 Dec 2026, asked by Jared). Never scored.
var SIGNE={Aries:'♈',Taurus:'♉',Gemini:'♊',Cancer:'♋',Leo:'♌',Virgo:'♍',Libra:'♎',Scorpio:'♏',Sagittarius:'♐',Capricorn:'♑',Aquarius:'♒',Pisces:'♓'};
function signOf(b){var m=/^\\d{4}-(\\d\\d)-(\\d\\d)$/.exec(b||'');if(!m)return null;var d=+m[1]*100+ +m[2];
  return [['Capricorn',120],['Aquarius',219],['Pisces',320],['Aries',420],['Taurus',521],['Gemini',621],['Cancer',722],['Leo',823],['Virgo',923],['Libra',1023],['Scorpio',1122],['Sagittarius',1222],['Capricorn',1232]].filter(function(x){return d<x[1]})[0][0]}
var PGN=['Background','Beliefs & plans','Lifestyle'],PGRP={'about.marital':0,qualification:0,work:0,'about.languages':0,'about.height':0,'about.religion':1,'about.politics':1,'about.marriage':1,'about.kids':1,'about.drinking':2,'about.smoking':2,pets:2};
function pillsHtml(list){if(!list.length)return '';var by=[[],[],[]];list.forEach(function(x){by[x[0]].push(x[1])});
  return '<div class="igrs pgrs">'+by.map(function(l,g){return l.length?'<div class="igr"><small>'+PGN[g]+'</small><div class="life">'+l.join('')+'</div></div>':''}).join('')+'</div>'}
// The sections, the same on their own card and a match's.
// Top traits, MBTI and signature patterns in one Personality section (pair release 62, Jared: "integrate top traits and
// MBTI together with the signature patterns to be in one combined section"); a part without enough behind it never
// arrives, so it isn't drawn, and with none the section goes.
function persHtml(parts){parts=parts.filter(Boolean);return parts.length?'<div class="sec prs"><h4>Personality</h4>'+parts.join('')+'</div>':''}
function patsHtml(l){return l&&l.length?'<div class="pp pats"><small>Signature patterns</small>'+l.map(function(x){return '<div><b>'+esc(x.name)+'</b><p>'+esc(x.line)+'</p></div>'}).join('')+'</div>':''}
function charHtml(ch){return ch?'<div class="sec chr"><img src="/quiz/character/'+encodeURIComponent(ch.name)+'.png" alt="" onerror="this.remove()"><div><small>Character</small><b>'+esc(ch.name)+'</b><p>'+esc(ch.why)+'</p></div></div>':''}
function intsHtml(list){if(!list||!list.length)return '';var top=list.filter(function(i){return i.detail}).slice(0,L.interestDetails),rest=list.filter(function(i){return top.indexOf(i)<0}),by={},order=[];
  sortInts(rest).forEach(function(i){var g=igrp(i);if(!by[g]){by[g]=[];order.push(g)}by[g].push(i)});order.sort(function(a,b){return a-b});
  return '<div class="sec"><h4>Interests</h4>'+(top.length?'<div class="itop">'+top.map(function(i){return '<div><span class="ie">'+iemo(i)+'</span><div><b>'+esc(i.heading||iword(i))+(intCls(i)?' <em>★ strong</em>':'')+'</b><p>'+esc(i.detail)+'</p></div></div>'}).join('')+'</div>':'')+
    (order.length?'<div class="igrs">'+order.map(function(g){return '<div class="igr"><small>'+esc(GNAME[GKEYS[g]]||'More')+'</small><div class="ints">'+by[g].map(intHtml).join('')+'</div></div>'}).join('')+'</div>':'')+(list.some(intCls)?INTKEY:'')+'</div>'}
// Motivations and priorities (17 Dec 2026, asked by Jared; named so and in the report's words on 18 Dec 2026): their
// top 3 motivations, and the lowest, each with a line on why.
// Shown as the top 3 of the 10 and the 10th (19 Dec 2026, asked by Jared: "show that the 3 are the top 3 out of the 10…
// the bottom most is clearly the bottom… give some context").
function lifeHtml(top,lows){if(!top||!top.length)return '';lows=(lows||[]).filter(Boolean);var dots='';for(var i=1;i<=10;i++)dots+='<i class="'+(i<=top.length?'hi':i>10-lows.length?'lo':'')+'"></i>';
  var rk=function(n,cls){return '<span class="rk'+(cls?' '+cls:'')+'"><b>'+n+'</b><small>of 10</small></span>'};
  return '<div class="sec mot"><h4>Motivations and priorities</h4><p class="mctx">Ranked from the 10 basic motivations in Schwartz\\'s theory of human values.</p>'+
  '<div class="mscale">'+dots+'</div>'+
  top.map(function(x,i){return '<div class="mrank">'+rk(i+1)+'<div><b>'+esc(x[0])+(x[2]?' <i class="mmean">'+esc(x[2])+'</i>':'')+'</b><p>'+esc(x[1])+'</p></div></div>'}).join('')+
  (lows.length?'<div class="mlow"><small>Matters least</small><div>'+lows.map(function(x,i){x=typeof x==='string'?[x,'']:x;return '<span><em>'+(11-lows.length+i)+'</em><b>'+esc(x[0])+(x[1]?'<i class="mmean">'+esc(x[1])+'</i>':'')+'</b></span>'}).join('')+'</div></div>':'')+'</div>'}
var TW={kindness:'Kind',honesty:'Honest',humour:'Funny',loyalty:'Loyal',ambition:'Ambitious',intelligence:'Intelligent',creative:'Creative',curious:'Curious',positive:'Positive',adventurous:'Adventurous',stability:'Steady',reflective:'Thoughtful'},tw=function(x){return TW[x]||cap(x)};
function traitsHtml(ws){return ws&&ws.length?'<div class="pp"><small>Top traits</small><div class="trs">'+ws.map(function(w){return '<span>'+esc(w)+'</span>'}).join('')+'</div></div>':''}
function loveHtml(lv){if(!lv||!(lv.giving||[]).length)return '';var side=function(label,list){return list.length?'<div class="love"><small>'+label+'</small>'+list.map(function(x,i){return '<div><b>'+esc(CAREW[x.language]||x.language)+(i===0&&list.length>1?' <em>primary</em>':'')+'</b>'+(x.line?'<p>'+esc(x.line)+'</p>':'')+'</div>'}).join('')+'</div>':''};
  return '<div class="sec"><h4>Love languages</h4>'+side('Shows care through',lv.giving)+'</div>'}
// Personality on a card: the four letters and how strong each is, nothing more (20 Dec 2026, asked by Jared: "just show
// the letters and the weighting, no need to explain").
function mbtiHtml(letters,type){if(!letters||!letters.length)return '';var lv={slight:1,moderate:2,clear:3};
  return '<div class="pp"><small>MBTI</small><div class="mbg">'+letters.map(function(x){var n=lv[x.strength]||1;
    return '<div><b>'+esc(x.letter)+'</b><span class="mbm">'+[1,2,3].map(function(j){return '<i'+(j<=n?' class="on"':'')+'></i>'}).join('')+'</span><small>'+esc(x.strength)+'</small></div>'}).join('')+'</div></div>'}
function matchCard(c,m,inChat){var s=c.shown||{},a=c.about||{},ML=L.motivationLines,h='';
  var src=function(i){return c.self?'/pair/web/photo/'+i+'?v='+(S.phv||0):'/pair/web/mphoto/'+c.id+'/'+i};
  var pills=[];var P_=function(t,g){pills.push([g||0,'<span class="pill">'+esc(t)+'</span>'])};
  // The basics first (19 Dec 2026, asked by Jared): status, education, work, languages, religion, height; then plans and habits.
  if(a.marital)P_('💬 '+word('marital',a.marital));
  if(s.qualification)P_('🎓 '+word('qualification',s.qualification));
  if(s.work)P_('💼 '+(s.workWords||(s.work.status==='studying'?'Student':cap(s.work.kind||'Working'))));
  if(a.languages)P_('🗣️ '+a.languages.join(', '));
  if(a.religion)P_('🕊️ '+relWord(a.religion),1);
  if(a.politics&&a.politics!=='private')P_('🗳️ '+word('politics',a.politics),1);
  if(a.height)P_('📏 '+a.height+' cm');
  if(a.marriage)P_('💍 '+(MARW[a.marriage]||''),1);
  if(a.kids)P_('🧸 '+(a.hasKids?'Has kids · ':'')+(KIDW[a.kids]||''),1);
  if(a.drinking)P_('🍷 '+{never:"Doesn't drink",sometimes:'Drinks sometimes',often:'Drinks often'}[a.drinking],2);
  if(a.smoking)P_((a.smoking==='no'?'🚭 ':'🚬 ')+{no:"Non-smoker",sometimes:'Smokes sometimes',yes:'Smokes'}[a.smoking],2);
  if(s.pets)P_('🐾 '+(s.pets==='none'?'No pets':'Has a pet'),2);
  if(c.sign&&SIGNE[c.sign])P_(SIGNE[c.sign]+' '+c.sign,1);
  if(s.mbti&&!s.mbtiLetters)P_('🧭 '+s.mbti);
  var loveB=(c.togetherStrong||[]).slice(0,3),likeB=(c.together||[]).filter(function(w){return loveB.indexOf(w)<0}).slice(0,4-loveB.length),both='';
  if((c.lifeBoth||[]).length){var lb=c.lifeBoth.map(mlab);both+='<p class="both">🌿 You both rank <b>'+esc(lb.length>1?lb.slice(0,-1).join(', ')+' and '+lb[lb.length-1]:lb[0])+'</b> in your top 3</p>'}
  if(loveB.length||likeB.length)both+='<p class="both">✨ '+(loveB.length?'You both love <b>'+esc(loveB.join(', '))+'</b>'+(likeB.length?', and like '+esc(likeB.join(', ')):''):'You both like '+esc(likeB.join(', ')))+'</p>';
  var photos=[];for(var i=0;i<(c.photos||0);i++)photos.push(src(i));
  var mls=s.motivationLines||{},line=function(x,hi){return mls[x]||(ML[x]||{})[hi?'high':'low']||''};
  h=profileCard({cls:'mc',self:c.self,photos:photos,name:c.name,age:c.age,sub:c.city+(c.intent?' · '+(INTENTW[c.intent]||''):''),score:c.score,
    badge:c.sample&&!c.photos?' <em class="badge">Sample</em>':'',character:charHtml(s.character)+(c.why?'<div class="sec mwy"><h4>Why you two</h4><p>'+esc(c.why)+'</p></div>':''),pills:pillsHtml(pills),both:both,
    interests:intsHtml(s.interests),
    values:lifeHtml(s.motivations&&s.motivations.map(function(x){return [mlab(x),line(x,true),mmean(x)]}),(s.motivationsLow||(s.motivationLow?[s.motivationLow]:[])).map(function(x){return [mlab(x),mmean(x)]}))+
      loveHtml(s.loveLanguages||(s.care&&{giving:s.care.map(function(l){return {language:l}})}))+persHtml([traitsHtml((s.traits||[]).map(tw)),mbtiHtml(s.mbtiLetters,s.mbti),patsHtml(s.patterns)])}).slice(0,-6);
  if(c.self||inChat)return h+'</div>';
  if(c.motw){h+='<div class="motw in">'+helloHtml(c)+'</div>'+safety(c,function(){S.open=null;reloadMatches()});return h+'</div>'}
  if(c.mutual)h+='<div class="mutual"><button type="button" class="btn wide" data-a="'+act(function(){S.open=null;S.chat=c.id;done()})+'">Chat with '+esc(c.name)+'</button></div>';
  else if(c.picked)h+='<div class="mutual soft">Your pick this week. When '+esc(c.name)+' picks you too, you can chat.</div>';
  else h+='<div class="acts"><button type="button" class="btn" '+(m.picksLeft?'':'disabled ')+'data-a="'+act(function(){ask('Pick '+c.name+'?','One pick a week. If it isn\\'t mutual, the rest of your week comes back.','Pick',function(){api('/pair/web/pick',{id:c.id}).then(function(r){if(r.error){toast(r.error);return}S.open=null;if(r.mutual){S.chat=c.id;toast('It\\'s mutual! Say hello.')}reloadMatches()})})})+'">Pick '+esc(c.name)+'</button>'+
    '<button type="button" class="btn ghost" data-a="'+act(function(){api('/pair/web/pass',{id:c.id}).then(function(){S.open=null;reloadMatches()})})+'">Not for me</button></div>';
  h+=safety(c,function(){S.open=null;reloadMatches()});
  return h+'</div>'}
// For testers only (PSYCHE_PAIR_TESTERS): sample profiles made around them, and what matching made of each.
var WHY={seeking:'not who one of you wants to meet',age:'outside one of your age ranges',city:'a different city',distance:'further than one of you will go',intent:'casual meets serious',
  family:'marriage or kids plans clash',religion:'religion must match',drinking:'drinking must match',smoking:'smoking must match',pets:'pets',height:'height'};
function testerHtml(t){var h='<details class="tester" open><summary>Testing: sample profiles</summary><p class="note">Made around your profile, seen only by you, never by anyone else. Most pass the rules at different strengths; one for each rule is built to fail it. Some pick you back.</p>'+
  '<p><button type="button" class="btn small" data-a="'+act(function(){api('/pair/web/samples',{action:'make'}).then(function(r){if(r.error){toast(r.error);return}toast(r.made+' samples made');reloadMatches()})})+'">'+(t.count?'Make them again':'Make sample profiles')+'</button> '+
  (t.count?'<button type="button" class="btn small" data-a="'+act(function(){api('/pair/web/rundrop',{}).then(function(r){if(r.error){toast(r.error);return}toast('This week\\'s drop made again: '+r.drop+' matches');reloadMatches()})})+'">Run my drop again</button> '+
  '<button type="button" class="btn small ghost" data-a="'+act(function(){api('/pair/web/samples',{action:'clear'}).then(reloadMatches)})+'">Remove samples</button>':'')+'</p>';
  if(t.count)h+='<table class="how"><tr><th>Sample</th><th>Built to</th><th>What matching did</th></tr>'+t.samples.map(function(x){
    var did=x.ruledOut?'Ruled out: '+(WHY[x.ruledOut]||x.ruledOut):x.score==null?'Not scored: '+(x.enough||'too little to compare'):
      (x.below&&x.below.length?'Below the floor ('+x.below.join(', ')+'): ':'')+x.score+' = fit '+x.fit+' + shared '+x.spark+' + wanted '+x.wanted+' + alike '+(x.alike||0)+(x.inDrop?' · in your drop':'');
    return '<tr><td>'+esc(x.name)+(x.likesBack?' ↩︎':'')+'</td><td>'+esc(x.fails?'fail '+x.fails:x.plan)+'</td><td>'+esc(did)+'</td></tr>'}).join('')+'</table><p class="note">↩︎ picks you back. Fit compares motivations, work, education, care and personality; shared is interests in common; wanted is what each of you wants in a partner, met by the other\\'s traits.</p>';
  return h+faceTestHtml()+'</details>'}
// Psyche Pair's questions, a few a week: asked of everyone the same way, never saying why (lib/pairquestions.js).
// A popout over Your Match, one question at a time (pair release 50, Jared: "can we show it as a popout instead within
// the Match tab? Can still have a skip button or x button"; one per popout): Yes, Maybe or No, Skip for that question,
// and ✕ to put the rest off; a line on the page brings them back.
function putOff(){try{return JSON.parse(localStorage.getItem('pp-qlater')||'[]')}catch(e){return []}}
function setOff(l){try{localStorage.setItem('pp-qlater',JSON.stringify(l.slice(-50)))}catch(e){}}
function waiting(){var off=putOff();return ((S.me&&S.me.questions)||[]).filter(function(x){return off.indexOf(x.key)<0})}
function askHtml(){var l=(S.me&&S.me.questions)||[];if(!l.length||document.querySelector('.qpop'))return '';
  return '<button type="button" class="qline" data-a="'+act(function(){setOff(putOff().filter(function(k){return !l.some(function(x){return x.key===k})}));askPop()})+'"><b>'+
    (l.length===1?'A quick question':l.length+' quick questions')+'</b><small>They help find your match</small><span>Answer</span></button>'}
function askPop(){var l=waiting();if(!l.length||document.querySelector('.qpop'))return;
  var d=document.createElement('div'),n=l.length,i=0;d.className='askw qpop';
  function key(e){if(e.key==='Escape')later()}
  function close(){d.remove();document.removeEventListener('keydown',key)}
  function later(){setOff(putOff().concat(l.slice(i).map(function(x){return x.key})));close();redraw()}
  function show(){var x=l[i];
    d.innerHTML='<div class="scrim"></div><div class="askc qc" role="dialog" aria-modal="true" aria-label="A quick question">'+
      '<button type="button" class="cancel qx" aria-label="Not now">✕</button>'+
      '<p class="qn">'+(n>1?'Quick question '+(i+1)+' of '+n:'A quick question')+'</p><h3>'+esc(x.text)+'</h3>'+
      '<div class="qa">'+[['yes','Yes'],['maybe','Maybe'],['no','No']].map(function(o){return '<button type="button" class="btn ghost" data-v="'+o[0]+'">'+o[1]+'</button>'}).join('')+'</div>'+
      '<button type="button" class="link qs" data-v="skip">Skip</button><p class="qp">It helps us find people who fit you. No one sees your answers.</p></div>';
    d.querySelector('.scrim').onclick=later;d.querySelector('.qx').onclick=later;
    [].forEach.call(d.querySelectorAll('[data-v]'),function(b){b.onclick=function(){
      [].forEach.call(d.querySelectorAll('[data-v]'),function(y){y.disabled=true});b.classList.add('on');
      api('/pair/web/answer',{key:x.key,value:b.getAttribute('data-v')}).then(function(r){
        if(r.error){close();redraw();toast(r.error);return}S.me.questions=r.questions||[];if(r.answered)S.me.answered=r.answered;i++;
        if(i<n)show();else{close();redraw()}})}})}
  document.body.appendChild(d);document.addEventListener('keydown',key);show()}
redraw=(function(orig){return function(){if(S.step===-3||S.chat&&$('cmt'))return;if(S.step===-2)return myProfile();if(S.step<0){var y=window.scrollY;done();window.scrollTo(0,y)}else orig()}})(redraw);

// ---------- sign in ----------
// The front page sells it (19 Dec 2026, asked by Jared: "front login page is ugly, sell users why they should use it"):
// what it is, why it's different, how it works and what stays private, with sign-in at the top (the bottom box went in pair release 57: it repeated the top).
function frontHtml(top){
  // One match a week, the front page's whole story (pair release 44, Jared: "Your AI matchmaker. No input or swiping
  // required … say goodbye to dating fatigue … meet your match of the week").
  return head()+'<section class="hero2"><p class="kick">Your AI matchmaker</p><h1>Say goodbye to dating fatigue</h1>'+
  '<p class="lede">No profile to write and no swiping. Muse writes your profile from your Instagram, and every Sunday we introduce you to one person who truly fits: your match of the week.</p>'+
  top+'<p class="fine">Free · a few taps from you · you approve every word</p></section>'+
  '<section class="why"><div class="wide"><span>✨</span><b>Your profile, written for you</b><p>No bio to write and no photos to dig out. Muse reads your Instagram, writes your profile and picks your best photos. You check it over.</p></div>'+
  '<div><span>💌</span><b>One match a week</b><p>Not a list to swipe through. One person who fits, introduced to you both at once, with why the two of you.</p></div>'+
  '<div><span>🧭</span><b>Matched on who you are</b><p>Motivations, personality, interests and how you show care, read from what you actually do. Not just a few photos and a bio.</p></div>'+
  '<div><span>👋</span><b>Just say hi</b><p>Start with one line, or one of ours. Their reply opens the chat. No number or handle needed until you\\'re ready.</p></div>'+
  '<div><span>🔒</span><b>Private by design</b><p>Never your messages. What Muse sends is locked with a key only your browser holds.</p></div></section>'+
  '<h2 class="ctr">How it works</h2><ol class="how3"><li><i>1</i><div><b>Muse writes your profile</b><p>Paste one line into Muse. In about 10 minutes it writes your profile (your character, interests and what drives you) and picks your photos.</p></div></li>'+
  '<li><i>2</i><div><b>You say who you want</b><p>A few quick taps for the basics and your preferences.</p></div></li>'+
  '<li><i>3</i><div><b>Meet your match of the week</b><p>Every Sunday evening, one person who fits. Say hi, and their reply opens the chat.</p></div></li></ol>'+
  ''}
function signin(){acts={};
  var form=function(n){return '<form class="cta" id="ef'+n+'"><input id="em'+n+'" type="email" autocomplete="email" placeholder="Your email" required><button class="btn wide">Get started</button></form>'};
  var soc=(S.me.social||[]).map(function(n){return '<a class="btn wide ghost" href="/pair/web/social/'+n+'">Continue with '+cap(n)+'</a>'}).join('')+((S.me.social||[]).length?'<p class="or">or</p>':'');
  $('app').innerHTML=frontHtml(soc+form(1)+'<p id="err" class="err"></p>');
  [1].forEach(function(n){$('ef'+n).onsubmit=function(e){e.preventDefault();var em=$('em'+n).value;api('/pair/web/signin',{email:em}).then(function(r){if(r.error){$('err').textContent=r.error;window.scrollTo(0,0);return}code(r.id,em)})}});
}
function code(id,email){
  $('app').innerHTML=head()+'<h1>Check your email</h1><p>We sent a 6-digit code to <b>'+esc(email)+'</b>.</p><form id="cf"><input id="cd" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" placeholder="123456" required><button class="btn wide">Sign in</button></form><p id="err" class="err"></p>';
  $('cd').focus();
  $('cf').onsubmit=function(e){e.preventDefault();api('/pair/web/verify',{id:id,code:$('cd').value}).then(function(r){if(r.error){$('err').textContent=r.error;return}main()})};
}

function main(){api('/pair/web/me').then(function(m){S.me=m;if(!m.in)return signin();
  S.about=m.about||{};S.langTop=m.langTop||[];S.prefs=m.prefs||{};S.age=m.age;S.photos=m.photos||0;S.photoMarks=m.photoMarks||[];S.photosChecked=!!m.photosChecked;S.faceIn=!!m.faceIn;keptPicks();
  if(!S.faceIn&&S.photoMarks.length&&S.prefs.usePhotos!==false)setTimeout(faceSync,4000);
  // Muse is listened for in the background on every screen; after Share they land on their matches, before it where they
  // left off.
  if(m.shared){startMuse().then(function(){if(S.step===-1&&museChip())redraw()});return done()}
  startMuse().then(function(){go(firstUndone())});
})}
// Leaving deletes the locked read too (an hour unused does the same).
// The locked read stays on this browser for a day at most, until they share it (17 Dec 2026: Muse works in the background).
main();
})();`;

// The browser tab's icon: Psyche Pair's mark in pine with its heart, on psycheai.io/pair as well (18 Dec 2026, asked by Jared).
const ICON = 'data:image/svg+xml,' + encodeURIComponent(require('./pairlogo').mark.replace(/currentColor/g, '#1e4d3a'));
const page = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Psyche Pair</title><link rel="icon" type="image/svg+xml" href="${ICON}"><meta name="theme-color" content="#1e4d3a">
<style>
:root{--pine:#1e4d3a;--pine2:#2f7a5f;--sage:#e3dacb;--cream:#faf4ec;--heart:#ffb79e;--blush:#ffe9e0;--ink:#1d2b24;--soft:#5f7067;--line:#ece3d6;--plum:#173d2e;--coral:#ff7a59;--berry:#c2416a;--warm:linear-gradient(135deg,#c2416a,#ff7a59);--serif:'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}button,a,label,[data-a]{touch-action:manipulation}button:active:not(:disabled){opacity:.85}body{margin:0;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:var(--cream);color:var(--ink);-webkit-font-smoothing:antialiased}
main{max-width:520px;margin:0 auto;padding:0 18px 110px}h1{font-size:27px;line-height:1.2;letter-spacing:-.01em;margin:14px 0 8px;color:var(--pine)}h2{font-size:19px;margin:28px 0 4px;color:var(--pine)}h3{font-size:16px;margin:0}h3.sub{margin-top:18px}
.lede{font-size:17px;color:var(--soft)}.welcome{padding:26px 0 6px}.welcome h1{font-size:31px}.three{padding-left:18px}.three li{margin:6px 0}.steps{color:var(--soft);font-size:13px;margin:6px 0 0}.note,small{color:var(--soft);font-size:13px;display:block}
.brand{color:var(--soft);font-size:13px;margin:0 0 8px}.heart{display:inline-block;width:12px;height:12px;background:var(--heart);border-radius:50%;margin-right:6px;vertical-align:-1px}
.hd{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 -18px;padding:10px 18px;background:rgba(246,241,231,.94);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.logo{display:block;color:var(--pine);line-height:0}.logo svg{height:34px;width:auto}
.back{border:0;background:none;color:var(--pine);font-size:15px;font-weight:600;padding:10px 0 0;cursor:pointer}
.stepper{display:flex;list-style:none;margin:14px 0 4px;padding:0;gap:4px}.stepper li{flex:1;min-width:0;text-align:center;font-size:11.5px;color:var(--soft);position:relative}
.stepper li:before{content:'';position:absolute;top:14px;left:-50%;width:100%;height:2px;background:var(--sage);z-index:0}.stepper li:first-child:before{display:none}.stepper li.done:before,.stepper li.now:before{background:var(--pine)}
.stepper button,.stepper span{display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;position:relative;z-index:1}.stepper span{cursor:default}
.stepper i{font-style:normal;width:28px;height:28px;border-radius:50%;background:#fff;border:2px solid var(--sage);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px}
.stepper li.done i{background:var(--pine);border-color:var(--pine);color:#fff}.stepper li.now i{background:var(--heart);border-color:var(--heart);color:var(--pine)}.stepper li.now{color:var(--pine);font-weight:700}
.tabs{position:fixed;left:0;right:0;bottom:0;z-index:6;display:flex;justify-content:center;background:#fff;border-top:1px solid var(--line);padding:6px 0 calc(6px + env(safe-area-inset-bottom))}
.tabs button{flex:1;max-width:170px;border:0;background:none;color:var(--soft);font:600 12px system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px 0;cursor:pointer}.tabs i{font-style:normal;font-size:21px;line-height:1.1}.tabs .on{color:var(--pine)}.tabs .on i{color:var(--heart)}
.tl{list-style:none;margin:18px 0;padding:14px 16px;background:#fff;border-radius:18px;box-shadow:0 4px 18px rgba(30,77,58,.07)}.tl li{display:flex;gap:12px;padding:7px 0;color:var(--soft);position:relative}
.tl li:not(:last-child):after{content:'';position:absolute;left:13px;top:36px;bottom:-6px;width:2px;background:var(--sage)}.tl li.done:not(:last-child):after{background:var(--pine)}
.tl i{flex:0 0 28px;height:28px;border-radius:50%;border:2px solid var(--sage);background:#fff;font-style:normal;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center}
.tl li.done i{background:var(--pine);border-color:var(--pine);color:#fff}.tl li.now i{background:var(--heart);border-color:var(--heart);color:var(--pine)}.tl li.now{color:var(--ink)}.tl b{display:block;font-size:15px;padding-top:3px}.tl small{margin-top:2px}
.tapl{cursor:pointer}.newread{display:block;cursor:pointer;background:var(--blush);border:1.5px solid var(--heart);border-radius:16px;padding:12px 16px;margin:10px 0}.newread b{display:block;color:var(--pine)}
.foot{bottom:58px!important}.toast{bottom:84px!important;z-index:7}main{padding-bottom:140px!important}.edits{display:flex;gap:8px;margin:8px 0}.edits .btn{flex:1}.link.danger{color:#9b3d2e}
.muse{font:600 12px system-ui,sans-serif;color:var(--pine);background:#fff;border:1.5px solid var(--sage);border-radius:999px;padding:5px 11px;max-width:52%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}.muse.s1,.muse.s2{border-color:var(--heart);background:var(--blush)}.muse.s3,.muse.s4{background:var(--pine);color:#fff;border-color:var(--pine)}.muse.s-1{color:#9b3d2e;border-color:#9b3d2e}
.btn{display:inline-block;background:linear-gradient(135deg,var(--pine),var(--pine2));color:#fff;border:0;border-radius:999px;padding:14px 22px;font-size:16px;font-weight:700;text-decoration:none;cursor:pointer;text-align:center;box-shadow:0 6px 16px rgba(30,77,58,.22)}
.btn.wide{display:block;width:100%;margin:10px 0}.btn.ghost{background:#fff;color:var(--pine);border:1.5px solid var(--pine);box-shadow:none}.btn.small{padding:7px 14px;font-size:14px}.btn.danger{color:#9b3d2e;border-color:#9b3d2e}.btn:disabled{opacity:.4;box-shadow:none}
.foot{position:sticky;bottom:0;z-index:4;background:linear-gradient(rgba(246,241,231,0),var(--cream) 28%);padding:20px 0 calc(8px + env(safe-area-inset-bottom));margin-top:10px}.hint{text-align:center}
.or{text-align:center;color:var(--soft)}.err{color:#9b3d2e}.st{color:var(--soft)}
input,select,textarea{font:inherit;width:100%;padding:11px 12px;border:1.5px solid var(--sage);border-radius:10px;background:#fff;color:var(--ink);margin:4px 0}
.pair{display:flex;gap:8px;align-items:center}.pair input{width:90px}.cityrow{display:flex;gap:8px;align-items:center}.cityrow input{flex:1;min-width:0}.cityrow .btn{white-space:nowrap;margin:0}
code{display:block;white-space:pre-wrap;word-break:break-all;background:#fff;border:1.5px solid var(--sage);border-radius:10px;padding:12px;font-size:13px;margin:8px 0}
.q{margin:18px 0}.q label{font-weight:600;display:block;margin-bottom:2px}details{margin:18px 0;border-top:1px solid var(--sage);padding-top:10px}summary{cursor:pointer;font-weight:600}
.seg{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0}.seg button{border:1.5px solid var(--sage);background:#fff;color:var(--ink);border-radius:999px;padding:9px 14px;font-size:15px;cursor:pointer}
.seg button.on{background:var(--pine);border-color:var(--pine);color:var(--cream)}
.panel{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:4px 14px 2px;margin:22px 0}.panel h2{font-size:18px;margin:12px 0 2px}.panel>.note{margin:0}
.defaults{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:12px 14px;margin:20px 0}.defaults p{margin:0 0 6px}
.mrow{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px;padding:6px 0;border-bottom:1px dashed var(--sage)}.mrow .seg button{padding:6px 11px;font-size:14px}
.legend{font-size:13px;background:#fff;border:1.5px solid var(--sage);border-radius:10px;padding:8px 12px;margin:6px 0}
.f{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:12px 14px;margin:10px 0}.f.off{opacity:.55}.ft{display:flex;justify-content:space-between;align-items:center;gap:8px}
select.vis{width:auto;margin:0;padding:5px 10px;border-radius:999px;font-size:13px;background:var(--cream)}.always{font-size:13px;color:var(--soft)}
.fv{margin:6px 0 2px;font-size:16px}.fv ol,.fv ul{margin:0;padding-left:20px}.priv{color:var(--soft)}
.mynav{margin:6px 0}.link{border:0;background:none;color:var(--pine);text-decoration:underline;padding:4px 0 0;font-size:14px;cursor:pointer}
.ed{margin-top:8px;border-top:1px dashed var(--sage);padding-top:8px}.chip{display:inline-block;background:var(--cream);border-radius:999px;padding:3px 4px 3px 11px;margin:3px;font-size:14px}
.chip button,.mini{border:0;background:var(--sage);color:var(--ink);border-radius:999px;padding:3px 10px;margin-left:4px;cursor:pointer;font-size:13px}.chipb{border:1px solid var(--sage);background:var(--cream);border-radius:999px;padding:5px 11px;margin:3px;font-size:14px;cursor:pointer}
.add{display:flex;gap:6px;align-items:center;margin-top:6px}.add input,.add select{margin:0}.fact{display:block;margin:6px 0}
.thumbs{display:flex;gap:8px;margin:12px 0}.thumbs img,.thumbs .ph{flex:1;min-width:0;width:0;aspect-ratio:3/4;border-radius:12px;object-fit:cover;background:#fff;border:1.5px dashed var(--sage);display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--soft)}
.pick{position:relative}.wait{background:#fff;border:1.5px dashed var(--sage);border-radius:14px;padding:14px;color:var(--soft)}
.spin{display:inline-block;width:14px;height:14px;border:2px solid var(--sage);border-top-color:var(--pine);border-radius:50%;animation:s 1s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes s{to{transform:rotate(360deg)}}
.card{background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 12px 34px rgba(30,77,58,.13);margin:14px 0}
.pc .hero{position:relative}.car{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:pointer}.car::-webkit-scrollbar{display:none}.car img{flex:0 0 100%;width:100%;display:block;aspect-ratio:4/5;object-fit:cover;scroll-snap-align:start;scroll-snap-stop:always}
.dots{position:absolute;top:10px;left:12px;right:12px;display:flex;gap:4px;pointer-events:none}.dots i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.45)}.dots i.on{background:#fff}
.pc .nm{pointer-events:none}.bio{margin:0;font-size:16px;line-height:1.6}.ptile .lead{position:absolute;top:4px;left:6px;background:var(--heart);color:var(--pine);font-size:11px;font-weight:700;border-radius:8px;padding:1px 7px}.pc .nm{position:absolute;left:0;right:0;bottom:0;padding:60px 18px 16px;color:#fff;font-size:28px;background:linear-gradient(transparent,rgba(0,0,0,.65))}
.pc .nm span{display:block;font-size:15px;opacity:.92}.pc .hero .fitp{position:absolute;top:22px;right:14px;font-size:14px;padding:4px 11px;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.pc .pimg{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;margin:6px 0}.pc .headline{margin:14px 18px 4px}.pc .life{padding:8px 16px 4px}.pc .both{margin:6px 18px;padding:10px 14px;background:var(--cream);border-radius:14px}
.pc .sec{padding:6px 18px 12px}.pc .sec h4{margin:10px 0 8px}.pc .intkey{padding:0}.vgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.vgrid div{background:var(--cream);border-radius:14px;padding:10px}
.vgrid b{display:block;font-size:15px}.vgrid small{display:block;font-size:12px;line-height:1.3;margin-top:3px}.pc .low{font-size:13px;color:var(--soft);margin:8px 0 0}.pc .carel{margin:8px 0 0;padding:0}.pc .life{gap:6px}.pc .ints{padding:0;margin:0}.pc .pill{padding:5px 11px;font-size:13.5px}
.pc .acts,.pc .mutual,.pc .st,.pc .safety{margin-left:18px;margin-right:18px}
.soon i{display:block;height:10px;border-radius:5px;background:var(--sage);margin:9px 0;width:88%;animation:soon 1.6s ease-in-out infinite}.soon i+i{width:60%}@keyframes soon{50%{opacity:.45}}.wait .btn.small{margin:8px 6px 0 0}
.phw{min-height:300px;background:linear-gradient(135deg,var(--cream),var(--sage))}.phold{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:var(--pine);text-align:center;padding:0 20px 60px}.phold small{color:var(--soft)}
.ptile.up img{opacity:.55}.ptile.up .spin{position:absolute;top:50%;left:50%;margin:-9px 0 0 -9px}.tickr{display:flex;align-items:center;gap:10px;width:100%;margin:14px 0 6px;padding:6px 0;background:none;border:0;font:inherit;font-size:16px;color:var(--ink);cursor:pointer;text-align:left}.tickr i{flex:0 0 22px;height:22px;border-radius:6px;border:2px solid var(--pine);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;color:#fff}.tickr[aria-checked="true"] i{background:var(--pine)}
.trs{display:flex;flex-wrap:wrap;gap:8px}.trs span{padding:7px 14px;border-radius:999px;background:var(--cream);font-weight:600;color:var(--pine)}
.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.ptile{position:relative;aspect-ratio:4/5;border-radius:14px;overflow:hidden;background:var(--cream);display:flex;flex-direction:column;align-items:center;justify-content:center}
.ptile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ptile small{position:absolute;left:0;right:0;bottom:0;padding:3px 6px;font-size:11px;color:#fff;background:rgba(0,0,0,.45)}
.ptile.add{border:2px dashed var(--sage);cursor:pointer}.ptile.add span{font-size:34px;color:var(--pine)}.ptile.add small{background:none;color:var(--pine);position:static}
.ptile.pick{cursor:pointer}.ptile.pick.no img{opacity:.4}.ptile .padd{position:absolute;top:4px;left:6px;width:26px;height:26px;border-radius:50%;background:var(--pine);color:#fff;text-align:center;line-height:26px;font-size:18px}.ptile small:empty{display:none}
.ptile .px{position:absolute;top:4px;right:4px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:16px;line-height:1;cursor:pointer}
.photos{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}.photos img{flex:0 0 100%;min-width:0;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;scroll-snap-align:start}.nophoto{flex:1;aspect-ratio:4/5;background:var(--sage);display:flex;align-items:center;justify-content:center;color:var(--soft)}
.who{padding:14px 18px 4px;font-size:24px}.who b{font-weight:700}.who span{display:block;font-size:14px;color:var(--soft)}
.tap{cursor:pointer;border-radius:14px;transition:background .15s}.tap:hover{background:rgba(201,214,196,.25)}
.headline{font:italic 21px/1.35 Georgia,serif;margin:6px 18px 10px;padding:4px 0}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:6px 14px}.tile{background:var(--cream);padding:10px 12px}.tile .ic{font-size:20px}.tile small{margin:2px 0 0}.tile b{display:block;font-size:15px;line-height:1.3}
.card h4{margin:0 0 6px;font-size:14px;color:var(--soft);font-weight:600}.card h4 em{font-weight:400;font-style:normal;font-size:12px}.card>.tap{padding:10px 18px;margin:4px 0}
.ints{display:flex;flex-wrap:wrap;gap:6px}.ints span{background:var(--pine);color:var(--cream);border-radius:999px;padding:5px 12px;font-size:14px}.ints span.ist{background:var(--heart);color:var(--pine);font-weight:700}
.dob{display:flex;gap:8px}.dob select{flex:1}
.dual{position:relative;height:40px;margin-top:8px}.dual:before{content:'';position:absolute;left:0;right:0;top:18px;height:4px;border-radius:2px;background:var(--sage)}
.dual input{position:absolute;left:0;top:6px;width:100%;margin:0;pointer-events:none;-webkit-appearance:none;appearance:none;background:none;height:28px;border:0;padding:0}
.dual input::-webkit-slider-thumb{pointer-events:auto;-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:var(--pine);border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.25)}
.dual input::-moz-range-thumb{pointer-events:auto;width:22px;height:22px;border-radius:50%;background:var(--pine);border:3px solid #fff}
.dual.off,.agev.off{opacity:.35;filter:grayscale(1)}.dual.off input::-webkit-slider-thumb{pointer-events:none}.dual.off input::-moz-range-thumb{pointer-events:none}
.mc{margin:14px 0 22px}.fitl{margin:0 16px}.fitp{display:inline-block;background:var(--pine);color:var(--cream);border-radius:12px;padding:1px 9px;font-size:13px}.badge{font-style:normal;font-size:12px;background:var(--heart);color:var(--pine);border-radius:8px;padding:1px 7px;margin-left:6px}.both{margin:6px 16px;color:var(--soft)}.mc h4{margin:14px 16px 4px}.mc .vall,.mc .carel,.mc .ints,.mc .factc,.acts{display:flex;gap:10px;padding:12px 16px}.acts .btn{flex:1}.mutual{margin:12px 16px;padding:10px 12px;background:var(--sage);border-radius:12px}.safety{margin:6px 16px 12px;font-size:13px;color:var(--soft)}.be{margin:12px 0}details.more,details.tester{margin:24px 0;border-top:1px solid var(--sage);padding-top:10px}details summary{font-weight:600;cursor:pointer;font-size:17px}table.how{width:100%;border-collapse:collapse;font-size:13px}table.how td,table.how th{border-bottom:1px solid var(--sage);padding:6px 4px;text-align:left;vertical-align:top}.agev{margin:2px 0 0}.vall p{margin:6px 0}.vall b{display:block}.vall .low{color:var(--soft)}.carel{margin:4px 0}
.vals span{background:transparent;color:var(--pine);border:1.5px solid var(--pine);font-weight:600}.mq{margin:14px 0 6px;font-size:14px;font-weight:600}
.chip.on{background:var(--pine);color:var(--cream)}.chip.on button{color:var(--cream)}
.sug{margin-top:10px;border:1px dashed var(--pine);border-radius:12px;padding:8px 12px}.sr{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0}
.notes{border:1px solid #d9d2c5;border-radius:12px;background:#fff;padding:4px 12px}.nl{display:flex;align-items:center;gap:8px;border-bottom:1px solid #eee6d8}.nl:last-child{border-bottom:0}.nl span{color:var(--pine)}.nl input{flex:1;border:0;outline:0;background:transparent;font:inherit;padding:10px 0;margin:0;min-width:0}
.nmk{flex:none;border:1px solid var(--line);background:#fff;color:var(--soft);border-radius:999px;padding:4px 10px;font:600 12px system-ui,sans-serif;cursor:pointer}.nmk.must{background:var(--pine);border-color:var(--pine);color:#fff}
.factc{background:var(--cream);border-left:4px solid var(--heart);border-radius:12px;padding:12px 14px;margin:8px 0}.factc p{margin:2px 0 0;font:19px/1.35 Georgia,serif}.pr{font-weight:600;color:var(--soft);font-size:13px;margin:0}
.tap{position:relative}.edt{position:absolute;top:10px;right:12px;font-size:12px;font-weight:700;color:var(--pine);background:#fff;border:1px solid var(--sage);border-radius:999px;padding:2px 10px;pointer-events:none}
.tap.o-ig{box-shadow:inset 3px 0 0 #8fb5dc}.tap.o-you{box-shadow:inset 3px 0 0 #ef9f7c}.o-ig .edt{color:#2c5d8f;border-color:#bcd3ea;background:#eef4fb}.o-you .edt{color:#a6481f;border-color:#f3c8b3;background:#fdf1ea}.legend{display:flex;gap:14px;flex-wrap:wrap;margin:10px 0 4px;font-size:13px;color:var(--soft)}.legend span:before{content:'';display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}.legend .o-ig:before{background:#8fb5dc}.legend .o-you:before{background:#ef9f7c}small.src{display:inline-block;margin-top:4px;padding:1px 8px;border-radius:999px;font-size:12px}small.src.o-ig{color:#2c5d8f;background:#eef4fb}small.src.o-you{color:#a6481f;background:#fdf1ea}.edt.s{position:static;border:0;background:none;padding:0 0 0 4px;font-weight:400;color:var(--soft)}.tile .edt.s,.priv .edt.s{position:absolute;top:6px;right:8px}
.chr{display:flex;gap:14px;align-items:center;background:var(--cream);border-radius:16px;margin:12px 18px;padding:12px 14px}.chr img{width:72px;height:72px;object-fit:contain;flex:none}
.chr small{color:var(--soft);font-size:12px;text-transform:uppercase;letter-spacing:.04em}.chr b{display:block;font-size:19px}.chr p{margin:3px 0 0;font:16px/1.4 Georgia,serif}
.pats>div{background:var(--cream);border-radius:14px;padding:10px 12px;margin:0 0 8px}.pats b{font-family:var(--serif);color:var(--plum);font-size:17px}.pats p{margin:2px 0 0;color:var(--ink)}
.tap .chr{margin:0}.itop div,.vlist div,.love div,.mbl,.low{background:var(--cream);border-radius:14px;padding:10px 12px;margin:0 0 8px}
.itop b,.vlist b,.love b,.low b{display:block;font-size:15px}.itop p,.vlist p,.love p,.low p,.mbl p{margin:3px 0 0;font-size:14px;line-height:1.4}
.vlist small,.love>small,.low small{display:block;color:var(--soft);font-size:12px;margin-bottom:2px}.love>small{margin:6px 0 4px}.love em,.mbl em{font-style:normal;font-size:12px;color:var(--soft);font-weight:400}
.sbtn{display:flex;gap:10px;margin-top:14px}.sbtn .btn{flex:1}.mrk{display:flex;align-items:center;gap:8px;margin:8px 0 4px}.mrk .mn{width:22px;height:22px;border-radius:11px;background:var(--sage);text-align:center;font-size:12px;line-height:22px}.mrk b{flex:1}.mrk .mv{display:flex;gap:6px}.mbt{background:var(--pine);color:#fff;border-radius:8px;padding:1px 8px;font-size:13px;margin-left:6px}.low{color:inherit}.sheet h4{margin:14px 0 6px}.sheet .ed .fact{display:block;margin:6px 0}.sheet .ed textarea,.sheet .ed input{width:100%;box-sizing:border-box}
.life{display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px 16px}.pill{border:1.5px solid var(--sage);border-radius:999px;padding:6px 12px;font-size:14px;background:#fff}.offp{opacity:.6;text-decoration:line-through}
.privs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.priv{display:flex;gap:8px;align-items:flex-start;background:#fff;border:1.5px dashed var(--sage);padding:10px}.priv b{display:block;font-size:14px;line-height:1.3}.priv small{margin:0}
.tester .ft{margin:18px 0 4px;font-size:16px}.tester .ftl{display:block;margin:8px 0;font-size:14px}.tester .ftl input{display:block;margin-top:4px;font-size:13px}.qpop .askc.qc{padding:26px 22px 18px;text-align:center}.qc .qx{position:absolute;top:10px;right:12px;width:36px;height:36px;border:0;background:none;font-size:18px;color:var(--soft);cursor:pointer;border-radius:50%}.qc .qn{margin:0 0 8px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}.qc h3{font-size:22px;line-height:1.3;margin:0 0 18px}.qc .qa{display:flex;gap:8px}.qc .qa .btn{flex:1;margin:0;padding:12px 6px}.qc .qa .btn.on{background:var(--pine2);border-color:var(--pine2);color:#fff}.qc .qs{display:inline-block;margin:12px 0 4px;color:var(--soft)}.qc .qp{margin:6px 0 0;font-size:13px}.qline{display:flex;flex-wrap:wrap;align-items:center;width:100%;text-align:left;gap:2px 10px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:4px 0 14px;font:inherit;cursor:pointer}.qline b{flex:1 1 60%;color:var(--ink)}.qline small{order:3;flex:1 1 100%;color:var(--soft)}.qline span{color:var(--pine2);font-weight:600}.scrim{position:fixed;inset:0;background:rgba(20,40,30,.35);z-index:10}.askw .scrim{z-index:20}.askc{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,calc(100% - 40px));background:var(--cream);border-radius:22px;padding:22px 20px 18px;z-index:21;box-shadow:0 14px 40px rgba(20,40,30,.25);animation:askin .16s ease-out}.askc h3{margin:0 0 6px;font-family:var(--serif);font-size:21px;color:var(--ink)}.askc p{margin:0 0 16px;color:var(--soft);line-height:1.45}.askc .sbtn{display:flex;gap:10px}.askc .sbtn .btn{flex:1;margin:0}.btn.warn{background:#9b3d2e;border-color:#9b3d2e;color:#fff}@keyframes askin{from{opacity:0;transform:translate(-50%,-46%)}}.sheet{position:fixed;left:0;right:0;bottom:0;max-height:86vh;overflow:auto;background:var(--cream);border-radius:22px 22px 0 0;padding:10px 18px 24px;z-index:11;max-width:560px;margin:0 auto;box-shadow:0 -8px 30px rgba(0,0,0,.15)}
.grab{width:40px;height:4px;border-radius:2px;background:var(--sage);margin:0 auto 10px}.sv{font-size:17px;margin:4px 0}
.choose{display:grid;gap:8px;margin:12px 0}.choose button{text-align:left;border:1.5px solid var(--sage);background:#fff;border-radius:14px;padding:10px 14px;cursor:pointer;color:var(--ink)}.choose button.on{border-color:var(--pine);box-shadow:inset 0 0 0 1.5px var(--pine)}.choose b{display:block;font-size:15px}
.mot{padding-left:22px}.mot li{margin:3px 0}body.noscroll{overflow:hidden}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--pine);color:var(--cream);padding:8px 16px;border-radius:999px;font-size:14px;opacity:0;transition:opacity .2s;pointer-events:none}.toast.on{opacity:1}

/* Psyche Pair's design system (20 Dec 2026, asked by Jared: "a design template that makes sense of the colour scheme, font
   type, and button, section headers… such that it all aligns and looks cohesive"; "the profile is now way too colourful and
   random"). One rule for each thing, kept here and nowhere else:
   - Colour: pine is the brand and every action; a pine tint marks what is selected or shared; cream and white are the
     surfaces; coral is the one warm accent, used only for a match score, something new and the tab heart. Nothing else
     takes a colour of its own.
   - Type: a serif for display only (page titles, section titles, names, a character, rank numbers); the system sans for
     everything else. Section labels inside a card are small capitals in grey.
   - Shape: 12 for inputs and tiles, 16 for inner cards, 24 for cards, round for buttons and chips. One shadow.
   - Buttons: solid pine (primary), white with a hairline (secondary), deep red (to block, report or delete). */
:root{--bg:#faf6f0;--tint:#f5f0e8;--pinet:#e6f0ea;--line:#e6dfd3;--coral:#e8674a;--danger:#9b3d2e;--shadow:0 1px 2px rgba(29,43,36,.04),0 8px 24px rgba(30,77,58,.08)}
body{background:var(--bg)}
h1,h2,.welcome h1{font-family:var(--serif);color:var(--plum);letter-spacing:-.015em}h1{font-size:29px;font-weight:700}h2{font-size:20px;font-weight:700}
.hd{background:rgba(250,246,240,.92)}.logo{color:var(--plum);border:0;background:none;padding:0;cursor:pointer}
.btn{background:var(--pine);box-shadow:none;font-weight:650;border:1px solid var(--pine);transition:transform .1s,background .15s}.btn:active{transform:scale(.98)}.btn:hover{background:#245a45}
.btn.ghost{background:#fff;color:var(--pine);border:1px solid var(--line)}.btn.ghost:hover{background:var(--tint)}.btn.warn{background:var(--danger);border-color:var(--danger)}
input,select,textarea{border:1px solid var(--line);border-radius:12px}input:focus,select:focus,textarea:focus{outline:2px solid var(--pinet);border-color:var(--pine2)}
.panel,.f,.defaults,.legend,.notes{border:1px solid var(--line);border-radius:16px}
.chg{background:#fff;border:1px solid var(--pine2);border-radius:16px;padding:12px 14px;margin:12px 0}.chgh{display:flex;justify-content:space-between;align-items:center;gap:8px}.chgh b{color:var(--pine)}.chg .x{border:0;background:none;font-size:22px;line-height:1;color:var(--soft);cursor:pointer}
.chg ul{list-style:none;padding:0;margin:8px 0}.chg li{padding:7px 0;border-top:1px solid var(--line)}.chg li b{display:block;font-size:13.5px;margin-bottom:3px}.chg li div{display:flex;flex-wrap:wrap;gap:5px;font-size:14px}.cadd,.crem,.cnote{border-radius:999px;padding:2px 9px;font-size:13px}.cadd{background:var(--pinet);color:var(--pine)}.crem{background:#f4ece6;color:var(--danger)}.cnote{background:var(--tint)}.cwas{color:var(--soft);text-decoration:line-through}.cnow{font-weight:600}
.pause{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0}.pause small{display:block;color:var(--soft);font-size:12.5px;margin-top:2px}.sw{flex:none;width:46px;height:28px;border-radius:999px;border:0;background:#d9d2c6;position:relative;cursor:pointer;transition:background .15s}.sw i{position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:left .15s}.sw.on{background:var(--pine)}.sw.on i{left:21px}
.paused{display:grid;gap:6px}.paused small{color:var(--soft)}
h2.grp{font:600 12.5px system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--soft);margin:28px 0 2px}h2.grp+.note{margin:2px 0 4px}.lockp{font-size:12px;margin-left:4px;vertical-align:1px}
.seg button{border:1px solid var(--line);font-size:15px;transition:background .12s}.chip.on{background:var(--pine);border-color:var(--pine);color:#fff}
/* Answers picked (pair release 36, Jared: "just do B"): pale green, a green outline and a tick, calmer than solid pine on a long form; the three-way bars show white on a tint with no tick, so a word never wraps. */
.seg button.on{background:var(--pinet);border-color:var(--pine2);color:var(--pine);font-weight:600}
.pick{display:flex;justify-content:space-between;align-items:baseline;color:var(--soft);font-size:12.5px;margin:2px 0 6px}.pick b{color:var(--pine);font-weight:600}
.seg.seg1:not(.segc) button,.seg.segm button{display:inline-flex;align-items:center;gap:8px}
.seg.seg1:not(.segc) button::before,.seg.segm button::before{content:'' / '';flex:none;width:16px;height:16px;box-sizing:border-box;border:1.5px solid #9aaba4;border-radius:50%;background:#fff}
.seg.segm button::before{border-radius:4px}
.seg.seg1:not(.segc) button.on::before{content:'' / '';border:5px solid var(--pine)}
.seg.segm button.on::before{content:'\\2713' / '';border:0;background:var(--pine);color:#fff;font-size:11px;line-height:16px;text-align:center}
.mrows{margin:18px 0 6px;border-top:1px solid var(--line)}.mrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}.mrow>span{font-weight:600;font-size:15px;flex:none}.mrow .seg{margin:0;flex:0 1 230px}
.vslots{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:4px 0 10px}.vslots>*{display:flex;align-items:center;gap:5px;min-height:40px;border-radius:10px;padding:6px 8px;font:600 13px system-ui,sans-serif;text-align:left}.vslots i{font-style:normal;flex:none;width:18px;height:18px;border-radius:50%;font-size:11px;line-height:18px;text-align:center}
.vslots .empty{border:1.5px dashed var(--line);color:var(--soft);font-weight:400}.vslots .empty i{border:1px solid var(--line)}.vslots button{border:0;background:var(--pinet);color:var(--pine);cursor:pointer}.vslots button i{background:var(--pine);color:#fff}.vslots button span{margin-left:auto;color:var(--soft);font-weight:400}
.vtiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}.vtiles button{position:relative;display:flex;align-items:center;gap:8px;text-align:left;border:1px solid var(--line);background:#fff;border-radius:12px;padding:9px 30px 9px 10px;font:15px system-ui,sans-serif;color:var(--ink);cursor:pointer}
.vtiles span{font-size:18px;flex:none}.vtiles button.on{border:2px solid var(--pine);padding:8px 29px 8px 9px;background:var(--pinet);color:var(--pine);font-weight:600}
.vtiles button.on::after{content:attr(data-n);position:absolute;top:50%;margin-top:-10px;right:8px;width:20px;height:20px;border-radius:50%;background:var(--pine);color:#fff;font-size:12px;line-height:20px;text-align:center}
.seg.segc{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:0;border:0;border-radius:999px;padding:4px;background:var(--tint)}.seg.segc button{border:1px solid transparent;border-radius:999px;padding:9px 6px;background:none;color:var(--soft)}.seg.segc button.on{background:#fff;border-color:var(--pine2);color:var(--pine);box-shadow:var(--shadow)}
.tabs .on{color:var(--pine)}.tabs .on i{color:var(--coral)}
.card{border-radius:24px;box-shadow:var(--shadow)}.fitp,.pc .hero .fitp{background:var(--coral);color:#fff;font-weight:700}
.badge{background:var(--tint);color:var(--soft)}
.card h4{font:700 12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--soft);margin:16px 0 10px}
.pill{border:0;background:var(--tint)}.pc .both{background:var(--pinet);color:var(--ink)}.pc .both b{color:var(--pine)}
.chr{background:var(--pinet)}.chr b{font-family:var(--serif);font-size:21px;color:var(--plum)}.chr small{color:var(--pine2)}
.itop div,.love div,.mbl,.low{background:var(--tint)}.mbt{background:var(--pine)}
/* interests: the top ones as cards, the rest as chips under their category */
.itop>div{display:flex;gap:12px;align-items:flex-start;border-radius:16px;padding:12px 14px}.itop .ie{font-size:24px;line-height:1.1}.itop b{color:var(--plum)}.itop p{color:var(--ink)}.itop em{font-style:normal;font-size:11px;font-weight:700;color:var(--pine2)}.itop>div>div{background:none;padding:0;margin:0;border-radius:0}
.igrs{margin-top:6px}.igr .ints,.mc .igr .ints{display:flex;flex-flow:row wrap;gap:6px;padding:0;margin:0}.igr{display:grid;grid-template-columns:92px 1fr;gap:8px;align-items:start;padding:8px 0;border-top:1px solid var(--line)}.igr:first-child{border-top:0}.igr>small{padding-top:6px;font-size:12px;font-weight:600;color:var(--soft)}
.ints span{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:5px 11px;font-size:14px;font-weight:500}.ints span.ist{background:var(--pinet);border-color:var(--pinet);color:var(--pine);font-weight:650}
/* motivations: the top 3 of 10 with why, and the two that matter least by name */
.mctx{font-size:13px;color:var(--soft);margin:-4px 0 10px}.mscale{display:flex;gap:4px;margin:0 0 12px}.mscale i{flex:1;height:5px;border-radius:3px;background:var(--line)}.mscale i.hi{background:var(--pine)}.mscale i.lo{background:#b9c3bd}
.mrank{display:flex;gap:12px;align-items:flex-start;background:var(--tint);border-radius:16px;padding:12px 14px;margin:0 0 8px}.mrank b{display:block;font-size:16px}.mrank p{margin:3px 0 0;font-size:14px;line-height:1.45}
.rk{flex:none;width:44px;height:44px;border-radius:12px;background:var(--pine);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}.rk b{font:700 19px var(--serif)!important;color:#fff}.rk small{color:#fff;opacity:.85;font-size:9.5px;margin-top:2px}
.mlow{margin:12px 0 0}.mlow>small{font-size:12px;font-weight:600;color:var(--soft);margin:0 0 6px}.mlow>div{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mlow span{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 12px;font-size:14px;font-weight:600;color:var(--soft)}.mlow em{font:700 14px var(--serif);font-style:normal;color:#9aa69f}
/* the profile page */
.mph{margin:10px 0 4px;width:100%}.mst{margin:14px 0;padding:14px 16px;background:#fff;border-radius:18px;box-shadow:0 4px 18px rgba(30,77,58,.07)}.mst .bars{display:flex;gap:6px;margin-bottom:10px}.mst .bars i{flex:1;height:6px;border-radius:3px;background:var(--sage)}.mst .bars i.done{background:var(--pine)}.mst .bars i.now{background:var(--heart)}.mst p{margin:0;color:var(--soft);font-size:14px}.mst b{color:var(--ink)}.seel{margin:6px 0}.seel summary{cursor:pointer;color:var(--soft);font-size:14px}.seel code{display:block;margin-top:8px}.mph span{text-align:left}.mph small{display:block;color:var(--soft);font-size:13px;font-weight:400}
.mwy p{margin:0;padding:12px 14px;background:var(--pinet);border-radius:14px;font-size:15px;line-height:1.5}
.unk{margin:0 0 10px;padding:10px 12px;background:var(--cream);border-radius:12px;font-size:13.5px;color:var(--soft)}
.fab{position:fixed;right:max(16px,calc(50vw - 244px));bottom:calc(74px + env(safe-area-inset-bottom));z-index:7;border:0;border-radius:999px;background:var(--pine);color:#fff;font:650 15px system-ui,sans-serif;padding:12px 18px;box-shadow:0 6px 18px rgba(30,77,58,.3);cursor:pointer}.fab.on{background:var(--coral)}#hold{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.segv{display:flex;background:var(--tint);border-radius:999px;padding:4px;margin:10px 0 4px}.segv button{flex:1;border:0;background:none;border-radius:999px;padding:9px 10px;font:600 14px system-ui,sans-serif;color:var(--soft);cursor:pointer}.segv button.on{background:#fff;color:var(--pine);box-shadow:var(--shadow)}
.hed{position:absolute;top:22px;left:14px;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:var(--pine);font:700 13px system-ui,sans-serif;padding:6px 12px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.hed.nmed{position:static;pointer-events:auto;margin-left:8px;padding:2px 9px;font-size:13px;vertical-align:4px}
.newread{background:var(--pinet);border:1px solid #cfe0d6}
.fresh{animation:fresh 1.6s ease-out 1}.fresh:before{content:'New';position:absolute;top:-8px;left:12px;z-index:2;background:var(--coral);color:#fff;font:700 10px system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:2px 8px}
@keyframes fresh{0%{box-shadow:0 0 0 0 rgba(232,103,74,.45)}100%{box-shadow:0 0 0 12px rgba(232,103,74,0)}}
.card>.tap,.card .sec,.card .chr{animation:rise .35s ease-out both}.card>*:nth-child(3){animation-delay:.05s}.card>*:nth-child(4){animation-delay:.1s}.card>*:nth-child(5){animation-delay:.15s}.card>*:nth-child(6){animation-delay:.2s}
@keyframes rise{from{opacity:0;transform:translateY(8px)}}
/* reading again, and the read arriving */
.reading{position:relative;background:#fff;border:1px solid var(--line);border-radius:16px;padding:12px 34px 12px 14px;margin:10px 0;box-shadow:var(--shadow)}.reading .x{position:absolute;top:6px;right:8px;border:0;background:none;font-size:20px;line-height:1;color:var(--soft);cursor:pointer;padding:4px}.reading b{display:block;color:var(--plum);font-size:15px}.reading small{margin:2px 0 8px}
.bar{height:6px;border-radius:3px;background:var(--tint);overflow:hidden}.bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--pine),var(--pine2),var(--pine));background-size:200% 100%;animation:flow 1.6s linear infinite;transition:width 1s}
@keyframes flow{to{background-position:-200% 0}}
.arrive{position:fixed;top:12px;left:12px;right:12px;max-width:440px;margin:0 auto;z-index:25;background:#fff;border-radius:20px;padding:16px 18px 14px;box-shadow:0 18px 50px rgba(30,77,58,.25);animation:drop .45s cubic-bezier(.2,1.3,.4,1) both;overflow:hidden}.arrive.out{animation:lift .25s ease-in both}
.arrive b{display:block;font:700 19px var(--serif);color:var(--plum)}.arrive small{margin:3px 0 0}.arrive .sbtn{margin-top:12px}.arrive .btn{margin:0}
@keyframes drop{from{transform:translateY(-120%)}}@keyframes lift{to{transform:translateY(-130%);opacity:0}}
.spark{position:absolute;top:22px;left:30px;pointer-events:none}.spark i{position:absolute;width:6px;height:6px;border-radius:50%;background:var(--coral);opacity:0;animation:spark .9s ease-out .25s both;transform:rotate(calc(var(--i) * 45deg))}.spark i:nth-child(even){background:var(--pine2)}
@keyframes spark{0%{opacity:1;transform:rotate(calc(var(--i) * 45deg)) translateX(0)}100%{opacity:0;transform:rotate(calc(var(--i) * 45deg)) translateX(46px)}}
/* matches: rows and a full profile */
.rows{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin:10px 0}.row{min-width:0}.row{display:flex;gap:12px;align-items:center;background:#fff;border-radius:20px;padding:10px;box-shadow:var(--shadow);cursor:pointer;transition:transform .12s}.row:active{transform:scale(.99)}
.rimg{flex:none;width:78px;height:96px;border-radius:14px;overflow:hidden;background:var(--tint);display:flex;align-items:center;justify-content:center}.rimg img{width:100%;height:100%;object-fit:cover}.rimg i{font:700 28px var(--serif);color:var(--pine);font-style:normal}
.rtx{flex:1;min-width:0}.rtx b{display:block;font-size:17px;color:var(--plum)}.rtx small{display:block;font-size:13px;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rch{color:var(--pine2)!important;font-weight:600}.rbo{color:var(--ink)!important;white-space:normal!important}.rend{display:flex;flex-direction:column;align-items:flex-end;gap:8px}.rend .fitp{border-radius:999px;padding:3px 10px;font-size:13px}
.stt{font:600 13px system-ui,sans-serif;color:var(--pine);white-space:nowrap}.stt.wait2{color:var(--soft)}.unr{background:var(--coral);color:#fff;border-radius:999px;padding:3px 10px;font:700 12px system-ui,sans-serif}
.mutual{background:var(--pinet);border-radius:16px;padding:14px 16px;font-weight:600;color:var(--plum)}.mutual .btn{margin:10px 0 0}.mutual.soft{font-weight:400;color:var(--soft)}
/* the chat: one screen like a messaging app */
.chat{position:fixed;top:0;bottom:0;left:0;right:0;z-index:8;max-width:560px;margin:0 auto;display:flex;flex-direction:column;background:#efe8dc}
.chh{display:flex;align-items:center;gap:4px;padding:6px 6px;padding-top:calc(6px + env(safe-area-inset-top));background:#fff;border-bottom:1px solid var(--line)}
.chb{flex:none;border:0;background:none;color:var(--pine);font-size:28px;width:42px;height:42px;border-radius:50%;cursor:pointer;line-height:1}.chb:hover{background:var(--tint)}
.chw{flex:1;min-width:0;display:flex;align-items:center;gap:10px;border:0;background:none;text-align:left;cursor:pointer;padding:2px 4px;font:inherit;color:inherit;border-radius:12px}.chw:hover{background:var(--tint)}
.cav{flex:none;width:40px;height:40px;border-radius:50%;overflow:hidden;background:var(--pinet);display:flex;align-items:center;justify-content:center}.cav img{width:100%;height:100%;object-fit:cover}.cav i{font:700 18px var(--serif);font-style:normal;color:var(--pine)}
.chw b{display:block;font-size:16px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chw small{font-size:12px;color:var(--pine2)}
.chat .msgs{flex:1;min-height:0;overflow-y:auto;padding:10px 10px 6px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.msg{display:flex;margin:3px 0}.msg p{max-width:80%;margin:0;background:#fff;border-radius:18px 18px 18px 6px;padding:7px 10px 6px 12px;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 1px 1px rgba(0,0,0,.06);font-size:15.5px;line-height:1.38;animation:pop .14s ease-out}
.msg small{display:inline;float:right;font-size:11px;color:var(--soft);margin:7px 0 -3px 10px}.msg small i{font-style:normal;color:var(--pine2)}
.msg.me{justify-content:flex-end}.msg.me p{background:#d9eee2;border-radius:18px 18px 6px 18px}.msg.pend p{opacity:.75}
@keyframes pop{from{transform:scale(.96);opacity:.4}}
.day{text-align:center;margin:12px 0 8px}.day span{background:rgba(30,77,58,.1);color:var(--pine);font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px}
.hello{text-align:center;color:var(--soft);padding:48px 24px}.hello .cav{width:76px;height:76px;margin:0 auto 12px}.hello b{display:block;color:var(--ink);font:700 19px var(--serif)}.hello p{margin:6px 0 0;font-size:14px}
.compose{display:flex;gap:8px;align-items:flex-end;margin:0;padding:8px 8px calc(8px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid var(--line)}
.compose textarea{flex:1;margin:0;border:0;background:var(--tint);border-radius:21px;padding:10px 15px;resize:none;min-height:42px;max-height:120px;line-height:1.35;font-size:16px}.compose textarea:focus{outline:0}
.send{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:var(--pine);color:#fff;font-size:17px;cursor:pointer;padding:0 0 0 3px}.send:active{transform:scale(.94)}
.psheet .scrim{z-index:30}.pss{position:fixed;left:0;right:0;bottom:0;top:5vh;z-index:31;max-width:560px;margin:0 auto;background:var(--bg);border-radius:24px 24px 0 0;overflow-y:auto;padding:10px 12px 28px;animation:up .26s cubic-bezier(.2,.9,.3,1) both}
.psx{position:sticky;top:12px;float:left;margin:12px 0 -50px 12px;z-index:3;width:38px;height:38px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:16px;cursor:pointer;backdrop-filter:blur(4px)}.pss{padding:0 0 28px}.pss>.card.pc{margin:0;border:0;border-radius:24px 24px 0 0;box-shadow:none;overflow:hidden}.pss .dots{left:62px}
@keyframes up{from{transform:translateY(60px);opacity:0}}
.amenu{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:21;max-width:420px;margin:0 auto;display:grid;gap:8px;animation:up .2s ease-out both}.amenu>div{background:#fff;border-radius:16px;overflow:hidden}
.amenu button{display:block;width:100%;border:0;background:#fff;padding:15px;font:600 16px system-ui,sans-serif;cursor:pointer;color:var(--danger)}.amenu>div button+button{border-top:1px solid var(--line)}.amenu .cancel{color:var(--pine);border-radius:16px}
.pline{background:#fff;border:1px dashed var(--line);border-radius:16px;padding:10px 14px;margin:12px 0}.pline code{margin:6px 0}
/* the front page */
.hero2{padding:22px 0 4px}.kick{display:inline-block;background:var(--pinet);color:var(--pine);font:700 12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;border-radius:999px;padding:5px 12px;margin:0 0 6px}
.hero2 h1{font-size:36px;line-height:1.12;margin:10px 0 12px}.hero2 .lede{font-size:17px;line-height:1.55;color:#4f6158}.fine{text-align:center;color:var(--soft);font-size:13px;margin:4px 0 0}
.cta input{padding:14px;border-radius:14px;font-size:16px}.cta .btn{margin-top:8px}
.why{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:28px 0 8px}.why div{background:#fff;border-radius:16px;padding:14px;box-shadow:var(--shadow)}.why span{font-size:24px}.why .wide{grid-column:1/-1;background:var(--pinet);box-shadow:none}.why b{display:block;margin:6px 0 4px;color:var(--plum);font-size:15px;line-height:1.3}.why p{margin:0;font-size:13.5px;line-height:1.45;color:#4f6158}
.ctr{text-align:center;margin-top:30px}.how3{list-style:none;padding:0;margin:12px 0}.how3 li{display:flex;gap:14px;align-items:flex-start;margin:0 0 14px}.how3 i{flex:none;width:34px;height:34px;border-radius:50%;background:var(--pine);color:#fff;font:700 16px var(--serif);font-style:normal;display:flex;align-items:center;justify-content:center}
.how3 b{display:block;color:var(--plum)}.how3 p{margin:2px 0 0;color:#4f6158;font-size:14.5px}.end{background:var(--pinet);border-radius:24px;padding:18px 18px 8px;margin:26px 0 10px}.end h2{margin:0 0 8px;text-align:center}
/* release 31: motivation phrases, personality letters, grouped basics, the part sheet's switches and scales */
.mmean{font-style:normal;font-weight:400;font-size:13px;color:var(--soft);margin-left:6px}.mrank .mmean{display:block;margin:1px 0 4px;font-size:12.5px}.mlow span{align-items:flex-start}.mlow b{display:block;font-size:14px;color:var(--ink)}.mlow .mmean{display:block;margin:2px 0 0;font-size:12px;line-height:1.3}.mlow em{padding-top:1px}
.prs .pp{margin:0 0 12px}.prs .pp>small{display:block;color:var(--soft);font-size:12px;font-weight:600;margin:0 0 6px}.prs .tap{padding:8px 10px;margin:0 -10px 6px}.prs .tap .pp{margin:0}.mbg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.mbg>div{background:var(--tint);border-radius:14px;padding:10px 6px;text-align:center}.mbg b{display:block;font:700 26px var(--serif);color:var(--plum);line-height:1.1}
.mbm{display:flex;justify-content:center;gap:3px;margin:6px 0 3px}.mbm i{width:14px;height:4px;border-radius:2px;background:var(--line)}.mbm i.on{background:var(--pine)}.mbg small{font-size:11px;color:var(--soft)}
.pgrs{padding:4px 18px 8px}.pgrs .life{padding:0;gap:6px}.mc .pgrs{padding:4px 16px 8px}
.shh{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:2px 0 10px}.shh h3{font:700 20px var(--serif);color:var(--plum)}.shh small{white-space:nowrap}
.sws{background:#fff;border:1px solid var(--line);border-radius:16px;padding:2px 14px 10px;margin:0 0 14px}.swr{display:flex;width:100%;align-items:center;justify-content:space-between;border:0;background:none;padding:12px 0;font:600 15px system-ui,sans-serif;color:var(--ink);cursor:pointer;border-bottom:1px solid var(--line)}.swr.dis{cursor:default;opacity:.55}.sws small{margin-top:8px}
.sw{flex:none;position:relative;width:46px;height:28px;border-radius:999px;background:#d6d0c5;transition:background .18s}.sw:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s}.sw.on{background:var(--pine)}.sw.on:after{transform:translateX(18px)}
.sc5{margin:4px 0 16px}.sc5 p{margin:0 0 8px;font-weight:600;font-size:15px}.sc5>div{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px}.sc5 span{font-size:13px;color:var(--soft);line-height:1.25}.sc5>div>span:last-child{text-align:right}
.dots5{display:flex;align-items:center;gap:8px}.dots5 button{border:2px solid #cfd8d2;background:#fff;border-radius:50%;padding:0;cursor:pointer;transition:transform .1s}.dots5 .d0,.dots5 .d4{width:30px;height:30px}.dots5 .d1,.dots5 .d3{width:24px;height:24px}.dots5 .d2{width:18px;height:18px}.dots5 button.on{background:var(--pine);border-color:var(--pine);transform:scale(1.05)}
.motw{background:#fff;border:1px solid var(--line);border-radius:20px;padding:14px;margin:10px 0 18px;box-shadow:var(--shadow)}.motw.in{box-shadow:none;margin:12px 18px}
.motw .kick{margin:0 0 8px}.motw .row{margin:0;border:0;padding:0;box-shadow:none}.motw .mwhy{margin:12px 0 10px;color:var(--ink);font-size:15px;line-height:1.5}.motw .clock{margin:0 0 10px;color:var(--soft);font-size:14px}
.ops{display:flex;flex-direction:column;gap:6px;margin:6px 0 8px}.op{text-align:left;font:inherit;font-size:14px;line-height:1.4;background:var(--tint);border:0;border-radius:12px;padding:8px 12px;color:var(--ink);cursor:pointer}.op:hover{border-color:var(--pine)}
.mth{display:flex;align-items:baseline;justify-content:space-between;gap:10px}.mth small{color:var(--soft);font-size:13px}.rchat{border:0;font:inherit;cursor:pointer;background:var(--pinet);color:var(--pine);border-radius:999px;padding:6px 12px;font-weight:650;font-size:13px}.rchat.unr{background:var(--coral);color:#fff}.hbox small,.hsaid small{color:var(--soft);font-size:13px}.hbox textarea{width:100%;margin:6px 0 8px;font:inherit;border:1px solid var(--line);border-radius:14px;padding:10px 12px}.hbox .link{display:block;margin:8px auto 0}
.hsaid{background:var(--pinet);border-radius:16px 16px 16px 4px;padding:10px 12px;margin:6px 0 10px}.hsaid p{margin:2px 0 0}.hsaid:not(.them){border-radius:16px 16px 4px 16px}
.fb{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0}.fb b{display:block;margin-bottom:6px;color:var(--plum)}
.motw.rev{animation:reveal .7s cubic-bezier(.2,.8,.2,1) both}@keyframes reveal{0%{opacity:0;transform:scale(.94) rotateX(18deg)}60%{opacity:1}100%{transform:none}}
@media (prefers-reduced-motion:reduce){.motw.rev{animation:none}}
.shn{margin:4px 0 0}.again{background:#fff;border:1px solid var(--line);border-left:4px solid var(--coral);border-radius:14px;padding:12px 14px;margin:10px 0}.again b{display:block;color:var(--plum)}
@media (max-width:380px){.why{grid-template-columns:1fr}.hero2 h1{font-size:31px}.igr{grid-template-columns:1fr;gap:4px}.igr>small{padding:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head><body><main><div id="app"><p class="st" style="padding-top:40px;text-align:center">Loading…</p></div></main><script>${PAGE_JS}</script></body></html>`;

module.exports = { traitsShown, seenDevice, deviceName, DEV_COOKIE, readIn, undoRead, expireUndo, tryLive, changesOf, pause, CHANGE_SHOWN, route, handles, bodyLimit, page, userOf, cookieFor, socialIn, signin, verify, share, saveAbout, aboutAfter, savePrefs, noteSuggest, COOKIE, PAGE_JS };
