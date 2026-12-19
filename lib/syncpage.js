'use strict';
// Psyche Sync's page (PLAN.md "Psyche Sync", README "Psyche Sync: quiz each other"): app.psycheai.io/sync/room, and
// psycheai.io/sync/room through the website. Everything about a Sync is opened here, in the browser, with the keys after
// the # (which browsers never send): the server (lib/syncroom.js) hands over only locked boxes and option numbers.
//
// Links: a friend's invite is #s.<I>; the starter's own is #s.<I>.o.<O>. A friend's place (their seat) is kept in this
// browser, so the same phone comes back to it. Keys are sha256("psyche|<purpose>|<key>") and a box is e2e1, as the
// skill's e2e_seal (quizpage.CRYPTO): sync2-invite (the id), sync2-owner (the starter's proof), sync2-quiz (the
// starter's quiz), sync2-ticket (a friend's pair key), sync2-mine (the starter's copy of each pair key), sync2-seat (a
// friend's proof), and, with a pair key, sync2-pair-quiz (the friend's quiz) and sync2-read (the Sync text).

const quizpage = require('./quizpage');
const { esc } = require('./theme');

const CSS = `
:root{color-scheme:light;--ink:#0f1b33;--soft:#475569;--mute:#64748b;--line:#e2e8f0;--a:#2563eb;--b:#0891b2;--tint:#eff6ff}
*{box-sizing:border-box}
html{background:#0b2a6b}
html,body{margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--ink);font-size:15px;line-height:1.5;-webkit-text-size-adjust:100%;min-height:100vh;
 background:radial-gradient(120% 70% at 0% 0%,#3b82f6 0%,transparent 55%),radial-gradient(110% 70% at 100% 100%,#22d3ee 0%,transparent 55%),linear-gradient(160deg,#0b2a6b,#1d4ed8 50%,#0e7490)}
button{font:inherit;cursor:pointer}
.wrap{max-width:560px;margin:0 auto;padding:0 14px 36px}
.top{position:relative;color:#fff;text-align:center;padding:16px 4px 2px}
.top .me{position:absolute;top:18px;right:4px;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);font-weight:700;font-size:13.5px}
.ls.inv,.ls.k2.now.inv{padding:0;border:0;background:none}.ls.inv .bd>b{font-size:18px}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:17px;letter-spacing:-.01em;color:#fff;text-decoration:none;margin:0 0 14px}
.brand .mk{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:#fff;box-shadow:0 4px 14px rgba(5,20,60,.25)}.brand .mk svg{width:28px;height:28px}
.brand small{display:block;font-size:9px;letter-spacing:.18em;font-weight:700;opacity:.8;text-transform:uppercase}
.top h1{margin:0 0 4px;font-size:28px;line-height:1.1;letter-spacing:-.03em;text-shadow:0 4px 24px rgba(0,0,0,.18)}
.top p{margin:0;opacity:.9}
.box{background:#fff;border-radius:26px;margin:14px 0;padding:20px 18px;box-shadow:0 18px 50px rgba(5,20,60,.35)}
.box>h2{margin:0 0 12px;text-align:center;font-size:20px;letter-spacing:-.01em}
.soft{color:var(--soft)}.mute{color:var(--mute);font-size:13.5px}.center{text-align:center}
.btn{display:block;width:100%;margin:12px 0 0;padding:14px 16px;border:0;border-radius:99px;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(135deg,#2563eb,#06b6d4);box-shadow:0 10px 24px rgba(37,99,235,.3)}
.btn.ghost{background:#fff;color:var(--a);border:1.5px solid #cbd5e1;box-shadow:none}
.btn[disabled]{opacity:.5}
.two{display:flex;gap:8px}.two .btn{margin-top:10px}
.btn.plain{display:block;width:auto;margin:10px auto 0;background:none;border:0;box-shadow:none;padding:6px 10px;font-weight:700;font-size:14px;color:var(--mute);text-decoration:underline}
.on-bg,.btn.plain.on-bg{color:rgba(255,255,255,.88)}
.line{padding:12px 14px;border-radius:14px;background:var(--tint);font-size:14.5px;word-break:break-word;margin:4px 0 0}
.status{display:flex;gap:12px;align-items:flex-start;margin:0 0 6px;padding:12px 14px;border-radius:14px;background:var(--tint)}
.status b{display:block}.status span{color:var(--soft);font-size:14px}
.dot{flex:none;width:10px;height:10px;margin-top:7px;border-radius:50%;background:var(--a);box-shadow:0 0 0 0 rgba(37,99,235,.5);animation:pulse 1.8s infinite}
@keyframes pulse{70%{box-shadow:0 0 0 10px rgba(37,99,235,0)}100%{box-shadow:0 0 0 0 rgba(37,99,235,0)}}
.steps{display:flex;flex-direction:column;gap:8px}
.ls{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:16px;border:1.5px solid var(--line);background:#fff}
.ls>i{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#e2e8f0;color:var(--mute);font-style:normal;font-weight:800;font-size:14px}
.ls .bd{flex:1;min-width:0}.ls .bd>b{display:block;line-height:1.35;margin-top:3px}.ls .bd>span{display:block;color:var(--soft);font-size:14px}
.ls .bd .btn{margin-top:10px}.ls .bd .line{margin-top:8px;background:#fff;border:1px solid #bfdbfe}
.ls.now{border-color:#93c5fd;background:var(--tint)}.ls.now>i{background:var(--a);color:#fff}
.ls.k1.now{border-color:#c7d2fe;background:#eef2ff}.ls.k1.now>i{background:#4f46e5}
.ls.k2.now{border-color:#a5f3fc;background:#ecfeff}.ls.k2.now>i{background:#0891b2}
.ls.k3.now{border-color:#bae6fd;background:#f0f9ff}.ls.k3.now>i{background:#0284c7}
.ls.done{padding:8px 14px;border-color:#86efac;background:#f0fdf4}.ls.done>i{width:24px;height:24px;font-size:13px;background:#22c55e;color:#fff}.ls.done .bd>b{margin-top:1px;font-size:14.5px}
.ls.later{opacity:.6}
.ls .wk{display:flex;gap:8px;align-items:center;margin-top:4px;color:var(--soft);font-size:14px}.ls .wk .dot{margin:0}
.box.faded{background:rgba(255,255,255,.55);box-shadow:none;border:1.5px dashed rgba(255,255,255,.8);text-align:center}
.box.faded h2{color:#1e3a8a}.box.faded p{margin:6px 0 0;color:#1e3a8a}.box.faded .wk{display:inline-flex;gap:8px;align-items:center;margin-top:10px;font-weight:700;color:#1e3a8a}.box.faded .wk .dot{margin:0}
.rows{display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:16px;background:#fff;border:1px solid var(--line);color:var(--ink)}
.row .av{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:linear-gradient(135deg,#2563eb,#06b6d4)}
.row .tx{flex:1;min-width:0}.row .tx b{display:block}.row .tx span{font-size:13.5px;color:var(--soft)}
.row .go{flex:none;font-weight:800;color:var(--a)}
.row.turn{border-color:#a5f3fc;background:#ecfeff}
.row .pill{flex:none;padding:8px 14px;border-radius:999px;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(135deg,#2563eb,#06b6d4)}
.rank{list-style:none;padding:0;margin:0}
.rank li{display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:12px;font-weight:650}
.rank li:first-child{background:linear-gradient(135deg,#2563eb,#06b6d4);color:#fff}
.rank li em{font-style:normal;width:1.6rem;text-align:center}.rank li span{flex:1}
.pair{display:flex;justify-content:center;align-items:flex-start;gap:14px}
.who{width:46%;text-align:center}
.who img,.who .ini{display:block;width:84px;height:84px;margin:0 auto 6px;border-radius:50%;object-fit:cover;background:linear-gradient(135deg,#2563eb,#06b6d4);border:3px solid #fff;box-shadow:0 8px 22px rgba(29,78,216,.25)}
.who .ini{display:grid;place-items:center;color:#fff;font-weight:800;font-size:30px}
.who b{display:block;font-size:17px}.who span{display:block;font-size:13.5px;color:var(--a);font-weight:700}
.score{text-align:center;margin:16px 0 0}
.score b{display:block;font-size:58px;line-height:1;font-weight:850;letter-spacing:-.03em;background:linear-gradient(135deg,#2563eb,#06b6d4);-webkit-background-clip:text;background-clip:text;color:transparent}
.score span{display:block;margin-top:6px;font-size:19px;font-weight:800}
.score p{margin:6px 0 0;font-size:13px;color:var(--mute)}
.score.wait b{background:none;color:#cbd5e1}
.say{margin:14px 0 0;text-align:center;font-weight:650;color:var(--soft)}
.nums{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.num{padding:14px 8px;border-radius:18px;background:var(--tint);text-align:center}
.num b{display:block;font-size:34px;line-height:1.1;font-weight:850;color:var(--a)}.num small{display:block;margin-top:2px;color:var(--soft);font-size:13px;font-weight:650}
.num.wait b{color:#cbd5e1}
.verdict{margin:12px 0 0;text-align:center;font-weight:750}
.chips{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:0 0 4px}
.chips span{padding:5px 12px;border-radius:99px;background:var(--tint);color:#1d4ed8;font-weight:700;font-size:13.5px}
.sub{margin:16px 0 8px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.pt{margin:0 0 10px}.pt b{display:block}.pt span{color:var(--soft);font-size:14.5px}
.try{margin:0;padding-left:20px}.try li{margin:0 0 6px}
.key{display:flex;justify-content:center;gap:14px;font-size:12.5px;color:var(--soft);margin:0 0 4px}
.key i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.box h3{margin:16px 0 8px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.cn{margin:8px 0 0;font-size:13.5px;color:var(--soft)}.cn.c{text-align:center}
.mb{display:grid;grid-template-columns:52px repeat(4,1fr);gap:4px;align-items:center}
.mb span{font-size:13px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mb b{display:block;text-align:center;font-size:20px;padding:4px 0;border-radius:8px}.mb b.s{background:#e3f4ec;color:#22654a}
.db{display:grid;grid-template-columns:96px 1fr 50px;gap:6px 10px;align-items:center;margin-top:12px}
.db>span{font-size:13.5px;font-weight:650}
.db>em{font-style:normal;font-size:12.5px;text-align:right;color:var(--mute);white-space:nowrap}
.db>em b:first-child{color:var(--a)}.db>em b:last-child{color:var(--b)}
.tr{position:relative;height:22px}
.tr:before{content:"";position:absolute;left:0;right:0;top:10px;height:2px;border-radius:2px;background:var(--line)}
.tr .gap{position:absolute;top:9px;height:4px;border-radius:4px;background:#bfdbfe}
.tr .d{position:absolute;top:4px;width:14px;height:14px;margin-left:-7px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.18)}
.radar{display:block;width:100%;max-width:420px;margin:0 auto}
.radar text{font-size:11px;fill:#475569}.radar text.top{font-weight:700;fill:#0f1b33}
.active{display:grid;grid-template-columns:84px 1fr;gap:10px;align-items:end}
.ov{align-self:center;text-align:center;padding:12px 6px;border-radius:16px;background:var(--tint)}
.ov b{display:block;font-size:26px;line-height:1;color:var(--a)}
.ov span{display:block;margin-top:4px;font-size:10.5px;color:var(--mute);font-weight:650}
.acs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.ac{text-align:center}
.bars{display:flex;align-items:flex-end;justify-content:center;gap:3px;height:100px;padding-top:16px;border-bottom:2px solid var(--line)}
.bars i{position:relative;display:block;width:42%;max-width:22px;border-radius:6px 6px 2px 2px}
.bars b{font-style:normal;position:absolute;bottom:100%;left:50%;transform:translateX(-50%);font-size:9.5px;font-weight:700;color:var(--soft);white-space:nowrap}
.ac span{display:block;margin-top:5px;font-size:11px;line-height:1.25;color:var(--soft);font-weight:650}
.note{margin:4px 10px 0;text-align:center;font-size:13px;color:rgba(255,255,255,.85)}
.note b{color:#fff}
.q-hud{display:flex;align-items:center;gap:10px;margin:0 0 10px}
.q-steps{flex:1;display:flex;gap:4px}.q-steps i{flex:1;height:6px;border-radius:9px;background:#e2e8f0}
.q-steps i.y{background:#16a34a}.q-steps i.n{background:#e11d48}.q-steps i.now{background:var(--a)}
.q-pts{font-weight:800;color:var(--a)}
.q-q{font-size:20px;font-weight:800;line-height:1.25;margin:4px 0 12px}
.q-opts{display:flex;flex-direction:column;gap:8px}
.q-opts button{display:flex;align-items:center;gap:12px;background:#fff;color:var(--ink);border:2px solid var(--line);border-radius:16px;text-align:left;padding:11px 13px;font-weight:650;font-size:15.5px;line-height:1.3}
.q-opts button i{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:var(--tint);color:var(--a);font-style:normal;font-weight:800;font-size:13px}
.q-opts button img.q-av{flex:none;width:46px;height:46px;border-radius:50%;margin:-6px 0;object-fit:cover}
.q-opts button[disabled]{opacity:.45;cursor:default}
.q-opts button.right{opacity:1;border-color:#16a34a;background:#dcfce7;color:#14532d}.q-opts button.right i{background:#16a34a;color:#fff}
.q-opts button.wrong{opacity:1;border-color:#e11d48;background:#ffe4e6;color:#881337}.q-opts button.wrong i{background:#e11d48;color:#fff}
.q-said{margin:10px 0 0;font-weight:800;text-align:center}.q-said.ok{color:#16a34a}.q-said.no{color:#e11d48}
.q-fact{margin:8px 0 0;padding:10px 12px;border-radius:14px;background:#dcfce7;color:#14532d;font-size:14px;font-weight:600;text-align:center}
.spin{display:flex;gap:8px;justify-content:center;margin:60px 0 14px}.spin i{width:12px;height:12px;border-radius:50%;background:#fff;animation:bob 1s ease-in-out infinite}
.spin i:nth-child(2){animation-delay:.15s}.spin i:nth-child(3){animation-delay:.3s}
@keyframes bob{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-8px);opacity:1}}
.foot{margin:24px 0 0;text-align:center;color:rgba(255,255,255,.7);font-size:13px}.foot a{color:#fff}
[hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;

const BODY = `<div class="wrap"><header class="top"><span class="me" id="me" hidden></span><a class="brand" id="home" href="https://psycheai.io"><span class="mk"><svg viewBox="0 0 140 140" aria-hidden="true"><g fill="none" stroke-width="9"><circle cx="52" cy="70" r="34" stroke="#2d5fa8"/><circle cx="88" cy="70" r="34" stroke="#6b8fd6"/></g><circle cx="70" cy="70" r="9" fill="#2d5fa8"/></svg></span><span>Psyche Sync<small>by PsycheAI</small></span></a><h1 id="title">Psyche Sync</h1><p id="lede">How in sync you two are: where you align, where you differ, and how to grow closer.</p></header>
<main id="main" aria-live="polite"><div class="spin"><i></i><i></i><i></i></div><p class="center on-bg">Opening your Sync…</p></main>
<p class="foot"><a href="https://psycheai.io">PsycheAI</a> · <a href="https://psycheai.io/muse-privacy">Privacy</a></p></div>`;

const JS = '(function(){\n' + quizpage.CRYPTO + String.raw`
var QN=10,ORIGIN=location.origin,main=document.getElementById('main');
// The Sync's sections (README "The Sync in five sections"): how much is shown, and the fixed labels its charts use.
var SHOW_POINTS=2,SHOW_TIPS=3,CA='#2563eb',CB='#0891b2';
var TRAITS=[['openness','Openness','openness'],['conscientiousness','Conscientious','conscientiousness'],['extraversion','Extraversion','extraversion'],['agreeableness','Agreeable','agreeableness'],['neuroticism','Sensitivity','sensitivity']];
var MOTIVES=[['self-direction','Self-direction'],['stimulation','Stimulation'],['hedonism','Enjoyment'],['achievement','Achievement'],['power','Influence'],['security','Security'],['conformity','Conformity'],['tradition','Tradition'],['benevolence','Care for your people'],['universalism','Care for the wider world']];
var BANDS4=[['late','Late night','🌙'],['morning','Morning','🌅'],['afternoon','Afternoon','☀️'],['evening','Evening','🌆']],DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function btn(text,fn,cls){var b=el('button','btn'+(cls?' '+cls:''),text);b.type='button';b.onclick=fn;return b;}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}}
function rnd(){return b64e(crypto.getRandomValues(new Uint8Array(16))).slice(0,22);}
function post(path,body){return fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{}),cache:'no-store'}).then(function(r){return r.json();});}
function first(n){return String(n||'').trim().split(/\s+/)[0]||'your friend';}
function copy(text,b){var was=b.textContent;function ok(){b.textContent='Copied ✓';setTimeout(function(){b.textContent=was;},1600);}
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,function(){});}
function share(text,b){if(navigator.share){navigator.share({text:text}).catch(function(){});}else copy(text,b);}
// Numbered steps, as Party's lobby (partypage.js step): now (blue), done (green tick, made small), later (faded).
function step(n,state,head,sub){var s=el('div','ls k'+n+(state?' '+state:''));s.appendChild(el('i',null,state==='done'?'✓':String(n)));var d=el('div','bd');d.appendChild(el('b',null,head));if(sub&&state!=='done')d.appendChild(el('span',null,sub));s.appendChild(d);s.body=d;return s;}
function working(text){var w=el('div','wk');w.appendChild(el('i','dot'));w.appendChild(el('span',null,text));return w;}
function stepsBox(list){var b=el('section','box'),g=el('div','steps');list.forEach(function(x){g.appendChild(x);});b.appendChild(g);main.appendChild(b);return b;}
function fail(msg){main.innerHTML='';var b=el('section','box');b.appendChild(el('h2',null,'This Sync can\'t open'));b.appendChild(el('p','soft',msg));main.appendChild(b);}
function title(t,lede){document.getElementById('title').textContent=t;var l=document.getElementById('lede');l.textContent=lede||'';l.hidden=!lede;document.title=t+' · Psyche Sync';}

var m=/^#s\.([A-Za-z0-9_-]{22})(?:\.o\.([A-Za-z0-9_-]{22})|\.f(\d{1,2})\.([A-Za-z0-9_-]{22})(?:\.m\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22}))?)?$/.exec(location.hash||'');      // .f<i>.<P>: a friend's own place (their Muse's line, and My Syncs' link), on any device
if(!m||!window.crypto||!crypto.subtle){fail(m?'This browser can\'t open a Sync. Try Safari or Chrome.':'This Sync link isn\'t complete. Ask for it again.');return;}
var I=m[1],O=m[2]||null,F=m[3]!=null?Number(m[3]):null,FP=m[4]||null,HOME=m[5]?'#s.'+m[5]+'.o.'+m[6]:null,id,keys={},me={},room=null,h='',owner=null,view=null,busy=false;
// Their own Sync page, opened with this one in Muse (README "A friend's own Sync, opened with the join"): kept on this phone.
if(HOME)store('psyche-sync-home',{l:HOME,k:m[5],at:Date.now()});
// The starter's browser keeps its own link, so the invite opened here later still opens as theirs.
Promise.all([keyFor('sync2-invite',I),keyFor('sync2-quiz',I),keyFor('sync2-ticket',I)]).then(function(k){id=hex(k[0]);keys.quiz=k[1];keys.ticket=k[2];
 var kept=store('psyche-sync-own-'+id);if(!O&&kept&&kept.o)O=kept.o;
 if(O){store('psyche-sync-own-'+id,{o:O,at:Date.now()});return Promise.all([keyFor('sync2-owner',O),keyFor('sync2-mine',O)]).then(function(k2){owner=hex(k2[0]);keys.mine=k2[1];});}
 me=store('psyche-sync-'+id)||{};
 // A friend's own line opens their place with its write proof (only they and their Muse hold it), where this browser
 // never joined: from My Syncs, or another phone.
 if(FP&&(!me.s||me.i!==F))return keyFor('sync2-write',FP).then(function(k4){me={i:F,P:FP,w:hex(k4)};});
 if(me.s)return keyFor('sync2-seat',me.s).then(function(k3){me.f=hex(k3);});
}).then(load).catch(function(){fail('Your Sync couldn\'t be loaded. Check your connection and reload.');});

function ask(){var q={h:h};if(owner)q.o=owner;else if(me.f){q.f=me.f;q.i=me.i;}else if(me.w){q.w=me.w;q.i=me.i;}return post('/sync/room/data/'+id,q);}
var opened={};      // boxes already opened, by their tag
function openBox(b,k){if(!b)return Promise.resolve(null);if(opened[b.t])return Promise.resolve(opened[b.t]);return open(b,k).then(function(v){if(v)opened[b.t]=v;return v;});}
function pairKeys(P){return Promise.all([keyFor('sync2-pair-quiz',P),keyFor('sync2-read',P)]).then(function(k){return {quiz:k[0],read:k[1]};});}
function load(){return ask().then(function(d){if(d.same)return false;if(d.error){fail(d.error);return false;}h=d.h;return prep(d).then(function(r){room=r;return true;});})
 .then(function(changed){if(changed&&!busy)draw();setTimeout(load,document.hidden?15000:4000);})
 .catch(function(){setTimeout(load,8000);});}
// Opens what this browser may open: the starter's quiz, and each place's quiz and Sync with its pair key.
function prep(d){return openBox(d.quiz,keys.quiz).then(function(aq){d.aq=aq;
 if(d.owner)return Promise.all(d.pairs.map(function(p){if(p.closed)return p;return openBox(d.mine[p.i],keys.mine).then(function(t){if(!t||!t.k)return p;p.P=t.k;
   return pairKeys(t.k).then(function(pk){return Promise.all([openBox(p.quiz,pk.quiz),openBox(p.read,pk.read)]).then(function(v){p.bq=v[0];p.rd=v[1];return p;});});});})).then(function(){return d;});
 if(d.pair&&!d.pair.closed&&!d.pair.gone)return openBox(d.pair.ticket,keys.ticket).then(function(t){if(!t||!t.k)return d;d.pair.P=t.k;
   return pairKeys(t.k).then(function(pk){return Promise.all([openBox(d.pair.quiz,pk.quiz),openBox(d.pair.read,pk.read)]).then(function(v){d.pair.bq=v[0];d.pair.rd=v[1];return d;});});});
 return d;});}

// Every Sync opened on this phone (README "The Sync lives on its page"): its link after the #, kept here only, so each page
// lists the others and none is lost by switching.
function remember(){var l=owner?'#s.'+I+'.o.'+O:room.pair&&room.pair.P?'#s.'+I+'.f'+room.pair.i+'.'+room.pair.P+(HOME?'.m.'+m[5]+'.'+m[6]:''):me.s?'#s.'+I:null;if(!l)return;
 if(owner)store('psyche-sync-home',{l:l,k:I,at:Date.now()});
 var t=owner?'Psyche Sync':aName()+'\'s Psyche Sync',xs=(store('psyche-syncs')||[]).filter(function(x){return x&&x.k!==I;});xs.unshift({k:I,l:l,t:t,n:owner?'':aName(),own:Boolean(owner),at:Date.now()});store('psyche-syncs',xs.slice(0,40));}
// The Syncs this phone joined (someone else's invite), as rows of the Sync list (asked by Jared, 18 Dec 2026: one list).
function joined(){return (store('psyche-syncs')||[]).filter(function(x){return x&&x.k!==I&&!x.own&&/^#s\.[^.]+\.f/.test(String(x.l||''));});}
function joinedRow(x){var n=x.n||String(x.t||'A friend').replace(/'s Psyche Sync$/,''),r=el('button','row');r.type='button';r.appendChild(el('span','av',n.charAt(0).toUpperCase()));
 var tx=el('span','tx');tx.appendChild(el('b',null,n));tx.appendChild(el('span',null,'Your Sync with '+n));r.appendChild(tx);r.appendChild(el('span','go','›'));
 r.onclick=function(){location.hash=x.l;location.reload();};return r;}
// On a friend's page: their own Psyche Sync, where they invite others and see every Sync in one list.
function homeBox(){if(!homeHash())return;main.appendChild(btn('Back to Psyche Sync',goHome));}
// Their own Psyche Sync page (the main page: invite and Sync list): this one, for the starter; for a friend, the one
// opened with their join, kept on this phone. The logo and the back button go there.
// Their name and how many Syncs they have, top right of the main page (asked by Jared, 18 Dec 2026).
function badge(){var b=document.getElementById('me');if(!b)return;var n=room.pairs.filter(function(p){return !p.gone&&p.bq;}).length+joined().length,nm=aName();
 b.textContent=(nm?nm+' · ':'')+n+' Sync'+(n===1?'':'s');b.hidden=false;}
function homeHash(){if(owner)return '#s.'+I+'.o.'+O;var hm=store('psyche-sync-home');return hm&&hm.l&&hm.k!==I?hm.l:null;}
function goHome(){if(owner){view=null;draw();window.scrollTo(0,0);return;}var l=homeHash();if(l){location.hash=l;location.reload();}}
function homeNav(){var a=document.getElementById('home'),l=homeHash();if(!a)return;if(l){a.href=location.pathname+l;a.onclick=function(e){e.preventDefault();goHome();};}else{a.href='https://psycheai.io';a.onclick=null;}}
function aName(){return first(room.aq&&room.aq.name);}
function bName(p){return first(p&&p.bq&&p.bq.name)||'Your friend';}
function draw(){if(view&&view.kind==='quiz')return;main.innerHTML='';var bg=document.getElementById('me');if(bg)bg.hidden=true;try{remember();}catch(e){}try{homeNav();}catch(e){}
 if(room.owner){if(view&&view.kind==='pair'){var p=room.pairs.filter(function(x){return x.i===view.i;})[0];if(p&&!p.closed){result(p,'A');return;}view=null;}hub();return;}
 if(room.pair&&room.pair.gone){fail('This Sync was removed by '+aName()+'.');return;}
 if(room.pair&&room.pair.closed){closedView();return;}
 if(!room.pair){landing();return;}
 result(room.pair,'B');}

// ---------- the starter's list ----------
// 17 Dec 2026 (asked by Jared: "more like Psyche Party design, clean and no clutter", in blue): Party's layout, few
// sections, few words. README "Psyche Sync: Party's design, in blue".
// 19 Dec 2026 (Jared): the box shows and copies the link alone; Share sends it with a line, as a chat message.
function inviteLink(){return ORIGIN+'/sync#s.'+I;}
function inviteLine(){return 'How in sync are we? 👀 See where we align, where we differ, and how to grow closer on Psyche Sync: '+inviteLink();}
function hub(){title('Psyche Sync','See how in sync you are with each friend: where you align, where you differ, and how to grow closer.');
 badge();
 var s1=step(1,room.n?'done':'now',room.n?'Your Psyche Card and pop quiz are in':'Muse is writing your pop quiz',null);if(!room.n)s1.body.appendChild(working('Friends can join meanwhile.'));
 var s2;
 if(room.open){s2=step(2,'now','Invite friends',null);s2.body.appendChild(el('div','line',inviteLink()));var r=el('div','two');var c=btn('Copy',function(){copy(inviteLink(),c);});var sh=btn('Share',function(){share(inviteLine(),sh);},'ghost');r.appendChild(c);r.appendChild(sh);s2.body.appendChild(r);}
 else s2=step(2,'done',room.closed?'Invite closed to new friends':'Invite full',null);
 if(room.n){s2.className='ls k2 now inv';s2.querySelector('i').remove();stepsBox([s2]);}else stepsBox([s1,s2]);
 var live=room.pairs.filter(function(p){return !p.gone;}),jn=joined();
 if(live.length||jn.length){var list=el('section','box');list.appendChild(el('h2',null,'Sync list'));var rows=el('div','rows');jn.forEach(function(x){rows.appendChild(joinedRow(x));});live.forEach(function(p){rows.appendChild(row(p));});list.appendChild(rows);main.appendChild(list);}
 var done=live.filter(function(p){return p.toA&&room.aq&&p.bq;});
 if(done.length>1){var w=el('section','box');w.appendChild(el('h2',null,'Who knows you best'));var ul=el('ol','rank');
  done.map(function(p){return {n:bName(p),s:score(p.toA,room.aq)};}).sort(function(x,y){return y.s-x.s;}).forEach(function(x,k){var li=el('li');li.appendChild(el('em',null,['🥇','🥈','🥉'][k]||(k+1)+'.'));li.appendChild(el('span',null,x.n));li.appendChild(el('b',null,x.s+'/'+QN));ul.appendChild(li);});
  w.appendChild(ul);w.appendChild(el('p','mute center','Only you see this. Each friend sees their own score.'));main.appendChild(w);}
 main.appendChild(el('p','note','📱 Syncs you joined from a friend\'s invite are listed on this device only. Friends on your invite show on any device.'));}
function row(p){var who=p.bq?bName(p):'A friend',r=el('button','row'),st,turn=false;r.type='button';
 if(p.closed)st='Closed';
 else if(!p.bq)st='Getting ready in Muse';
 else if(!p.answeredB){st=who+'\'s pop quiz is ready';turn=true;}
 else if(!p.answeredA)st='Waiting for '+who;
 else st=p.rd&&p.rd.muse?'Done · your Sync is in Muse':'See your Sync';
 if(turn)r.className='row turn';var av=el('span','av',who.charAt(0).toUpperCase());var tx=el('span','tx');tx.appendChild(el('b',null,who));tx.appendChild(el('span',null,st));
 r.appendChild(av);r.appendChild(tx);r.appendChild(turn?el('span','pill','Start quiz'):el('span','go',p.closed?'':'›'));
 // 18 Dec 2026 (asked by Jared: fewer taps): a friend's questions ready start their quiz from the row itself
 if(turn)r.onclick=function(){view={kind:'pair',i:p.i};play(p.bq,who,p,'A');};
 else if(!p.closed)r.onclick=function(){view={kind:'pair',i:p.i};draw();window.scrollTo(0,0);};return r;}

// ---------- a friend ----------
function landing(){var a=aName();title('Sync with '+a,'How in sync are you two? See where you align, where you differ, and how to grow closer.');
 if(!room.aq&&!room.coming){var w=el('section','box');w.appendChild(el('p','soft center','This Sync isn\'t ready yet. Try again in a minute.'));main.appendChild(w);return;}
 if(!room.open){var c=el('section','box');c.appendChild(el('p','soft center','This invite isn\'t taking new friends any more. Ask '+a+' for a new one.'));main.appendChild(c);return;}
 // 19 Dec 2026 (Jared): the Join button alone; the two steps show once they've joined.
 var j=el('section','box');j.appendChild(el('h2',null,'Join '+a+'\'s Sync'));j.appendChild(el('p','soft center','You\'ll need Meta Muse.'));j.appendChild(btn('Join',joinNow));main.appendChild(j);
 main.appendChild(el('p','note','Started this Sync yourself? Open it from Muse.'));}
function joinNow(){var s=rnd();keyFor('sync2-seat',s).then(function(k){var f=hex(k);return post('/sync/room/join/'+id,{seat:f}).then(function(r){if(r.error)throw new Error(r.error);me={s:s,f:f,i:r.i};store('psyche-sync-'+id,{s:s,i:r.i,at:Date.now()});h='';return load();});})
 .catch(function(e){alert(e.message||'You couldn\'t join just now. Try again.');});}
function museLine(p){return 'Install PsycheAI from this link and sync with my friend: '+ORIGIN+'/sync#s.'+I+'.f'+p.i+'.'+p.P;}
function closedView(){title('Sync with '+aName(),'');var b=el('section','box');b.appendChild(el('h2',null,'This Sync has closed'));
 b.appendChild(el('p','soft center','It was removed, or nobody opened it for a year.'));main.appendChild(b);}

// ---------- scores ----------
function score(picks,quiz){var s=0;if(!picks||!quiz)return 0;quiz.questions.slice(0,QN).forEach(function(q,j){if(picks[j]===q.a)s++;});return s;}

// ---------- the Sync, from either side (side A: the starter; B: the friend) ----------
// Four parts at most, the one to act on first: your turn (their quiz, or your questions in Muse), then the two of you with
// the Sync score, how well you know each other (the two scores only, never the questions), and how you two sync.
function result(p,side){var mine=side==='A'?room.aq:p.bq,theirs=side==='A'?p.bq:room.aq,myName=side==='A'?aName():(p.bq?bName(p):'You'),them=side==='A'?bName(p):aName();
 var myPicks=side==='A'?p.toB:p.toA,theirPicks=side==='A'?p.toA:p.toB,both=Boolean(p.doneAt),ready=both&&Boolean(p.rd&&p.rd.report),inMuse=Boolean(p.rd&&p.rd.muse);
 title(side==='A'?myName+' & '+them:them+' & '+myName,'');
 // 1: your questions (a friend generates their Psyche in Muse); 2: their quiz. Done steps shrink to a green tick.
 var s1;
 if(side==='A')s1=mine?step(1,'done','Your Psyche Card and pop quiz are in',null):step(1,'now','Muse is writing your pop quiz',null);
 else if(p.bq)s1=step(1,'done','Your Psyche Card and pop quiz are in',null);
 else if(p.coming){s1=step(1,'now','Generate your Psyche in Muse',null);s1.body.appendChild(working('Muse is writing your Psyche Card and pop quiz. They appear here when they\'re in.'));}
 else{s1=step(1,'now','Generate your Psyche in Muse','Paste this into a new Muse chat. Muse reads your Instagram and writes your Psyche Card and a pop quiz about you for '+them+'.');
  if(p.P){var ln=museLine(p);s1.body.appendChild(el('div','line',ln));var cb=btn('Copy',function(){copy(ln,cb);});s1.body.appendChild(cb);}}
 var s2,head='Test how well you know '+them;
 if(myPicks)s2=step(2,'done',head+': '+score(myPicks,theirs)+'/'+QN,null);
 else if(theirs){s2=step(2,'now',head,'A pop quiz about '+them+'.'+(side==='B'&&!p.bq?' Take it while Muse works.':''));s2.body.appendChild(btn('Start',function(){play(theirs,them,p,side);}));}
 else{s2=step(2,'later',head,null);s2.body.appendChild(working(side==='A'?them+' is getting ready in Muse.':'Muse is writing '+them+'\'s questions.'));}
 // 19 Dec 2026 (README "The Sync in Muse"): a Sync written since then is locked so only the two Muses open it; this page
 // is for the quiz, and shows both scores once you've both finished. Older Syncs still show here in full.
 var museReady=both&&inMuse&&!ready;
 if(!ready&&!museReady)stepsBox([s1,s2]);
 if(museReady){knowBox(theirs,mine,them,myPicks,theirPicks,both);var mb=el('section','box');mb.appendChild(el('h2',null,'Your Sync with '+them+' is ready'));
  mb.appendChild(el('p','soft center','Where you align, where you differ and tips to grow closer: open it in Muse, under My Syncs.'));main.appendChild(mb);}
 else if(ready){hero(mine,theirs,myName,them,p,myPicks,theirPicks,both);syncBox(p,side);sideBox(mine,theirs,myName,them);knowBox(theirs,mine,them,myPicks,theirPicks,both);tryBox(p.rd.report,side);}
 else{var f=el('section','box faded');f.appendChild(el('h2',null,'Your Sync'));f.appendChild(el('p',null,'Your Sync score, how well you know each other, where you align and differ, and tips to grow closer.'));
  if(inMuse||!both&&!p.rd)f.lastChild.textContent='Where you align, where you differ and tips to grow closer: in My Syncs in Muse, once you\'ve both taken the quiz.';
  f.appendChild(working(both?'Muse is writing your Sync':myPicks&&!mine?'Waiting for your pop quiz from Muse':myPicks?'Waiting for '+them+' to take your quiz':'When you\'ve both finished'));main.appendChild(f);}
 homeBox();
 main.appendChild(el('p','note',ready?'🔒 Only you two can see this. It stays here until either of you removes it. My Syncs in Muse links to it any time.':'🔒 Only you two can see this. Your full Sync opens only in your two Muses, under My Syncs.'));
 if(side==='B'){var rb=btn('Remove this Sync',function(){if(confirm('Remove your Sync with '+them+'? It\'s deleted for you both.'))post('/sync/room/manage/'+id,{i:p.i,f:me.f,w:me.w,do:'remove'}).then(again);},'plain on-bg');main.appendChild(rb);}
 if(side==='A'){var rm=btn('Remove '+them+' from your Sync',function(){if(confirm('Remove '+them+'? Their Sync with you is deleted.'))post('/sync/room/manage/'+id,{o:owner,do:'remove',i:p.i}).then(function(){view=null;return again();});},'plain on-bg');main.appendChild(rm);}}
function who(q,name,you){var d=el('div','who'),c=q&&q.card||{};
 if(c.character){var im=el('img');im.alt='';im.src='/quiz/character/'+encodeURIComponent(c.character)+'.png';im.onerror=function(){var i=el('div','ini',name.charAt(0));d.replaceChild(i,im);};d.appendChild(im);}else d.appendChild(el('div','ini',name.charAt(0)));
 d.appendChild(el('b',null,name+(you&&name!=='You'?' · you':'')));if(c.character)d.appendChild(el('span',null,c.character));return d;}
// The Sync score (README "Psyche Sync: the Sync score"): how well you know each other (both quiz scores) and what you have in
// common (worked out in code in Muse when the Sync was written: psyche.py sync2_click), averaged, with a warm name at every
// level. Muse's copy (sync2_score) gives the same number.
var BANDS=[[90,'Practically twins'],[80,'Seriously in sync'],[70,'A great pair'],[60,'Easy company'],[50,'Different in good ways'],[0,'Plenty to discover']];
function total(click,a,b){if(typeof click!=='number'||a==null||b==null)return null;var know=Math.round(100*(a+b)/(2*QN)),t=Math.round((know+click)/2);
 return {score:t,know:know,click:click,name:BANDS.filter(function(x){return t>=x[0];})[0][1]};}
function hero(mine,theirs,myName,them,p,myPicks,theirPicks,both){var b=el('section','box'),g=el('div','pair');g.appendChild(who(mine,myName,true));g.appendChild(who(theirs,them));b.appendChild(g);
 var click=p.rd&&p.rd.click&&p.rd.click.score,tot=both&&myPicks?total(click,score(myPicks,theirs),score(theirPicks,mine)):null,sc=el('div','score'+(tot?'':' wait'));
 sc.appendChild(el('b',null,tot?tot.score+'%':'…'));sc.appendChild(el('span',null,tot?tot.name:'Your Sync score'));sc.appendChild(el('p',null,tot?'Know each other '+tot.know+'% · In common '+tot.click+'%':'When you\'ve both finished'));b.appendChild(sc);
 if(p.rd&&p.rd.report&&p.rd.report.summary)b.appendChild(el('p','say',p.rd.report.summary));
 main.appendChild(b);}
function knowBox(theirs,mine,them,myPicks,theirPicks,both){var b=el('section','box');b.appendChild(el('h2',null,'How well you know each other'));
 var mineS=score(myPicks,theirs),theirS=both?score(theirPicks,mine):null,g=el('div','nums');
 [[mineS,'You on '+them],[theirS,them+' on you']].forEach(function(x){var n=el('div','num'+(x[0]==null?' wait':''));n.appendChild(el('b',null,x[0]==null?'…':x[0]+'/'+QN));n.appendChild(el('small',null,x[1]));g.appendChild(n);});b.appendChild(g);
 b.appendChild(el('p','verdict',!both?them+' hasn\'t taken your quiz yet.':mineS===theirS?'A dead heat 🤝':mineS>theirS?'You know '+them+' better, by '+(mineS-theirS)+' 🏆':them+' knows you better, by '+(theirS-mineS)+' 🏆'));
 main.appendChild(b);}
function syncBox(p,side){var r=p.rd&&p.rd.report,b=el('section','box');b.appendChild(el('h2',null,'How you two sync'));
 if(!r){var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,'Muse is writing your Sync'));t.appendChild(el('span',null,'It appears here when it\'s ready.'));s.appendChild(t);b.appendChild(s);main.appendChild(b);return;}
 var ic=r.inCommon||{},shared=[].concat(ic.interests||[],ic.values||[]).map(function(x){return x&&x.theme;}).filter(Boolean);
 if(shared.length){var c=el('div','chips');shared.forEach(function(x){c.appendChild(el('span',null,x));});b.appendChild(c);}
 [['Where you align',r.align],['Where you differ',r.differ]].forEach(function(x){var pts=(x[1]||[]).filter(function(pt){return pt&&pt.title;}).slice(0,SHOW_POINTS);if(!pts.length)return;b.appendChild(el('div','sub',x[0]));
  pts.forEach(function(pt){var d=el('div','pt');d.appendChild(el('b',null,pt.title));if(pt.detail)d.appendChild(el('span',null,pt.detail));b.appendChild(d);});});
 main.appendChild(b);}
// Try this: three tips, one for you and two for you both, filled from either list when one is short (as psyche.py _sync_tips).
function tryBox(r,side){var play=r.howToPartner||{},ok=function(x){return typeof x==='string'&&x;},mine=((side==='A'?play.forA:play.forB)||[]).filter(ok),both=(play.together||[]).filter(ok);
 var tips=mine.slice(0,1).concat(both.slice(0,2));tips=tips.concat(mine.slice(1).concat(both.slice(2)).slice(0,SHOW_TIPS-tips.length));if(!tips.length)return;
 var b=el('section','box');b.appendChild(el('h2',null,'Try this'));var ul=el('ul','try');tips.forEach(function(x){ul.appendChild(el('li',null,x));});b.appendChild(ul);main.appendChild(b);}

// ---------- Side by side (README "The Sync in five sections"): drawn here from the two Sync cards in the locked boxes,
// as Muse's copy draws them (psyche.py _sync_side). Only numbers and fixed labels go into the drawing; names are escaped.
function hx(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';';});}
function n100(v){var x=Number(v);return v==null||v===''||isNaN(x)?null:Math.max(0,Math.min(100,Math.round(x)));}
function and(xs){return xs.length===1?xs[0]:xs.slice(0,-1).join(', ')+' and '+xs[xs.length-1];}
function mbtiOf(c){var t=String(c&&c.mbti||'');return /^[EI][NS][TF][JP]$/.test(t)?t:null;}
function mbtiH(a,b,na,nb){var ta=mbtiOf(a),tb=mbtiOf(b);if(!ta||!tb)return '';var same=[0,1,2,3].map(function(i){return ta[i]===tb[i];}),h='<div class="mb">';
 [[ta,na,CA],[tb,nb,CB]].forEach(function(r){h+='<span style="color:'+r[2]+'">'+hx(r[1])+'</span>';for(var i=0;i<4;i++)h+='<b class="'+(same[i]?'s':'')+'">'+r[0][i]+'</b>';});
 var sh=[0,1,2,3].filter(function(i){return same[i];}).map(function(i){return ta[i];}),k=sh.length;
 return h+'</div><p class="cn">'+ta+' and '+tb+(k?': you share <b>'+sh.join(', ')+'</b>, and differ on the other '+(4-k)+'.':': no letter in common, which can make for a lot to learn from each other.')+'</p>';}
function fiveH(a,b){var fa=a&&a.bigFive||{},fb=b&&b.bigFive||{},rows='',close=[],far=[];
 TRAITS.forEach(function(t){var x=n100(fa[t[0]]),y=n100(fb[t[0]]);if(x==null||y==null)return;var lo=Math.min(x,y),hi=Math.max(x,y);
  if(hi-lo<=10)close.push(t[2]);else if(hi-lo>25)far.push(t[2]);
  rows+='<span>'+t[1]+'</span><div class="tr"><div class="gap" style="left:'+lo+'%;width:'+(hi-lo)+'%"></div><div class="d" style="left:'+x+'%;background:'+CA+'"></div><div class="d" style="left:'+y+'%;background:'+CB+'"></div></div><em><b>'+x+'</b> · <b>'+y+'</b></em>';});
 if(!rows)return '';var note=[close.length?'Closest on '+and(close):'',far.length?'furthest apart on '+and(far):''].filter(Boolean).join('; ');
 return '<div class="db">'+rows+'</div>'+(note?'<p class="cn">'+note.charAt(0).toUpperCase()+note.slice(1)+'.</p>':'');}
function topsOf(c){var by={};MOTIVES.forEach(function(m){by[m[1].toLowerCase()]=m[0];});return (c&&c.motivators||[]).map(function(m){return by[String(m).toLowerCase()];}).filter(Boolean).slice(0,3);}
function motH(a,b,na,nb){var ta=topsOf(a),tb=topsOf(b),lab={};MOTIVES.forEach(function(m){lab[m[0]]=m[1];});
 var tops=ta.length||tb.length?'<p class="cn c">Top three · '+[[ta,na,CA],[tb,nb,CB]].filter(function(r){return r[0].length;}).map(function(r){return '<b style="color:'+r[2]+'">'+hx(r[1])+'</b> '+r[0].map(function(k){return lab[k];}).join(', ');}).join(' · ')+'</p>':'';
 var both=ta.filter(function(k){return tb.indexOf(k)>=0;}).map(function(k){return lab[k];}),note=both.length?'<p class="cn c">You share <b>'+both.join(', ')+'</b> in your top three.</p>':'';
 var ma=a&&a.motives,mb=b&&b.motives,ok=ma&&mb&&MOTIVES.every(function(m){return n100(ma[m[0]])!=null&&n100(mb[m[0]])!=null;});
 if(!ok)return tops+note;
 var R=92,n=MOTIVES.length,f=function(v){return (Math.round(v*10)/10).toString();},ang=function(i){return -Math.PI/2+2*Math.PI*i/n;},pt=function(i,s){return [R*s/100*Math.cos(ang(i)),R*s/100*Math.sin(ang(i))];},svg='';
 [25,50,75,100].forEach(function(r){svg+='<polygon points="'+MOTIVES.map(function(m,i){return f(R*r/100*Math.cos(ang(i)))+','+f(R*r/100*Math.sin(ang(i)));}).join(' ')+'" fill="none" stroke="#e2e8f0"/>';});
 MOTIVES.forEach(function(m,i){svg+='<line x1="0" y1="0" x2="'+f(R*Math.cos(ang(i)))+'" y2="'+f(R*Math.sin(ang(i)))+'" stroke="#e2e8f0"/>';});
 [[ma,ta,CA],[mb,tb,CB]].forEach(function(r){svg+='<polygon points="'+MOTIVES.map(function(m,i){var q=pt(i,n100(r[0][m[0]]));return f(q[0])+','+f(q[1]);}).join(' ')+'" fill="'+r[2]+'" fill-opacity=".14" stroke="'+r[2]+'" stroke-width="2" stroke-linejoin="round"/>';
  MOTIVES.forEach(function(m,i){if(r[1].indexOf(m[0])>=0){var q=pt(i,n100(r[0][m[0]]));svg+='<circle cx="'+f(q[0])+'" cy="'+f(q[1])+'" r="5" fill="'+r[2]+'" stroke="#fff" stroke-width="2"/>';}});});
 MOTIVES.forEach(function(m,i){var a_=ang(i),lx=(R+12)*Math.cos(a_),ly=(R+12)*Math.sin(a_),anchor=Math.abs(Math.cos(a_))<.3?'middle':Math.cos(a_)>0?'start':'end',lines=wrap(m[1]);
  var dy0=Math.sin(a_)<-.3?-13*(lines.length-1):Math.sin(a_)>.3?10:4-6.5*(lines.length-1);
  svg+='<text class="'+(ta.indexOf(m[0])>=0||tb.indexOf(m[0])>=0?'top':'')+'" x="'+f(lx)+'" y="'+f(ly)+'" text-anchor="'+anchor+'">'+lines.map(function(w,j){return '<tspan x="'+f(lx)+'" dy="'+(j?13:f(dy0))+'">'+w+'</tspan>';}).join('')+'</text>';});
 return '<svg class="radar" viewBox="-190 -132 380 270" role="img" aria-label="Both of your ten motivations">'+svg+'</svg>'+tops+note;}
function wrap(label){var lines=[],cur='';String(label).split(' ').forEach(function(w){if(cur&&cur.length+1+w.length>13){lines.push(cur);cur=w;}else cur=(cur+' '+w).trim();});if(cur)lines.push(cur);return lines.length<=2?lines:[lines[0],lines.slice(1).join(' ')];}
function actOf(c){var a=c&&c.activity,o={};if(!a||typeof a!=='object'||DAYS.indexOf(a.day)<0)return null;
 for(var k of ['late','morning','afternoon','evening','weekend']){o[k]=n100(a[k]);if(o[k]==null)return null;}o.day=a.day;return o;}
function actH(a,b,na,nb){var xa=actOf(a),xb=actOf(b);if(!xa||!xb)return '';
 var top=Math.max(1,Math.max.apply(null,BANDS4.map(function(k){return Math.max(xa[k[0]],xb[k[0]]);}))),cols='',ov=0;
 BANDS4.forEach(function(k){ov+=Math.min(xa[k[0]],xb[k[0]]);cols+='<div class="ac"><div class="bars"><i style="height:'+Math.max(2,Math.round(88*xa[k[0]]/top))+'%;background:'+CA+'"><b>'+xa[k[0]]+'%</b></i><i style="height:'+Math.max(2,Math.round(88*xb[k[0]]/top))+'%;background:'+CB+'"><b>'+xb[k[0]]+'%</b></i></div><span>'+k[2]+'<br>'+k[1]+'</span></div>';});
 var peak=function(x){return BANDS4.reduce(function(m,k){return x[k[0]]>x[m[0]]?k:m;});},pa=peak(xa),pb=peak(xb);
 var lead=pa[0]===pb[0]?'You both peak in the '+pa[1].toLowerCase()+'.':hx(na)+' peaks in the '+pa[1].toLowerCase()+', '+hx(nb)+' in the '+pb[1].toLowerCase()+'.';
 return '<div class="active"><div class="ov"><b>'+ov+'%</b><span>overlap</span></div><div class="acs">'+cols+'</div></div><p class="cn">'+lead+' Online activity only.</p>';}
function sideBox(mine,theirs,na,nb){var a=mine&&mine.sync,b=theirs&&theirs.sync;if(!a||!b)return;
 var pers=mbtiH(a,b,na,nb)+fiveH(a,b),parts=[['Personality',pers],['What motivates you',motH(a,b,na,nb)],['When you\u2019re each active',actH(a,b,na,nb)]].filter(function(x){return x[1];});
 if(!parts.length)return;var s=el('section','box');s.appendChild(el('h2',null,'Side by side'));var d=el('div');
 d.innerHTML='<div class="key"><span><i style="background:'+CA+'"></i>'+hx(na)+'</span><span><i style="background:'+CB+'"></i>'+hx(nb)+'</span></div>'+parts.map(function(x){return '<h3>'+x[0]+'</h3>'+x[1];}).join('');
 s.appendChild(d);main.appendChild(s);}
// ---------- the quiz, one question at a time ----------
function play(quiz,them,p,side){view={kind:'quiz',back:view};var at=0,picks=[],right=0,qs=quiz.questions.slice(0,QN);busy=true;
 function step(){main.innerHTML='';var q=qs[at],b=el('section','box');b.style.setProperty('--c','#c2571a');var hud=el('div','q-hud'),st=el('div','q-steps');
  for(var k=0;k<qs.length;k++){var i=el('i');if(k<picks.length)i.className=picks[k]===qs[k].a?'y':'n';else if(k===at)i.className='now';st.appendChild(i);}
  hud.appendChild(st);hud.appendChild(el('span','q-pts','⭐ '+right));b.appendChild(hud);b.appendChild(el('p','mute','Question '+(at+1)+' of '+qs.length));b.appendChild(el('p','q-q',q.q));
  var opts=el('div','q-opts');q.o.forEach(function(o,j){var x=el('button');x.type='button';
   if(q.k==='finale'){var av=el('img','q-av');av.alt='';av.src='/quiz/character/'+encodeURIComponent(o)+'.png';av.onerror=function(){this.style.visibility='hidden';};x.appendChild(av);}      // as Party shows characters
   else x.appendChild(el('i',null,'ABCD'[j]));x.appendChild(el('span',null,o));x.onclick=function(){pick(j,x,opts,b);};opts.appendChild(x);});b.appendChild(opts);main.appendChild(b);window.scrollTo(0,0);}
 function pick(j,x,opts,b){var q=qs[at],ok=j===q.a;picks.push(j);if(ok)right++;[].forEach.call(opts.children,function(y){y.disabled=true;});x.className=ok?'right':'wrong';if(!ok&&opts.children[q.a])opts.children[q.a].className='right';
  b.appendChild(el('p','q-said '+(ok?'ok':'no'),ok?'✓ You know '+them:'✗ Not quite'));var fact=q.f||(q.k==='finale'?'PsycheAI says '+them+' is '+q.o[q.a]+'.':'');if(fact)b.appendChild(el('p','q-fact',String(fact).slice(0,150)));
  b.appendChild(btn(at+1<qs.length?'Next →':'See my score →',function(){at++;if(at<qs.length)step();else send();}));}
 function send(){main.innerHTML='<div class="spin"><i></i><i></i><i></i></div>';var body={i:p.i,picks:picks};if(side==='A')body.o=owner;else if(me.f)body.f=me.f;else body.w=me.w;
  post('/sync/room/answer/'+id,body).then(function(r){if(r.error)throw new Error(r.error);if(side==='A')p.toB=picks;else p.toA=picks;busy=false;view=side==='A'?{kind:'pair',i:p.i}:null;h='';return load();})
  .catch(function(e){busy=false;alert(e.message||'Your answers couldn\'t be sent. Check your connection and try again.');view=side==='A'?{kind:'pair',i:p.i}:null;draw();});}
 step();}
function again(){h='';return ask().then(function(d){if(d.error){fail(d.error);return;}h=d.h;return prep(d).then(function(r){room=r;draw();});});}
})();`;

let cached = null, cspCached = null;
const SCRIPT = () => JS.replace(/<\//g, '<\\/');
function csp() {
  if (cspCached) return cspCached;
  const h = require('node:crypto').createHash('sha256').update(SCRIPT(), 'utf8').digest('base64');
  cspCached = "default-src 'self'; script-src 'sha256-" + h + "'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
    "connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
  return cspCached;
}
function page() {
  if (cached) return cached;
  cached = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<meta name="robots" content="noindex"><meta name="theme-color" content="#1d4ed8"><title>' + esc('Psyche Sync') + '</title><link rel="icon" href="/favicon.ico" sizes="any">' +
    '<style>' + CSS + '</style></head><body>' + BODY + '<script>' + SCRIPT() + '</script></body></html>';
  return cached;
}

module.exports = { page, csp, JS, CSS };
