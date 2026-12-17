// The pop quiz's page ended on 17 Dec 2026 (asked by Jared; README "The pop quiz removed"). What stays here is what
// Psyche Party and Psyche Sync share from it: the page style (CSS) and the in-browser locking (CRYPTO), which matches
// bin/psyche.py's e2e_seal / e2e_open: keys are sha256("psyche|<purpose>|<code>"), and a box is { v: 'e2e1', n, c, t }:
// an HMAC-SHA256 stream for the text and an HMAC-SHA256 tag over it. An old quiz link shows that pop quizzes have ended.

const { page } = require('./theme');

const CSS = `
html{background:#5a2585}
html body{background:radial-gradient(120% 70% at 0% 0%,#a35fd6 0%,transparent 55%),radial-gradient(110% 70% at 100% 100%,#e0527f 0%,transparent 55%),linear-gradient(160deg,#4a1f73,#6e2f96 45%,#b23a74);min-height:100vh;color:var(--ink)}
html body main{padding-top:10px}
html body .brand{color:#fff}html body .brand svg{color:#fff!important}
html body .foot{color:rgba(255,255,255,.7)}html body .foot a{color:#fff}
.q-orbs{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:0}
.q-orbs i{position:absolute;border-radius:50%;filter:blur(2px);opacity:.35;background:radial-gradient(circle at 30% 30%,#fff,rgba(255,255,255,0) 70%);animation:q-drift 14s ease-in-out infinite}
.q-orbs i:nth-child(1){width:120px;height:120px;left:-30px;top:18%}.q-orbs i:nth-child(2){width:70px;height:70px;right:8%;top:8%;animation-delay:-4s}.q-orbs i:nth-child(3){width:160px;height:160px;right:-50px;bottom:12%;animation-delay:-8s}
@keyframes q-drift{0%,100%{transform:translate(0,0)}50%{transform:translate(18px,-26px)}}
main>section{position:relative;z-index:1}
.q-glass{background:var(--alt);border-radius:26px;padding:18px;box-shadow:0 18px 50px rgba(30,5,50,.35);margin:14px 0}
.q-top{text-align:center;color:#fff;padding:6px 6px 0}
.q-kick{display:inline-block;font-size:.72rem;letter-spacing:.2em;text-transform:uppercase;font-weight:800;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:.35rem .8rem}
.q-top h1{color:#fff;font-size:1.75rem;line-height:1.08;margin:2px 0 4px;letter-spacing:-.03em;text-shadow:0 4px 24px rgba(0,0,0,.18)}
.q-top p{margin:0;opacity:.92}
.q-mys{position:relative;width:30%;max-width:7.5rem;margin:12px auto 4px;aspect-ratio:3/4}
.q-mys:before,.q-mys:after{content:"";position:absolute;inset:0;border-radius:22px;background:rgba(255,255,255,.14);border:1.5px solid rgba(255,255,255,.25)}
.q-mys:before{transform:rotate(-9deg) translate(-14px,6px)}.q-mys:after{transform:rotate(7deg) translate(14px,4px)}
.q-mys-card{position:absolute;inset:0;z-index:1;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:10px 8px 10px;color:#fff;text-align:center;
 background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.28),transparent 45%),radial-gradient(rgba(255,255,255,.16) 1.2px,transparent 1.3px) 0 0/14px 14px,linear-gradient(150deg,#3b1260,#7b3fa0 55%,#d0457a);
 border:2px solid rgba(255,255,255,.55);box-shadow:0 22px 50px rgba(20,0,40,.45),inset 0 0 40px rgba(255,255,255,.12);animation:q-float 5s ease-in-out infinite}
.q-mys-card:after{content:"";position:absolute;top:0;left:-70%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);animation:q-shine 3.2s ease-in-out infinite}
.q-mys-top{display:flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;opacity:.9}
.q-mys-top svg{width:15px;height:15px;color:#fff!important}
.q-mys-q{font-size:2.6rem;line-height:1;font-weight:900;text-shadow:0 6px 24px rgba(0,0,0,.25);animation:q-twinkle 2.6s ease-in-out infinite}
.q-mys-t{font-weight:800;font-size:.8rem;line-height:1.15}.q-mys-s{font-size:.68rem;font-weight:700;background:rgba(255,255,255,.18);border-radius:999px;padding:.2rem .55rem;margin-top:4px}
.q-zoom{position:fixed;inset:0;z-index:60;background:rgba(14,4,24,.94);display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}
.q-zoom img{max-width:100%;max-height:100%;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.q-zoom button{position:absolute;top:12px;right:12px;width:44px;height:44px;padding:0;border-radius:50%;background:rgba(255,255,255,.18);font-size:1.3rem;line-height:1}
.q-hint{font-size:.82rem;color:var(--soft);margin:6px 0 0}
.q-reveal{text-align:center}
.q-reveal .q-kick{background:var(--accent-soft);border-color:transparent;color:var(--accent)}
.q-reveal h2{margin:10px 0 2px;font-size:1.5rem;letter-spacing:-.02em}
.q-reveal p{margin:0;color:var(--soft)}
.q-reveal img{display:block;cursor:zoom-in;width:78%;max-width:19rem;margin:16px auto 4px;border-radius:18px;box-shadow:0 18px 44px rgba(30,5,50,.35);animation:q-unblur 1.6s cubic-bezier(.2,.8,.2,1) both}
@keyframes q-unblur{0%{filter:blur(18px);transform:scale(.9) rotate(-4deg);opacity:.6}60%{filter:blur(4px)}100%{filter:blur(0);transform:none;opacity:1}}
.q-mys-card~i{display:none}
@keyframes q-float{0%,100%{transform:rotate(-4deg) translateY(0)}50%{transform:rotate(-2deg) translateY(-8px)}}
@keyframes q-twinkle{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.7);opacity:.6}}
.q-proof{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:8px 0 0}
.q-proof span{background:rgba(255,255,255,.95);color:#4a1f73;font-weight:700;font-size:.85rem;border-radius:999px;padding:.35rem .8rem;box-shadow:0 6px 16px rgba(30,5,50,.2)}
.q-lead{margin:0 0 10px;color:var(--soft);font-size:.92rem}
.q-label{display:block;font-weight:800;margin:0 0 8px}
.q-glass input[type=text]{font-size:1.05rem;padding:.85rem 1rem;border-radius:16px}
.q-switch{display:flex;align-items:center;gap:12px;margin:10px 0 2px;font-size:.93rem;cursor:pointer;-webkit-tap-highlight-color:transparent}
.q-switch input{position:absolute;opacity:0;width:1px;height:1px}
.q-switch b{flex:none;position:relative;width:46px;height:28px;border-radius:999px;background:var(--line);transition:background .2s}
.q-switch b:after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .2s}
.q-switch input:checked+b{background:var(--accent)}.q-switch input:checked+b:after{transform:translateX(18px)}
.q-switch input:focus-visible+b{outline:3px solid var(--accent-soft);outline-offset:2px}
.q-cta{position:relative;overflow:hidden;font-size:1.1rem!important;padding:.85rem!important;margin-top:12px;box-shadow:0 12px 28px rgba(160,40,110,.35)}
.q-cta:after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45),transparent);animation:q-shine 2.8s ease-in-out infinite}
@keyframes q-shine{0%,60%{left:-60%}100%{left:130%}}
.q-lock{color:var(--soft);font-size:.82rem;text-align:center;margin:12px 0 0}
.q-hud{display:flex;align-items:center;gap:10px;color:#fff;font-weight:800;margin:0 2px 10px}
.q-hud span{flex:none;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.28);border-radius:999px;padding:.25rem .65rem;font-size:.85rem;transition:transform .2s}
.q-hud span.pop{transform:scale(1.18)}
.q-steps{flex:1;display:flex;gap:4px;margin:0}.q-steps i{flex:1;height:6px;border-radius:9px;background:rgba(255,255,255,.25);transition:background .3s}
.q-steps i.y{background:#7ef0b0}.q-steps i.n{background:#ff9fbf}.q-steps i.now{background:#fff}
.q-step{font-size:.75rem;color:var(--soft);font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin:0 0 8px}
.q-chip{display:inline-block;margin-left:6px;padding:.15rem .55rem;border-radius:999px;background:var(--accent-soft);color:var(--accent);letter-spacing:.04em}
.q-chip.hard{background:#fde4ee;color:#b0245d}.q-chip.finale{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}
.q-q{font-size:1.25rem;font-weight:800;line-height:1.25;margin:0 0 12px;letter-spacing:-.01em}
.q-opts{display:flex;flex-direction:column;gap:8px}
.q-opts button{display:flex;align-items:center;gap:12px;background:var(--alt);color:var(--ink);border:2px solid var(--line);border-radius:18px;text-align:left;padding:.7rem .85rem;font-weight:650;font-size:.97rem;line-height:1.28;transition:transform .12s,border-color .2s,background .2s;animation:q-in .35s both}
.q-opts button:nth-child(2){animation-delay:.05s}.q-opts button:nth-child(3){animation-delay:.1s}.q-opts button:nth-child(4){animation-delay:.15s}
.q-opts button:active{transform:scale(.97)}
.q-opts button img.q-av{flex:none;width:46px;height:46px;border-radius:50%;margin:-6px 0}
.q-opts button i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:var(--accent-soft);color:var(--accent);font-style:normal;font-weight:800;font-size:.85rem}
.q-opts button[disabled]{cursor:default;opacity:.45}
.q-opts button.right{opacity:1;border-color:#1f9d5c;background:#e3f7ec;color:#0f4d2c;animation:q-pop .45s}.q-opts button.right i{background:#1f9d5c;color:#fff}
.q-opts button.wrong{opacity:1;border-color:#d23c74;background:#fde8f0;color:#7a1238;animation:q-shake .45s}.q-opts button.wrong i{background:#d23c74;color:#fff}
@keyframes q-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes q-pop{0%{transform:scale(1)}40%{transform:scale(1.05)}100%{transform:scale(1)}}
@keyframes q-shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}
.q-said:empty{display:none}.q-said{margin:10px 0 0;font-weight:800;font-size:1.08rem;text-align:center}
.q-said.ok{color:#1f9d5c}.q-said.no{color:#d23c74}
.q-wait{text-align:center;color:#fff;padding:90px 0 40px}.q-wait p{margin:18px 0 0;font-weight:700;opacity:.9}
.q-spin{display:flex;gap:10px;justify-content:center}.q-spin i{width:14px;height:14px;border-radius:50%;background:#fff;animation:q-dot 1s ease-in-out infinite}
.q-spin i:nth-child(2){animation-delay:.15s}.q-spin i:nth-child(3){animation-delay:.3s}
@keyframes q-dot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-10px);opacity:1}}
.q-resume{text-align:center}.q-resume .q-cta{margin-top:0}
#q-card-ask{padding:16px;margin-top:0}
#q-intro .q-glass{padding:14px 16px;margin:10px 0 0}#q-intro .q-lock{margin-top:6px;font-size:.75rem}#q-intro .q-lead{margin-bottom:8px}
#q-intro .q-glass input[type=text]{padding:.65rem .9rem;font-size:1rem}#q-intro .q-switch{margin:8px 0 0}#q-intro .q-cta{margin-top:10px}
.q-hide{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
#q-intro .q-mys{width:auto;height:clamp(84px,19dvh,150px);margin:8px auto 2px}       /* the card follows the screen's height, so the page fits one screen */
#q-intro .q-top p{font-size:.92rem}
#q-intro .q-mys-top{font-size:.58rem;letter-spacing:.1em;white-space:nowrap}#q-intro.fit2 .q-mys-top span{display:none}
#q-intro.fit0 .q-mys-t{display:none}#q-intro.fit1 #q-char{display:none}#q-intro.fit2 .q-mys{height:72px}#q-intro.fit2 .q-mys-q{font-size:1.8rem}#q-intro.fit3 .q-top h1{font-size:1.4rem}#q-intro.fit3 .q-proof{margin-top:4px}
.q-mys-s{white-space:nowrap}
@media (max-height:680px){.q-mys-t{display:none}.q-top h1{font-size:1.5rem}#q-intro .q-lead{margin-bottom:6px}#q-intro .q-cta{margin-top:10px}}       /* small phones: the whole front page on one screen */
.q-next{position:sticky;bottom:12px;z-index:2;margin-top:10px;box-shadow:0 10px 26px rgba(30,5,50,.35);animation:q-in .3s both}       /* in view on a phone, however long the card */
.q-fact{margin:8px 0 0;padding:10px 12px;border-radius:14px;background:#e3f7ec;color:#0f4d2c;font-size:.93rem;font-weight:600;text-align:center;animation:q-in .35s both}
@media (prefers-color-scheme:dark){.q-fact{background:#10331f;color:#c4f5d8}}
.q-slide{animation:q-slide .35s both}@keyframes q-slide{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
.q-res{text-align:center}
.q-ring{position:relative;width:170px;height:170px;margin:4px auto 10px}
.q-ring svg{width:100%;height:100%;transform:rotate(-90deg)}.q-ring circle{fill:none;stroke-width:14}.q-ring .bg{stroke:var(--accent-soft)}
.q-ring .fg{stroke:url(#q-grad);stroke-linecap:round;transition:stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)}
.q-ring div{position:absolute;inset:0;display:grid;place-content:center}
.q-score{font-size:2.9rem;font-weight:900;line-height:1;color:var(--ink);letter-spacing:-.03em}
.q-ring small{display:block;color:var(--soft);font-weight:700;margin-top:4px}
.q-tierrow{margin:4px 0 6px}.q-tier-e{font-size:1.45rem;margin-right:6px}
.q-tier{font-size:1.45rem;font-weight:900;letter-spacing:-.02em;background:linear-gradient(135deg,var(--accent),var(--accent-2));-webkit-background-clip:text;background-clip:text;color:transparent}
.q-badge{display:inline-block;position:relative;overflow:hidden;background:linear-gradient(135deg,#f7b733,#fc4a8a);color:#fff;border-radius:999px;padding:.4rem 1rem;font-weight:800;font-size:.95rem;margin:10px 0 0;box-shadow:0 8px 20px rgba(252,74,138,.35)}
.q-badge:after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent);animation:q-shine 2.4s ease-in-out infinite}
.q-fold{margin:16px 0 0;text-align:left}.q-fold summary{list-style:none;display:flex;justify-content:space-between;align-items:center;cursor:pointer;padding:11px 14px;border-radius:14px;background:var(--accent-soft);color:var(--accent);font-weight:800;-webkit-tap-highlight-color:transparent}
.q-fold summary::-webkit-details-marker{display:none}.q-fold summary b{transition:transform .2s}.q-fold[open] summary b{transform:rotate(180deg)}
.q-review{list-style:none;padding:0;margin:10px 0 0;text-align:left;display:flex;flex-direction:column;gap:6px}
.q-review li{display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border-radius:14px;font-size:.92rem;line-height:1.3;font-weight:600;animation:q-in .3s both}
.q-review li b{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:8px;font-size:.8rem;color:#fff}
.q-review li.y{background:#e3f7ec;color:#0f4d2c}.q-review li.y b{background:#1f9d5c}.q-review li.n{background:#fde8f0;color:#7a1238}.q-review li.n b{background:#d23c74}
@media (prefers-color-scheme:dark){.q-review li.y{background:#10331f;color:#c4f5d8}.q-review li.n{background:#3c1426;color:#ffd3e3}}
.q-marks{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:14px 0 0}
.q-marks span{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:11px;font-weight:900;font-size:.85rem;animation:q-in .3s both}
.q-marks .y{background:#e3f7ec;color:#1f9d5c}.q-marks .n{background:#fde8f0;color:#d23c74}
.q-mystery{display:flex;align-items:center;gap:12px;text-align:left;background:linear-gradient(135deg,var(--accent-soft),transparent);border:1.5px dashed var(--accent);border-radius:18px;padding:12px 14px;margin:0 0 12px}
.q-mystery b{font-size:1.6rem}.q-mystery p{margin:0;font-size:.95rem}
.q-board{list-style:none;padding:0;margin:0}.q-board li{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;margin:4px 0;font-weight:650}
.q-board li em{font-style:normal;width:1.8rem;text-align:center;font-size:1.1rem}.q-board li span{flex:1}.q-board li strong{font-weight:900}
.q-board li.me{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}
.q-title{display:flex;align-items:center;gap:8px;font-weight:900;font-size:1.05rem;margin:0 0 4px}
.q-line{font:600 .9rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--accent-soft);border-radius:14px;padding:12px;word-break:break-all;margin:12px 0 0}
.q-turn{text-align:center}.q-turn-h{margin:0;font-size:1.5rem;font-weight:900;letter-spacing:-.02em}.q-turn-s{margin:4px 0 12px;color:var(--soft)}
.q-nomuse{margin:10px 0 0;text-align:center;font-size:.85rem;color:var(--muted)}.q-nomuse a{color:var(--accent);font-weight:700}
.q-turn-steps{list-style:none;padding:0;margin:0;display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.q-turn-steps li{display:flex;align-items:center;gap:6px;font-size:.85rem;font-weight:700;background:var(--accent-soft);color:var(--accent);border-radius:999px;padding:.3rem .7rem .3rem .3rem}
.q-turn-steps b{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--accent);color:#fff;font-size:.72rem}
.q-turn-x{margin:12px 0 0;font-weight:700;color:var(--accent);font-size:.95rem}
.q-gap{height:10px}
.q-fx{position:fixed;inset:0;pointer-events:none;z-index:50}
[hidden]{display:none!important}
@media (prefers-color-scheme:dark){.q-opts button.right{background:#10331f;color:#c4f5d8}.q-opts button.wrong{background:#3c1426;color:#ffd3e3}.q-marks .y{background:#10331f}.q-marks .n{background:#3c1426}.q-chip.hard{background:#3c1426;color:#ffb3cd}.q-proof span{background:rgba(31,25,38,.92);color:#f1ebf5}}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
`;

// The page's locking, apart so the selftest can run it against bin/psyche.py's (README "The quiz").
const CRYPTO = String.raw`
var te=new TextEncoder(),td=new TextDecoder();
function b64e(u){var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function b64d(t){t=String(t).replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';var s=atob(t),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
function cat(){var n=0,i,a=arguments;for(i=0;i<a.length;i++)n+=a[i].length;var o=new Uint8Array(n),k=0;for(i=0;i<a.length;i++){o.set(a[i],k);k+=a[i].length;}return o;}
function sha(text){return crypto.subtle.digest('SHA-256',te.encode(text)).then(function(b){return new Uint8Array(b);});}
function hmac(key,data){return crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']).then(function(k){return crypto.subtle.sign('HMAC',k,data);}).then(function(b){return new Uint8Array(b);});}
function keyFor(purpose,code){return sha('psyche|'+purpose+'|'+code);}
function stream(enc,nonce,size){var parts=[],n=Math.ceil(size/32),p=Promise.resolve();
 for(var i=0;i<n;i++)(function(i){var c=new Uint8Array(8);var v=i;for(var j=7;j>=0;j--){c[j]=v&255;v=Math.floor(v/256);}p=p.then(function(){return hmac(enc,cat(nonce,c)).then(function(b){parts.push(b);});});})(i);
 return p.then(function(){return cat.apply(null,parts).slice(0,size);});}
function open(box,key){if(!box||box.v!=='e2e1')return Promise.resolve(null);var nonce=b64d(box.n),ct=b64d(box.c),tag=b64d(box.t),encK,macK;
 return hmac(key,te.encode('psyche-e2e-mac')).then(function(m){macK=m;return hmac(macK,cat(te.encode('e2e1'),nonce,ct));}).then(function(want){
  if(want.length!==tag.length)return null;var d=0;for(var i=0;i<want.length;i++)d|=want[i]^tag[i];if(d)return null;
  return hmac(key,te.encode('psyche-e2e-enc')).then(function(e){encK=e;return stream(encK,nonce,ct.length);}).then(function(s){var out=new Uint8Array(ct.length);for(var i=0;i<ct.length;i++)out[i]=ct[i]^s[i];return JSON.parse(td.decode(out));});
 }).catch(function(){return null;});}
function seal(value,key){var data=te.encode(JSON.stringify(value)),nonce=crypto.getRandomValues(new Uint8Array(16)),encK,macK,ct;
 return hmac(key,te.encode('psyche-e2e-enc')).then(function(e){encK=e;return stream(encK,nonce,data.length);}).then(function(s){ct=new Uint8Array(data.length);for(var i=0;i<data.length;i++)ct[i]=data[i]^s[i];
  return hmac(key,te.encode('psyche-e2e-mac'));}).then(function(m){macK=m;return hmac(macK,cat(te.encode('e2e1'),nonce,ct));}).then(function(t){return {v:'e2e1',n:b64e(nonce),c:b64e(ct),t:b64e(t)};});}
function hex(u){return Array.prototype.map.call(u,function(x){return ('0'+x.toString(16)).slice(-2);}).join('');}
`;

let cached = null;
function page_() {
  if (cached) return cached;
  cached = page('Pop quizzes have ended', `<section class="q-card" style="text-align:center;padding:28px 20px">
<h1 style="margin:0 0 10px">Pop quizzes have ended</h1>
<p>This quiz is closed, and its answers have been deleted. To see how well your friends know you, play Psyche Party together.</p>
<p><a href="https://psycheai.io/party" style="display:inline-block;padding:12px 22px;border-radius:999px;background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff;font-weight:800;text-decoration:none">Psyche Party</a></p></section>`, { head: `<style>${CSS}</style>` });
  return cached;
}

module.exports = { page: page_, CSS, CRYPTO };
