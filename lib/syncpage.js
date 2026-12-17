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
:root{color-scheme:light;--ink:#241a2e;--soft:#5a4f66;--mute:#6b6076;--line:#ece4f1;--a:#7b3fa0;--b:#d1477a;--bg:#faf7fb}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg)}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--ink);font-size:15px;line-height:1.55;-webkit-text-size-adjust:100%}
button{font:inherit;cursor:pointer}
.wrap{max-width:640px;margin:0 auto;padding:0 14px 40px}
.banner{position:relative;overflow:hidden;margin:0 -14px;padding:22px 20px 22px;color:#fff;background:linear-gradient(135deg,#5b2a86 0%,#7b3fa0 45%,#c2366d 100%)}
.banner:before{content:"";position:absolute;right:-70px;top:-70px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.22),transparent 70%)}
.kick{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3)}
.banner h1{margin:10px 0 4px;font-size:26px;line-height:1.15;letter-spacing:-.02em}
.banner p{margin:0;opacity:.92}
.box{background:#fff;border:1px solid #e6dcec;border-top:4px solid var(--c,var(--a));border-radius:20px;margin:14px 0;padding:6px 18px 18px;box-shadow:0 1px 2px rgba(36,26,46,.04),0 10px 30px rgba(36,26,46,.06)}
.box>h2{display:flex;align-items:baseline;gap:10px;margin:14px 0 6px;font-size:20px;letter-spacing:-.01em}
.box>h2 i{font-style:normal;font-weight:800;color:var(--c,var(--a))}
.soft{color:var(--soft)}.mute{color:var(--mute);font-size:13.5px}
.btn{display:block;width:100%;margin:12px 0 0;padding:13px 16px;border:0;border-radius:99px;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(135deg,#7b3fa0,#c2366d);box-shadow:0 10px 24px rgba(160,40,110,.25)}
.btn.ghost{background:#fff;color:var(--a);border:1.5px solid #e2d3ea;box-shadow:none}
.btn.small{display:inline-block;width:auto;padding:8px 14px;font-size:14px;margin:0}
.btn[disabled]{opacity:.5}
.line{position:relative;padding:12px 14px;border-radius:14px;background:#f6effa;font-size:14.5px;word-break:break-word;margin:10px 0 0}
.keep{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;padding:11px 14px;border-radius:14px;background:#fff;border:1px solid var(--line);font-size:13.5px;color:var(--soft)}
.keep b{color:var(--ink)}
.status{display:flex;gap:12px;align-items:flex-start;margin:12px 0 4px;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,#fbf3ff,#fff3f7);border:1px solid #efdcf3}
.status b{display:block}.status span{color:var(--soft);font-size:14px}
.dot{flex:none;width:10px;height:10px;margin-top:7px;border-radius:50%;background:var(--b);box-shadow:0 0 0 0 rgba(209,71,122,.5);animation:pulse 1.8s infinite}
.dot.ok{background:#1f9d5c;animation:none}
@keyframes pulse{70%{box-shadow:0 0 0 10px rgba(209,71,122,0)}100%{box-shadow:0 0 0 0 rgba(209,71,122,0)}}
.steps{list-style:none;padding:0;margin:10px 0 0;counter-reset:s}
.steps li{position:relative;padding:4px 0 10px 36px;counter-increment:s}
.steps li:before{content:counter(s);position:absolute;left:0;top:2px;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;color:#fff;background:linear-gradient(135deg,#7b3fa0,#c2366d)}
.rows{display:flex;flex-direction:column;gap:8px;margin:10px 0 0}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:16px;background:#fff;border:1px solid var(--line);color:var(--ink)}
.row .av{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:linear-gradient(135deg,#7b3fa0,#c2366d)}
.row .tx{flex:1;min-width:0}.row .tx b{display:block}.row .tx span{font-size:13.5px;color:var(--soft)}
.row .go{flex:none;font-weight:800;color:var(--a)}
.row.turn{border-color:#e7b7cb;background:#fff7fa}
.rank{list-style:none;padding:0;margin:8px 0 0}
.rank li{display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:12px;font-weight:650}
.rank li:first-child{background:linear-gradient(135deg,#7b3fa0,#c2366d);color:#fff}
.rank li em{font-style:normal;width:1.6rem;text-align:center}.rank li span{flex:1}
.duo{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6px;margin:12px 0 4px;text-align:center}
.who img,.who .ini{display:block;width:84px;height:84px;margin:0 auto 6px;border-radius:50%;object-fit:cover;background:linear-gradient(135deg,#7b3fa0,#c2366d);border:3px solid #fff;box-shadow:0 8px 22px rgba(91,42,134,.25)}
.who .ini{display:grid;place-items:center;color:#fff;font-weight:800;font-size:30px}
.who small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);font-weight:700}
.who b{display:block;color:var(--a);font-size:17px}.who span{display:block;font-size:13px;color:var(--soft);line-height:1.35}
.mid{font-size:22px}
.oneline{margin:12px 0 0;padding:12px 14px;border-radius:14px;background:#f6effa;border:1px solid #eadbf2;font-weight:700}
.oneline small{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.qs-duo{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;margin:16px 0 6px;text-align:center}
.qs-side small{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);font-weight:700;margin-bottom:6px}
.qs-side p{margin:6px 0 0;font-weight:600;font-size:14px}.qs-side.pending p{color:var(--mute);font-weight:500}
.qs-vs{font-weight:800;color:#cdb6dd;font-size:13px}
.ring{position:relative;width:112px;height:112px;margin:0 auto}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:10;stroke-linecap:round}.ring .t{stroke:#f1e8f5}.ring.a .f{stroke:var(--a)}.ring.b .f{stroke:var(--b)}
.ring .f{transition:stroke-dasharray 1.2s cubic-bezier(.2,.8,.2,1)}
.ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;padding-bottom:12px}
.ring small{position:absolute;left:0;right:0;bottom:30px;font-size:11px;color:var(--mute);text-transform:uppercase;letter-spacing:.06em}
.ring.wait .f{display:none}.ring.wait .t{stroke-dasharray:6 8;animation:spin 6s linear infinite;transform-origin:60px 60px}.ring.wait b{color:#cdb6dd}
@keyframes spin{to{transform:rotate(360deg)}}
.total{margin:14px 0 4px;padding:16px;border-radius:18px;text-align:center;background:linear-gradient(135deg,#f3e9f8,#fdf0f6);border:1px solid #ead9f1}
.total small{display:block;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--mute)}
.total b{display:block;font-size:44px;line-height:1.1;font-weight:800;background:linear-gradient(135deg,#7b3fa0,#d1477a);-webkit-background-clip:text;background-clip:text;color:transparent}
.total span{display:block;font-size:17px;font-weight:750}.total p{margin:6px 0 0;font-size:13px;color:var(--soft)}
.total.wait{background:#faf7fb;border:1px dashed #e2d3ea}.total.wait b{color:#cdb6dd;background:none}
.who-better{margin:10px 0 2px;padding:11px 14px;border-radius:12px;background:#f6effa;font-weight:700;text-align:center}
.who-better.pending{display:flex;align-items:center;gap:12px;background:#faf7fb;border:1px dashed #e2d3ea;color:var(--mute);font-weight:600;text-align:left}
.who-better.pending .sk{flex:1}
.h4{display:flex;align-items:center;gap:8px;margin:20px 0 8px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}
.h4 em{font-style:normal;font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;background:#f3e8f8;color:var(--a);letter-spacing:0;text-transform:none}
.h4 em.p{background:#fff0f5;color:#c2366d}
.miss{padding:12px 14px;margin:0 0 8px;border-radius:14px;background:#fff;border:1px solid var(--line)}
.miss b{display:block;font-size:14.5px;margin-bottom:6px}.miss p{margin:6px 0 0;font-size:13.5px;color:var(--soft)}
.ans{display:flex;flex-wrap:wrap;gap:6px}.ans span{font-size:13px;padding:3px 10px;border-radius:99px;font-weight:600}
.ans .no{background:#fdeeee;color:#a33;text-decoration:line-through;text-decoration-color:rgba(170,51,51,.45)}.ans .yes{background:#e3f7ec;color:#0f4d2c}
.ans .yes:before{content:"✓ "}
.sk{display:block;height:11px;border-radius:6px;background:linear-gradient(90deg,#f1e8f5 0%,#faf5fc 50%,#f1e8f5 100%);background-size:200% 100%;animation:sh 1.6s ease-in-out infinite;margin:6px 0}
.miss.skc{border-style:dashed;background:#fdfbfe}
@keyframes sh{from{background-position:200% 0}to{background-position:-200% 0}}
.nudge{margin-top:16px;padding:14px;border-radius:14px;background:#241a2e;color:#fff}
.nudge p{margin:0 0 8px;font-weight:600}.nudge .line{background:rgba(255,255,255,.08);color:#fff;margin:0 0 10px}
.nudge .btn{background:#fff;color:#241a2e;box-shadow:none;margin:0}
.pat{display:flex;gap:12px;margin:10px 0}.pat .n{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;color:#fff;background:var(--c,var(--a))}
.pat b{display:block}.pat span{color:var(--soft);font-size:14px}
.tips h4{margin:12px 0 4px}.tips ul{margin:0;padding-left:20px}
.q-hud{display:flex;align-items:center;gap:10px;margin:14px 0 10px}
.q-steps{flex:1;display:flex;gap:4px}.q-steps i{flex:1;height:6px;border-radius:9px;background:#eadff0}
.q-steps i.y{background:#1f9d5c}.q-steps i.n{background:#d23c74}.q-steps i.now{background:var(--a)}
.q-pts{font-weight:800;color:var(--a)}
.q-q{font-size:20px;font-weight:800;line-height:1.25;margin:4px 0 12px}
.q-opts{display:flex;flex-direction:column;gap:8px}
.q-opts button{display:flex;align-items:center;gap:12px;background:#fff;color:var(--ink);border:2px solid var(--line);border-radius:16px;text-align:left;padding:11px 13px;font-weight:650;font-size:15.5px;line-height:1.3}
.q-opts button i{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:#f3e8f8;color:var(--a);font-style:normal;font-weight:800;font-size:13px}
.q-opts button img.q-av{flex:none;width:46px;height:46px;border-radius:50%;margin:-6px 0;object-fit:cover}
.q-opts button[disabled]{opacity:.45;cursor:default}
.q-opts button.right{opacity:1;border-color:#1f9d5c;background:#e3f7ec;color:#0f4d2c}.q-opts button.right i{background:#1f9d5c;color:#fff}
.q-opts button.wrong{opacity:1;border-color:#d23c74;background:#fde8f0;color:#7a1238}.q-opts button.wrong i{background:#d23c74;color:#fff}
.q-said{margin:10px 0 0;font-weight:800;text-align:center}.q-said.ok{color:#1f9d5c}.q-said.no{color:#d23c74}
.q-fact{margin:8px 0 0;padding:10px 12px;border-radius:14px;background:#e3f7ec;color:#0f4d2c;font-size:14px;font-weight:600;text-align:center}
.center{text-align:center}.spin{display:flex;gap:8px;justify-content:center;margin:60px 0 14px}.spin i{width:12px;height:12px;border-radius:50%;background:var(--a);animation:bob 1s ease-in-out infinite}
.spin i:nth-child(2){animation-delay:.15s}.spin i:nth-child(3){animation-delay:.3s}
@keyframes bob{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-8px);opacity:1}}
.foot{margin:24px 0 0;text-align:center;color:var(--mute);font-size:13px}.foot a{color:var(--a)}
[hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;

const BODY = `<div class="wrap"><header class="banner"><span class="kick">Psyche Sync</span><h1 id="title">Psyche Sync</h1><p id="lede">See how well you know each other, and how you two sync.</p></header>
<main id="main" aria-live="polite"><div class="spin"><i></i><i></i><i></i></div><p class="center soft">Opening your Sync…</p></main>
<p class="foot"><b>PsycheAI</b> · <a href="https://psycheai.io">psycheai.io</a> · Coaching and insight, never therapy.</p></div>`;

const JS = '(function(){\n' + quizpage.CRYPTO + String.raw`
var QN=10,ORIGIN=location.origin,main=document.getElementById('main');
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function btn(text,fn,cls){var b=el('button','btn'+(cls?' '+cls:''),text);b.type='button';b.onclick=fn;return b;}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}}
function rnd(){return b64e(crypto.getRandomValues(new Uint8Array(16))).slice(0,22);}
function post(path,body){return fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{}),cache:'no-store'}).then(function(r){return r.json();});}
function first(n){return String(n||'').trim().split(/\s+/)[0]||'your friend';}
function copy(text,b){var was=b.textContent;function ok(){b.textContent='Copied ✓';setTimeout(function(){b.textContent=was;},1600);}
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,function(){});}
function share(text,b){if(navigator.share){navigator.share({text:text}).catch(function(){});}else copy(text,b);}
function fail(msg){main.innerHTML='';var b=el('section','box');b.appendChild(el('h2',null,'This Sync can\'t open'));b.appendChild(el('p','soft',msg));main.appendChild(b);}
function title(t,lede){document.getElementById('title').textContent=t;document.getElementById('lede').textContent=lede||'';document.title=t+' · Psyche Sync';}

var m=/^#s\.([A-Za-z0-9_-]{22})(?:\.o\.([A-Za-z0-9_-]{22})|\.f(\d{1,2})\.([A-Za-z0-9_-]{22}))?$/.exec(location.hash||'');      // .f<i>.<P>: a friend's own place (their Muse's line, and My Syncs' link), on any device
if(!m||!window.crypto||!crypto.subtle){fail(m?'This browser can\'t open a Sync. Try Safari or Chrome.':'This Sync link isn\'t complete. Ask for it again.');return;}
var I=m[1],O=m[2]||null,F=m[3]!=null?Number(m[3]):null,FP=m[4]||null,id,keys={},me={},room=null,h='',owner=null,view=null,busy=false;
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

function aName(){return first(room.aq&&room.aq.name);}
function bName(p){return first(p&&p.bq&&p.bq.name)||'Your friend';}
function draw(){if(view&&view.kind==='quiz')return;main.innerHTML='';
 if(room.owner){if(view&&view.kind==='pair'){var p=room.pairs.filter(function(x){return x.i===view.i;})[0];if(p&&!p.closed){result(p,'A');return;}view=null;}hub();return;}
 if(room.pair&&room.pair.gone){fail('This Sync was removed by '+aName()+'.');return;}
 if(room.pair&&room.pair.closed){closedView();return;}
 if(!room.pair){landing();return;}
 result(room.pair,'B');}

// ---------- the starter's list ----------
function inviteLine(){return 'Let\'s see how well we know each other 👀 Take my Psyche Sync: '+ORIGIN+'/sync#s.'+I;}
function hub(){title('Your Psyche Sync','Send the invite. Each friend who joins takes your quiz, you take theirs, and you see how you click.');
 var b=el('section','box');b.style.setProperty('--c','#7b3fa0');b.appendChild(el('h2',null,'Invite friends'));
 if(!room.n){var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,'Muse is writing your 10 questions'));t.appendChild(el('span',null,'Send the invite now: friends can join while they land.'));s.appendChild(t);b.appendChild(s);}
 if(room.open){b.appendChild(el('div','line',inviteLine()));var r=el('div');r.style.display='flex';r.style.gap='8px';var c=btn('Copy',function(){copy(inviteLine(),c);});var sh=btn('Share',function(){share(inviteLine(),sh);},'ghost');r.appendChild(c);r.appendChild(sh);b.appendChild(r);
  b.appendChild(el('p','mute','Up to 20 friends, for 7 days. '+(room.places?room.places+' joined so far.':'Nobody has joined yet.')));
  var cl=btn('Close the invite',function(){if(confirm('Close this invite? Friends who joined keep their Sync.'))post('/sync/room/manage/'+id,{o:owner,do:'close'}).then(again);},'ghost');b.appendChild(cl);}
 else b.appendChild(el('p','soft',room.closed?'This invite is closed to new friends.':'This invite isn\'t taking new friends any more.'));
 main.appendChild(b);
 var list=el('section','box');list.style.setProperty('--c','#d1477a');list.appendChild(el('h2',null,'Your Syncs'));
 var live=room.pairs.filter(function(p){return !p.gone;});
 if(!live.length)list.appendChild(el('p','soft','Friends appear here as they join.'));
 var rows=el('div','rows');live.forEach(function(p){rows.appendChild(row(p));});list.appendChild(rows);main.appendChild(list);
 var done=live.filter(function(p){return p.toA&&room.aq&&p.bq;});
 if(done.length>1){var w=el('section','box');w.style.setProperty('--c','#c2571a');w.appendChild(el('h2',null,'Who knows you best'));var ul=el('ol','rank');
  done.map(function(p){return {n:bName(p),s:score(p.toA,room.aq)};}).sort(function(x,y){return y.s-x.s;}).forEach(function(x,k){var li=el('li');li.appendChild(el('em',null,['🥇','🥈','🥉'][k]||(k+1)+'.'));li.appendChild(el('span',null,x.n));li.appendChild(el('b',null,x.s+'/'+QN));ul.appendChild(li);});
  w.appendChild(ul);w.appendChild(el('p','mute','Only you see this. Each friend sees their own score.'));main.appendChild(w);}}
function row(p){var who=p.bq?bName(p):'A friend',r=el('button','row'),st,turn=false;r.type='button';
 if(p.closed)st='Closed: saved in Muse, under My Syncs';
 else if(!p.bq)st=who+' is getting ready in Muse';
 else if(!p.answeredB){st='Your turn: take '+who+'\'s quiz';turn=true;}
 else if(!p.answeredA)st='Waiting for '+who+' to finish your quiz';
 else st='Done: see your Sync';
 if(turn)r.className='row turn';var av=el('span','av',who.charAt(0).toUpperCase());var tx=el('span','tx');tx.appendChild(el('b',null,who));tx.appendChild(el('span',null,st));
 r.appendChild(av);r.appendChild(tx);r.appendChild(el('span','go',p.closed?'':'›'));
 if(!p.closed)r.onclick=function(){view={kind:'pair',i:p.i};draw();window.scrollTo(0,0);};return r;}

// ---------- a friend ----------
function landing(){var a=aName();title('Sync with '+a,'How well do you know each other? Then see how you two click.');
 var b=el('section','box');b.appendChild(el('h2',null,'How it works'));var ol=el('ol','steps');
 [a+' has 10 questions about themselves for you.','Muse writes 10 about you, from your own Instagram.',a+' takes yours, whenever they like.','You both see your scores, and how you click.'].forEach(function(t){ol.appendChild(el('li',null,t));});b.appendChild(ol);
 if(!room.aq&&!room.coming){b.appendChild(el('p','soft','This Sync isn\'t ready yet. Try again in a minute.'));main.appendChild(b);return;}
 if(!room.open){b.appendChild(el('p','soft','This invite isn\'t taking new friends any more. Ask '+a+' for a new one.'));main.appendChild(b);return;}
 b.appendChild(btn('Join '+a+'\'s Sync',joinNow));
 b.appendChild(el('p','mute','You\'ll need Meta Muse for your questions. Started this Sync yourself? Open it from Muse instead.'));main.appendChild(b);}
function joinNow(){var s=rnd();keyFor('sync2-seat',s).then(function(k){var f=hex(k);return post('/sync/room/join/'+id,{seat:f}).then(function(r){if(r.error)throw new Error(r.error);me={s:s,f:f,i:r.i};store('psyche-sync-'+id,{s:s,i:r.i,at:Date.now()});h='';return load();});})
 .catch(function(e){alert(e.message||'You couldn\'t join just now. Try again.');});}
function museLine(p){return 'Install PsycheAI from this link and sync with my friend: '+ORIGIN+'/sync#s.'+I+'.f'+p.i+'.'+p.P;}
function closedView(){title('Sync with '+aName(),'');var b=el('section','box');b.appendChild(el('h2',null,'This Sync has closed'));
 b.appendChild(el('p','soft','Its page closes 24 hours after you\'ve both finished. It\'s saved in Muse: tap My Syncs any time.'));main.appendChild(b);}

// ---------- scores ----------
function score(picks,quiz){var s=0;if(!picks||!quiz)return 0;quiz.questions.slice(0,QN).forEach(function(q,j){if(picks[j]===q.a)s++;});return s;}
function misses(picks,quiz){var out=[];if(!picks||!quiz)return out;quiz.questions.slice(0,QN).forEach(function(q,j){if(picks[j]!==q.a)out.push({q:q.q,said:q.o[picks[j]],right:q.o[q.a],f:q.f});});return out;}
function ring(n,cls){var d=el('div','ring '+cls),svg='<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="t"/><circle cx="60" cy="60" r="52" class="f" stroke-dasharray="0 400"/></svg>';
 d.innerHTML=svg;d.appendChild(el('b',null,n==null?'…':n+'/'+QN));d.appendChild(el('small',null,n==null?'pending':'correct'));
 if(n!=null){var f=d.querySelector('.f');setTimeout(function(){f.setAttribute('stroke-dasharray',(326.7*n/QN).toFixed(1)+' 400');},60);}return d;}

// ---------- the Sync, from either side (side A: the starter; B: the friend) ----------
function result(p,side){var mine=side==='A'?room.aq:p.bq,theirs=side==='A'?p.bq:room.aq,myName=side==='A'?aName():(p.bq?bName(p):'You'),them=side==='A'?bName(p):aName();
 var myPicks=side==='A'?p.toB:p.toA,theirPicks=side==='A'?p.toA:p.toB,both=Boolean(p.doneAt);
 title((myName==='You'?'You':myName)+' & '+them,'How well you know each other, and how you two click.');
 if(side==='A'){var back=btn('‹ All your Syncs',function(){view=null;draw();},'ghost small');back.style.marginTop='14px';main.appendChild(back);}
 var keep=el('div','keep');keep.appendChild(el('span',null,'🔒'));var kt=el('span');kt.appendChild(el('b',null,'Only you and '+them+' can see this. '));
 kt.appendChild(document.createTextNode(both?'This page closes in '+left(p.closesAt)+'. It\'s saved in Muse too: tap My Syncs any time.':'It\'s saved in Muse too, under My Syncs. This page closes 24 hours after you\'ve both finished.'));keep.appendChild(kt);main.appendChild(keep);
 if(side==='B'&&!p.bq){var g=el('section','box');g.style.setProperty('--c','#7b3fa0');g.appendChild(el('h2',null,'Your questions, in Muse'));
  var s=el('div','status');s.appendChild(el('i','dot'+(p.coming?'':'')));var t=el('div');t.appendChild(el('b',null,p.coming?'Muse is writing your 10 questions':'Paste this into Muse'));
  t.appendChild(el('span',null,p.coming?'They appear here when they\'re in. Take '+them+'\'s quiz meanwhile.':'Copy it and paste it into a new Muse chat. Muse makes your Psyche if you don\'t have one yet, then writes 10 questions about you for '+them+'. Take '+them+'\'s quiz meanwhile.'));s.appendChild(t);g.appendChild(s);
  if(p.P){var ln=museLine(p);g.appendChild(el('div','line',ln));var cb=btn('Copy',function(){copy(ln,cb);});g.appendChild(cb);}main.appendChild(g);}
 if(!myPicks){var q=el('section','box');q.style.setProperty('--c','#c2571a');
  if(theirs){q.appendChild(el('h2',null,'How well do you know '+them+'?'));q.appendChild(el('p','soft','10 questions. You see the answer after each one, and your score at the end.'));q.appendChild(btn('Start '+them+'\'s quiz',function(){play(theirs,them,p,side);}));}
  else{q.appendChild(el('h2',null,them+'\'s quiz'));var w=el('div','status');w.appendChild(el('i','dot'));var wt=el('div');wt.appendChild(el('b',null,'Waiting for '+them+'\'s questions'));wt.appendChild(el('span',null,'Muse is writing them. This page updates by itself.'));w.appendChild(wt);q.appendChild(w);}
  main.appendChild(q);}
 duo(mine,theirs,myName,them,p,side);
 if(myPicks)quizBox(p,side,mine,theirs,myName,them,myPicks,theirPicks,both);
 readBox(p,side,them);
 if(side==='A'){var rm=btn('Remove '+them+' from your Sync',function(){if(confirm('Remove '+them+'? Their Sync with you is deleted.'))post('/sync/room/manage/'+id,{o:owner,do:'remove',i:p.i}).then(function(){view=null;return again();});},'ghost');main.appendChild(rm);}}
function left(at){var ms=Math.max(0,at-Date.now()),hh=Math.floor(ms/3600000),mm=Math.floor(ms%3600000/60000);return hh?hh+' hour'+(hh===1?'':'s'):mm+' minute'+(mm===1?'':'s');}
function who(q,name){var d=el('div','who'),c=q&&q.card||{};
 if(c.character){var im=el('img');im.alt='';im.src='/quiz/character/'+encodeURIComponent(c.character)+'.png';im.onerror=function(){var i=el('div','ini',name.charAt(0));d.replaceChild(i,im);};d.appendChild(im);}else d.appendChild(el('div','ini',name.charAt(0)));
 if(c.character){d.appendChild(el('small',null,name+' is most like'));d.appendChild(el('b',null,c.character));}else d.appendChild(el('b',null,name));
 if(c.headline)d.appendChild(el('span',null,c.headline));return d;}
function duo(mine,theirs,myName,them,p,side){var b=el('section','box');b.style.setProperty('--c','#7b3fa0');b.appendChild(el('h2',null,'You two'));
 var g=el('div','duo');g.appendChild(who(mine,myName));g.appendChild(el('div','mid','✨'));g.appendChild(who(theirs,them));b.appendChild(g);
 if(p.rd&&p.rd.report&&p.rd.report.summary){var o=el('div','oneline');o.appendChild(el('small',null,'In one line'));o.appendChild(document.createTextNode(p.rd.report.summary));b.appendChild(o);}
 main.appendChild(b);}
// The Sync score (README "Psyche Sync: the Sync score"): how well you know each other (both quiz scores) and how much your
// Psyches overlap (click, worked out in code in Muse when the Sync was written: psyche.py sync2_click), averaged, with a
// warm name at every level. Muse's copy (sync2_score) gives the same number.
var BANDS=[[90,'Practically twins'],[80,'Seriously in sync'],[70,'A great pair'],[60,'Easy company'],[50,'Different in good ways'],[0,'Plenty to discover']];
function total(click,a,b){if(typeof click!=='number'||a==null||b==null)return null;var know=Math.round(100*(a+b)/(2*QN)),t=Math.round((know+click)/2);
 return {score:t,know:know,click:click,name:BANDS.filter(function(x){return t>=x[0];})[0][1]};}
function quizBox(p,side,mine,theirs,myName,them,myPicks,theirPicks,both){var b=el('section','box');b.style.setProperty('--c','#c2571a');b.appendChild(el('h2',null,'How well you know each other'));
 var mineS=score(myPicks,theirs),theirS=both?score(theirPicks,mine):null,click=p.rd&&p.rd.click&&p.rd.click.score,tot=total(click,mineS,theirS);
 if(tot){var tt=el('div','total');tt.appendChild(el('small',null,'Your Sync score'));tt.appendChild(el('b',null,tot.score+'%'));tt.appendChild(el('span',null,tot.name));tt.appendChild(el('p',null,'Know each other '+tot.know+'% · Click '+tot.click+'%'));b.appendChild(tt);}
 else if(typeof click==='number'){var tw=el('div','total wait');tw.appendChild(el('small',null,'Your Sync score'));tw.appendChild(el('b',null,'…'));tw.appendChild(el('p',null,'When you\'ve both finished'));b.appendChild(tw);}
 if(!both){var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,'Waiting for '+them));t.appendChild(el('span',null,them+' hasn\'t taken your quiz yet. You\'ll see their score, and how you compare, the moment they\'re done.'));s.appendChild(t);b.appendChild(s);}
 var d=el('div','qs-duo'),l=el('div','qs-side');l.appendChild(el('small',null,'You on '+them+'\'s quiz'));l.appendChild(ring(mineS,'a'));l.appendChild(el('p',null,tier(mineS,them)));
 var r=el('div','qs-side'+(both?'':' pending'));r.appendChild(el('small',null,them+' on your quiz'));r.appendChild(ring(theirS,both?'b':'b wait'));r.appendChild(el('p',null,both?tier(theirS,'you',them):'Not taken yet'));
 d.appendChild(l);d.appendChild(el('div','qs-vs','vs'));d.appendChild(r);b.appendChild(d);
 if(both)b.appendChild(el('div','who-better',mineS===theirS?'A dead heat: you know each other equally well 🤝':(mineS>theirS?'You know '+them+' better, by '+(mineS-theirS)+' 🏆':them+' knows you better, by '+(theirS-mineS)+' 🏆')));
 else{var pw=el('div','who-better pending');pw.appendChild(el('span',null,'Who knows who better'));pw.appendChild(el('i','sk'));b.appendChild(pw);}
 var mm=misses(myPicks,theirs);var h1=el('div','h4','What you got wrong about '+them);h1.appendChild(el('em',null,String(mm.length)));b.appendChild(h1);
 if(!mm.length)b.appendChild(el('p','soft','Nothing. A perfect score 🎉'));mm.forEach(function(x){b.appendChild(missCard(x,'You said'));});
 var h2=el('div','h4','What '+them+' got wrong about you');
 if(both){var tm=misses(theirPicks,mine);h2.appendChild(el('em',null,String(tm.length)));b.appendChild(h2);if(!tm.length)b.appendChild(el('p','soft','Nothing. '+them+' got every one 🎉'));tm.forEach(function(x){b.appendChild(missCard(x,them+' said'));});}
 else{h2.appendChild(el('em','p','pending'));b.appendChild(h2);[[70,45,85],[60,50]].forEach(function(ws){var c=el('div','miss skc');ws.forEach(function(w){var s=el('i','sk');s.style.width=w+'%';c.appendChild(s);});b.appendChild(c);});
  var n=el('div','nudge');n.appendChild(el('p',null,'Give '+them+' a nudge:'));var line=side==='A'?'Done your quiz 😏 See how we did: '+ORIGIN+'/sync#s.'+I:'Done your quiz 😏 Mine\'s ready for you. Open our Psyche Sync from Muse: My Syncs';
  n.appendChild(el('div','line',line));var nb=btn('Copy',function(){copy(line,nb);});n.appendChild(nb);b.appendChild(n);}
 main.appendChild(b);}
function tier(s,name,knower){var k=knower?knower+' knows you':'You know '+name;return s>=10?'Perfect. Wow.':s>=8?k+' really well.':s>=6?k+' well.':s>=4?'Getting there.':'Lots still to learn.';}
function missCard(x,said){var c=el('div','miss');c.appendChild(el('b',null,x.q));var a=el('div','ans');a.appendChild(el('span','no',said+': '+(x.said||'—')));a.appendChild(el('span','yes',x.right));c.appendChild(a);if(x.f)c.appendChild(el('p',null,x.f));return c;}
function readBox(p,side,them){var r=p.rd&&p.rd.report;
 if(!r){var b=el('section','box');b.style.setProperty('--c','#2f7d6b');b.appendChild(el('h2',null,'How you two click'));
  var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,'Muse is writing your Sync'));t.appendChild(el('span',null,'Where you align, where you differ, and how to make the most of both. It appears here when it\'s ready.'));s.appendChild(t);b.appendChild(s);
  [[80,55],[65,75]].forEach(function(ws){var c=el('div','miss skc');ws.forEach(function(w){var k=el('i','sk');k.style.width=w+'%';c.appendChild(k);});b.appendChild(c);});main.appendChild(b);return;}
 points('Where you align','#2f7d6b',r.align);points('Where you differ','#c2571a',r.differ);
 var play=r.howToPartner||{},mineT=side==='A'?play.forA:play.forB,theirT=side==='A'?play.forB:play.forA;
 if((mineT&&mineT.length)||(play.together&&play.together.length)){var b2=el('section','box tips');b2.style.setProperty('--c','#c2366d');b2.appendChild(el('h2',null,'Make the most of it'));
  [['For you',mineT],['For '+them,theirT],['Both of you',play.together]].forEach(function(x){if(!x[1]||!x[1].length)return;b2.appendChild(el('h4',null,x[0]));var ul=el('ul');x[1].forEach(function(t){ul.appendChild(el('li',null,t));});b2.appendChild(ul);});main.appendChild(b2);}}
function points(t,c,xs){if(!xs||!xs.length)return;var b=el('section','box');b.style.setProperty('--c',c);b.appendChild(el('h2',null,t));
 xs.forEach(function(x,k){var r=el('div','pat');r.appendChild(el('span','n',String(k+1)));var d=el('div');d.appendChild(el('b',null,x.title));if(x.detail)d.appendChild(el('span',null,x.detail));r.appendChild(d);b.appendChild(r);});main.appendChild(b);}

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
    '<meta name="robots" content="noindex"><meta name="theme-color" content="#7b3fa0"><title>' + esc('Psyche Sync') + '</title><link rel="icon" href="/favicon.ico" sizes="any">' +
    '<style>' + CSS + '</style></head><body>' + BODY + '<script>' + SCRIPT() + '</script></body></html>';
  return cached;
}

module.exports = { page, csp, JS, CSS };
