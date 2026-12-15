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
function key(body, now = Date.now()) {
  const rec = open_(body.code, now);
  if (!rec || rec.blocks) return { status: 404, body: { error: 'This line has expired or was already used. Open your Psyche Pair page again and copy a new line.' } };
  return { status: 200, body: { publicKey: rec.pub } };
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

// ---------- the test page ----------

const PAGE_JS = `
(function(){
var $=function(i){return document.getElementById(i)};
var b64=function(u){var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')};
var unb64=function(s){var t=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));var u=new Uint8Array(t.length);for(var i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};
var post=function(p,b){return fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()})};
var kp,code;
crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']).then(function(k){
  kp=k;return crypto.subtle.exportKey('spki',k.publicKey)
}).then(function(spki){
  spki=new Uint8Array(spki);
  return Promise.all([crypto.subtle.digest('SHA-256',spki),post('/pair/web/begin',{publicKey:b64(spki)})])
}).then(function(r){
  if(r[1].error){$('st').textContent=r[1].error;return}
  code=r[1].code;
  $('line').textContent='Install Psyche Pair from this link and read my Instagram for it: '+location.origin+'/pair/skill#'+code+'.'+b64(new Uint8Array(r[0]).slice(0,16));
  $('copy').disabled=false;$('st').textContent='Waiting for Muse…';wait();
});
$('copy').onclick=function(){navigator.clipboard.writeText($('line').textContent);$('copy').textContent='Copied'};
function wait(){post('/pair/web/collect',{code:code}).then(function(r){
  if(r.error){$('st').textContent='This line expired. Reload the page for a new one.';return}
  if(!r.ready){setTimeout(wait,3000);return}
  Promise.all(r.blocks.map(function(b){return crypto.subtle.decrypt({name:'RSA-OAEP'},kp.privateKey,unb64(b))})).then(function(parts){
    var n=0;parts.forEach(function(p){n+=p.byteLength});var all=new Uint8Array(n),o=0;
    parts.forEach(function(p){all.set(new Uint8Array(p),o);o+=p.byteLength});
    $('st').textContent='Opened in this browser ('+r.blocks.length+' locked blocks). The server never held the key.';
    show(JSON.parse(new TextDecoder().decode(all)));
  },function(){$('st').textContent='The read arrived but could not be opened.'});
})}
// Step 2's plain view of the read; step 4 builds the real review screen.
function show(r){
  var f=r.read||{},h='',esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var row=function(k,v,c){h+='<dt>'+esc(k)+'</dt><dd>'+v+(c?'<small> '+esc(c.source||'')+' · '+(c.confidence||'')+'</small>':'')+'</dd>'};
  if(r.line)row('In a few words',esc(r.line));
  if(f.motivations)row('Motivations',esc(f.motivations.value.join(' · ')),f.motivations);
  if(f.mbti)row('MBTI',esc(['ei','ns','tf','jp'].map(function(k){var x=f.mbti.value[k];return x.strength==='slight'?'x':x.letter}).join('')+' ('+['ei','ns','tf','jp'].map(function(k){return f.mbti.value[k].letter+' '+f.mbti.value[k].strength}).join(', ')+')'),f.mbti);
  if(f.activity)row('Activity (days since the count began)',esc(Object.keys(f.activity.counts.kinds).map(function(k){return k+' '+f.activity.counts.kinds[k]}).join(', ')||'none shown')+' over '+f.activity.counts.months+' months',f.activity);
  if(f.travel)row('Travel (trips a year)',esc(Object.keys(f.travel.counts.trips).map(function(y){return y+': '+f.travel.counts.trips[y]}).join(', '))+(f.travel.counts.journeys&&f.travel.counts.journeys.length?'<br><small>'+esc(f.travel.counts.journeys.map(function(j){return j.when+' '+j.where}).join(' · '))+'</small>':''),f.travel);
  if(f.interests)row('Interests',esc(f.interests.value.map(function(i){return i.word+(i.item&&i.item.toLowerCase()!==i.word.toLowerCase()?' ('+i.item+')':'')}).join(', ')),f.interests);
  if(f.care)row('Care style',esc(f.care.value.join(', ')),f.care);
  (r.facts||[]).forEach(function(x,i){row('Thing about me '+(i+1),esc(x.fact)+'<small> '+esc(x.kind)+(x.tags&&x.tags.length?' · '+esc(x.tags.map(function(t){return t.word}).join(', ')):'')+'</small>')});
  $('view').innerHTML=h;
  $('out').textContent=JSON.stringify(r,null,2);
}
})();`;

const page = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Psyche Pair: read test</title>
<style>body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#f6f1e7;color:#1e4d3a}main{max-width:560px;margin:0 auto;padding:32px 20px}
h1{font-size:24px;margin:0 0 8px}code,pre{display:block;white-space:pre-wrap;word-break:break-all;background:#fff;border:1px solid #c9d6c4;border-radius:10px;padding:12px;font-size:13px}
button{margin:12px 0;background:#1e4d3a;color:#f6f1e7;border:0;border-radius:999px;padding:10px 20px;font-size:15px}button:disabled{opacity:.5}
#st{color:#4f6f5f}dt{font-weight:600;margin-top:12px}dd{margin:2px 0 0}small{display:block;color:#4f6f5f;font-size:13px}</style></head><body><main>
<h1>Psyche Pair: read test</h1>
<p>This page made a key pair in this browser. Copy the line, paste it into Muse, and keep this page open: Muse reads your Instagram and your read comes back here, and only this browser can open it.</p>
<code id="line">Making your key…</code><button id="copy" disabled>Copy the line</button>
<p id="st"></p><dl id="view"></dl><details><summary>As sent</summary><pre id="out"></pre></details>
</main><script>${PAGE_JS}</script></body></html>`;

// ---------- routes ----------

// Everything under /pair except the Muse connector's /pair/form/… (switched off in build step 6), so psycheai.io's
// Worker needs only psycheai.io/pair and psycheai.io/pair/*.
const handles = pathname => /^\/pair\/?$|^\/pair\/test$|^\/pair\/(skill|web)(\/|$)/.test(pathname);

/** For server.js: { status, body, type }. body is the parsed JSON body for a POST. */
function route(pathname, method, body = {}, now = Date.now()) {
  if (!enabled()) return { status: 404, body: { error: 'Not found' } };
  if (method === 'POST') {
    const fn = { '/pair/web/begin': begin, '/pair/web/key': key, '/pair/web/sealed': seal, '/pair/web/collect': collect }[pathname];
    return fn ? fn(body || {}, now) : { status: 404, body: { error: 'Not found' } };
  }
  if (method !== 'GET' && method !== 'HEAD') return { status: 405, body: { error: 'GET or POST only' } };
  // The read test from build step 0, kept at /pair/test; /pair itself is the app (lib/pairapp.js).
  if (pathname === '/pair' || pathname === '/pair/' || pathname === '/pair/test') return { status: 200, body: page(), type: 'text/html' };
  if (pathname === '/pair/skill' || pathname === '/pair/skill/') return { status: 200, body: bootstrap(), type: 'text/markdown' };
  const f = pathname.startsWith('/pair/skill/') ? file(pathname.slice('/pair/skill/'.length)) : null;
  return f ? { status: 200, body: f.body, type: f.type } : { status: 404, body: { error: 'Not found' } };
}

module.exports = { enabled, handles, route, begin, key, seal, collect, page, bootstrap, FILES, DIR, TTL };
