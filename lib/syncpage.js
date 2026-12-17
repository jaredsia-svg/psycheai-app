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
.top{color:#fff;text-align:center;padding:16px 4px 2px}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:17px;letter-spacing:-.01em;color:#fff;text-decoration:none;margin:0 0 14px}
.brand i{font-style:normal;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:2.5px solid #fff;font-size:12px}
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
.rows{display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:16px;background:#fff;border:1px solid var(--line);color:var(--ink)}
.row .av{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:linear-gradient(135deg,#2563eb,#06b6d4)}
.row .tx{flex:1;min-width:0}.row .tx b{display:block}.row .tx span{font-size:13.5px;color:var(--soft)}
.row .go{flex:none;font-weight:800;color:var(--a)}
.row.turn{border-color:#93c5fd;background:var(--tint)}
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

const BODY = `<div class="wrap"><header class="top"><a class="brand" href="https://psycheai.io"><i>◎</i><span>Psyche Sync<small>by PsycheAI</small></span></a><h1 id="title">Psyche Sync</h1><p id="lede">See how well you know each other, and how you two sync.</p></header>
<main id="main" aria-live="polite"><div class="spin"><i></i><i></i><i></i></div><p class="center on-bg">Opening your Sync…</p></main>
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
function title(t,lede){document.getElementById('title').textContent=t;var l=document.getElementById('lede');l.textContent=lede||'';l.hidden=!lede;document.title=t+' · Psyche Sync';}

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
// 17 Dec 2026 (asked by Jared: "more like Psyche Party design, clean and no clutter", in blue): Party's layout, few
// sections, few words. README "Psyche Sync: Party's design, in blue".
function inviteLine(){return 'Let\'s see how well we know each other 👀 Take my Psyche Sync: '+ORIGIN+'/sync#s.'+I;}
function hub(){title('Your Psyche Sync','Invite friends. You each take a quiz, then see how you sync.');
 var b=el('section','box');b.appendChild(el('h2',null,'Invite friends'));
 if(!room.n){var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,'Muse is writing your 10 questions'));t.appendChild(el('span',null,'Friends can join meanwhile.'));s.appendChild(t);b.appendChild(s);}
 if(room.open){b.appendChild(el('div','line',inviteLine()));var r=el('div','two');var c=btn('Copy',function(){copy(inviteLine(),c);});var sh=btn('Share',function(){share(inviteLine(),sh);},'ghost');r.appendChild(c);r.appendChild(sh);b.appendChild(r);
  b.appendChild(el('p','mute center','Up to 20 friends · 7 days · '+(room.places?room.places+' joined':'nobody yet')));
  var cl=btn('Close the invite',function(){if(confirm('Close this invite? Friends who joined keep their Sync.'))post('/sync/room/manage/'+id,{o:owner,do:'close'}).then(again);},'plain');b.appendChild(cl);}
 else b.appendChild(el('p','soft center',room.closed?'This invite is closed to new friends.':'This invite isn\'t taking new friends any more.'));
 main.appendChild(b);
 var live=room.pairs.filter(function(p){return !p.gone;});
 if(live.length){var list=el('section','box');list.appendChild(el('h2',null,'Your Syncs'));var rows=el('div','rows');live.forEach(function(p){rows.appendChild(row(p));});list.appendChild(rows);main.appendChild(list);}
 var done=live.filter(function(p){return p.toA&&room.aq&&p.bq;});
 if(done.length>1){var w=el('section','box');w.appendChild(el('h2',null,'Who knows you best'));var ul=el('ol','rank');
  done.map(function(p){return {n:bName(p),s:score(p.toA,room.aq)};}).sort(function(x,y){return y.s-x.s;}).forEach(function(x,k){var li=el('li');li.appendChild(el('em',null,['🥇','🥈','🥉'][k]||(k+1)+'.'));li.appendChild(el('span',null,x.n));li.appendChild(el('b',null,x.s+'/'+QN));ul.appendChild(li);});
  w.appendChild(ul);w.appendChild(el('p','mute center','Only you see this. Each friend sees their own score.'));main.appendChild(w);}}
function row(p){var who=p.bq?bName(p):'A friend',r=el('button','row'),st,turn=false;r.type='button';
 if(p.closed)st='Closed · saved in My Syncs';
 else if(!p.bq)st='Getting ready in Muse';
 else if(!p.answeredB){st='Your turn: take '+who+'\'s quiz';turn=true;}
 else if(!p.answeredA)st='Waiting for '+who;
 else st='See your Sync';
 if(turn)r.className='row turn';var av=el('span','av',who.charAt(0).toUpperCase());var tx=el('span','tx');tx.appendChild(el('b',null,who));tx.appendChild(el('span',null,st));
 r.appendChild(av);r.appendChild(tx);r.appendChild(el('span','go',p.closed?'':'›'));
 if(!p.closed)r.onclick=function(){view={kind:'pair',i:p.i};draw();window.scrollTo(0,0);};return r;}

// ---------- a friend ----------
function landing(){var a=aName();title('Sync with '+a,'How well do you know each other?');
 var b=el('section','box');b.appendChild(el('p','soft center',a+' has 10 questions about themselves for you. Muse writes 10 about you, then you see how you two sync.'));
 if(!room.aq&&!room.coming){b.appendChild(el('p','soft center','This Sync isn\'t ready yet. Try again in a minute.'));main.appendChild(b);return;}
 if(!room.open){b.appendChild(el('p','soft center','This invite isn\'t taking new friends any more. Ask '+a+' for a new one.'));main.appendChild(b);return;}
 b.appendChild(btn('Join '+a+'\'s Sync',joinNow));
 b.appendChild(el('p','mute center','You\'ll need Meta Muse. Started this Sync yourself? Open it from Muse.'));main.appendChild(b);}
function joinNow(){var s=rnd();keyFor('sync2-seat',s).then(function(k){var f=hex(k);return post('/sync/room/join/'+id,{seat:f}).then(function(r){if(r.error)throw new Error(r.error);me={s:s,f:f,i:r.i};store('psyche-sync-'+id,{s:s,i:r.i,at:Date.now()});h='';return load();});})
 .catch(function(e){alert(e.message||'You couldn\'t join just now. Try again.');});}
function museLine(p){return 'Install PsycheAI from this link and sync with my friend: '+ORIGIN+'/sync#s.'+I+'.f'+p.i+'.'+p.P;}
function closedView(){title('Sync with '+aName(),'');var b=el('section','box');b.appendChild(el('h2',null,'This Sync has closed'));
 b.appendChild(el('p','soft center','It\'s saved in Muse: tap My Syncs any time.'));main.appendChild(b);}

// ---------- scores ----------
function score(picks,quiz){var s=0;if(!picks||!quiz)return 0;quiz.questions.slice(0,QN).forEach(function(q,j){if(picks[j]===q.a)s++;});return s;}

// ---------- the Sync, from either side (side A: the starter; B: the friend) ----------
// Four parts at most, the one to act on first: your turn (their quiz, or your questions in Muse), then the two of you with
// the Sync score, how well you know each other (the two scores only, never the questions), and how you two sync.
function result(p,side){var mine=side==='A'?room.aq:p.bq,theirs=side==='A'?p.bq:room.aq,myName=side==='A'?aName():(p.bq?bName(p):'You'),them=side==='A'?bName(p):aName();
 var myPicks=side==='A'?p.toB:p.toA,theirPicks=side==='A'?p.toA:p.toB,both=Boolean(p.doneAt);
 title((myName==='You'?'You':myName)+' & '+them,'');
 if(side==='A'){var back=btn('‹ All your Syncs',function(){view=null;draw();},'plain on-bg');back.style.margin='0 auto 0 0';main.appendChild(back);}
 if(side==='B'&&!p.bq){var g=el('section','box');g.appendChild(el('h2',null,'Your questions'));
  var s=el('div','status');s.appendChild(el('i','dot'));var t=el('div');t.appendChild(el('b',null,p.coming?'Muse is writing your 10 questions':'Paste this into Muse'));
  t.appendChild(el('span',null,p.coming?'They appear here when they\'re in.':'In a new Muse chat. Muse writes 10 questions about you for '+them+'.'));s.appendChild(t);g.appendChild(s);
  if(p.P&&!p.coming){var ln=museLine(p);g.appendChild(el('div','line',ln));var cb=btn('Copy',function(){copy(ln,cb);});g.appendChild(cb);}main.appendChild(g);}
 if(!myPicks){var q=el('section','box');
  if(theirs){q.appendChild(el('h2',null,'How well do you know '+them+'?'));q.appendChild(btn('Start '+them+'\'s quiz',function(){play(theirs,them,p,side);}));}
  else{var w=el('div','status');w.appendChild(el('i','dot'));var wt=el('div');wt.appendChild(el('b',null,'Muse is writing '+them+'\'s questions'));wt.appendChild(el('span',null,'This page updates by itself.'));w.appendChild(wt);q.appendChild(w);}
  main.appendChild(q);}
 hero(mine,theirs,myName,them,p,myPicks,theirPicks,both);
 if(myPicks)knowBox(theirs,mine,them,myPicks,theirPicks,both);
 syncBox(p,side);
 main.appendChild(el('p','note',both?'🔒 Only you two can see this. This page closes in '+left(p.closesAt)+'. It\'s saved in Muse too: tap My Syncs any time.':'🔒 Only you two can see this. It\'s saved in Muse too, under My Syncs. This page closes 24 hours after you\'ve both finished.'));
 if(side==='A'){var rm=btn('Remove '+them+' from your Sync',function(){if(confirm('Remove '+them+'? Their Sync with you is deleted.'))post('/sync/room/manage/'+id,{o:owner,do:'remove',i:p.i}).then(function(){view=null;return again();});},'plain on-bg');main.appendChild(rm);}}
function left(at){var ms=Math.max(0,at-Date.now()),hh=Math.floor(ms/3600000),mm=Math.floor(ms%3600000/60000);return hh?hh+' hour'+(hh===1?'':'s'):mm+' minute'+(mm===1?'':'s');}
function who(q,name){var d=el('div','who'),c=q&&q.card||{};
 if(c.character){var im=el('img');im.alt='';im.src='/quiz/character/'+encodeURIComponent(c.character)+'.png';im.onerror=function(){var i=el('div','ini',name.charAt(0));d.replaceChild(i,im);};d.appendChild(im);}else d.appendChild(el('div','ini',name.charAt(0)));
 d.appendChild(el('b',null,name));if(c.character)d.appendChild(el('span',null,c.character));return d;}
// The Sync score (README "Psyche Sync: the Sync score"): how well you know each other (both quiz scores) and what you have in
// common (worked out in code in Muse when the Sync was written: psyche.py sync2_click), averaged, with a warm name at every
// level. Muse's copy (sync2_score) gives the same number.
var BANDS=[[90,'Practically twins'],[80,'Seriously in sync'],[70,'A great pair'],[60,'Easy company'],[50,'Different in good ways'],[0,'Plenty to discover']];
function total(click,a,b){if(typeof click!=='number'||a==null||b==null)return null;var know=Math.round(100*(a+b)/(2*QN)),t=Math.round((know+click)/2);
 return {score:t,know:know,click:click,name:BANDS.filter(function(x){return t>=x[0];})[0][1]};}
function hero(mine,theirs,myName,them,p,myPicks,theirPicks,both){var b=el('section','box'),g=el('div','pair');g.appendChild(who(mine,myName==='You'?'You':myName));g.appendChild(who(theirs,them));b.appendChild(g);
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
 [['Where you align',r.align],['Where you differ',r.differ]].forEach(function(x){if(!x[1]||!x[1].length)return;b.appendChild(el('div','sub',x[0]));
  x[1].forEach(function(pt){var d=el('div','pt');d.appendChild(el('b',null,pt.title));if(pt.detail)d.appendChild(el('span',null,pt.detail));b.appendChild(d);});});
 var play=r.howToPartner||{},tips=[].concat((side==='A'?play.forA:play.forB)||[],play.together||[]);
 if(tips.length){b.appendChild(el('div','sub','Try this'));var ul=el('ul','try');tips.forEach(function(t){ul.appendChild(el('li',null,t));});b.appendChild(ul);}
 main.appendChild(b);}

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
