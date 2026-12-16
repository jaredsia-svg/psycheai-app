// Psyche Pair from the website, build steps 3 and 4 (PLAN.md "Psyche Pair from the website", docs/pair-principles.md):
// /pair, one short step at a time with a progress bar (reworked 16 Dec 2026, asked by Jared: "split them into questions
// about your info vs. your preferences in a partner… reduce any input required until it is really critical").
//
//   Sign in: Google or Apple in one tap (their first name fills in the first question), or an emailed code.
//   1 Muse: copy one line into Muse. Muse reads in the background for the rest; its status sits at the top.
//   2 You: first name, birthday (only the age is shown), I am, city (suggested from the phone's time zone).
//   3 Your life: religion, marriage and kids, drinking, smoking, pets, what you do; qualification, height, politics
//     and drugs folded away as optional.
//   4 Who you want: who and what they're looking for; ages, distance and every dealbreaker start from defaults
//     (lib/pairschema.js validatePrefs) and change any time, here or after Share.
//   5 Photos: 3, chosen together.
//   6 Review: the read and their answers, each Visible, Private or Don't use, already set; Share sends only what's kept.
//
// The page has no third-party scripts. Off unless PSYCHE_PAIR_WEB=1, like the rest of /pair.

const crypto = require('node:crypto');
const store = require('./store');
const links = require('./links');
const mail = require('./mail');
const social = require('./social');
const photos = require('./photos');
const P = require('./pairschema');
const { RELIGIONS } = require('./schema');
const pairweb = require('./pairweb');

const COOKIE = 'pp_pair';
const COOKIE_DAYS = 90;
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
  mail.send({ to: email, subject: `Your Psyche Pair code: ${code}`, text: `Your sign-in code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for this, ignore this email.` });
  return { status: 200, body: { id } };
}

function verify(body, now = Date.now()) {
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
  return { status: 200, body: { ok: true }, cookie: cookieFor(user, now) };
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

function handoff(t, now = Date.now()) {
  const k = store.hash(String(t || ''));
  const r = store.kvGet('pairIn', k);
  store.kvDel('pairIn', k);
  const user = r && r.expiresAt > now ? store.getUser(r.userId) : null;
  return user ? { status: 302, location: '/pair', cookie: cookieFor(user, now) } : { status: 302, location: '/pair' };
}

// ---------- about you, who you want, photos and Share ----------

/** Who you want, with its defaults filled from their age. */
const prefsOf = (pw, now) => P.validatePrefs(pw.prefs, P.ageOf((pw.basics || {}).born, now));

/** The profile's copy of who you want and the pets rule it implies (lib/pairscore.js ruledOut), kept in step. */
function withPrefs(profile, about, prefs) {
  const out = { ...profile, prefs };
  if (about.pets) out.stated = { ...out.stated, pets: { ...(out.stated.pets || { confidence: 1, source: 'stated' }), value: { have: about.pets, ok: prefs.petsOk ? 'yes' : 'no' } } };
  return out;
}

function me(user, now = Date.now()) {
  if (!user) return { status: 200, body: { in: false, social: social.available() } };
  const pw = pairOf(user);
  const a = P.validateBasics(pw.basics, now), w = prefsOf(pw, now);
  return { status: 200, body: { in: true, about: a.basics, aboutMissing: a.missing, age: P.ageOf(a.basics.born, now), prefs: w.prefs, prefsMissing: w.missing,
    photos: photos.countOf(user), shared: !!pw.sharedAt, sharedAt: pw.sharedAt || null } };
}

function saveAbout(user, body, now = Date.now()) {
  const pw = pairOf(user);
  const { basics, missing, tooYoung } = P.validateBasics({ ...pw.basics, ...(body.about || {}) }, now);
  if (tooYoung) return { status: 400, body: { error: 'Psyche Pair is for people 18 and over.' } };
  setPair(user, { basics });
  return { status: 200, body: { ok: true, about: basics, missing, age: P.ageOf(basics.born, now) } };
}

/** Who you want, from onboarding or the matches page; once shared, the profile follows at once. */
function savePrefs(user, body, now = Date.now()) {
  const pw = pairOf(user);
  const raw = { ...(pw.prefs || {}), ...(body.prefs || {}) };
  const { prefs, missing } = P.validatePrefs(raw, P.ageOf((pw.basics || {}).born, now));
  const patch = { prefs: raw };
  if (pw.profile && !missing.length) patch.profile = withPrefs(pw.profile, P.validateBasics(pw.basics, now).basics, prefs);
  setPair(user, patch);
  return { status: 200, body: { ok: true, prefs, missing } };
}

async function savePhotos(user, body) {
  const list = Array.isArray(body.photos) ? body.photos.map(photos.fromDataUrl) : [];
  if (list.length !== photos.COUNT || list.some(b => !b)) return { status: 400, body: { error: `Add ${photos.COUNT} photos, each a JPEG under ${Math.round(photos.MAX_BYTES / 1024)} KB.` } };
  const out = await photos.save(user.id, list);
  return out.error ? { status: 400, body: out } : { status: 200, body: { ok: true, photos: photos.COUNT } };
}

/**
 * Share: what the review screen kept ("Don't use" is never sent) and their own answers, checked again here. Pets, work
 * and qualification come from their answers on this site, never from the browser's copy. Needs every answer about them
 * (18 or over), who they want to meet and what they're looking for, and 3 photos.
 */
function share(user, body, now = Date.now()) {
  const pw = pairOf(user);
  const { basics: about, missing } = P.validateBasics(pw.basics, now);
  const w = prefsOf(pw, now);
  if (missing.length || w.missing.length) return { status: 400, body: { error: 'Answer the questions first.', missing: [...missing, ...w.missing] } };
  if (photos.countOf(user) < photos.COUNT) return { status: 400, body: { error: `Add ${photos.COUNT} photos first.` } };
  const sh = body.share || {};
  const stated = { pets: { have: about.pets, ok: w.prefs.petsOk ? 'yes' : 'no' },
    work: about.does === 'student' ? { status: 'studying' } : { status: 'working', kind: about.does } };
  if (about.qualification) stated.qualification = about.qualification;
  const { profile, problems } = P.validatePairProfile({ read: body.read || {}, stated, facts: body.facts, line: body.line, share: sh });
  // "Don't use" is never kept, even if a browser sends the field anyway.
  for (const k of P.SHAREABLE) {
    if (sh[k] !== 'off') continue;
    delete profile.read[k]; delete profile.stated[k]; delete profile.share[k];
    if (k === 'facts') profile.facts = [];
    if (k === 'line') delete profile.line;
  }
  // About you: name, age, gender and city are always on it; the rest Visible or Private, and an optional one may go.
  const kept = { ...about }, aboutShare = {};
  for (const [k, d] of Object.entries(P.ABOUT_SHARE)) {
    if (kept[k] === undefined) continue;
    const v = (body.aboutShare || {})[k];
    if (v === 'off' && P.ABOUT_OPTIONAL.includes(k)) { delete kept[k]; continue; }
    aboutShare[k] = v === 'show' || v === 'match' ? v : d;
  }
  profile.about = kept;
  profile.aboutShare = aboutShare;
  setPair(user, { profile: withPrefs(profile, about, w.prefs), sharedAt: now });
  return { status: 200, body: { ok: true, problems, fields: Object.keys(profile.share) } };
}

async function deleteAll(user) {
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
const SIGNED = { '/pair/web/about': saveAbout, '/pair/web/prefs': savePrefs, '/pair/web/photos': savePhotos, '/pair/web/share': share, '/pair/web/delete': deleteAll, '/pair/web/signout': signout };
const handles = pathname => pathname === '/pair' || pathname === '/pair/' || pathname === '/pair/web/me' || pathname === '/pair/web/in' ||
  /^\/pair\/web\/social\/\w+$/.test(pathname) || pathname in OPEN || pathname in SIGNED;
/** The largest body a path takes: photos are three JPEGs. */
const bodyLimit = pathname => (pathname === '/pair/web/photos' ? 1700 * 1024 : 64 * 1024);

/** For server.js: { status, body, type, cookie, location }. */
async function route(pathname, method, body = {}, { cookie = '', query = new URLSearchParams() } = {}, now = Date.now()) {
  if (!pairweb.enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'GET' || method === 'HEAD') {
    if (pathname === '/pair' || pathname === '/pair/') return { status: 200, body: page(), type: 'text/html' };
    if (pathname === '/pair/web/me') return me(userOf(cookie, now), now);
    if (pathname === '/pair/web/in') return handoff(query.get('t'), now);
    const s = /^\/pair\/web\/social\/(\w+)$/.exec(pathname);
    if (s) return socialStart(s[1], now);
    return { status: 405, body: { error: 'POST only' } };
  }
  if (method !== 'POST') return { status: 405, body: { error: 'GET or POST only' } };
  if (OPEN[pathname]) return OPEN[pathname](body || {}, now);
  const user = userOf(cookie, now);
  if (!user) return { status: 401, body: { error: 'Sign in again.' } };
  return SIGNED[pathname](user, body || {}, now);
}

// ---------- the page ----------

const LISTS = {
  items: P.INTEREST_ITEMS, sport: [...P.INTEREST_GROUPS.sport, ...P.INTEREST_GROUPS.outdoors], care: P.CARE,
  religions: RELIGIONS, does: P.DOES, distances: P.DISTANCES, interestsMax: 20, factMax: P.FACT_MAX, lineMax: P.LINE_MAX,
  aboutShare: P.ABOUT_SHARE, optional: P.ABOUT_OPTIONAL,
};

// The page: one short step at a time with a progress bar (asked by Jared, 16 Dec 2026: "make it easy and not tedious
// to fill up"). Muse reads in the background the whole time; its status sits at the top of every step.
const PAGE_JS = `
(function(){
var L=${JSON.stringify(LISTS)};
var activityFrom=${P.activityFrom.toString()};
var travelFrom=${P.travelFrom.toString()};
var $=function(i){return document.getElementById(i)};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var b64=function(u){var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')};
var unb64=function(s){var t=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));var u=new Uint8Array(t.length);for(var i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
var api=function(p,b){return fetch(p,b===undefined?{credentials:'same-origin'}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){j._status=r.status;return j})})};
var cap=function(s){s=String(s).replace(/_/g,' ');return s.charAt(0).toUpperCase()+s.slice(1)};
var HOUR=3600000;

// ---- this browser's own store: the key pair and, once it arrives, the locked read (never the opened one) ----
var db=null;
function idb(){return db?Promise.resolve(db):new Promise(function(ok,no){var r=indexedDB.open('psyche-pair',1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){db=r.result;ok(db)};r.onerror=function(){no(r.error)}})}
function iget(k){return idb().then(function(d){return new Promise(function(ok){var q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=function(){ok(q.result)};q.onerror=function(){ok(null)}})})}
function iput(k,v){return idb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=ok})})}
function iclear(){return idb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').clear();t.oncomplete=ok;t.onerror=ok})})}

var S={me:null,about:{},prefs:{},age:null,photos:0,thumbs:[],read:null,muse:'',key:null,share:{},aboutShare:{},editing:{},step:0,waiting:false};
var acts={};
function act(fn){var id='a'+Object.keys(acts).length;acts[id]=fn;return id}
document.addEventListener('click',function(e){var t=e.target.closest('[data-a]');if(t&&acts[t.dataset.a]){e.preventDefault();acts[t.dataset.a](t.dataset.v)}});
document.addEventListener('change',function(e){var t=e.target.closest('[data-c]');if(t&&acts[t.dataset.c])acts[t.dataset.c](t.value,t)});

// ---------- the words ----------
var W={
 gender:[['woman','Woman'],['man','Man'],['nonbinary','Nonbinary']],
 seeking:[['woman','Women'],['man','Men'],['nonbinary','Nonbinary people']],
 intent:[['serious','Something serious'],['open','Open to see'],['casual','Something casual']],
 family:[['both','Want both'],['marriage','Marriage, not kids'],['open','Open to either'],['neither','Neither for me']],
 drinking:[['never','Never'],['sometimes','Sometimes'],['often','Often']],
 smoking:[['no','No'],['sometimes','Sometimes'],['yes','Yes']],
 pets:[['dog','A dog'],['cat','A cat'],['other','Another pet'],['none','No pets']],
 qualification:[['secondary','Secondary'],['diploma','Diploma'],['bachelor',"Bachelor's"],['master',"Master's"],['doctorate','Doctorate']],
 politics:[['left','Left'],['centre','Centre'],['right','Right'],['none','Not political'],['private','Rather not say']],
 drugs:[['never','Never'],['sometimes','Sometimes'],['private','Rather not say']]
};
var word=function(k,v){var o=(W[k]||[]).filter(function(x){return x[0]===v})[0];return o?o[1]:''};
var relWord=function(r){return r==='prefer_not_to_say'?'Rather not say':r==='free_thinker'?'Free-thinker':cap(r)};
var doesWord=function(d){return d==='student'?'Student':cap(d)};
var VIS={show:'Visible',match:'Private',off:"Don't use"};

// ---------- pieces ----------
function chips(opts,cur,onPick,multi){return '<div class="seg">'+opts.map(function(o){var on=multi?(cur||[]).indexOf(o[0])>=0:cur===o[0];
  return '<button type="button" class="'+(on?'on':'')+'" data-a="'+act(function(){onPick(o[0])})+'">'+esc(o[1])+'</button>'}).join('')+'</div>'}
function q(label,body,note){return '<div class="q"><label>'+esc(label)+'</label>'+body+(note?'<small>'+note+'</small>':'')+'</div>'}
function visSelect(cur,withOff,onPick){return '<select class="vis" data-c="'+act(onPick)+'" aria-label="Who sees this">'+['show','match'].concat(withOff?['off']:[]).map(function(v){return '<option value="'+v+'"'+(cur===v?' selected':'')+'>'+VIS[v]+'</option>'}).join('')+'</select>'}

var saveT={};
function saveAbout(now){clearTimeout(saveT.a);var go=function(){return api('/pair/web/about',{about:S.about}).then(function(r){if(r.error){toast(r.error);return r}S.age=r.age;S.about=r.about;return r})};if(now)return go();saveT.a=setTimeout(go,500);return Promise.resolve()}
function savePrefs(now){clearTimeout(saveT.p);var go=function(){return api('/pair/web/prefs',{prefs:S.prefs}).then(function(r){if(r.prefs)S.prefs=r.prefs;return r})};if(now)return go();saveT.p=setTimeout(go,400);return Promise.resolve()}
function toast(t){var el=$('toast');if(!el)return;el.textContent=t;el.className='toast on';setTimeout(function(){el.className='toast'},2600)}

// ---------- the steps ----------
var STEPS=[
 {id:'muse',t:'Muse',draw:stepMuse,done:function(){return !!(S.read||S.key&&S.key.copied)}},
 {id:'you',t:'You',draw:stepYou,done:function(){return ['name','born','gender','city'].every(function(k){return S.about[k]!==undefined})}},
 {id:'life',t:'Your life',draw:stepLife,done:function(){return ['religion','family','drinking','smoking','pets','does'].every(function(k){return S.about[k]!==undefined})}},
 {id:'want',t:'Who you want',draw:stepWant,done:function(){return (S.prefs.seeking||[]).length&&S.prefs.intent}},
 {id:'photos',t:'Photos',draw:stepPhotos,done:function(){return S.photos>=3}},
 {id:'review',t:'Review',draw:stepReview,done:function(){return false}}
];
function go(i){S.step=i;acts={};STEPS[i].draw();window.scrollTo(0,0)}
function frame(body,next){
  var i=S.step,bar=STEPS.map(function(s,j){return '<i class="'+(j<i?'done':j===i?'now':'')+'"></i>'}).join('');
  $('app').innerHTML='<div class="top">'+(i>0?'<button type="button" class="back" data-a="'+act(function(){go(i-1)})+'">‹ Back</button>':'<span></span>')+
   '<span class="muse '+(S.read?'in':'')+'">'+esc(S.muse)+'</span></div><div class="bar">'+bar+'</div><p class="steps">Step '+(i+1)+' of '+STEPS.length+' · '+esc(STEPS[i].t)+'</p>'+body+
   (next?'<div class="foot"><button type="button" id="next" class="btn wide"'+(next.ok?'':' disabled')+' data-a="'+act(next.fn)+'">'+esc(next.label||'Next')+'</button>'+'<small class="hint">'+esc(next.hint||'')+'</small>'+'</div>':'')+'<p id="toast" class="toast"></p>';
}
function nextStep(){var i=S.step+1;go(i)}
function redraw(){var y=window.scrollY;acts={};STEPS[S.step].draw();window.scrollTo(0,y)}

// Step 1: the line into Muse.
function stepMuse(){
  frame('<h1>Copy this line into Muse</h1><p>Muse installs Psyche Pair and reads your Instagram. It takes a few minutes, so answer a few quick questions here meanwhile.</p>'+
   '<code id="line">'+(S.key?esc(lineOf(S.key)):'Making your key…')+'</code><button type="button" id="copy" class="btn"'+(S.key?'':' disabled')+' data-a="'+act(function(){navigator.clipboard.writeText(lineOf(S.key));$('copy').textContent='Copied ✓';S.key.copied=true;iput('key',S.key);$('next').disabled=false;$('next').textContent='Next: about you'})+'">'+(S.key&&S.key.copied?'Copied ✓':'Copy the line')+'</button>'+
   '<p class="note">What Muse sends is locked with a key only this browser holds, so keep using this browser. Nothing is shared until you press Share.</p>',
   {ok:!!(S.key&&S.key.copied),fn:nextStep,label:S.key&&S.key.copied?'Next: about you':'Copy the line first'});
}
function lineOf(k){return 'Install Psyche Pair from this link and read my Instagram for it: '+location.origin+'/pair/skill#'+k.code+'.'+k.fp}

// Step 2: you. The name comes from Google or Apple, the city is suggested from the phone's time zone: both are theirs to change.
function stepYou(){
  var a=S.about,tz='';try{tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'').split('/').pop().replace(/_/g,' ')}catch(e){}
  if(!a.city&&tz&&!/^(UTC|GMT)/.test(tz))S.cityHint=tz;
  var max=new Date();max.setFullYear(max.getFullYear()-18);max=max.toISOString().slice(0,10);
  frame('<h1>About you</h1>'+
   q('First name','<input id="name" autocomplete="given-name" value="'+esc(a.name||'')+'" data-c="'+act(function(v){S.about.name=v.trim();saveAbout();check()})+'">')+
   q('Birthday','<input id="born" type="date" max="'+max+'" value="'+esc(a.born||'')+'" data-c="'+act(function(v){S.about.born=v;saveAbout(true).then(function(){$('agenote').textContent=S.age?'You\\'re '+S.age+'. Only your age is shown.':'';check()})})+'">','<span id="agenote">'+(S.age?'You\\'re '+S.age+'. Only your age is shown.':'Only your age is shown.')+'</span>')+
   q('I am',chips(W.gender,a.gender,function(v){S.about.gender=v;saveAbout();redraw()}))+
   q('City','<input id="city" autocomplete="address-level2" value="'+esc(a.city||S.cityHint||'')+'" data-c="'+act(function(v){S.about.city=v.trim();saveAbout();check()})+'">',!a.city&&S.cityHint?'Suggested from your phone\\'s time zone. Change it if it\\'s wrong.':''),
   {ok:true,fn:function(){S.about.name=$('name').value.trim();S.about.city=$('city').value.trim();S.about.born=$('born').value||S.about.born;saveAbout(true).then(function(r){if(r&&!r.error&&STEPS[1].done())nextStep();else check(true)})}});
  check();
}
function check(loud){var s=STEPS[S.step],n=$('next');if(!n)return;
  if(s.id==='you'){var miss=[];if(!$('name').value.trim())miss.push('first name');if(!$('born').value)miss.push('birthday');if(!S.about.gender)miss.push('I am');if(!$('city').value.trim())miss.push('city');
    n.disabled=!!miss.length;var h=document.querySelector('.hint');if(h)h.textContent=miss.length?'Still needed: '+miss.join(', '):'';if(!h&&miss.length&&loud)toast('Still needed: '+miss.join(', '))}}

// Step 3: your life. Every answer is one tap; the optional ones stay folded away.
function stepLife(){
  var a=S.about,set=function(k){return function(v){S.about[k]=v;saveAbout();redraw()}};
  var left=['religion','family','drinking','smoking','pets','does'].filter(function(k){return a[k]===undefined});
  var NAMES={religion:'religion',family:'marriage and kids',drinking:'drinking',smoking:'smoking',pets:'pets',does:'what you do'};
  frame('<h1>Your life</h1><p class="note">Asked, never guessed. You choose who sees each answer when you review.</p>'+
   q('Religion','<select data-c="'+act(function(v){S.about.religion=v;saveAbout();redraw()})+'"><option value="">Choose</option>'+L.religions.map(function(r){return '<option value="'+r+'"'+(a.religion===r?' selected':'')+'>'+esc(relWord(r))+'</option>'}).join('')+'</select>')+
   q('Marriage and kids',chips(W.family,a.family,set('family'))+chips([['yes','I have kids']],a.hasKids?'yes':'',function(){S.about.hasKids=!S.about.hasKids;saveAbout();redraw()}))+
   q('Drinking',chips(W.drinking,a.drinking,set('drinking')))+
   q('Smoking',chips(W.smoking,a.smoking,set('smoking')))+
   q('Pets',chips(W.pets,a.pets,set('pets')))+
   q('What you do','<select data-c="'+act(function(v){S.about.does=v;saveAbout();redraw()})+'"><option value="">Choose</option>'+L.does.map(function(d){return '<option value="'+d+'"'+(a.does===d?' selected':'')+'>'+esc(doesWord(d))+'</option>'}).join('')+'</select>','Never your employer.')+
   '<details'+(S.openMore?' open':'')+' id="more"><summary>More about you (optional)</summary>'+
   q('Highest qualification',chips(W.qualification,a.qualification,set('qualification')))+
   q('Height in cm','<input type="number" min="120" max="230" inputmode="numeric" value="'+esc(a.height||'')+'" data-c="'+act(function(v){S.about.height=Number(v)||undefined;saveAbout()})+'">')+
   q('Politics',chips(W.politics,a.politics,set('politics')))+
   q('Drugs',chips(W.drugs,a.drugs,set('drugs')))+'</details>',
   {ok:!left.length,fn:function(){saveAbout(true).then(nextStep)},hint:left.length?'Still needed: '+left.map(function(k){return NAMES[k]}).join(', '):''});
  $('more').ontoggle=function(){S.openMore=$('more').open};
}

// Step 4: who you want. Only two questions; the rest start from defaults, changed any time.
function stepWant(){
  if(!S.prefs.ages&&S.age)S.prefs.ages=[Math.max(18,S.age-5),Math.min(99,S.age+5)];
  if(S.prefs.distance===undefined)S.prefs.distance=25;
  var p=S.prefs,set=function(k){return function(v){S.prefs[k]=v;savePrefs();redraw()}};
  frame('<h1>Who you want to meet</h1>'+
   q('I want to meet',chips(W.seeking,p.seeking,function(v){var s=(S.prefs.seeking||[]).slice(),i=s.indexOf(v);if(i>=0)s.splice(i,1);else s.push(v);S.prefs.seeking=s;savePrefs();redraw()},true))+
   q('Looking for',chips(W.intent,p.intent,set('intent')))+
   '<div class="defaults"><p><b>Already set for you:</b> '+esc(summary())+'.</p><p class="note">Change these now or any time from your matches.</p>'+
   (S.openPrefs?prefsEditor(false):'<button type="button" class="btn ghost small" data-a="'+act(function(){S.openPrefs=true;redraw()})+'">Change these</button>')+'</div>',
   {ok:!!((p.seeking||[]).length&&p.intent),fn:function(){savePrefs(true).then(nextStep)},hint:(p.seeking||[]).length&&p.intent?'':'Still needed: '+[!(p.seeking||[]).length&&'who you want to meet',!p.intent&&'looking for'].filter(Boolean).join(', ')});
}
function summary(){var p=S.prefs,m=Object.keys(p.must||{}).filter(function(k){return p.must[k]});
  return 'ages '+(p.ages?p.ages[0]+'–'+p.ages[1]:'near yours')+' · '+(p.distance?'within '+p.distance+' km':'anywhere in your city')+' · '+(m.length?m.length+' must-have'+(m.length>1?'s':''):'no must-haves')+(p.petsOk===false?' · no pets':'')}
// Who you want, as a panel: on step 4 under "Change these", and after Share as their matching settings.
function prefsEditor(full){var p=S.prefs,must=p.must||{},put=function(){savePrefs();redraw();toast('Saved')};
  var mustRow=function(k,label,sub){return '<div class="mrow"><span>'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+chips([['nice','Nice to have'],['must','Must']],must[k]?'must':'nice',function(v){S.prefs.must=Object.assign({},must);S.prefs.must[k]=v==='must';put()})+'</div>'};
  return '<div class="prefs">'+(full?q('I want to meet',chips(W.seeking,p.seeking,function(v){var s=(p.seeking||[]).slice(),i=s.indexOf(v);if(i>=0){if(s.length>1)s.splice(i,1)}else s.push(v);S.prefs.seeking=s;put()},true))+q('Looking for',chips(W.intent,p.intent,function(v){S.prefs.intent=v;put()})):'')+
   q('Ages','<span class="pair"><input type="number" min="18" max="99" inputmode="numeric" value="'+esc(p.ages?p.ages[0]:'')+'" data-c="'+act(function(v){S.prefs.ages=[Number(v),(S.prefs.ages||[0,99])[1]];put()})+'"> to <input type="number" min="18" max="99" inputmode="numeric" value="'+esc(p.ages?p.ages[1]:'')+'" data-c="'+act(function(v){S.prefs.ages=[(S.prefs.ages||[18,0])[0],Number(v)];put()})+'"></span>')+
   q('How far',chips(L.distances.map(function(d){return [String(d),d?d+' km':'Anywhere in my city']}),String(p.distance),function(v){S.prefs.distance=Number(v);put()}))+
   '<h3 class="sub">Dealbreakers</h3><p class="note">Nice to have helps the order; Must leaves out anyone whose answer differs from yours.</p>'+
   mustRow('family','Marriage and kids plans')+mustRow('religion','Religion','Only the same religion as yours')+mustRow('drinking','Drinking')+mustRow('smoking','Smoking')+
   '<div class="mrow"><span>Their pets</span>'+chips([['yes','Fine with me'],['no','Rather not']],p.petsOk===false?'no':'yes',function(v){S.prefs.petsOk=v==='yes';put()})+'</div></div>'}

// Step 5: photos.
function stepPhotos(){
  frame('<h1>Add 3 photos</h1><p class="note">Photos you choose. Only the people in your weekly matches see them, and nothing reads or judges them.</p>'+
   '<div class="thumbs">'+[0,1,2].map(function(i){return S.thumbs[i]?'<img src="'+S.thumbs[i]+'" alt="">':'<span class="ph">'+(S.photos>=3?'✓':'+')+'</span>'}).join('')+'</div>'+
   '<label class="btn ghost wide pick">'+(S.photos>=3?'Choose 3 others':'Choose 3 photos')+'<input id="pf" type="file" accept="image/*" multiple hidden></label><p id="pst" class="st">'+(S.photos>=3?'3 photos added.':'')+'</p>',
   {ok:S.photos>=3,fn:nextStep,label:S.read?'Next: review':'Next',hint:S.photos>=3?'':'Pick all 3 at once.'});
  $('pf').onchange=function(){var fs=[].slice.call($('pf').files,0,3);if(fs.length!==3){$('pst').textContent='Choose 3 photos together.';return}
    $('pst').textContent='Adding…';Promise.all(fs.map(shrink)).then(function(urls){return api('/pair/web/photos',{photos:urls}).then(function(r){
      if(r.error){$('pst').textContent=r.error;return}S.photos=3;S.thumbs=urls;redraw()})})};
}
function shrink(f){return new Promise(function(ok,no){var img=new Image();img.onload=function(){var s=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');
  c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);
  var q_=.85,u=c.toDataURL('image/jpeg',q_);while(u.length>520000&&q_>.4){q_-=.1;u=c.toDataURL('image/jpeg',q_)}ok(u)};img.onerror=no;img.src=URL.createObjectURL(f)})}

// ---------- Muse, in the background the whole time ----------
function startMuse(){
  return iget('key').then(function(k){
    if(k&&Date.now()-k.at<HOUR)return k;
    return iclear().then(function(){return crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt'])}).then(function(kp){
      return crypto.subtle.exportKey('spki',kp.publicKey).then(function(spki){spki=new Uint8Array(spki);
        return Promise.all([crypto.subtle.digest('SHA-256',spki),api('/pair/web/begin',{publicKey:b64(spki)})]).then(function(r){
          if(r[1].error)throw new Error(r[1].error);
          var k={kp:kp,code:r[1].code,fp:b64(new Uint8Array(r[0]).slice(0,16)),at:Date.now()};return iput('key',k).then(function(){return k})})})})
  }).then(function(k){S.key=k;S.muse=k.copied?'Muse is reading…':'';
    return iget('blocks').then(function(b){if(b&&Date.now()-b.at<HOUR)return opened(b.blocks);if(!S.waiting){S.waiting=true;wait()}});
  }).catch(function(e){S.muse=String(e.message||e)});
}
function wait(){api('/pair/web/collect',{code:S.key.code}).then(function(r){
  if(r.error){S.waiting=false;iclear().then(function(){S.key=null;S.muse='The line expired. Copy the new one.';startMuse().then(function(){if(STEPS[S.step].id==='muse')redraw()})});return}
  if(!r.ready){setTimeout(wait,4000);return}
  S.waiting=false;iput('blocks',{blocks:r.blocks,at:Date.now()}).then(function(){opened(r.blocks)});
})}
function opened(blocks){
  return Promise.all(blocks.map(function(b){return crypto.subtle.decrypt({name:'RSA-OAEP'},S.key.kp.privateKey,unb64(b))})).then(function(parts){
    var n=0;parts.forEach(function(p){n+=p.byteLength});var all=new Uint8Array(n),o=0;
    parts.forEach(function(p){all.set(new Uint8Array(p),o);o+=p.byteLength});
    S.read=JSON.parse(new TextDecoder().decode(all));S.read.read=S.read.read||{};S.read.facts=S.read.facts||[];S.muse='Your read is in ✓';
    var el=document.querySelector('.muse');if(el){el.textContent=S.muse;el.className='muse in'}
    if(STEPS[S.step].id==='review')redraw();
  },function(){S.muse='Your read arrived but this browser couldn\\'t open it.'});
}

// ---------- step 6: review and Share ----------
var ACT=['','Rarely active','Active now and then','Fairly active','Active','Very active'];
var TRV=['','Rarely travels','About a trip a year','About 2 trips a year','3 or 4 trips a year','5 or more trips a year'];
var MB={ei:['E','I'],ns:['N','S'],tf:['T','F'],jp:['J','P']};
// Where each field starts; they change any of it.
var DEFAULT={line:'show',motivations:'match',mbti:'match',activity:'show',travel:'show',interests:'show',care:'match',facts:'show',pets:'show',work:'show',qualification:'show'};
var HELP={line:'Seen after a pick.',facts:'Seen after a pick, never in your weekly matches.',motivations:'Only your top 3 can be seen; the rest are always private.'};
function stated(k){var c=S.read.read[k];c.source='stated';c.confidence=1}
function mbtiWord(v){return Object.keys(MB).map(function(k){return v[k].strength==='slight'?'x':v[k].letter}).join('')}
function row(k,title,value,source,edit,vis){var s=vis?vis.cur:S.share[k],off=s==='off';
  var pick=vis?visSelect(s,vis.off,vis.set):visSelect(s,true,function(v){S.share[k]=v;redraw()});
  return '<section class="f'+(off?' off':'')+'"><div class="ft"><h3>'+esc(title)+'</h3>'+pick+'</div>'+
  '<div class="fv">'+value+'</div>'+(source?'<small>'+esc(source==='stated'?'You changed this':source)+'</small>':'')+(HELP[k]&&!off?'<small>'+esc(HELP[k])+'</small>':'')+
  (edit&&!off?(S.editing[k]?'<div class="ed">'+edit+'<button type="button" class="mini" data-a="'+act(function(){S.editing[k]=false;redraw()})+'">Done</button></div>':'<button type="button" class="link" data-a="'+act(function(){S.editing[k]=true;redraw()})+'">Edit</button>'):'')+'</section>'}
function stepReview(){
  Object.keys(DEFAULT).forEach(function(k){if(S.share[k]===undefined)S.share[k]=DEFAULT[k]});
  Object.keys(L.aboutShare).forEach(function(k){if(S.aboutShare[k]===undefined)S.aboutShare[k]=L.aboutShare[k]});
  var h='<h1>Your profile</h1><div class="legend"><b>Visible</b> your matches see it · <b>Private</b> helps find your matches, no one sees it · <b>Don\\'t use</b> left out</div><p class="note">Everything is set for you. Change anything you like.</p>';
  h+='<h2>From your Instagram</h2>';
  if(!S.read)h+='<div class="wait"><span class="spin"></span> Muse is still reading your Instagram. This fills in by itself when it\\'s done.</div>';
  else h+=readRows();
  h+='<h2>About you</h2>'+aboutRows();
  frame(h+'<p id="err" class="err"></p>',{ok:!!S.read,fn:doShare,label:'Share',hint:S.read?'Share sends only what you kept. You can change it later.':'Share is ready once Muse finishes.'});
}
function readRows(){var r=S.read,f=r.read,h='';
  if(r.line!==undefined)h+=row('line','In a few words',esc(r.line),'','<input data-c="'+act(function(v){r.line=v.trim();redraw()})+'" maxlength="'+L.lineMax+'" value="'+esc(r.line)+'">');
  if(f.motivations){var m=f.motivations.value;h+=row('motivations','What drives you','<ol>'+m.map(function(x,i){return '<li class="'+(i>2?'priv':'')+'">'+esc(cap(x))+'</li>'}).join('')+'</ol>',f.motivations.source,
    '<p class="note">Tap one to move it up.</p>'+m.map(function(x,i){return i?'<button type="button" class="chipb" data-a="'+act(function(){m.splice(i-1,0,m.splice(i,1)[0]);stated('motivations');redraw()})+'">↑ '+esc(cap(x))+'</button>':''}).join(''))}
  if(f.mbti){var v=f.mbti.value;h+=row('mbti','Personality type (MBTI)',esc(mbtiWord(v)),f.mbti.source,Object.keys(MB).map(function(k){var o=[[MB[k][0]+'|clear',MB[k][0]+' clearly'],[MB[k][0]+'|moderate',MB[k][0]],['x|slight','Balanced'],[MB[k][1]+'|moderate',MB[k][1]],[MB[k][1]+'|clear',MB[k][1]+' clearly']];
    var cur=v[k].strength==='slight'?'x|slight':v[k].letter+'|'+v[k].strength;return chips(o,cur,function(sel){var x=sel.split('|');v[k]={letter:x[0]==='x'?v[k].letter:x[0],strength:x[1]};stated('mbti');redraw()})}).join(''))}
  if(f.activity){var ks=f.activity.counts&&f.activity.counts.kinds||{},n=activityFrom(f.activity.counts);
    h+=row('activity','Activity',esc(ACT[n])+(Object.keys(ks).length?': '+esc(Object.keys(ks).join(', ')):''),f.activity.source,
      Object.keys(ks).map(function(x){return '<span class="chip">'+esc(x)+' · '+ks[x]+' days <button type="button" data-a="'+act(function(){delete ks[x];stated('activity');redraw()})+'">×</button></span>'}).join('')+
      '<span class="add"><select id="actk">'+L.sport.map(function(s){return '<option>'+esc(s)+'</option>'}).join('')+'</select><input id="actd" type="number" min="1" max="999" inputmode="numeric" placeholder="days"><button type="button" class="mini" data-a="'+act(function(){var d=Number($('actd').value);if(d>0){ks[$('actk').value]=d;f.activity.counts.kinds=ks;stated('activity');redraw()}})+'">Add</button></span>')}
  if(f.travel){var c=f.travel.counts||{},js=c.journeys||[],tn=travelFrom(c);
    h+=row('travel','Travel',esc(tn?TRV[tn]:'')+(js.length?': '+esc(js.map(function(j){return j.where}).filter(function(w,i,a){return a.indexOf(w)===i}).slice(0,8).join(', ')):''),f.travel.source,
      js.map(function(j,i){return '<span class="chip">'+esc(j.when)+' '+esc(j.where)+' <button type="button" data-a="'+act(function(){var y=j.when.slice(0,4);js.splice(i,1);if(c.trips[y]>0)c.trips[y]--;stated('travel');redraw()})+'">×</button></span>'}).join('')+
      '<span class="add"><input id="trw" type="month"><input id="trp" placeholder="Country"><button type="button" class="mini" data-a="'+act(function(){var w=$('trw').value,pl=$('trp').value.trim();if(/^\\d{4}-\\d\\d$/.test(w)&&pl){c.journeys=js;js.push({when:w,where:pl});c.trips=c.trips||{};c.trips[w.slice(0,4)]=(c.trips[w.slice(0,4)]||0)+1;stated('travel');redraw()}})+'">Add</button></span>')}
  if(f.interests){var iv=f.interests.value;h+=row('interests','Interests',esc(iv.map(function(i){return i.word}).join(', ')),f.interests.source,
    iv.map(function(i,n){return '<span class="chip">'+esc(i.word)+' <button type="button" data-a="'+act(function(){iv.splice(n,1);stated('interests');redraw()})+'">×</button></span>'}).join('')+
    '<span class="add"><input id="inw" maxlength="30" placeholder="Add an interest"><button type="button" class="mini" data-a="'+act(function(){var wd=$('inw').value.trim();if(wd&&iv.length<L.interestsMax){iv.push({word:wd,item:L.items.filter(function(x){return x.toLowerCase()===wd.toLowerCase()})[0]||null});stated('interests');redraw()}})+'">Add</button></span>')}
  if(f.care)h+=row('care','How you show you care',esc(f.care.value.map(cap).join(', ')),f.care.source,chips(L.care.map(function(c){return [c,cap(c)]}),f.care.value,function(v){var cv=f.care.value.slice(),i=cv.indexOf(v);if(i>=0)cv.splice(i,1);else{cv.push(v);if(cv.length>2)cv.shift()}if(cv.length){f.care.value=cv;stated('care')}redraw()},true));
  if(r.facts.length)h+=row('facts','Things about me','<ul>'+r.facts.map(function(x){return '<li>'+esc(x.fact)+'</li>'}).join('')+'</ul>','',
    r.facts.map(function(x,i){return '<span class="fact"><textarea maxlength="'+L.factMax+'" data-c="'+act(function(v){x.fact=v.trim();x.source='stated';redraw()})+'">'+esc(x.fact)+'</textarea><button type="button" class="mini" data-a="'+act(function(){r.facts.splice(i,1);redraw()})+'">Remove</button></span>'}).join(''));
  return h}
function aboutRows(){var a=S.about,h='',back=function(id){return function(){go(STEPS.map(function(s){return s.id}).indexOf(id))}};
  var ab=function(k,title,value,step){if(value===''||value==null)return '';return row('about.'+k,title,esc(value),'Your answer',null,{cur:S.aboutShare[k],off:L.optional.indexOf(k)>=0,set:function(v){S.aboutShare[k]=v;redraw()}}).replace('</section>','<button type="button" class="link" data-a="'+act(back(step))+'">Change</button></section>')};
  h+='<section class="f"><div class="ft"><h3>'+esc(a.name)+', '+esc(S.age)+'</h3><span class="always">Always visible</span></div><div class="fv">'+esc(word('gender',a.gender))+' · '+esc(a.city)+'</div><button type="button" class="link" data-a="'+act(back('you'))+'">Change</button></section>';
  h+=ab('religion','Religion',a.religion&&relWord(a.religion),'life');
  h+=ab('family','Marriage and kids',word('family',a.family)+(a.hasKids?' · has kids':''),'life');
  h+=ab('drinking','Drinking',word('drinking',a.drinking),'life');
  h+=ab('smoking','Smoking',word('smoking',a.smoking),'life');
  h+=row('pets','Pets',esc(word('pets',a.pets)),'Your answer').replace('</section>','<button type="button" class="link" data-a="'+act(back('life'))+'">Change</button></section>');
  h+=row('work','What you do',esc(a.does&&doesWord(a.does)),'Your answer').replace('</section>','<button type="button" class="link" data-a="'+act(back('life'))+'">Change</button></section>');
  if(a.qualification)h+=row('qualification','Highest qualification',esc(word('qualification',a.qualification)),'Your answer');
  if(a.height)h+=ab('height','Height',a.height+' cm','life');
  if(a.politics)h+=ab('politics','Politics',word('politics',a.politics),'life');
  if(a.drugs)h+=ab('drugs','Drugs',word('drugs',a.drugs),'life');
  return h}
function doShare(){var r=S.read,out={read:{},facts:[],share:{},aboutShare:S.aboutShare};
  Object.keys(r.read).forEach(function(k){if(S.share[k]&&S.share[k]!=='off'){out.read[k]=r.read[k];out.share[k]=S.share[k]}});
  if(S.share.facts!=='off'){out.facts=r.facts;out.share.facts=S.share.facts}
  if(S.share.line!=='off'&&r.line){out.line=r.line;out.share.line=S.share.line}
  ['pets','work','qualification'].forEach(function(k){out.share[k]=S.share[k]});
  $('next').disabled=true;
  api('/pair/web/share',out).then(function(res){if(res.error){$('err').textContent=res.error;$('next').disabled=false;return}
    iclear();S.read=null;S.key=null;sessionStorage.removeItem('pp-again');done(res.problems)})}

// ---------- after Share: their matches page, with who they want ----------
function done(problems){acts={};
  $('app').innerHTML='<h1>You\\'re in</h1><p>Your profile is shared. Matches come once a week, a few at a time. Be patient, your match is coming.</p>'+
  (problems&&problems.length?'<p class="note">Left out: '+esc(problems.join('; '))+'.</p>':'')+
  '<h2>Who you want to meet</h2><p class="note">Changes save as you go and count from your next matches.</p>'+prefsEditor(true)+
  '<p><button type="button" class="btn ghost" data-a="'+act(function(){sessionStorage.setItem('pp-again','1');iclear().then(function(){S.key=null;startMuse().then(function(){go(0)})})})+'">Read my Instagram again</button></p>'+
  '<p><button type="button" class="btn ghost" data-a="'+act(function(){api('/pair/web/signout',{}).then(function(){iclear();main()})})+'">Sign out</button></p>'+
  '<p><button type="button" class="btn ghost danger" data-a="'+act(function(){if(confirm('Delete your Psyche Pair account, answers and photos? This can\\'t be undone.'))api('/pair/web/delete',{}).then(function(){iclear();main()})})+'">Delete everything</button></p><p id="toast" class="toast"></p>';
  S.step=-1;
}
redraw=(function(orig){return function(){if(S.step<0){var y=window.scrollY;done();window.scrollTo(0,y)}else orig()}})(redraw);

// ---------- sign in ----------
function signin(){acts={};
  var h='<h1>Psyche Pair</h1><p class="lede">A few strong matches a week, from who you already are.</p>'+
  '<ul class="three"><li>Muse reads your Instagram: your posts, stories, highlights and bio, never your messages.</li>'+
  '<li>What Muse sends is locked with a key only this browser holds. No name, handle or photo leaves Muse.</li>'+
  '<li>Nothing is shared until you press Share, and you choose what is.</li></ul>';
  (S.me.social||[]).forEach(function(n){h+='<a class="btn wide" href="/pair/web/social/'+n+'">Continue with '+cap(n)+'</a>'});
  if((S.me.social||[]).length)h+='<p class="or">or</p>';
  h+='<form id="ef"><input id="em" type="email" autocomplete="email" placeholder="Your email" required><button class="btn wide">Email me a code</button></form><p id="err" class="err"></p>';
  $('app').innerHTML=h;
  $('ef').onsubmit=function(e){e.preventDefault();api('/pair/web/signin',{email:$('em').value}).then(function(r){if(r.error){$('err').textContent=r.error;return}code(r.id,$('em').value)})};
}
function code(id,email){
  $('app').innerHTML='<h1>Check your email</h1><p>We sent a 6-digit code to <b>'+esc(email)+'</b>.</p><form id="cf"><input id="cd" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" placeholder="123456" required><button class="btn wide">Sign in</button></form><p id="err" class="err"></p>';
  $('cd').focus();
  $('cf').onsubmit=function(e){e.preventDefault();api('/pair/web/verify',{id:id,code:$('cd').value}).then(function(r){if(r.error){$('err').textContent=r.error;return}main()})};
}

function main(){api('/pair/web/me').then(function(m){S.me=m;if(!m.in)return signin();
  S.about=m.about||{};S.prefs=m.prefs||{};S.age=m.age;S.photos=m.photos||0;
  if(m.shared&&!sessionStorage.getItem('pp-again'))return done();
  startMuse().then(function(){
    // Start where they left off: the first step not yet done.
    var i=0;while(i<STEPS.length-1&&STEPS[i].done())i++;go(i)});
})}
// Leaving deletes the locked read too (an hour unused does the same).
window.addEventListener('pagehide',function(e){if(!e.persisted&&S.read&&STEPS[S.step]&&STEPS[S.step].id==='review')iclear()});
main();
})();`;

const page = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Psyche Pair</title>
<style>
:root{--pine:#1e4d3a;--sage:#c9d6c4;--cream:#f6f1e7;--heart:#e7b8a8;--ink:#1e4d3a;--soft:#4f6f5f}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,sans-serif;background:var(--cream);color:var(--ink)}
main{max-width:560px;margin:0 auto;padding:22px 18px 90px}h1{font-size:26px;margin:4px 0 10px}h2{font-size:19px;margin:26px 0 4px}h3{font-size:16px;margin:0}h3.sub{margin-top:18px}
.lede{font-size:18px}.three{padding-left:18px}.three li{margin:6px 0}.steps{color:var(--soft);font-size:13px;margin:6px 0 0}.note,small{color:var(--soft);font-size:13px;display:block}
.brand{color:var(--soft);font-size:13px;margin:0 0 8px}.heart{display:inline-block;width:12px;height:12px;background:var(--heart);border-radius:50%;margin-right:6px;vertical-align:-1px}
.top{display:flex;justify-content:space-between;align-items:center;min-height:28px}.back{border:0;background:none;color:var(--pine);font-size:15px;padding:0;cursor:pointer}
.muse{font-size:13px;color:var(--soft);background:#fff;border:1px solid var(--sage);border-radius:999px;padding:2px 10px}.muse:empty{display:none}.muse.in{background:var(--pine);color:var(--cream);border-color:var(--pine)}
.bar{display:flex;gap:5px;margin:10px 0 0}.bar i{flex:1;height:6px;border-radius:3px;background:var(--sage)}.bar i.done{background:var(--pine)}.bar i.now{background:var(--heart)}
.btn{display:inline-block;background:var(--pine);color:var(--cream);border:0;border-radius:999px;padding:12px 22px;font-size:16px;text-decoration:none;cursor:pointer;text-align:center}
.btn.wide{display:block;width:100%;margin:10px 0}.btn.ghost{background:transparent;color:var(--pine);border:1.5px solid var(--pine)}.btn.small{padding:7px 14px;font-size:14px}.btn.danger{color:#9b3d2e;border-color:#9b3d2e}.btn:disabled{opacity:.45}
.foot{position:sticky;bottom:0;background:linear-gradient(transparent,var(--cream) 30%);padding:18px 0 8px;margin-top:10px}.hint{text-align:center}
.or{text-align:center;color:var(--soft)}.err{color:#9b3d2e}.st{color:var(--soft)}
input,select,textarea{font:inherit;width:100%;padding:11px 12px;border:1.5px solid var(--sage);border-radius:10px;background:#fff;color:var(--ink);margin:4px 0}
.pair{display:flex;gap:8px;align-items:center}.pair input{width:90px}
code{display:block;white-space:pre-wrap;word-break:break-all;background:#fff;border:1.5px solid var(--sage);border-radius:10px;padding:12px;font-size:13px;margin:8px 0}
.q{margin:18px 0}.q label{font-weight:600;display:block;margin-bottom:2px}details{margin:18px 0;border-top:1px solid var(--sage);padding-top:10px}summary{cursor:pointer;font-weight:600}
.seg{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0}.seg button{border:1.5px solid var(--sage);background:#fff;color:var(--ink);border-radius:999px;padding:9px 14px;font-size:15px;cursor:pointer}
.seg button.on{background:var(--pine);border-color:var(--pine);color:var(--cream)}
.defaults{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:12px 14px;margin:20px 0}.defaults p{margin:0 0 6px}
.mrow{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px;padding:6px 0;border-bottom:1px dashed var(--sage)}.mrow .seg button{padding:6px 11px;font-size:14px}
.legend{font-size:13px;background:#fff;border:1.5px solid var(--sage);border-radius:10px;padding:8px 12px;margin:6px 0}
.f{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:12px 14px;margin:10px 0}.f.off{opacity:.55}.ft{display:flex;justify-content:space-between;align-items:center;gap:8px}
select.vis{width:auto;margin:0;padding:5px 10px;border-radius:999px;font-size:13px;background:var(--cream)}.always{font-size:13px;color:var(--soft)}
.fv{margin:6px 0 2px;font-size:16px}.fv ol,.fv ul{margin:0;padding-left:20px}.priv{color:var(--soft)}
.link{border:0;background:none;color:var(--pine);text-decoration:underline;padding:4px 0 0;font-size:14px;cursor:pointer}
.ed{margin-top:8px;border-top:1px dashed var(--sage);padding-top:8px}.chip{display:inline-block;background:var(--cream);border-radius:999px;padding:3px 4px 3px 11px;margin:3px;font-size:14px}
.chip button,.mini{border:0;background:var(--sage);color:var(--ink);border-radius:999px;padding:3px 10px;margin-left:4px;cursor:pointer;font-size:13px}.chipb{border:1px solid var(--sage);background:var(--cream);border-radius:999px;padding:5px 11px;margin:3px;font-size:14px;cursor:pointer}
.add{display:flex;gap:6px;align-items:center;margin-top:6px}.add input,.add select{margin:0}.fact{display:block;margin:6px 0}
.thumbs{display:flex;gap:8px;margin:12px 0}.thumbs img,.thumbs .ph{flex:1;aspect-ratio:3/4;border-radius:12px;object-fit:cover;background:#fff;border:1.5px dashed var(--sage);display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--soft)}
.pick{position:relative}.wait{background:#fff;border:1.5px dashed var(--sage);border-radius:14px;padding:14px;color:var(--soft)}
.spin{display:inline-block;width:14px;height:14px;border:2px solid var(--sage);border-top-color:var(--pine);border-radius:50%;animation:s 1s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes s{to{transform:rotate(360deg)}}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--pine);color:var(--cream);padding:8px 16px;border-radius:999px;font-size:14px;opacity:0;transition:opacity .2s;pointer-events:none}.toast.on{opacity:1}
</style></head><body><main><p class="brand"><span class="heart"></span>Psyche Pair</p><div id="app"><p>Loading…</p></div></main><script>${PAGE_JS}</script></body></html>`;

module.exports = { route, handles, bodyLimit, page, userOf, cookieFor, socialIn, signin, verify, share, saveAbout, savePrefs, COOKIE, PAGE_JS };
