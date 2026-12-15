// Psyche Pair from the website, build steps 3 and 4 (PLAN.md "Psyche Pair from the website", docs/pair-principles.md):
// the three onboarding screens at /pair.
//
//   1. Sign in: Google or Apple in one tap, an emailed code as the fallback. Only a proved email is used, and it lives
//      apart from the profile (store.emailKey), as for every PsycheAI account.
//   2. One line into Muse, and the questions only they can answer while Muse reads: basics, intent, dealbreakers, pets,
//      work, qualification, the optional ones, their Instagram handle (for the mutual swap only) and 3 photos. Each
//      answer is saved as they go, as stated (lib/pairschema.js validateBasics).
//   3. Review and Share: the browser opens the locked read (lib/pairweb.js) with the key only it holds, shows each field
//      in words, and they set each to Show, Match only or Off, and change any value (which makes it stated). Share sends
//      only what is on; Off is never sent. The locked read is kept in this browser until then, and deleted on Share,
//      on leaving or after an hour.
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
  return { status: 302, location: social.startUrl(name, reqId, nonce) };
}

/** From lib/oauth.js once Google or Apple proved the email: a one-time handoff back to /pair, which sets the cookie. */
function socialIn(email, now = Date.now()) {
  const user = accountFor(email, now);
  if (!user) return { status: 503, html: '<p>Psyche Pair is busy right now. Try again in a few minutes.</p>' };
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

// ---------- their answers, photos and Share ----------

function me(user) {
  if (!user) return { status: 200, body: { in: false, social: social.available() } };
  const pw = pairOf(user);
  const { basics, missing } = P.validateBasics(pw.basics);
  return { status: 200, body: { in: true, basics, missing, photos: photos.countOf(user), shared: !!pw.sharedAt, sharedAt: pw.sharedAt || null } };
}

function saveBasics(user, body) {
  const { basics, missing } = P.validateBasics({ ...pairOf(user).basics, ...(body.basics || {}) });
  setPair(user, { basics });
  return { status: 200, body: { ok: true, basics, missing } };
}

async function savePhotos(user, body) {
  const list = Array.isArray(body.photos) ? body.photos.map(photos.fromDataUrl) : [];
  if (list.length !== photos.COUNT || list.some(b => !b)) return { status: 400, body: { error: `Add ${photos.COUNT} photos, each a JPEG under ${Math.round(photos.MAX_BYTES / 1024)} KB.` } };
  const out = await photos.save(user.id, list);
  return out.error ? { status: 400, body: out } : { status: 200, body: { ok: true, photos: photos.COUNT } };
}

/**
 * Share: what the review screen kept (Off is never sent) and their stated answers, checked again here. Pets, work and
 * qualification come from their answers on this site, never from the browser's copy. Needs every basic, 18 or over,
 * and 3 photos.
 */
function share(user, body, now = Date.now()) {
  const { basics, missing } = P.validateBasics(pairOf(user).basics);
  if (missing.length) return { status: 400, body: { error: 'Answer the questions first.', missing } };
  if (photos.countOf(user) < photos.COUNT) return { status: 400, body: { error: `Add ${photos.COUNT} photos first.` } };
  const stated = {};
  if (basics.pets) stated.pets = basics.pets;
  if (basics.work) stated.work = basics.work;
  if (basics.qualification) stated.qualification = basics.qualification;
  const { profile, problems } = P.validatePairProfile({ read: body.read || {}, stated, facts: body.facts, line: body.line, share: body.share || {} });
  // Off is never kept, even if a browser sends the field anyway.
  for (const k of P.SHAREABLE) {
    if ((body.share || {})[k] !== 'off') continue;
    delete profile.read[k]; delete profile.stated[k]; delete profile.share[k];
    if (k === 'facts') profile.facts = [];
    if (k === 'line') delete profile.line;
  }
  const { handle, ...rest } = basics;
  profile.basics = rest;      // the filters (lib/pairscore.js ruledOut); the handle stays apart, for a mutual yes only
  setPair(user, { profile, sharedAt: now });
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
const SIGNED = { '/pair/web/basics': saveBasics, '/pair/web/photos': savePhotos, '/pair/web/share': share, '/pair/web/delete': deleteAll, '/pair/web/signout': signout };
const handles = pathname => pathname === '/pair' || pathname === '/pair/' || pathname === '/pair/web/me' || pathname === '/pair/web/in' ||
  /^\/pair\/web\/social\/\w+$/.test(pathname) || pathname in OPEN || pathname in SIGNED;
/** The largest body a path takes: photos are three JPEGs. */
const bodyLimit = pathname => (pathname === '/pair/web/photos' ? 1700 * 1024 : 64 * 1024);

/** For server.js: { status, body, type, cookie, location }. */
async function route(pathname, method, body = {}, { cookie = '', query = new URLSearchParams() } = {}, now = Date.now()) {
  if (!pairweb.enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'GET' || method === 'HEAD') {
    if (pathname === '/pair' || pathname === '/pair/') return { status: 200, body: page(), type: 'text/html' };
    if (pathname === '/pair/web/me') return me(userOf(cookie, now));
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
  items: P.INTEREST_ITEMS, sport: [...P.INTEREST_GROUPS.sport, ...P.INTEREST_GROUPS.outdoors], care: P.CARE, motivations: P.MOTIVATIONS,
  religions: RELIGIONS, workKinds: P.WORK_KINDS, distances: P.DISTANCES, interestsMax: 20, factMax: P.FACT_MAX, lineMax: P.LINE_MAX,
};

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

var state={me:null,basics:{},missing:[],photos:0,read:null,share:{},code:null};

function main(){api('/pair/web/me').then(function(m){state.me=m;if(!m.in)return signin();state.basics=m.basics||{};state.missing=m.missing||[];state.photos=m.photos||0;
  if(m.shared&&!sessionStorage.getItem('pp-again'))return done();step2()})}

// ---------- screen 1: sign in ----------
function signin(){
  var h='<h1>Psyche Pair</h1><p class="lede">A few strong matches a week, from who you already are.</p>'+
  '<ul class="three"><li>Muse reads your Instagram: your posts, stories, highlights and bio, never your messages.</li>'+
  '<li>What Muse sends is locked with a key only this browser holds. No name, handle or photo leaves Muse.</li>'+
  '<li>Nothing is shared until you press Share, and you choose what is.</li></ul>';
  (state.me.social||[]).forEach(function(n){h+='<a class="btn wide" href="/pair/web/social/'+n+'">Continue with '+cap(n)+'</a>'});
  if((state.me.social||[]).length)h+='<p class="or">or</p>';
  h+='<form id="ef"><input id="em" type="email" autocomplete="email" placeholder="Your email" required><button class="btn wide">Email me a code</button></form><p id="err" class="err"></p>';
  $('app').innerHTML=h;
  $('ef').onsubmit=function(e){e.preventDefault();api('/pair/web/signin',{email:$('em').value}).then(function(r){if(r.error){$('err').textContent=r.error;return}code(r.id,$('em').value)})};
}
function code(id,email){
  $('app').innerHTML='<h1>Check your email</h1><p>We sent a 6-digit code to <b>'+esc(email)+'</b>.</p><form id="cf"><input id="cd" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" placeholder="123456" required><button class="btn wide">Sign in</button></form><p id="err" class="err"></p>';
  $('cd').focus();
  $('cf').onsubmit=function(e){e.preventDefault();api('/pair/web/verify',{id:id,code:$('cd').value}).then(function(r){if(r.error){$('err').textContent=r.error;return}main()})};
}

// ---------- screen 2: the line, and the questions while Muse reads ----------
function step2(){
  $('app').onclick=null;$('app').onchange=null;
  $('app').innerHTML='<p class="steps">2 of 3</p><h1>Copy this line into Muse</h1>'+
  '<p>Muse installs Psyche Pair and reads your Instagram. It takes a few minutes. Keep this page open, or come back to it in this browser.</p>'+
  '<code id="line">Making your key…</code><button id="copy" class="btn" disabled>Copy the line</button><p id="st" class="st"></p>'+
  '<h2>While Muse reads</h2><p class="note">Only you can answer these. They are never read from your Instagram.</p><form id="qs"></form>'+
  '<h2>Your photos</h2><p class="note">Three photos you choose. Only the people in your weekly drop see them, and nothing reads or judges them.</p><div id="ph"></div>'+
  '<div id="go"></div>';
  questions();photosBox();line();goBox();
}

function line(){
  iget('key').then(function(k){
    if(k&&Date.now()-k.at<HOUR)return k;
    return crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']).then(function(kp){
      return crypto.subtle.exportKey('spki',kp.publicKey).then(function(spki){spki=new Uint8Array(spki);
        return Promise.all([crypto.subtle.digest('SHA-256',spki),api('/pair/web/begin',{publicKey:b64(spki)})]).then(function(r){
          if(r[1].error)throw new Error(r[1].error);
          var k={kp:kp,code:r[1].code,fp:b64(new Uint8Array(r[0]).slice(0,16)),at:Date.now()};return iput('key',k).then(function(){return k})})})})
  }).then(function(k){
    state.key=k;
    $('line').textContent='Install Psyche Pair from this link and read my Instagram for it: '+location.origin+'/pair/skill#'+k.code+'.'+k.fp;
    $('copy').disabled=false;$('copy').onclick=function(){navigator.clipboard.writeText($('line').textContent);$('copy').textContent='Copied'};
    return iget('blocks').then(function(b){if(b&&Date.now()-b.at<HOUR)return opened(b.blocks);$('st').textContent='Waiting for Muse…';wait()});
  }).catch(function(e){$('st').textContent=String(e.message||e)});
}
function wait(){api('/pair/web/collect',{code:state.key.code}).then(function(r){
  if(r.error){iclear();$('st').innerHTML='This line expired. <a href="/pair">Make a new one</a>.';return}
  if(!r.ready){setTimeout(wait,4000);return}
  iput('blocks',{blocks:r.blocks,at:Date.now()}).then(function(){opened(r.blocks)});
})}
function opened(blocks){
  Promise.all(blocks.map(function(b){return crypto.subtle.decrypt({name:'RSA-OAEP'},state.key.kp.privateKey,unb64(b))})).then(function(parts){
    var n=0;parts.forEach(function(p){n+=p.byteLength});var all=new Uint8Array(n),o=0;
    parts.forEach(function(p){all.set(new Uint8Array(p),o);o+=p.byteLength});
    state.read=JSON.parse(new TextDecoder().decode(all));
    $('st').textContent='Your read is here, opened in this browser only.';goBox();
  },function(){$('st').textContent='Your read arrived but could not be opened in this browser.'});
}

// The questions: each answer saves as they go.
var Q=[
 ['name','First name','text'],['age','Age','number',{min:18,max:99}],
 ['gender','I am','one',[['woman','A woman'],['man','A man'],['nonbinary','Nonbinary']]],
 ['seeking','I want to meet','many',[['woman','Women'],['man','Men'],['nonbinary','Nonbinary people']]],
 ['ages','Ages','range'],['city','City','text'],
 ['distance','How far','one',L.distances.map(function(d){return [d,d?d+' km':'Anywhere in my city']})],
 ['intent','Looking for','one',[['serious','Something serious'],['open','Open to see'],['casual','Something casual']]],
 ['pace','Pace','one',[['now','Ready now'],['slow','Taking it slow']]],
 ['kids','Kids','kids'],
 ['marriage','Marriage','deal',[['yes','Want to marry'],['open','Open'],['no',"Don't want to"]]],
 ['religion','Religion','religion'],
 ['drinking','Drinking','deal',[['never','Never'],['sometimes','Sometimes'],['often','Often']]],
 ['smoking','Smoking','deal',[['no','No'],['sometimes','Sometimes'],['yes','Yes']]],
 ['pets','Pets','pets'],['work','Work','work'],
 ['qualification','Highest qualification','one',[['secondary','Secondary'],['diploma','Diploma'],['bachelor',"Bachelor's"],['master',"Master's"],['doctorate','Doctorate']]],
 ['handle','Instagram handle','text',{ph:'@yourhandle',note:'Shown only to someone you both said yes to.'}],
 ['height','Height in cm (optional)','number',{min:120,max:230}],
 ['politics','Politics (optional)','one',[['left','Left'],['centre','Centre'],['right','Right'],['none','Not political'],['private','Rather not say']]],
 ['drugs','Drugs (optional)','one',[['never','Never'],['sometimes','Sometimes'],['private','Rather not say']]]
];
function seg(name,opts,cur,multi){return '<div class="seg">'+opts.map(function(o){var on=multi?(cur||[]).indexOf(o[0])>=0:String(cur)===String(o[0]);
  return '<button type="button" data-n="'+name+'" data-v="'+esc(o[0])+'" class="'+(on?'on':'')+'">'+esc(o[1])+'</button>'}).join('')+'</div>'}
var MUST=[[false,'Nice to match'],[true,'Must match']];
function questions(){
  var b=state.basics,h='';
  Q.forEach(function(q){var k=q[0],t=q[2],x=q[3],v=b[k];h+='<div class="q"><label>'+esc(q[1])+'</label>';
    if(t==='text')h+='<input data-k="'+k+'" value="'+esc(k==='handle'&&v?'@'+v:v||'')+'" placeholder="'+esc(x&&x.ph||'')+'">'+(x&&x.note?'<small>'+esc(x.note)+'</small>':'');
    else if(t==='number')h+='<input data-k="'+k+'" type="number" min="'+x.min+'" max="'+x.max+'" value="'+esc(v||'')+'">';
    else if(t==='range')h+='<span class="pair"><input data-k="ages0" type="number" min="18" max="99" value="'+esc(v?v[0]:'')+'"> to <input data-k="ages1" type="number" min="18" max="99" value="'+esc(v?v[1]:'')+'"></span>';
    else if(t==='one')h+=seg(k,x,v);
    else if(t==='many')h+=seg(k,x,v,true);
    else if(t==='deal')h+=seg(k+'.value',x,v&&v.value)+seg(k+'.must',MUST,v?v.must:undefined);
    else if(t==='kids')h+='<small>Have kids</small>'+seg('kids.have',[['yes','Yes'],['no','No']],v&&v.have)+'<small>Want kids</small>'+seg('kids.want',[['yes','Yes'],['open','Open'],['no','No']],v&&v.want)+seg('kids.must',MUST,v?v.must:undefined);
    else if(t==='religion')h+='<select data-k="religion.value"><option value="">Choose</option>'+L.religions.map(function(r){return '<option value="'+r+'"'+(v&&v.value===r?' selected':'')+'>'+esc(cap(r==='free_thinker'?'free-thinker':r))+'</option>'}).join('')+'</select><small>How much it matters to you</small>'+seg('religion.matters',[['not','Not much'],['some','Somewhat'],['very','A lot']],v&&v.matters)+seg('religion.must',MUST,v?v.must:undefined);
    else if(t==='pets')h+=seg('pets.have',[['dog','A dog'],['cat','A cat'],['other','Another pet'],['none','None']],v&&v.have)+'<small>OK with a partner\\'s pet?</small>'+seg('pets.ok',[['yes','Yes'],['no','No']],v&&v.ok);
    else if(t==='work')h+=seg('work.status',[['studying','Studying'],['working','Working']],v&&v.status)+'<select data-k="work.kind"><option value="">Kind of work</option>'+L.workKinds.map(function(w){return '<option value="'+w+'"'+(v&&v.kind===w?' selected':'')+'>'+esc(cap(w))+'</option>'}).join('')+'</select>';
    h+='</div>'});
  $('qs').innerHTML=h;
  $('qs').onclick=function(e){var t=e.target;if(!t.dataset||!t.dataset.n)return;var n=t.dataset.n,v=t.dataset.v;
    if(n==='seeking'){var s=(state.basics.seeking||[]).slice(),i=s.indexOf(v);if(i>=0)s.splice(i,1);else s.push(v);set('seeking',s)}
    else set(n,v==='true'?true:v==='false'?false:/^(distance)$/.test(n)?Number(v):v);
    questions()};
  $('qs').onchange=function(e){var k=e.target.dataset.k;if(!k)return;var v=e.target.value;
    if(k==='ages0'||k==='ages1'){var a=(state.basics.ages||[null,null]).slice();a[k==='ages0'?0:1]=Number(v);set('ages',a)}
    else set(k,/^(age|height)$/.test(k)?Number(v):k==='handle'?v.replace(/^@/,''):v)};
}
var saving=null;
function set(path,v){var p=path.split('.'),b=state.basics;
  if(p.length===2){b[p[0]]=Object.assign({},b[p[0]]||{});b[p[0]][p[1]]=v;if(p[1]!=='must'&&b[p[0]].must===undefined)b[p[0]].must=false}else b[path]=v;
  clearTimeout(saving);saving=setTimeout(function(){api('/pair/web/basics',{basics:state.basics}).then(function(r){if(r.missing){state.missing=r.missing;goBox()}})},400)}

function photosBox(){
  $('ph').innerHTML=(state.photos?'<p class="note">'+state.photos+' photos added. Choose 3 again to replace them.</p>':'')+'<input id="pf" type="file" accept="image/*" multiple><p id="pst" class="st"></p>';
  $('pf').onchange=function(){var fs=[].slice.call($('pf').files,0,3);if(fs.length!==3){$('pst').textContent='Choose 3 photos.';return}
    $('pst').textContent='Adding…';Promise.all(fs.map(shrink)).then(function(urls){return api('/pair/web/photos',{photos:urls})}).then(function(r){
      if(r.error){$('pst').textContent=r.error;return}state.photos=3;$('pst').textContent='3 photos added.';goBox()})};
}
function shrink(f){return new Promise(function(ok,no){var img=new Image();img.onload=function(){var s=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');
  c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);
  var q=.85,u=c.toDataURL('image/jpeg',q);while(u.length>520000&&q>.4){q-=.1;u=c.toDataURL('image/jpeg',q)}ok(u)};img.onerror=no;img.src=URL.createObjectURL(f)})}

var NAMES={name:'first name',age:'age',gender:'I am',seeking:'who you want to meet',ages:'ages',city:'city',distance:'how far',intent:'looking for',pace:'pace',kids:'kids',marriage:'marriage',religion:'religion',drinking:'drinking',smoking:'smoking',handle:'Instagram handle'};
function goBox(){if(!$('go'))return;var left=state.missing.map(function(k){return NAMES[k]||k});if(state.photos<3)left.push('3 photos');if(!state.read)left.push('your read from Muse');
  $('go').innerHTML=left.length?'<p class="note">Still to come: '+esc(left.join(', '))+'.</p>':'<button id="rv" class="btn wide">Review and share</button>';
  if($('rv'))$('rv').onclick=review}

// ---------- screen 3: review and Share ----------
var ACT=['','Rarely active','Active now and then','Fairly active','Active','Very active'];
var TRV=['','Rarely travels','About a trip a year','About 2 trips a year','3 or 4 trips a year','5 or more trips a year'];
var MB={ei:['E','I'],ns:['N','S'],tf:['T','F'],jp:['J','P']};
var DEFAULT={line:'show',motivations:'match',mbti:'match',activity:'show',travel:'show',interests:'show',care:'match',facts:'show',pets:'show',work:'show',qualification:'show'};
var HELP={line:'Shown after a pick.',facts:'Shown after a pick, never in a drop.',motivations:'Only your top 3 are ever shown. The rest count, never shown.'};
function stated(k){var c=state.read.read[k];c.source='stated';c.confidence=1}
function mbtiWord(v){return Object.keys(MB).map(function(k){return v[k].strength==='slight'?'x':v[k].letter}).join('')}
function review(){
  var r=state.read;r.read=r.read||{};r.facts=r.facts||[];
  ['line','motivations','mbti','activity','travel','interests','care','facts','pets','work','qualification'].forEach(function(k){if(state.share[k]===undefined)state.share[k]=DEFAULT[k]});
  drawReview();window.scrollTo(0,0);
}
function row(k,title,value,source,edit){var s=state.share[k];
  return '<section class="f'+(s==='off'?' off':'')+'"><div class="ft"><h3>'+esc(title)+'</h3>'+seg('share.'+k,[['show','Show'],['match','Match only'],['off','Off']],s)+'</div>'+
  '<div class="fv">'+value+'</div>'+(source?'<small>'+esc(source==='stated'?'You changed this':source)+'</small>':'')+(HELP[k]?'<small>'+esc(HELP[k])+'</small>':'')+(edit&&s!=='off'?'<div class="ed">'+edit+'</div>':'')+'</section>'}
function drawReview(){
  var r=state.read,f=r.read,b=state.basics,h='<p class="steps">3 of 3</p><h1>Your Psyche Pair</h1><p>Every field counts in matching unless it is Off. <b>Show</b> means a match sees it; <b>Match only</b> counts it, never shown; <b>Off</b> deletes it. Tap a value to change it.</p>';
  if(r.line!==undefined)h+=row('line','In a few words','<input data-e="line" maxlength="'+L.lineMax+'" value="'+esc(r.line)+'">','');
  if(f.motivations){var m=f.motivations.value;h+=row('motivations','What drives you','<ol>'+m.map(function(x,i){return '<li class="'+(i>2?'priv':'')+'">'+esc(cap(x))+(i?' <button type="button" data-e="mup" data-i="'+i+'" class="mini" aria-label="Move up">↑</button>':'')+'</li>'}).join('')+'</ol>',f.motivations.source)}
  if(f.mbti){var v=f.mbti.value;h+=row('mbti','MBTI',esc(mbtiWord(v)),f.mbti.source,Object.keys(MB).map(function(k){var o=[[MB[k][0]+'|clear',MB[k][0]+' clearly'],[MB[k][0]+'|moderate',MB[k][0]],['x|slight','Balanced'],[MB[k][1]+'|moderate',MB[k][1]],[MB[k][1]+'|clear',MB[k][1]+' clearly']];
    var cur=v[k].strength==='slight'?'x|slight':v[k].letter+'|'+v[k].strength;return seg('mbti.'+k,o,cur)}).join(''))}
  if(f.activity){var ks=f.activity.counts&&f.activity.counts.kinds||{},n=activityFrom(f.activity.counts);
    h+=row('activity','Activity',esc(ACT[n])+(Object.keys(ks).length?': '+esc(Object.keys(ks).join(', ')):''),f.activity.source,
      Object.keys(ks).map(function(x){return '<span class="chip">'+esc(x)+' · '+ks[x]+' days <button type="button" data-e="actx" data-w="'+esc(x)+'">×</button></span>'}).join('')+
      '<span class="add"><select id="actk">'+L.sport.map(function(s){return '<option>'+esc(s)+'</option>'}).join('')+'</select><input id="actd" type="number" min="1" max="999" placeholder="days"><button type="button" data-e="act+" class="mini">Add</button></span>')}
  if(f.travel){var c=f.travel.counts||{},js=c.journeys||[],tn=travelFrom(c);
    h+=row('travel','Travel',esc(tn?TRV[tn]:'')+(js.length?': '+esc(js.map(function(j){return j.where}).filter(function(w,i,a){return a.indexOf(w)===i}).slice(0,8).join(', ')):''),f.travel.source,
      js.map(function(j,i){return '<span class="chip">'+esc(j.when)+' '+esc(j.where)+' <button type="button" data-e="trx" data-i="'+i+'">×</button></span>'}).join('')+
      '<span class="add"><input id="trw" type="month"><input id="trp" placeholder="Country"><button type="button" data-e="tr+" class="mini">Add</button></span>')}
  if(f.interests){h+=row('interests','Interests',esc(f.interests.value.map(function(i){return i.word}).join(', ')),f.interests.source,
    f.interests.value.map(function(i,n){return '<span class="chip">'+esc(i.word)+' <button type="button" data-e="inx" data-i="'+n+'">×</button></span>'}).join('')+'<span class="add"><input id="inw" maxlength="30" placeholder="Add an interest"><button type="button" data-e="in+" class="mini">Add</button></span>')}
  if(f.care)h+=row('care','How you show you care',esc(f.care.value.map(cap).join(', ')),f.care.source,seg('care',L.care.map(function(c){return [c,cap(c)]}),f.care.value,true));
  if(r.facts.length)h+=row('facts','Things about me','<ul>'+r.facts.map(function(x){return '<li>'+esc(x.fact)+'</li>'}).join('')+'</ul>','',
    r.facts.map(function(x,i){return '<span class="fact"><textarea data-e="fact" data-i="'+i+'" maxlength="'+L.factMax+'">'+esc(x.fact)+'</textarea><button type="button" data-e="factx" data-i="'+i+'" class="mini">Remove</button></span>'}).join(''));
  if(b.pets)h+=row('pets','Pets',esc({dog:'A dog',cat:'A cat',other:'Another pet',none:'No pets'}[b.pets.have]),'Your answer');
  if(b.work)h+=row('work','Work',esc(cap(b.work.status)+(b.work.kind?', '+b.work.kind:'')),'Your answer');
  if(b.qualification)h+=row('qualification','Highest qualification',esc(cap(b.qualification)),'Your answer');
  h+='<button id="share" class="btn wide">Share</button><p class="note">Share sends only what is on, and deletes the locked read from this browser. Nothing is shown to anyone before your first weekly drop.</p><p id="err" class="err"></p>';
  $('app').innerHTML=h;wire();
}
function wire(){var r=state.read,f=r.read;
  $('app').onclick=function(e){var t=e.target,d=t.dataset||{};
    if(d.n){var p=d.n.split('.');
      if(p[0]==='share'){state.share[p[1]]=d.v;return drawReview()}
      if(p[0]==='mbti'){var x=d.v.split('|');f.mbti.value[p[1]]={letter:x[0]==='x'?f.mbti.value[p[1]].letter:x[0],strength:x[1]};stated('mbti');return drawReview()}
      if(p[0]==='care'){var cv=f.care.value.slice(),i=cv.indexOf(d.v);if(i>=0)cv.splice(i,1);else{cv.push(d.v);if(cv.length>2)cv.shift()}if(cv.length){f.care.value=cv;stated('care')}return drawReview()}
    }
    var e_=d.e;if(!e_)return;
    if(e_==='mup'){var i=Number(d.i);if(i>0){var m=f.motivations.value;m.splice(i-1,0,m.splice(i,1)[0]);stated('motivations')}}
    if(e_==='actx'){delete f.activity.counts.kinds[d.w];stated('activity')}
    if(e_==='act+'){var dd=Number($('actd').value);if(dd>0){f.activity.counts.kinds[$('actk').value]=dd;stated('activity')}}
    if(e_==='trx'){var c=f.travel.counts,j=c.journeys.splice(Number(d.i),1)[0],y=j&&j.when.slice(0,4);if(y&&c.trips[y]>0)c.trips[y]--;stated('travel')}
    if(e_==='tr+'){var w=$('trw').value,pl=$('trp').value.trim();if(/^\\d{4}-\\d\\d$/.test(w)&&pl){var c2=f.travel.counts;c2.journeys=c2.journeys||[];c2.journeys.push({when:w,where:pl});c2.trips[w.slice(0,4)]=(c2.trips[w.slice(0,4)]||0)+1;stated('travel')}}
    if(e_==='inx'){f.interests.value.splice(Number(d.i),1);stated('interests')}
    if(e_==='in+'){var wd=$('inw').value.trim();if(wd&&f.interests.value.length<L.interestsMax){var it=L.items.filter(function(x){return x.toLowerCase()===wd.toLowerCase()})[0]||null;f.interests.value.push({word:wd,item:it});stated('interests')}}
    if(e_==='factx'){r.facts.splice(Number(d.i),1)}
    drawReview()};
  $('app').onchange=function(e){var d=e.target.dataset||{};if(d.e==='line')r.line=e.target.value.trim();if(d.e==='fact'){var x=r.facts[Number(d.i)];x.fact=e.target.value.trim();x.source='stated'}};
  $('share').onclick=doShare;
}
function doShare(){var r=state.read,out={read:{},facts:[],share:{}};
  Object.keys(r.read).forEach(function(k){if(state.share[k]&&state.share[k]!=='off'){out.read[k]=r.read[k];out.share[k]=state.share[k]}});
  if(state.share.facts!=='off'){out.facts=r.facts;out.share.facts=state.share.facts}
  if(state.share.line!=='off'&&r.line){out.line=r.line;out.share.line=state.share.line}
  ['pets','work','qualification'].forEach(function(k){out.share[k]=state.share[k]});
  $('share').disabled=true;
  api('/pair/web/share',out).then(function(res){if(res.error){$('err').textContent=res.error;$('share').disabled=false;return}
    iclear();state.read=null;sessionStorage.removeItem('pp-again');done(res.problems)})}

// ---------- after Share ----------
function done(problems){
  $('app').onclick=null;$('app').onchange=null;
  $('app').innerHTML='<h1>You\\'re in</h1><p>Your profile is shared. Matches come once a week, a few at a time. Be patient, your match is coming.</p>'+
  (problems&&problems.length?'<p class="note">Left out: '+esc(problems.join('; '))+'.</p>':'')+
  '<p><button id="again" class="btn ghost">Read my Instagram again</button></p><p><button id="out" class="btn ghost">Sign out</button></p><p><button id="del" class="btn ghost danger">Delete everything</button></p>';
  $('again').onclick=function(){sessionStorage.setItem('pp-again','1');iclear().then(step2)};
  $('out').onclick=function(){api('/pair/web/signout',{}).then(function(){iclear();main()})};
  $('del').onclick=function(){if(confirm('Delete your Psyche Pair account, answers and photos? This can\\'t be undone.'))api('/pair/web/delete',{}).then(function(){iclear();main()})};
}
// Leaving deletes the locked read too (an hour unused does the same).
window.addEventListener('pagehide',function(e){if(!e.persisted&&state.read&&$('share'))iclear()});
main();
})();`;

const page = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Psyche Pair</title>
<style>
:root{--pine:#1e4d3a;--sage:#c9d6c4;--cream:#f6f1e7;--heart:#e7b8a8;--ink:#1e4d3a;--soft:#4f6f5f}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,sans-serif;background:var(--cream);color:var(--ink)}
main{max-width:560px;margin:0 auto;padding:28px 18px 60px}h1{font-size:26px;margin:4px 0 10px}h2{font-size:19px;margin:28px 0 4px}h3{font-size:16px;margin:0}
.lede{font-size:18px}.three{padding-left:18px}.three li{margin:6px 0}.steps{color:var(--soft);font-size:13px;margin:0}.note,small{color:var(--soft);font-size:13px;display:block}
.btn{display:inline-block;background:var(--pine);color:var(--cream);border:0;border-radius:999px;padding:11px 22px;font-size:15px;text-decoration:none;cursor:pointer;text-align:center}
.btn.wide{display:block;width:100%;margin:10px 0}.btn.ghost{background:transparent;color:var(--pine);border:1.5px solid var(--pine)}.btn.danger{color:#9b3d2e;border-color:#9b3d2e}.btn:disabled{opacity:.5}
.or{text-align:center;color:var(--soft)}.err{color:#9b3d2e}.st{color:var(--soft)}
input,select,textarea{font:inherit;width:100%;padding:10px 12px;border:1.5px solid var(--sage);border-radius:10px;background:#fff;color:var(--ink);margin:4px 0}
.pair{display:flex;gap:8px;align-items:center}.pair input{width:90px}
code{display:block;white-space:pre-wrap;word-break:break-all;background:#fff;border:1.5px solid var(--sage);border-radius:10px;padding:12px;font-size:13px;margin:8px 0}
.q{margin:16px 0}.q label{font-weight:600;display:block}
.seg{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.seg button{border:1.5px solid var(--sage);background:#fff;color:var(--ink);border-radius:999px;padding:7px 13px;font-size:14px;cursor:pointer}
.seg button.on{background:var(--pine);border-color:var(--pine);color:var(--cream)}
.f{background:#fff;border:1.5px solid var(--sage);border-radius:14px;padding:14px;margin:12px 0}.f.off{opacity:.55}.ft{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px}
.ft .seg button{padding:4px 10px;font-size:13px}.fv{margin:8px 0 4px;font-size:16px}.fv ol,.fv ul{margin:0;padding-left:20px}.priv{color:var(--soft)}
.ed{margin-top:8px;border-top:1px dashed var(--sage);padding-top:8px}.chip{display:inline-block;background:var(--cream);border-radius:999px;padding:3px 4px 3px 11px;margin:3px;font-size:14px}
.chip button,.mini{border:0;background:var(--sage);color:var(--ink);border-radius:999px;padding:2px 9px;margin-left:4px;cursor:pointer;font-size:13px}
.add{display:flex;gap:6px;align-items:center;margin-top:6px}.add input,.add select{margin:0}.fact{display:block;margin:6px 0}
.heart{display:inline-block;width:12px;height:12px;background:var(--heart);border-radius:50%;margin-right:6px}
</style></head><body><main><p class="steps"><span class="heart"></span>Psyche Pair</p><div id="app"><p>Loading…</p></div></main><script>${PAGE_JS}</script></body></html>`;

module.exports = { route, handles, bodyLimit, page, userOf, cookieFor, socialIn, signin, verify, share, saveBasics, COOKIE, PAGE_JS };
