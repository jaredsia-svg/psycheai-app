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
.p-help{border-top:1px solid var(--line);margin-top:18px;padding-top:14px}.p-help b{display:block;margin-bottom:2px}.p-help p{margin:0;opacity:.8}
.p-score{margin:-4px 0 12px}.p-score:empty{display:none}
.p-score-h{display:flex;width:100%;align-items:center;justify-content:space-between;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:16px;padding:.6rem .9rem;font-weight:700;font-size:.9rem}
.p-score-h i{font-style:normal;opacity:.8}
.p-score .p-board{background:var(--alt);border-radius:18px;padding:4px 14px;margin-top:8px}
.p-score .p-board img,.p-score .p-board b{flex:none;width:2rem;height:2rem;border-radius:50%;object-fit:cover}
.p-score .p-board span small{display:block;font-weight:600;font-size:.75rem;opacity:.65}
.p-score .p-board em{white-space:pre;font-size:.85rem}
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
<div id="p-score" class="p-score"></div>
<div id="p-links" class="p-links"></div>
<div id="p-toast" class="p-toast" hidden></div>
<p class="p-foot">Sip, or swap for water. 18+ for drinks. Play kind.</p>
</section>`;

// The page's game, apart from the markup so the selftest can read it.
const JS = '(function(){\n' + quizpage.CRYPTO + qr.QR + String.raw`
var DECK=` + JSON.stringify(deck.NORMAL.concat(deck.SPICY)) + `,NORMAL=` + deck.NORMAL.length + String.raw`;
var $=function(id){return document.getElementById(id);};
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
function burst(n){if(still)return;var c=$('q-fx'),g=c.getContext('2d'),dpr=window.devicePixelRatio||1;c.width=innerWidth*dpr;c.height=innerHeight*dpr;g.setTransform(dpr,0,0,dpr,0,0);
 var cols=['#ffd166','#ff6b9a','#7ef0b0','#a98bff','#ffffff','#5ad1ff'],ps=[],x=innerWidth/2,y=innerHeight/3;for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,v=3+Math.random()*7;ps.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,r:3+Math.random()*4,c:cols[i%cols.length],s:Math.random()*6});}
 var t0=null;function step(t){if(!t0)t0=t;var k=(t-t0)/1000;g.clearRect(0,0,innerWidth,innerHeight);
  ps.forEach(function(p){p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.s+=.2;g.save();g.globalAlpha=Math.max(0,1-k/1.4);g.fillStyle=p.c;g.translate(p.x,p.y);g.rotate(p.s);g.fillRect(-p.r,-p.r/2,p.r*2,p.r);g.restore();});
  if(k<1.4)requestAnimationFrame(step);else g.clearRect(0,0,innerWidth,innerHeight);}requestAnimationFrame(step);}
function fail(msg){$('p-links').innerHTML='';$('p-score').innerHTML='';var m=$('p-main');m.innerHTML='';m.appendChild(el('p','p-note',msg));$('p-tally').hidden=true;}

var h=location.hash||'';
function seatKey(c){return 'psyche-party-'+c;}
function seatGet(c){try{return JSON.parse(localStorage.getItem(seatKey(c))||'null');}catch(e){return null;}}
function seatSet(c,v){try{localStorage.setItem(seatKey(c),JSON.stringify(v));}catch(e){}}
function rnd(){return b64e(crypto.getRandomValues(new Uint8Array(16)));}
function btn(text,fn,cls){var b=el('button','p-btn'+(cls?' '+cls:''),text);b.onclick=fn;return b;}
var code,me,tok,id,key,data=null,people={},shownVer=-1,busy=false,lastPhase='',hadQs=null,showInvite=false,mineK=null,shownAway='',scoreOpen=false;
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
function face(pid,cls){var p=people[pid]||{},w;if(p.character){w=el('img');w.alt='';w.src='/quiz/character/'+encodeURIComponent(p.character)+'.png';w.onerror=function(){var b=el('b',null,(p.name||'?').charAt(0));if(w.parentNode)w.parentNode.replaceChild(b,w);};}else w=el('b',null,(p.name||'?').charAt(0));if(cls)w.className=cls;return w;}
function playing(){return data.players.filter(function(p){return !p.gone&&!p.away;});}
function awaySig(){return data.players.filter(function(p){return p.away;}).map(function(p){return p.pid;}).join();}
function inGame(){return data.players.filter(function(p){return !p.gone;});}
function isHost(){return data.host===me;}
// Whether a player's page is closed (or they left): the game never waits on them (lib/party.js).
function off(pid){var p=data.players.find(function(x){return x.pid===pid;});return !p||p.gone||p.away;}
function qOf(pid,k){var p=people[pid];return p&&p.qs[k]||null;}
function act(a,k){if(busy)return;busy=true;buzz(15);fetch('/party/act/'+id,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pid:me,tok:tok,act:a,k:k,q:data&&data.state.q})})
 .then(function(r){return r.json();}).then(function(d){busy=false;if(d.state&&data){data.state=d.state;draw();}if(a==='leave'||a==='back')shownVer=-1;if(d.error&&!d.state)alert(d.error);}).catch(function(){busy=false;});}

// Who drank, from the history: each wrong answer is a sip.
function tallies(){var t={},right={},asked={},missed={};data.players.forEach(function(p){t[p.pid]=0;right[p.pid]=0;asked[p.pid]=0;missed[p.pid]=0;});
 data.state.history.forEach(function(r){var q=qOf(r.hot,r.q);if(!q)return;var any=false,wrong=0;Object.keys(r.a||{}).forEach(function(pid){any=true;if(r.a[pid]===q.a)right[pid]=(right[pid]||0)+1;else{wrong++;t[pid]=(t[pid]||0)+1;}});
  asked[r.hot]=(asked[r.hot]||0)+Object.keys(r.a||{}).length;missed[r.hot]=(missed[r.hot]||0)+wrong;});
 return {sips:t,right:right,asked:asked,missed:missed};}
function drinkers(r){var q=qOf(r.hot,r.q);if(!q)return {wrong:[],all:false};var wrong=Object.keys(r.a||{}).filter(function(pid){return r.a[pid]!==q.a;});
 return {wrong:wrong,all:!wrong.length&&Object.keys(r.a||{}).length>0};}

// One card per screen, one message per card (asked by Jared): its title first, then what to do; nothing in the purple above.
function head(t,s){var b=$('p-main');var h=el('h2','p-title',t);b.insertBefore(h,b.firstChild);if(s){var p=el('p','p-sub',s);b.insertBefore(p,h.nextSibling);}}
function tally(){var b=$('p-tally');if(!data||data.state.phase==='lobby'){b.hidden=true;return;}var n=tallies().sips[me]||0;b.hidden=false;b.textContent='🍺 '+n+(n===1?' sip':' sips');}
function people_(box){var row=el('div','p-people');playing().forEach(function(p){var c=el('div','p-person');c.appendChild(face(p.pid));c.appendChild(el('span',null,p.pid===me?'You':nm(p.pid)));if(p.pid===data.host)c.appendChild(el('small',null,'host'));else if(!p.n&&!p.web)c.appendChild(el('em',null,'⏳ getting ready'));row.appendChild(c);});box.appendChild(row);}

function mine_(){return data.players.find(function(p){return p.pid===me;})||{};}
// For a player with no questions of their own: how to get their turn, at the foot of the same card.
function help(box){var n=mine_().n||0;if(hadQs===0&&n>0)toast('🔥 Your questions are in! You\'ll get a turn in the hot seat.');hadQs=n;
 if(n>0||data.state.phase==='end')return;var w=el('div','p-help');
 if(!mine_().web){w.appendChild(el('p',null,'⏳ Your questions are on their way: about a minute.'));box.appendChild(w);return;}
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

function draw(){var st=data.state,box=$('p-main');shownVer=st.ver;shownAway=awaySig();box.innerHTML='';$('p-links').innerHTML='';$('p-score').innerHTML='';tally();
 if(mine_().gone&&st.phase!=='end'){head('You left the party','The game goes on without you.');box.appendChild(btn('Rejoin 🍻',function(){act('back');}));lastPhase='';return;}
 if(st.phase!==lastPhase){if(st.phase==='question'&&st.hot===me)buzz([60,60,60]);if(st.phase==='card')buzz(40);window.scrollTo(0,0);}
 var fresh=st.phase!==lastPhase;lastPhase=st.phase;
 ({lobby:lobby,question:question,reveal:reveal,card:card,end:end}[st.phase]||lobby)(st,box,fresh);
 help(box);
 scoreboard(st);
 // Last, small: invite more friends (the host's lobby shows the invite itself), end or leave.
 var links=$('p-links');
 if(st.phase!=='end'&&!(isHost()&&st.phase==='lobby')){var iv=el('button','p-small',showInvite?'Hide the invite':'📷 Invite more friends');iv.onclick=function(){showInvite=!showInvite;draw();};links.appendChild(iv);}
 if(isHost()&&st.phase!=='lobby'&&st.phase!=='end'){var e=el('button','p-small','End the game');e.onclick=function(){ask('End the game?','It ends for everyone, and the final scores come up.','End the game','Keep playing',function(){act('end');});};links.appendChild(e);}
 else if(!isHost()&&st.phase!=='end'){var l=el('button','p-small','Leave the party');l.onclick=function(){ask('Leave the party?','The game goes on without you. You can rejoin any time from this page.','Leave','Stay',function(){act('leave');});};links.appendChild(l);}
 if(showInvite&&st.phase!=='end'&&!(isHost()&&st.phase==='lobby'))invite(box);}

// The scoreboard, under the card and folded (asked by Jared): everyone's right answers and sips, the hot seat, and
// who is still guessing, away or getting their questions. One line folded; a tap opens the table.
function scoreboard(st){var w=$('p-score');if(st.phase==='lobby'||st.phase==='end'||mine_().gone)return;var t=tallies();
 var all=data.players.filter(function(p){return !p.gone;}).sort(function(a,b){return (t.right[b.pid]-t.right[a.pid])||(t.sips[a.pid]-t.sips[b.pid]);});
 var top=all[0],lead=top&&t.right[top.pid]?(top.pid===me?'You lead':nm(top.pid)+' leads')+' with '+t.right[top.pid]+' right':'Scoreboard';
 var h=el('button','p-score-h');h.appendChild(el('span',null,'🏆 '+lead));h.appendChild(el('i',null,scoreOpen?'▴':'▾'));h.onclick=function(){scoreOpen=!scoreOpen;draw();};w.appendChild(h);
 if(!scoreOpen)return;var ol=el('ol','p-board');
 all.forEach(function(p){var li=el('li');var f=face(p.pid);li.appendChild(f);var n=el('span',null,(p.pid===me?'You':nm(p.pid))+(p.pid===st.hot?' 🔥':''));
  var s='';if(p.away)s='👋 away';else if(st.phase==='question'&&p.pid!==st.hot)s=st.answered.indexOf(p.pid)>=0?'✓ answered':'… guessing';else if(!p.n&&!p.web)s='⏳ getting ready';
  if(p.pid===data.host)s=s?s+' · host':'host';if(s)n.appendChild(el('small',null,s));li.appendChild(n);
  li.appendChild(el('em',null,'✓ '+t.right[p.pid]+'  🍺 '+t.sips[p.pid]));ol.appendChild(li);});
 w.appendChild(ol);}

function lobby(st,box){var n=playing().length,boss=isHost()||off(data.host);
 if(boss&&!isHost())head(nm(data.host)+'\'s party',nm(data.host)+' has closed the party page: anyone can start.');else if(isHost())head('Your party is open',n<2?'Waiting for friends to join…':n+' players in');else head(nm(data.host)+'\'s party','Waiting for '+nm(data.host)+' to start.');
 people_(box);
 if(isHost())invite(box);
 if(isHost()){var t=el('div','p-toggle'),d=el('div',null,'🌶️ Spicy cards');d.appendChild(el('small',null,'Flirtier truths and dares'));var s=el('button','p-switch'+(data.spicy?' on':''));s.setAttribute('aria-label','Spicy cards');s.setAttribute('aria-pressed',data.spicy?'true':'false');s.onclick=function(){data.spicy=!data.spicy;s.className='p-switch'+(data.spicy?' on':'');act('spicy',data.spicy?1:0);};t.appendChild(d);t.appendChild(s);box.appendChild(t);}
 else if(data.spicy)box.appendChild(el('p','p-note','🌶️ Spicy cards are on.'));
 if(boss){var go=btn(n<2?'Waiting for one more player':'Start the party 🎉',function(){act('start');});go.disabled=n<2;box.appendChild(go);}
 box.appendChild(el('p','p-note','One player per turn in the hot seat. Everyone else guesses. Wrong? Drink.'));}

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
function later(box,label){var v=shownVer;setTimeout(function(){if(shownVer!==v)return;var b=btn(label,function(){act('next');},'ghost');var ref=box.querySelector('.p-help')||box.querySelector('.p-links');box.insertBefore(b,ref);},10500);}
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

function reveal(st,box,fresh){var r=st.history[st.history.length-1],q=r&&qOf(r.hot,r.q);if(!q)return;var d=drinkers(r),mineA=r.a[me];
 if(me===r.hot)head(d.all?'😅 They know you well':d.wrong.length?'😈 You stumped them!':'🤷 Nobody answered');
 else if(mineA===undefined)head('⏭️ You didn\'t answer');
 else if(mineA===q.a){head('🎉 You got it!');if(fresh)burst(70);}
 else{head('🍺 Wrong! Drink.');if(fresh)buzz([120,60,120]);}
 box.appendChild(el('div','p-q',q.q));
 opts(box,q,function(i){return i===q.a?'right':(i===mineA?'wrong':'');});
 if(q.f)box.appendChild(el('p','p-fact',q.f));
 box.appendChild(el('p','p-drinks',d.wrong.length?'🍺 Drink: '+d.wrong.map(function(pid){return pid===me?'You':nm(pid);}).join(', '):'Nobody drinks this round.'));
 if(isHost()||r.hot===me||(off(r.hot)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(r.hot)+' to move on…'));later(box,'Move on ▶');}}

function card(st,box){var last=st.history[st.history.length-1],c=DECK[st.card&&st.card.i]||['rule','Social! Everyone drinks.'],who=st.card&&st.card.who===me?'You':nm(st.card&&st.card.who);
 var kinds={truth:'Truth',dare:'Dare',task:'Task',rule:'Rule'};
 var w=el('div','p-card');w.appendChild(el('span','p-kick','🃏 '+(kinds[c[0]]||'Card')+(st.card.i>=NORMAL?' · 🌶️':'')));w.appendChild(el('p',null,c[1].replace(/\{who\}/g,who)));box.appendChild(w);
 box.appendChild(el('p','p-note','Pass? Drink twice.'));
 if(isHost()||(st.card&&st.card.who===me)||(last&&last.hot===me)||(off(st.card&&st.card.who)&&(!last||off(last.hot))&&off(data.host)))box.appendChild(btn(st.card&&st.card.who===me?'Done ▶':'Next question ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(st.card&&st.card.who)+' to finish…'));later(box,'Next question ▶');}}

function end(st,box,fresh){head('That\'s the party! 🎉',st.history.length+(st.history.length===1?' question':' questions')+' played');if(fresh)burst(110);var t=tallies(),ps=inGame().map(function(p){return p.pid;});
 function top(m,min){var best=null;ps.forEach(function(pid){if(m(pid)>=min&&(best===null||m(pid)>m(best)))best=pid;});return best;}
 var awards=[['🍺','Biggest drinker',top(function(p){return t.sips[p];},1),function(p){return t.sips[p]+(t.sips[p]===1?' sip':' sips');}],
  ['🧠','Knows everyone best',top(function(p){return t.right[p];},1),function(p){return t.right[p]+' right';}],
  ['🕵️','Hardest to read',top(function(p){return t.asked[p]?t.missed[p]/t.asked[p]:-1;},0.01),function(p){return t.missed[p]+' of '+t.asked[p]+' guesses wrong';}]];
 awards.forEach(function(a){if(!a[2])return;var w=el('div','p-award');w.appendChild(el('i',null,a[0]));var d=el('div',null,a[1]+': '+(a[2]===me?'You':nm(a[2])));d.appendChild(el('small',null,a[3](a[2])));w.appendChild(d);box.appendChild(w);});
 var ol=el('ol','p-board');ps.slice().sort(function(a,b){return t.sips[b]-t.sips[a];}).forEach(function(pid){var li=el('li');li.appendChild(face(pid));li.firstChild.style.cssText='width:2rem;height:2rem;border-radius:50%';li.appendChild(el('span',null,pid===me?'You':nm(pid)));li.appendChild(el('em',null,'🍺 '+t.sips[pid]));ol.appendChild(li);});box.appendChild(ol);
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
