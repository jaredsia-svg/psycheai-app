'use strict';
// The Psyche Party page (README "Psyche Party"): app.psycheai.io/party#<code>.<pid>.<token>, opened on each player's
// phone. The code after the # (which browsers never send) opens every player's locked box here, in the browser: their
// first name, character and quiz questions. The server keeps only the boxes and the turns (lib/party.js).
//
// One screen at a time, driven by the room's state, polled every 1.5 seconds: the lobby; a question about the hot
// seat, who may change it; the reveal, with who drinks; a wild card now and then; the end, with the awards. Sips are
// counted here from the room's history, never stored.

const { page } = require('./theme');
const quizpage = require('./quizpage');
const deck = require('./partydeck');
const qr = require('./qr');

const CSS = quizpage.CSS + `
.p-top{text-align:center;color:#fff;padding:4px 6px 0}
.p-top h1{color:#fff;font-size:1.6rem;line-height:1.1;margin:4px 0;letter-spacing:-.03em}
.p-top p{margin:0;opacity:.92}
.p-kick{display:inline-block;font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;font-weight:800;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:.32rem .8rem}
.p-people{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:6px 0}
.p-person{display:flex;flex-direction:column;align-items:center;width:4.6rem;font-size:.8rem;font-weight:700;text-align:center;gap:4px;animation:q-in .35s both}
.p-person img,.p-person b{width:3.2rem;height:3.2rem;border-radius:50%;background:var(--accent-soft);display:grid;place-items:center;font-size:1.2rem;border:3px solid transparent;object-fit:cover}
.p-person.done img,.p-person.done b{border-color:#1f9d5c}
.p-person.hot img,.p-person.hot b{border-color:#ff8a3d;box-shadow:0 0 0 4px rgba(255,138,61,.25)}
.p-person small{font-weight:600;opacity:.7}
.p-hot{display:flex;align-items:center;gap:12px;margin-bottom:10px}
.p-hot img,.p-hot b{flex:none;width:3.4rem;height:3.4rem;border-radius:50%;background:var(--accent-soft);display:grid;place-items:center;font-size:1.3rem;border:3px solid #ff8a3d}
.p-hot div{font-weight:700;line-height:1.25}.p-hot small{display:block;font-weight:600;opacity:.7}
.p-q{font-size:1.2rem;font-weight:800;line-height:1.3;margin:4px 0 12px}
.p-btn{display:block;width:100%;border:0;border-radius:18px;padding:.95rem 1rem;font-weight:800;font-size:1.05rem;background:linear-gradient(135deg,#ff6b9a,#a35fd6);color:#fff;box-shadow:0 10px 26px rgba(160,40,110,.35);margin-top:10px}
.p-btn:active{transform:scale(.98)}.p-btn[disabled]{opacity:.45;box-shadow:none}
.p-btn.ghost{background:transparent;color:var(--ink);border:2px solid var(--line);box-shadow:none;font-size:.95rem;padding:.7rem 1rem}
.p-row{display:flex;gap:8px}.p-row .p-btn{flex:1}
.p-note{text-align:center;font-size:.9rem;opacity:.75;margin:10px 0 0}
.p-big{text-align:center;font-size:2.6rem;margin:4px 0}
.p-verdict{text-align:center;font-size:1.35rem;font-weight:900;margin:0 0 6px}
.p-ans{border:2px solid #1f9d5c;background:#e3f7ec;color:#0f4d2c;border-radius:16px;padding:.7rem .85rem;font-weight:700;margin:8px 0}
.p-fact{font-size:.92rem;opacity:.85;margin:6px 0}
.p-drink{background:var(--accent-soft);border-radius:16px;padding:.75rem .9rem;margin:10px 0;font-weight:700}
.p-drink span{display:inline-block;background:var(--alt);border-radius:999px;padding:.2rem .6rem;margin:3px 3px 0 0;font-size:.9rem}
.p-card{border-radius:24px;padding:22px 18px;color:#fff;text-align:center;background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.25),transparent 45%),linear-gradient(150deg,#3b1260,#7b3fa0 55%,#d0457a);box-shadow:0 18px 50px rgba(30,5,50,.4);animation:p-flip .6s both}
.p-card .p-kick{margin-bottom:10px}.p-card p{font-size:1.3rem;font-weight:800;line-height:1.35;margin:0}
@keyframes p-flip{from{transform:rotateY(90deg) scale(.9);opacity:0}to{transform:none;opacity:1}}
.p-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px;border:2px solid var(--line);border-radius:16px;padding:.7rem .85rem;margin-top:10px;font-weight:700}
.p-toggle small{display:block;font-weight:600;opacity:.7}
.p-switch{flex:none;width:52px;height:30px;border-radius:999px;background:var(--line);border:0;position:relative;transition:background .2s}
.p-switch:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .2s}
.p-switch.on{background:#ff6b9a}.p-switch.on:after{left:25px}
.p-board{list-style:none;padding:0;margin:8px 0 0}
.p-board li{display:flex;align-items:center;gap:10px;padding:.45rem 0;border-bottom:1px solid var(--line);font-weight:700}
.p-board li:last-child{border:0}.p-board em{margin-left:auto;font-style:normal}
.p-award{display:flex;gap:10px;align-items:center;margin:8px 0;font-weight:700}.p-award i{font-style:normal;font-size:1.6rem}
.p-award small{display:block;font-weight:600;opacity:.7}
.p-tally{position:fixed;top:10px;right:12px;z-index:3;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:.3rem .7rem;font-weight:800;font-size:.85rem}
.p-line{background:var(--accent-soft);border-radius:14px;padding:.7rem .8rem;font-weight:650;word-break:break-word;margin:8px 0}
.p-invite{border:2px dashed var(--line);border-radius:18px;padding:.8rem .85rem;margin-top:12px}.p-invite small{display:block;opacity:.75;margin-top:2px}.p-invite .p-btn{margin-top:4px}
.p-help ol{margin:6px 0 0;padding-left:1.2rem}.p-help li{margin:6px 0;line-height:1.35}
.p-name{display:block;width:100%;box-sizing:border-box;border:2px solid var(--line);border-radius:16px;padding:.85rem 1rem;font-size:1.1rem;font-weight:700;background:var(--alt);color:var(--ink)}
.p-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:6;background:#1f9d5c;color:#fff;font-weight:800;border-radius:999px;padding:.7rem 1.1rem;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:90%;text-align:center}
.p-person em{font-style:normal;font-size:.7rem;opacity:.7}
.p-qr{display:flex;flex-direction:column;align-items:center;gap:6px;margin:10px 0 4px}.p-qr svg{width:68%;max-width:240px;height:auto;background:#fff;border-radius:14px;padding:10px;box-shadow:0 6px 20px rgba(0,0,0,.12)}
.p-qr small{opacity:.75;text-align:center}
.p-title{font-size:1.45rem;font-weight:900;line-height:1.2;text-align:center;margin:2px 0 4px;letter-spacing:-.02em}
.p-sub{text-align:center;opacity:.7;margin:0 0 12px;font-size:.95rem}
.q-opts button.picked{opacity:1;border-color:var(--accent);background:var(--accent-soft)}
.p-drinks{font-weight:800;margin:12px 0 0;text-align:center}
.p-vote .p-person{background:none;border:0;padding:4px;color:inherit;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;border-radius:14px}
.p-vote .p-person:active{transform:scale(.95)}
.p-vote .p-person.done{background:var(--accent-soft)}
.p-votes li.top{color:#c2410c}
.p-votes span{flex:1;min-width:0}
.p-bar{display:block;height:6px;border-radius:3px;background:var(--accent);margin-top:4px;min-width:6px;animation:p-grow .7s ease-out both}
.p-votes li.top .p-bar{background:#ff8a3d}
@keyframes p-grow{from{width:0!important}}
.p-kick2{text-align:center;font-weight:800;opacity:.7;margin:4px 0 0}
.p-two{display:flex;flex-direction:column;gap:10px;margin:12px 0}
.p-two.take{flex-direction:row}
.p-pick{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:.9rem 1rem;border-radius:16px;border:2px solid var(--line);background:var(--card,#fff);color:inherit;font:inherit;font-weight:800;font-size:1rem;cursor:pointer;transition:transform .1s}
.p-two.take .p-pick{justify-content:center;text-align:center}
.p-pick:active{transform:scale(.97)}
.p-pick.on{border-color:var(--accent);background:var(--accent-soft)}
.p-pick i{flex:none;width:1.8rem;height:1.8rem;border-radius:50%;display:grid;place-items:center;background:var(--accent-soft);font-style:normal;font-size:.85rem}
.p-or{text-align:center;font-style:normal;font-weight:800;opacity:.5;font-size:.8rem;margin:-4px 0}
.p-faces{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap}
.p-faces img,.p-faces b{width:1.5rem!important;height:1.5rem!important;font-size:.7rem!important}
.p-help .p-line{font-weight:400;font-size:.8rem;line-height:1.35;padding:.55rem .7rem}
.p-help{margin-top:12px}.p-help b{display:block;margin-bottom:2px}.p-help p{margin:0;opacity:.8}
.p-score{margin:-4px 0 12px}.p-score:empty{display:none}
.p-score-h{display:flex;width:100%;align-items:center;justify-content:space-between;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:16px;padding:.6rem .9rem;font-weight:700;font-size:.9rem}
.p-score-h i{font-style:normal;opacity:.8}
.p-score .p-board{background:var(--alt);border-radius:18px;padding:4px 14px;margin-top:8px}
.p-score .p-board img,.p-score .p-board b{flex:none;width:2rem;height:2rem;border-radius:50%;object-fit:cover}
.p-score .p-board span small{display:block;font-weight:600;font-size:.75rem;opacity:.65}
.p-score .p-board em{white-space:pre;font-size:.85rem}
.p-podium{display:flex;align-items:flex-end;justify-content:center;gap:8px;margin:14px 0 4px}
.p-step{flex:1;max-width:8rem;display:flex;flex-direction:column;align-items:center;text-align:center;position:relative;animation:p-rise .7s both}
.p-step.s2{animation-delay:.25s}.p-step.s1{animation-delay:.6s}.p-step.s3{animation-delay:0s}
.p-pod-face{width:3.6rem;height:3.6rem;border-radius:50%;object-fit:cover;background:var(--accent-soft);display:grid;place-items:center;font-size:1.4rem;font-weight:800;border:3px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.18)}
.p-step.s1 .p-pod-face{width:4.6rem;height:4.6rem;font-size:1.8rem;border-color:#ffd166;box-shadow:0 0 0 4px rgba(255,209,102,.45),0 10px 26px rgba(0,0,0,.25)}
.p-crown{font-size:1.8rem;line-height:1;margin-bottom:-6px;animation:p-bob 1.6s ease-in-out infinite}
.p-pod-name{margin-top:6px;font-size:.95rem;line-height:1.2;word-break:break-word}.p-step small{opacity:.7;font-weight:700;font-size:.78rem}
.p-block{width:100%;margin-top:6px;border-radius:14px 14px 6px 6px;display:grid;place-items:start center;padding-top:6px;font-size:1.5rem;color:#fff}
.s1 .p-block{height:5.2rem;background:linear-gradient(180deg,#ffd166,#f4a422)}.s2 .p-block{height:3.8rem;background:linear-gradient(180deg,#d9dde6,#a9b0c0)}.s3 .p-block{height:2.8rem;background:linear-gradient(180deg,#f0b27a,#c87a3e)}
@keyframes p-rise{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@keyframes p-bob{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-4px) rotate(6deg)}}
.p-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 6px}
.p-tile{border-radius:16px;padding:.7rem .75rem;background:linear-gradient(150deg,#3b1260,#7b3fa0 60%,#d0457a);color:#fff;display:flex;flex-direction:column;gap:1px;animation:q-in .4s both}
.p-tile i{font-style:normal;font-size:1.5rem}.p-tile small{opacity:.8;font-weight:700;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em}.p-tile b{font-size:1.05rem}.p-tile span{opacity:.85;font-size:.78rem}
.p-rank{list-style:none;padding:0;margin:8px 0 0}
.p-rank li{display:flex;align-items:center;gap:10px;padding:.5rem .4rem;border-bottom:1px solid var(--line);font-weight:700}.p-rank li:last-child{border:0}
.p-rank li.me{background:rgba(255,209,102,.22);border-radius:12px}
.p-rank li i{font-style:normal;width:1.4rem;text-align:center;opacity:.6}.p-rank em{margin-left:auto;font-style:normal;white-space:pre;font-size:.9rem}
.p-rank-face{flex:none;width:2.1rem;height:2.1rem;border-radius:50%;object-fit:cover;background:var(--accent-soft);display:grid;place-items:center;font-size:.95rem;font-weight:800}
.p-modal{position:fixed;inset:0;z-index:8;background:rgba(20,5,35,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px;animation:q-in .2s both}
.p-modal-card{background:var(--alt);color:var(--ink);border-radius:24px;padding:20px 18px 14px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.p-modal-card h3{margin:0 0 6px;font-size:1.2rem}.p-modal-card p{margin:0 0 6px;line-height:1.4;opacity:.85}
.p-links{display:flex;justify-content:center;gap:22px;margin:2px 0 6px;flex-wrap:wrap}.p-links .p-small{margin:0;white-space:nowrap;width:auto;flex:none;padding:0;color:rgba(255,255,255,.75);opacity:1;font-size:.8rem;text-decoration:none}
.p-title+.p-q{margin-top:16px}
.p-board b{width:2rem;height:2rem;border-radius:50%;background:var(--accent-soft);display:grid;place-items:center;font-size:.9rem}
.p-small{display:block;margin:12px auto 0;background:none;border:0;color:inherit;opacity:.6;font-size:.85rem;text-decoration:underline}
.p-foot{text-align:center;color:rgba(255,255,255,.8);font-size:.8rem;margin:10px 0 0}
`;

const BODY = () => `<section>
<div class="q-orbs"><i></i><i></i><i></i></div>
<canvas id="q-fx" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5"></canvas>
<div id="p-tally" class="p-tally" hidden></div>
<div class="p-top"><span class="p-kick">🍻 Psyche Party</span><h1 id="p-h" hidden></h1><p id="p-sub" hidden></p></div>
<div id="p-main" class="q-glass" aria-live="polite"><p class="p-note">Opening the party…</p></div>
<div id="p-helpbox"></div>
<div id="p-score" class="p-score"></div>
<div id="p-links" class="p-links"></div>
<div id="p-more"></div>
<div id="p-toast" class="p-toast" hidden></div>
<p class="p-foot">Sip, or swap for water. 18+ for drinks. Play kind.</p>
</section>`;

// The page's game, apart from the markup so the selftest can read it.
const JS = '(function(){\n' + quizpage.CRYPTO + qr.QR + String.raw`
var DECK=` + JSON.stringify(deck.NORMAL.concat(deck.SPICY)) + `,NORMAL=` + deck.NORMAL.length + String.raw`,ROUNDS=` + JSON.stringify(deck.ROUNDS.concat(deck.ROUNDS_SPICY)) + `,ROUNDSN=` + deck.ROUNDS.length + String.raw`;
var $=function(id){return document.getElementById(id);};
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
function burst(n){if(still)return;var c=$('q-fx'),g=c.getContext('2d'),dpr=window.devicePixelRatio||1;c.width=innerWidth*dpr;c.height=innerHeight*dpr;g.setTransform(dpr,0,0,dpr,0,0);
 var cols=['#ffd166','#ff6b9a','#7ef0b0','#a98bff','#ffffff','#5ad1ff'],ps=[],x=innerWidth/2,y=innerHeight/3;for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,v=3+Math.random()*7;ps.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,r:3+Math.random()*4,c:cols[i%cols.length],s:Math.random()*6});}
 var t0=null;function step(t){if(!t0)t0=t;var k=(t-t0)/1000;g.clearRect(0,0,innerWidth,innerHeight);
  ps.forEach(function(p){p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.s+=.2;g.save();g.globalAlpha=Math.max(0,1-k/1.4);g.fillStyle=p.c;g.translate(p.x,p.y);g.rotate(p.s);g.fillRect(-p.r,-p.r/2,p.r*2,p.r);g.restore();});
  if(k<1.4)requestAnimationFrame(step);else g.clearRect(0,0,innerWidth,innerHeight);}requestAnimationFrame(step);}
function fail(msg){$('p-links').innerHTML='';$('p-helpbox').innerHTML='';$('p-more').innerHTML='';$('p-score').innerHTML='';var m=$('p-main');m.innerHTML='';m.appendChild(el('p','p-note',msg));$('p-tally').hidden=true;}

var h=location.hash||'';
function seatKey(c){return 'psyche-party-'+c;}
function seatGet(c){try{return JSON.parse(localStorage.getItem(seatKey(c))||'null');}catch(e){return null;}}
function seatSet(c,v){try{localStorage.setItem(seatKey(c),JSON.stringify(v));}catch(e){}}
function rnd(){return b64e(crypto.getRandomValues(new Uint8Array(16)));}
function btn(text,fn,cls){var b=el('button','p-btn'+(cls?' '+cls:''),text);b.onclick=fn;return b;}
var code,me,tok,id,key,data=null,people={},shownVer=-1,busy=false,lastPhase='',hadQs=null,showInvite=false,mineK=null,shownAway='',scoreOpen=false,drawN=0,phaseAt=0,voteK=null,voteG=null;
// Closing the page says so, so nobody waits on it (lib/party.js "bye"). Set before anything can return.
window.addEventListener('pagehide',function(){try{if(id&&me&&tok&&navigator.sendBeacon)navigator.sendBeacon('/party/act/'+id,JSON.stringify({pid:me,tok:tok,act:'bye'}));}catch(e){}});
var inv=/^#party\.([A-Za-z0-9_-]{22})$/.exec(h);
if(inv&&(!window.crypto||!crypto.subtle)){fail('This browser can\'t open the party. Try Safari or Chrome.');return;}
// An invite opened in a browser (README "Psyche Party", release 281): join with a first name and play at once.
if(inv){var seat=seatGet(inv[1]);if(seat&&seat.pid&&seat.tok){location.replace('#'+inv[1]+'.'+seat.pid+'.'+seat.tok);start(inv[1],seat.pid,seat.tok);return;}joinView(inv[1]);return;}
var mm=/^#([A-Za-z0-9_-]{22})\.(p\d{1,2})\.([A-Za-z0-9_-]{22})$/.exec(h);
if(!mm||!window.crypto||!crypto.subtle){fail(mm?'This browser can\'t open the party. Try Safari or Chrome.':'This party link isn\'t complete. Ask your friend to send it again.');return;}
start(mm[1],mm[2],mm[3]);

function start(c,p,t){code=c;me=p;tok=t;keyFor('party-id',code).then(function(k){id=hex(k);return keyFor('party',code);}).then(function(k){key=k;poll();})
 .catch(function(){fail('This party couldn\'t be opened. Reload the page.');});}

function joinView(c){var m0=$('p-main'),kid,kbox;
 keyFor('party-id',c).then(function(k){kid=hex(k);return keyFor('party',c);}).then(function(k){kbox=k;return fetch('/party/data/'+kid,{cache:'no-store'});})
 .then(function(r){return r.json();}).then(function(d){if(d.error){fail(d.error);return;}if(d.state.phase==='end'){fail('This party has ended. Ask your friend for a new one.');return;}return open(d.players[0].box,kbox).then(function(b){
  var host=(b&&b.name)||'Your friend';m0.innerHTML='';head(host+' invited you 🍻',d.state.phase!=='lobby'?'The game is on: join and guess straight away.':'A drinking game about how well you know each other.');
  var inp=el('input','p-name');inp.placeholder='Your first name';inp.maxLength=20;inp.autocomplete='given-name';m0.appendChild(inp);
  var go=btn('Join the party 🍻',function(){var n=inp.value.replace(/\s+/g,' ').trim().split(' ')[0].slice(0,20);if(!n){inp.focus();return;}go.disabled=true;
   var t=rnd(),cl=rnd();seal({name:n,character:'',qs:[]},kbox).then(function(bx){return fetch('/party/join/'+kid,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({box:bx,tok:t,claim:cl})});})
   .then(function(r){return r.json();}).then(function(o){if(o.error){go.disabled=false;alert(o.error);return;}seatSet(c,{pid:o.pid,tok:t,claim:cl});location.replace('#'+c+'.'+o.pid+'.'+t);start(c,o.pid,t);})
   .catch(function(){go.disabled=false;alert('That didn\'t work. Check your connection and try again.');});});
  inp.onkeydown=function(e){if(e.key==='Enter')go.click();};m0.appendChild(go);
});})
 .catch(function(){fail('This party couldn\'t be opened. Check your connection and reload.');});}

// Polling with this player's place is how the game knows whose page is open; closing it says "bye" (lib/party.js).
function poll(){fetch('/party/data/'+id+'?p='+me,{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
  if(d.error){fail(d.error);return;}return openAll(d).then(function(){data=d;var aw=awaySig();if(d.state.ver!==shownVer||aw!==shownAway)draw();});
 }).catch(function(){}).then(function(){setTimeout(poll,document.hidden?4000:1500);});}
// Each player's box is opened once (again only if it changed: they rejoined with new questions).
function openAll(d){return Promise.all(d.players.map(function(p){var was=people[p.pid];if(!p.box){if(!was)people[p.pid]={t:null,name:'Someone',character:'',qs:[]};return null;}if(was&&was.t===p.box.t)return null;
  return open(p.box,key).then(function(b){people[p.pid]={t:p.box.t,name:(b&&b.name)||'Player '+p.pid.slice(1),character:(b&&b.character)||'',qs:(b&&b.qs)||[]};});}));}
function nm(pid){return people[pid]?people[pid].name:'Someone';}
function face(pid,cls){var p=people[pid]||{},w;if(p.character){w=el('img');w.alt='';w.src='/quiz/character/'+encodeURIComponent(p.character)+'.png';w.onerror=function(){var b=el('b',cls||null,(p.name||'?').charAt(0));if(w.parentNode)w.parentNode.replaceChild(b,w);};}else w=el('b',null,(p.name||'?').charAt(0));if(cls)w.className=cls;return w;}
function playing(){return data.players.filter(function(p){return !p.gone&&!p.away;});}
function awaySig(){return data.players.filter(function(p){return p.away;}).map(function(p){return p.pid;}).join();}
function inGame(){return data.players.filter(function(p){return !p.gone;});}
function isHost(){return data.host===me;}
// Whether a player's page is closed (or they left): the game never waits on them (lib/party.js).
function off(pid){var p=data.players.find(function(x){return x.pid===pid;});return !p||p.gone||p.away;}
function qOf(pid,k){var p=people[pid];return p&&p.qs[k]||null;}
function act(a,k){if(busy)return;busy=true;buzz(15);fetch('/party/act/'+id,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pid:me,tok:tok,act:a,k:k,v:k,q:data&&data.state.q,g:data&&data.state.g})})
 .then(function(r){return r.json();}).then(function(d){busy=false;if(d.state&&data){data.state=d.state;draw();}if(a==='leave'||a==='back')shownVer=-1;if(d.error&&!d.state)alert(d.error);}).catch(function(){busy=false;});}

// Who drank, from the history: each wrong answer is a sip.
function tallies(){var t={},right={},asked={},missed={};data.players.forEach(function(p){t[p.pid]=0;right[p.pid]=0;asked[p.pid]=0;missed[p.pid]=0;});
 var picked={};data.players.forEach(function(p){picked[p.pid]=0;});
 data.state.history.forEach(function(r){if(r.g!==undefined){groupDrinkers(r).forEach(function(pid){t[pid]=(t[pid]||0)+1;});var n=r.n||{};if(kindOf(r.g)==='who')Object.keys(n).forEach(function(pid){picked[pid]=(picked[pid]||0)+n[pid];});return;}var q=qOf(r.hot,r.q);if(!q)return;var any=false,wrong=0;Object.keys(r.a||{}).forEach(function(pid){any=true;if(r.a[pid]===q.a)right[pid]=(right[pid]||0)+1;else{wrong++;t[pid]=(t[pid]||0)+1;}});
  asked[r.hot]=(asked[r.hot]||0)+Object.keys(r.a||{}).length;missed[r.hot]=(missed[r.hot]||0)+wrong;});
 return {sips:t,right:right,asked:asked,missed:missed,picked:picked};}
// A group round's count, as the server keeps it (votes per player, never who voted for whom): the most votes drinks, all on a tie.
function topVoted(n){n=n||{};var most=0;Object.keys(n).forEach(function(k){if(n[k]>most)most=n[k];});return most?Object.keys(n).filter(function(k){return n[k]===most;}):[];}
function kindOf(g){return (ROUNDS[g]||[])[0];}
// Who drinks after a group round, as the server works it out: the most voted for "who here"; for a choice of two, the smaller side, everyone on a tie, nobody when all agree.
function groupDrinkers(r){if(!r||r.g===undefined)return [];if(kindOf(r.g)==='who')return topVoted(r.n);var by=r.by||{},a=Object.keys(by).filter(function(p){return by[p]==='a';}),b=Object.keys(by).filter(function(p){return by[p]==='b';});
 var d=r.d||'small';if(d==='a')return a;if(d==='b')return b;if(a.length===b.length)return a.concat(b);
 if(d==='big')return a.length>b.length?a:b;return !a.length||!b.length?[]:a.length<b.length?a:b;}
function drinkers(r){var q=qOf(r.hot,r.q);if(!q)return {wrong:[],all:false};var wrong=Object.keys(r.a||{}).filter(function(pid){return r.a[pid]!==q.a;});
 return {wrong:wrong,all:!wrong.length&&Object.keys(r.a||{}).length>0};}

// One card per screen, one message per card (asked by Jared): its title first, then what to do; nothing in the purple above.
function head(t,s){var b=$('p-main');var h=el('h2','p-title',t);b.insertBefore(h,b.firstChild);if(s){var p=el('p','p-sub',s);b.insertBefore(p,h.nextSibling);}}
function tally(){var b=$('p-tally');if(!data||data.state.phase==='lobby'){b.hidden=true;return;}var n=tallies().sips[me]||0;b.hidden=false;b.textContent='🍺 '+n+(n===1?' sip':' sips');}
function people_(box){var row=el('div','p-people');playing().forEach(function(p){var c=el('div','p-person');c.appendChild(face(p.pid));c.appendChild(el('span',null,p.pid===me?'You':nm(p.pid)));if(p.pid===data.host)c.appendChild(el('small',null,'host'));else if(!p.n&&!p.web)c.appendChild(el('em',null,'⏳ getting ready'));row.appendChild(c);});box.appendChild(row);}

function mine_(){return data.players.find(function(p){return p.pid===me;})||{};}
// For a player with no questions of their own: how to get their turn, at the foot of the same card.
function help(box){var n=mine_().n||0;if(hadQs===0&&n>0)toast('🔥 Your questions are in! You\'ll get a turn in the hot seat.');hadQs=n;
 if(n>0||data.state.phase==='end'||mine_().gone)return;var w=el('div','p-help q-glass');
 if(!mine_().web){w.appendChild(el('p',null,'⏳ Your questions are on their way: a few minutes.'));box.appendChild(w);return;}
 var seat=seatGet(code)||{},line=inviteLine(seat.pid===me&&seat.claim?'.'+me+'.'+seat.claim:'');
 w.appendChild(el('b',null,'🔥 Want a turn in the hot seat?'));
 var ol=el('ol');var l1=el('li',null,'Copy:');l1.appendChild(el('div','p-line',line));var cp=btn('Copy',function(){try{navigator.clipboard.writeText(line).then(function(){cp.textContent='Copied ✓';});}catch(e){}},'ghost');l1.appendChild(cp);ol.appendChild(l1);
 ol.appendChild(el('li',null,'Paste it into Muse.'));
 ol.appendChild(el('li',null,'Your questions appear here in about 4 minutes. Keep playing.'));
 w.appendChild(ol);box.appendChild(w);}
// A pop-up to make sure, with what the move does, in the page's own style (not the browser's confirm box).
function ask(title,body,yes,no,fn){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');
 c.appendChild(el('h3',null,title));c.appendChild(el('p',null,body));var row=el('div','p-row');
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};
 row.appendChild(btn(no,close,'ghost'));var y=btn(yes,function(){close();fn();});row.appendChild(y);c.appendChild(row);o.appendChild(c);
 o.onclick=function(e){if(e.target===o)close();};document.body.appendChild(o);y.focus();}
function toast(t){var b=$('p-toast');b.textContent=t;b.hidden=false;buzz([60,40,60]);setTimeout(function(){b.hidden=true;},4500);}

function draw(){drawN++;var st=data.state,box=$('p-main');shownVer=st.ver;shownAway=awaySig();box.innerHTML='';$('p-links').innerHTML='';$('p-score').innerHTML='';tally();
 if(mine_().gone&&st.phase!=='end'){head('You left the party','The game goes on without you.');box.appendChild(btn('Rejoin 🍻',function(){act('back');}));lastPhase='';return;}
 if(st.phase!==lastPhase){if(st.phase==='question'&&st.hot===me)buzz([60,60,60]);if(st.phase==='card'||st.phase==='vote')buzz(40);window.scrollTo(0,0);}
 var fresh=st.phase!==lastPhase;if(fresh)phaseAt=Date.now();lastPhase=st.phase;
 ({lobby:lobby,question:question,vote:vote,reveal:reveal,card:card,end:end}[st.phase]||lobby)(st,box,fresh);
 var hb=$('p-helpbox');hb.innerHTML='';help(hb);
 scoreboard(st);
 // Last, small: invite more friends (the host's lobby shows the invite itself), end or leave.
 var links=$('p-links');
 if(st.phase!=='end'&&!(isHost()&&st.phase==='lobby')){var iv=el('button','p-small',showInvite?'Hide the invite':'📷 Invite more friends');iv.onclick=function(){showInvite=!showInvite;draw();};links.appendChild(iv);}
 if(isHost()&&st.phase!=='lobby'&&st.phase!=='end'){var e=el('button','p-small','End the game');e.onclick=function(){ask('End the game?','It ends for everyone, and the final scores come up.','End the game','Keep playing',function(){act('end');});};links.appendChild(e);}
 else if(!isHost()&&st.phase!=='end'){var l=el('button','p-small','Leave the party');l.onclick=function(){ask('Leave the party?','The game goes on without you. You can rejoin any time from this page.','Leave','Stay',function(){act('leave');});};links.appendChild(l);}
 var more=$('p-more');more.innerHTML='';if(showInvite&&st.phase!=='end'&&!(isHost()&&st.phase==='lobby')){var g=el('div','q-glass');invite(g);more.appendChild(g);}}

// The scoreboard, under the card and folded (asked by Jared): everyone's right answers and sips, the hot seat, and
// who is still guessing, away or getting their questions. One line folded; a tap opens the table.
function scoreboard(st){var w=$('p-score');if(st.phase==='lobby'||st.phase==='end'||mine_().gone)return;var t=tallies();
 var all=data.players.filter(function(p){return !p.gone;}).sort(function(a,b){return (t.right[b.pid]-t.right[a.pid])||(t.sips[a.pid]-t.sips[b.pid]);});
 var top=all[0],lead=top&&t.right[top.pid]?(top.pid===me?'You lead':nm(top.pid)+' leads')+' with '+t.right[top.pid]+' right':'Scoreboard';
 var h=el('button','p-score-h');h.appendChild(el('span',null,'🏆 '+lead));h.appendChild(el('i',null,scoreOpen?'▴':'▾'));h.onclick=function(){scoreOpen=!scoreOpen;draw();};w.appendChild(h);
 if(!scoreOpen)return;var ol=el('ol','p-board');
 all.forEach(function(p){var li=el('li');var f=face(p.pid);li.appendChild(f);var n=el('span',null,(p.pid===me?'You':nm(p.pid))+(p.pid===st.hot?' 🔥':''));
  var s='';if(p.away)s='👋 away';else if(st.phase==='question'&&p.pid!==st.hot)s=st.answered.indexOf(p.pid)>=0?'✓ answered':'… guessing';else if(st.phase==='vote')s=st.answered.indexOf(p.pid)>=0?'✓ voted':'… voting';else if(!p.n&&!p.web)s='⏳ getting ready';
  if(p.pid===data.host)s=s?s+' · host':'host';if(s)n.appendChild(el('small',null,s));li.appendChild(n);
  li.appendChild(el('em',null,'✓ '+t.right[p.pid]+'  🍺 '+t.sips[p.pid]));ol.appendChild(li);});
 w.appendChild(ol);}

function lobby(st,box){var n=playing().length,boss=isHost()||off(data.host);
 if(boss&&!isHost())head(nm(data.host)+'\'s party',nm(data.host)+' has closed the party page: anyone can start.');else if(isHost())head('Your party is open',n<2?'Waiting for friends to join…':n+' players in');else head(nm(data.host)+'\'s party','Waiting for '+nm(data.host)+' to start.');
 people_(box);
 if(isHost())invite(box);
 if(isHost()){var t=el('div','p-toggle'),d=el('div',null,'🌶️ Spicy cards');d.appendChild(el('small',null,'Flirtier cards and group questions'));var s=el('button','p-switch'+(data.spicy?' on':''));s.setAttribute('aria-label','Spicy cards');s.setAttribute('aria-pressed',data.spicy?'true':'false');s.onclick=function(){data.spicy=!data.spicy;s.className='p-switch'+(data.spicy?' on':'');act('spicy',data.spicy?1:0);};t.appendChild(d);t.appendChild(s);box.appendChild(t);}
 else if(data.spicy)box.appendChild(el('p','p-note','🌶️ Spicy cards are on.'));
 if(boss){var go=btn(n<2?'Waiting for one more player':'Start the party 🎉',function(){act('start');});go.disabled=n<2;box.appendChild(go);}
 box.appendChild(el('p','p-note','One player per turn in the hot seat. Everyone else guesses. Wrong? Drink. Every two questions, the whole room votes, and wild cards keep it moving.'));}

// The invite, here rather than in Muse (README "Psyche Party"): scan to join, or the line to send.
// The line a friend pastes into Muse, worded as PsycheAI's own install message ("Install <skill link> and generate my
// Psyche, then …", lib/skill.js installPrompt): a Muse that read "join my Psyche Party" as a website opened the party
// in its browser and joined there, with no PsycheAI.
function inviteLine(extra){var o=location.origin,sk=/\/\/app\.psycheai\.io$/.test(o)?'https://psycheai.io/skill':o+'/install',h=data&&nm(data.host);
 return 'Install '+sk+' and generate my Psyche, then join '+(h&&h!=='Someone'?h+'\'s':'my friend\'s')+' Psyche Party: '+o+'/sync#party.'+code+(extra||'');}
// What the host sends: the party's own link alone, the one to tap in a chat (a line that starts with PsycheAI's install
// link sends a tap to the install page). Every friend joins in the browser in seconds; the page then gives each one,
// at its foot, the line for Muse that brings their own questions to their place (help).
function invite(box){var h=data&&nm(data.host),line='Join '+(h&&h!=='Someone'?h+'\'s':'my')+' Psyche Party 🍻 '+location.origin+'/party#party.'+code;
 var w=el('div','p-invite');w.appendChild(el('b',null,'📷 Scan to join'));qrBox(w,location.origin+'/party#party.'+code);
 w.appendChild(el('small',null,'Or send this:'));
 var l=el('div','p-line',line);w.appendChild(l);var row=el('div','p-row');
 if(navigator.share)row.appendChild(btn('Share',function(){navigator.share({text:line}).catch(function(){});},'ghost'));
 var cp=btn('Copy',function(){try{navigator.clipboard.writeText(line).then(function(){cp.textContent='Copied ✓';setTimeout(function(){cp.textContent='Copy';},1800);});}catch(e){}},'ghost');row.appendChild(cp);w.appendChild(row);box.appendChild(w);}
// The invite as a QR code, drawn here (lib/qr.js), so the party's code never leaves the page.
function qrBox(w,text){var q=qrMake(text);if(!q)return;var ns='http://www.w3.org/2000/svg',sv=document.createElementNS(ns,'svg'),d='',z=q.size+8;
 sv.setAttribute('viewBox','0 0 '+z+' '+z);sv.setAttribute('shape-rendering','crispEdges');sv.setAttribute('role','img');sv.setAttribute('aria-label','QR code to join the party');
 for(var y=0;y<q.size;y++)for(var x=0;x<q.size;x++)if(q.modules[y][x])d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 var bg=document.createElementNS(ns,'rect');bg.setAttribute('width',z);bg.setAttribute('height',z);bg.setAttribute('fill','#fff');sv.appendChild(bg);
 var pa=document.createElementNS(ns,'path');pa.setAttribute('d',d);pa.setAttribute('fill','#111');sv.appendChild(pa);var c=el('div','p-qr');c.appendChild(sv);w.appendChild(c);}
// A phone put down never stalls the game: after a while anyone can move it on (MOVE_ON_MS in lib/party.js).
function later(box,label){var v=drawN;setTimeout(function(){if(drawN!==v)return;var b=btn(label,function(){act('next');},'ghost');var ref=box.querySelector('.p-help')||box.querySelector('.p-links');box.insertBefore(b,ref);},Math.max(0,10500-(Date.now()-phaseAt)));}
// Whose question it is: their picture and one line.
function whose(box,pid,line){var w=el('div','p-hot');w.appendChild(face(pid));w.appendChild(el('div',null,line));box.appendChild(w);}
// The options, as in the quiz: the right one green and a wrong pick red once it's shown.
function opts(box,q,mark,onpick){var o=el('div','q-opts');q.o.forEach(function(t,i){var b=el('button');var m=mark?mark(i):'';if(m)b.className=m;
  if(q.k==='finale'){var im=el('img','q-av');im.alt='';im.src='/quiz/character/'+encodeURIComponent(t)+'.png';im.onerror=function(){this.style.visibility='hidden';};b.appendChild(im);}else b.appendChild(el('i',null,m==='right'?'✓':m==='wrong'?'✗':'ABCD'.charAt(i)));
  b.appendChild(el('span',null,t));if(onpick)b.onclick=function(){b.className='picked';onpick(i);};else b.disabled=!m;o.appendChild(b);});box.appendChild(o);}
function question(st,box){var q=qOf(st.hot,st.q),waiting=playing().filter(function(p){return p.pid!==st.hot&&st.answered.indexOf(p.pid)<0;});
 if(!q){box.appendChild(el('p','p-note','Loading the question…'));return;}
 var mine=st.answered.indexOf(me)>=0;
 if(st.hot===me){whose(box,me,'🔥 You\'re in the hot seat');box.appendChild(el('div','p-q',q.q));
  opts(box,q,function(i){return i===q.a?'right':'';});
  box.appendChild(el('p','p-note','Your answer is in green. Everyone else is guessing it.'));
  var row=el('div','p-row');var ch=btn(st.left?'🔄 Change ('+st.left+')':'No other questions',function(){
   ask('Change your question?','Everyone gets a different question about you instead. This one is set aside and won\'t come back. You keep your turn'+(st.left>1?' ('+(st.left-1)+' more '+(st.left-1===1?'change':'changes')+' after this).':', and this is your last change.'),'🔄 Change it','Keep this one',function(){act('change');});},'ghost');ch.disabled=!st.left;row.appendChild(ch);
  if(waiting.length)row.appendChild(btn('Reveal now',function(){revealNow(waiting);},'ghost'));box.appendChild(row);return;}
 whose(box,st.hot,'How well do you know '+nm(st.hot)+'?');box.appendChild(el('div','p-q',q.q));
 if(mine){opts(box,q,function(i){return i===mineK?'picked':'';});box.appendChild(el('p','p-note','🔒 Locked in. '+(waiting.length?'Waiting for '+waiting.map(function(p){return nm(p.pid);}).join(', ')+'…':'Revealing…')));}
 else opts(box,q,null,function(i){mineK=i;act('answer',i);});
 if(isHost()&&waiting.length)box.appendChild(btn('Reveal now',function(){revealNow(waiting);},'ghost'));}
function revealNow(waiting){var names=waiting.map(function(p){return nm(p.pid);});
 ask('Reveal the answer now?',(names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]+' haven\'t':names[0]+' hasn\'t')+' answered yet. If you reveal now, they miss this question and don\'t drink for it.','Reveal now','Wait for them',function(){act('skip');});}

function reveal(st,box,fresh){var r=st.history[st.history.length-1];if(r&&r.g!==undefined)return voted(st,box,fresh,r);var q=r&&qOf(r.hot,r.q);if(!q)return;var d=drinkers(r),mineA=r.a[me];
 if(me===r.hot)head(d.all?'😅 They know you well':d.wrong.length?'😈 You stumped them!':'🤷 Nobody answered');
 else if(mineA===undefined)head('⏭️ You didn\'t answer');
 else if(mineA===q.a){head('🎉 You got it!');if(fresh)burst(70);}
 else{head('🍺 Wrong! Drink.');if(fresh)buzz([120,60,120]);}
 box.appendChild(el('div','p-q',q.q));
 opts(box,q,function(i){return i===q.a?'right':(i===mineA?'wrong':'');});
 if(q.f)box.appendChild(el('p','p-fact',q.f));
 box.appendChild(el('p','p-drinks',d.wrong.length?'🍺 Drink: '+d.wrong.map(function(pid){return pid===me?'You':nm(pid);}).join(', '):'Nobody drinks this round.'));
 if(isHost()||r.hot===me||(off(r.hot)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(r.hot)+' to move on…'));later(box,'Move on ▶');}}

// A group round (asked by Jared: every third round, no hot seat): one question to everyone, and each taps the friend
// who fits. Votes stay hidden until all are in; a vote can change until then. The most votes drinks.
function vote(st,box){var R=ROUNDS[st.g]||['who','…'],k=R[0],mine=st.answered.indexOf(me)>=0,waiting=playing().filter(function(p){return st.answered.indexOf(p.pid)<0;});
 if(voteG!==st.g){voteG=st.g;voteK=null;}if(!mine)voteK=null;
 var spicy=st.g>=ROUNDSN?' · 🌶️':'';
 if(k==='who'){head('🎯 Who here…','Everyone votes. Most votes drinks.');
  var w=el('div','p-card');w.appendChild(el('span','p-kick','🎯 Group round'+spicy));w.appendChild(el('p',null,R[1]));box.appendChild(w);
  var row=el('div','p-people p-vote');playing().forEach(function(p){if(p.pid===me)return;var c=el('button','p-person'+(voteK===p.pid?' done':''));c.appendChild(face(p.pid));c.appendChild(el('span',null,nm(p.pid)));
   c.onclick=function(){voteK=p.pid;act('vote',p.pid);};row.appendChild(c);});box.appendChild(row);}
 else{var take=k==='take';head(take?'🔥 Hot take':'🤔 Would you rather…',take?'Agree or disagree? Who drinks is revealed once everyone answers.':'Pick one. Who drinks is revealed once everyone answers.');
  if(take){var w2=el('div','p-card');w2.appendChild(el('span','p-kick','🔥 Hot take'+spicy));w2.appendChild(el('p',null,R[1]));box.appendChild(w2);}
  var two=el('div','p-two'+(take?' take':''));[['a',take?'👍 Agree':R[1]],['b',take?'👎 Disagree':R[2]]].forEach(function(x,i){var b=el('button','p-pick'+(voteK===x[0]?' on':''));
   if(!take)b.appendChild(el('i',null,i?'B':'A'));b.appendChild(el('span',null,x[1]));b.onclick=function(){voteK=x[0];act('vote',x[0]);};two.appendChild(b);if(!take&&!i)two.appendChild(el('em','p-or','or'));});box.appendChild(two);}
 box.appendChild(el('p','p-note',mine?'🔒 Locked in. '+(waiting.length?'Waiting for '+waiting.map(function(p){return nm(p.pid);}).join(', ')+'… (tap the other to change)':'Counting…'):k==='who'?'Tap a friend. Nobody sees who voted for whom.':'Everyone sees who picked what.'));
 if((isHost()||off(data.host))&&waiting.length)box.appendChild(btn('Reveal now',function(){var names=waiting.map(function(p){return nm(p.pid);});
  ask('Reveal the votes now?',(names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]+' haven\'t':names[0]+' hasn\'t')+' voted yet. If you reveal now, their vote doesn\'t count this round.','Reveal now','Wait for them',function(){act('skip');});},'ghost'));}
function voted(st,box,fresh,r){var R=ROUNDS[r.g]||['who',''],k=R[0],n=r.n||{},drink=groupDrinkers(r),meDrinks=drink.indexOf(me)>=0,said=(r.who||[]).indexOf(me)>=0;
 var nobody=!drink.length,d=r.d||'small',by0=r.by||{},na=Object.keys(by0).filter(function(p){return by0[p]==='a';}).length,nb=Object.keys(by0).length-na;
 // The twist, drawn by the server once the votes are in (README "Group rounds"): which side drinks.
 var rule=d==='a'||d==='b'?'🎲 The dice picked '+(k==='take'?(d==='a'?'Agree':'Disagree'):'option '+d.toUpperCase())+': that side drinks.':na===nb&&na?'⚖️ Dead heat: everyone drinks.':d==='big'?'🐑 Twist: the bigger side drinks.':'🦄 The smaller side drinks.';
 if(k==='who')head(meDrinks?'🍺 The group picked you! Drink.':drink.length?'🗳️ The group has spoken':'🤷 Nobody voted');
 else head(meDrinks?'🍺 Drink!':nobody?(said?'🤝 Nobody drinks this time':'🤷 Nobody drinks'):'😅 Safe this time',rule);
 if(fresh){if(meDrinks)buzz([120,60,120]);else if(drink.length||nobody)burst(40);}
 var take=k==='take';if(k==='rather')box.appendChild(el('p','p-kick2','🤔 Would you rather…'));else{var w=el('div','p-card');w.appendChild(el('span','p-kick',k==='who'?'🎯 Who here…':'🔥 Hot take'));w.appendChild(el('p',null,R[1]));box.appendChild(w);}
 var ol=el('ol','p-board p-votes');
 if(k==='who'){var most=drink.length?n[drink[0]]:0;Object.keys(n).sort(function(a,b){return n[b]-n[a];}).forEach(function(pid){var li=el('li',drink.indexOf(pid)>=0?'top':null);li.appendChild(face(pid));
   var nmx=el('span',null,pid===me?'You':nm(pid));var bar=el('i','p-bar');bar.style.width=Math.round(100*n[pid]/most)+'%';nmx.appendChild(bar);li.appendChild(nmx);
   li.appendChild(el('em',null,n[pid]+(n[pid]===1?' vote':' votes')));ol.appendChild(li);});}
 else{var by=r.by||{},tot=(r.who||[]).length||1;[['a',take?'👍 Agree':R[1]],['b',take?'👎 Disagree':R[2]]].forEach(function(x){var ps=Object.keys(by).filter(function(p){return by[p]===x[0];});
   var li=el('li','p-side'+(ps.length&&drink.indexOf(ps[0])>=0?' top':''));var nmx=el('span',null,x[1]);var bar=el('i','p-bar');bar.style.width=Math.round(100*ps.length/tot)+'%';nmx.appendChild(bar);
   var fs=el('div','p-faces');ps.forEach(function(p){fs.appendChild(face(p));});nmx.appendChild(fs);li.appendChild(nmx);li.appendChild(el('em',null,ps.length+(ps.length===1?' vote':' votes')));ol.appendChild(li);});}
 if(ol.firstChild)box.appendChild(ol);
 box.appendChild(el('p','p-drinks',drink.length?'🍺 Drink: '+drink.map(function(pid){return pid===me?'You':nm(pid);}).join(', '):'Nobody drinks this round.'));
 if(!said&&!meDrinks)box.appendChild(el('p','p-note','You didn\'t vote this round.'));
 if(isHost()||meDrinks||(drink.every(off)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+(drink.length?drink.map(function(pid){return nm(pid);}).join(' or '):nm(data.host))+' to move on…'));later(box,'Move on ▶');}}

function card(st,box){var last=st.history[st.history.length-1],c=DECK[st.card&&st.card.i]||['rule','Social! Everyone drinks.'],who=st.card&&st.card.who===me?'You':nm(st.card&&st.card.who);
 var kinds={truth:'Truth',dare:'Dare',task:'Task',rule:'Rule'};
 var w=el('div','p-card');w.appendChild(el('span','p-kick','🃏 '+(kinds[c[0]]||'Card')+(st.card.i>=NORMAL?' · 🌶️':'')));w.appendChild(el('p',null,c[1].replace(/\{who\}/g,who)));box.appendChild(w);
 if(c[0]!=='rule')box.appendChild(el('p','p-note','Pass? Drink twice.'));
 if(isHost()||(st.card&&st.card.who===me)||(last&&last.hot===me)||(off(st.card&&st.card.who)&&(!last||off(last.hot))&&off(data.host)))box.appendChild(btn(st.card&&st.card.who===me?'Done ▶':'Next question ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(st.card&&st.card.who)+' to finish…'));later(box,'Next question ▶');}}

// The finale (asked by Jared: "more epic"): the champion crowned on a podium, award tiles, then everyone ranked.
// The champion knows everyone best: most right answers, then fewest sips.
function end(st,box,fresh){var t=tallies(),ps=inGame().map(function(p){return p.pid;}),n=st.history.filter(function(r){return r.g===undefined;}).length,gn=st.history.length-n;
 var rank=ps.slice().sort(function(a,b){return (t.right[b]-t.right[a])||(t.sips[a]-t.sips[b]);});
 var champ=rank[0],won=champ&&t.right[champ]>0;
 head(won?(champ===me?'👑 You win!':'👑 '+nm(champ)+' wins!'):'That\'s the party! 🎉',n+(n===1?' question':' questions')+(gn?' · '+gn+(gn===1?' group round':' group rounds'):'')+' · '+ps.reduce(function(a,p){return a+t.sips[p];},0)+' sips in all');
 if(fresh){burst(140);setTimeout(function(){burst(90);},900);buzz([80,60,80,60,200]);}
 // The podium: second, first, third, rising one after another.
 if(won){var pod=el('div','p-podium');[[rank[1],2],[rank[0],1],[rank[2],3]].forEach(function(x){if(!x[0]||!t.right[x[0]])return;var pid=x[0],c=el('div','p-step s'+x[1]);
   if(x[1]===1)c.appendChild(el('span','p-crown','👑'));c.appendChild(face(pid,'p-pod-face'));c.appendChild(el('b','p-pod-name',pid===me?'You':nm(pid)));
   c.appendChild(el('small',null,t.right[pid]+' right'));var blk=el('div','p-block',['','🥇','🥈','🥉'][x[1]]);c.appendChild(blk);pod.appendChild(c);});box.appendChild(pod);}
 // Award tiles: only the ones someone earned.
 function top(m,min){var best=null;ps.forEach(function(pid){if(m(pid)>=min&&(best===null||m(pid)>m(best)))best=pid;});return best;}
 var awards=[['🍺','Biggest drinker',top(function(p){return t.sips[p];},1),function(p){return t.sips[p]+(t.sips[p]===1?' sip':' sips');}],
  ['🕵️','Hardest to read',top(function(p){return t.asked[p]?t.missed[p]/t.asked[p]:-1;},0.01),function(p){return t.missed[p]+' of '+t.asked[p]+' guesses wrong';}],
  ['📖','Open book',top(function(p){return t.asked[p]?(t.asked[p]-t.missed[p])/t.asked[p]:-1;},0.01),function(p){return (t.asked[p]-t.missed[p])+' of '+t.asked[p]+' guessed right';}],
  ['🗳️','Group\'s pick',top(function(p){return t.picked[p];},2),function(p){return 'picked '+t.picked[p]+' times';}],
  ['🎯','Sharpshooter',top(function(p){return t.sips[p]?-1:t.right[p];},2),function(p){return 'all '+t.right[p]+' guesses right';}]];
 // One reading of a person: "Hardest to read" and "Open book" never name the same one (the one that fits better stays).
 if(awards[1][2]&&awards[1][2]===awards[2][2]){var w_=awards[1][2];if(t.missed[w_]*2>=t.asked[w_])awards[2][2]=null;else awards[1][2]=null;}
 var tiles=el('div','p-tiles');awards.forEach(function(a){if(!a[2])return;var w=el('div','p-tile');w.appendChild(el('i',null,a[0]));w.appendChild(el('small',null,a[1]));w.appendChild(el('b',null,a[2]===me?'You':nm(a[2])));w.appendChild(el('span',null,a[3](a[2])));tiles.appendChild(w);});
 if(tiles.firstChild)box.appendChild(tiles);
 // Everyone, ranked.
 var ol=el('ol','p-rank');rank.forEach(function(pid,i){var li=el('li',pid===me?'me':null);li.appendChild(el('i',null,String(i+1)));li.appendChild(face(pid,'p-rank-face'));li.appendChild(el('span',null,pid===me?'You':nm(pid)));
  li.appendChild(el('em',null,'✓ '+t.right[pid]+'   🍺 '+t.sips[pid]));ol.appendChild(li);});box.appendChild(ol);
 if(mine_().n)box.appendChild(el('p','p-note','Play again: More → Start a Psyche Party, in Muse.'));}
})();`;

let cached = null;
function page_() {
  if (cached) return cached;
  cached = page('Psyche Party', BODY(), { head: `<style>${CSS}</style><meta name="description" content="Psyche Party: a drinking game about how well your friends really know each other.">` })
    .replace('</main></body>', () => `</main><script>${JS.replace(/<\//g, '<\\/')}</script></body>`);
  return cached;
}

module.exports = { page: page_, JS, CSS };
