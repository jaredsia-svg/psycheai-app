'use strict';
// The Psyche Party page (README "Psyche Party"): app.psycheai.io/party#<code>.<pid>.<token>, opened on each player's
// phone. The code after the # (which browsers never send) opens every player's locked box here, in the browser: their
// first name, character and quiz questions. The server keeps only the boxes and the turns (lib/party.js).
//
// One screen at a time, driven by the room's state, polled every 1.5 seconds: the lobby; a question about the hot
// seat, who may change it; the reveal, with who scores; a wild card now and then; the end, with the awards. Points are
// counted here from the room's history, never stored (release 293: points, not drinks). With no # at all, the page
// starts a party or takes a room code (release 293, README "Psyche Party": "Start one on the website").

const { page } = require('./theme');
const LOGO = require('./partylogo');
const quizpage = require('./quizpage');
const deck = require('./partydeck');
const qr = require('./qr');
const characters = require('./characters');

const CSS_ = quizpage.CSS + `
/* 9 Dec 2026 (asked by Jared): Psyche Party is orange, like its reel and its card on psycheai.io, for mixed groups. */
html body{--accent:#ea580c;--accent-2:#f59e0b;--accent-soft:#ffedd5;--sc1:#7c2d12;--sc2:#c2410c;--sc3:#f59e0b;--sc-soft:#fff7ed}
@media (prefers-color-scheme:dark){html body{--accent:#fb923c;--accent-2:#fbbf24;--accent-soft:#3a2416}}
html{background:#9a3412}
html body{background:radial-gradient(120% 70% at 0% 0%,#fb923c 0%,transparent 55%),radial-gradient(110% 70% at 100% 100%,rgba(244,63,94,.6) 0%,transparent 55%),linear-gradient(160deg,#7c2d12,#c2410c 45%,#ea580c)}
.q-proof span{color:#9a3412}
.p-top{text-align:center;color:#fff;padding:4px 6px 0}
.p-brand{margin:2px 0 16px}html body .p-brand svg{height:36px;width:auto;display:block}@media(max-width:375px){html body .p-brand svg{height:30px}}      /* clear of the points pill */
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
.p-btn{display:block;width:100%;border:0;border-radius:18px;padding:.95rem 1rem;font-weight:800;font-size:1.05rem;background:linear-gradient(135deg,#f59e0b,#f97316);color:#fff;box-shadow:0 10px 26px rgba(154,52,18,.35);margin-top:10px}
.p-btn:active{transform:scale(.98)}.p-btn[disabled]{opacity:.45;box-shadow:none}
.p-btn.ghost{background:transparent;color:var(--ink);border:2px solid var(--line);box-shadow:none;font-size:.95rem;padding:.7rem 1rem}
.p-row{display:flex;gap:8px}.p-row .p-btn{flex:1}
.p-note{text-align:center;font-size:.9rem;opacity:.75;margin:10px 0 0}
.p-share{margin-top:18px}
.p-big{text-align:center;font-size:2.6rem;margin:4px 0}
.p-verdict{text-align:center;font-size:1.35rem;font-weight:900;margin:0 0 6px}
.p-ans{border:2px solid #1f9d5c;background:#e3f7ec;color:#0f4d2c;border-radius:16px;padding:.7rem .85rem;font-weight:700;margin:8px 0}
.p-fact{font-size:.92rem;opacity:.85;margin:6px 0}
.p-scor{background:var(--accent-soft);border-radius:16px;padding:.75rem .9rem;margin:10px 0;font-weight:700}
.p-scor span{display:inline-block;background:var(--alt);border-radius:999px;padding:.2rem .6rem;margin:3px 3px 0 0;font-size:.9rem}
.p-card{border-radius:24px;padding:22px 18px;color:#fff;text-align:center;background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.25),transparent 45%),linear-gradient(150deg,#1e1b4b,#312e81 55%,#4338ca);box-shadow:0 18px 50px rgba(60,30,5,.4);animation:p-flip .6s both}
.p-card .p-kick{margin-bottom:10px}.p-card p{font-size:1.3rem;font-weight:800;line-height:1.35;margin:0}
@keyframes p-flip{from{transform:rotateY(90deg) scale(.9);opacity:0}to{transform:none;opacity:1}}
.p-modes{margin:12px 0 4px}.p-modes-t{font-weight:600;margin-bottom:8px}.p-mode-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.p-mode{width:auto!important;margin:0!important;padding:10px 8px!important;border-radius:12px;border:1.5px solid var(--line,#e7e5e4);background:#fff;color:inherit;font-weight:600;font-size:.95em}.p-mode.on{border-color:#7c3aed;background:#7c3aed;color:#fff}      /* 15 Dec 2026 (asked by Jared): the host's options in purple */.p-coderow{display:flex;gap:10px;align-items:stretch}.p-coderow .p-code{flex:1 1 auto;min-width:0;margin:0!important}.p-coderow button{flex:0 0 34%;width:auto!important;margin:0!important}.p-row-21 button:first-child{flex:2 1 0!important}.p-row-21 button:last-child{flex:1 1 0!important}.p-val{display:block;font-size:.78rem;font-weight:600;color:var(--muted,#78716c)}.p-rhy{background:var(--card,#fff);border-radius:20px;padding:16px;margin:14px 0;border:1px solid var(--line,#e7e5e4)}.p-rhy h3{margin:6px 0 2px}.p-rhy-row{display:flex;align-items:center;gap:8px;margin:8px 0}.p-rhy-row b{width:76px;flex:none;font-size:.8rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.p-rhy-row>:first-child{width:28px!important;height:28px!important;min-width:28px;flex:none;border-radius:50%!important;font-size:.8rem!important;display:flex;align-items:center;justify-content:center;overflow:hidden}.p-rhy-strip{flex:1;display:grid;grid-template-columns:repeat(24,1fr);gap:1.5px}.p-rhy-strip i{height:20px;border-radius:3px;background:#f5f5f4}.p-rhy-ax{display:grid;grid-template-columns:repeat(4,1fr);margin-left:94px;font-size:.62rem;color:#a8a29e}
.p-rank-in{margin-top:14px;padding-top:12px;border-top:1px solid var(--line,#e7e5e4)}
.p-rank-t{display:block;font-size:.9rem;margin-bottom:4px}
.p-rank-row{display:flex;align-items:center;gap:8px;margin:7px 0}
.p-rank-row>.p-rank-n{width:14px;font-size:.78rem;color:#a8a29e;text-align:right}
.p-rank-row>:nth-child(2){width:26px!important;height:26px!important;min-width:26px;flex:none;border-radius:50%!important;font-size:.75rem!important;display:flex;align-items:center;justify-content:center;overflow:hidden}
.p-rank-row b{width:76px;flex:none;font-size:.8rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.p-rank-bar{flex:1;height:14px;background:#f5f5f4;border-radius:7px;overflow:hidden}
.p-rank-bar i{display:block;height:100%;border-radius:7px}
.p-rank-row em{font-style:normal;font-weight:700;font-size:.82rem;min-width:30px;text-align:right}
.p-mot-lg{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 2px}
.p-mot-chip{display:inline-flex!important;align-items:center;gap:5px;width:auto!important;margin:0!important;padding:5px 11px!important;border-radius:999px!important;border:1.5px solid #e7e5e4!important;background:#fff!important;color:#44403c!important;font-size:.78rem!important;font-weight:600;box-shadow:none!important}
.p-mot-chip.on{border-color:#c2410c!important;background:#fff7ed!important;color:#c2410c!important}
.p-mot-chip i{width:9px;height:9px;border-radius:50%;display:inline-block}
.p-radar svg{display:block;max-width:400px;margin:0 auto}

.p-again{margin-top:10px}
.p-psy{margin:18px 0 0;padding:16px;border-radius:18px;background:var(--accent-soft,#fff7ed);text-align:center}
.p-psy b{display:block;font-size:1.05rem;color:var(--accent,#ea580c)}
.p-psy p{margin:6px 0 12px;font-size:.9rem;color:var(--muted,#57534e)}.p-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px;border:2px solid var(--line);border-radius:16px;padding:.7rem .85rem;margin-top:10px;font-weight:700}
.p-toggle small{display:block;font-weight:600;opacity:.7}
.p-switch{flex:none;width:52px;height:30px;border-radius:999px;background:var(--line);border:0;position:relative;transition:background .2s}
.p-switch:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .2s}
.p-switch.on{background:#7c3aed}.p-switch.on:after{left:25px}
.q-opts button.dim{opacity:.35!important;filter:grayscale(1)}.p-drum{text-align:center;margin:4px 0 10px}.p-drum-i{display:inline-block;font-size:2.6rem;line-height:1.2;animation:p-drum .42s ease-in-out infinite alternate}.p-drum-bar{display:block;height:4px;margin:6px auto 0;width:60%;border-radius:2px;background:var(--accent,#7c3aed);transform-origin:left;animation:p-drum-run 1.5s linear forwards}@keyframes p-drum{from{transform:scale(.9) rotate(-8deg)}to{transform:scale(1.15) rotate(8deg)}}@keyframes p-drum-run{from{transform:scaleX(1)}to{transform:scaleX(0)}}.q-opts.p-drumming button>i,.q-opts.p-drumming button>span:not(.p-ofaces){opacity:.4}@media (prefers-reduced-motion:reduce){.p-drum-i{animation:none}}.p-loading{display:block;font-style:normal;font-size:.7rem;font-weight:700;color:var(--accent);margin-top:2px}.p-loading:after{content:'';display:block;height:3px;border-radius:3px;margin:3px auto 0;width:44px;background:linear-gradient(90deg,transparent,var(--accent),transparent);background-size:200% 100%;animation:pload 1.2s linear infinite}@keyframes pload{from{background-position:200% 0}to{background-position:-200% 0}}
.p-fr-m{border:1.5px solid var(--accent);color:var(--accent);background:none;border-radius:99px;padding:3px 12px;font-weight:700;font-size:.8rem;cursor:pointer}
.p-board .p-fr{display:flex;align-items:center;gap:6px;font-size:.75rem;color:var(--accent);font-weight:700}.p-board small .p-fr{display:inline;color:#c2410c;opacity:1}.p-board .p-fr-x{display:inline;width:auto;margin:0;border:0;background:none;color:inherit;opacity:.6;font-size:.8rem;padding:0 2px;cursor:pointer}.p-board{list-style:none;padding:0;margin:8px 0 0}
.p-board li{display:flex;align-items:center;gap:10px;padding:.45rem 0;border-bottom:1px solid var(--line);font-weight:700}
.p-board li:last-child{border:0}.p-board em{margin-left:auto;font-style:normal}
.p-award{display:flex;gap:10px;align-items:center;margin:8px 0;font-weight:700}.p-award i{font-style:normal;font-size:1.6rem}
.p-award small{display:block;font-weight:600;opacity:.7}
/* 15 Dec 2026 (asked by Jared): the points pill sits on the logo's line, at the right edge of the game's column; on a
   phone it stays fixed there while the page scrolls. */
@media(min-width:600px){.p-tally{position:absolute!important;top:-48px!important;right:0!important}}
.p-tally{position:fixed;top:16px;right:16px;z-index:3;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:.3rem .7rem;font-weight:800;font-size:.85rem}
.p-line{background:var(--accent-soft);border-radius:14px;padding:.7rem .8rem;font-weight:650;word-break:break-word;margin:8px 0}
.p-line-cp{position:relative;padding-right:2.6rem!important}
.p-cp{position:absolute;top:6px;right:6px;display:grid!important;place-items:center;width:32px!important;height:32px;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:10px;background:rgba(255,255,255,.75)!important;color:var(--accent)!important;box-shadow:none!important;transform:none!important;cursor:pointer}
.p-cp svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.p-load-sub{margin:-4px 0 4px;font-weight:650}
.p-load-note{text-align:left!important;margin:0 0 6px}
.p-me{color:#c2410c!important}
.p-msteps{padding-left:1.15em;margin:6px 0 10px}
.p-invite{border:2px dashed var(--line);border-radius:18px;padding:.8rem .85rem;margin-top:12px}.p-invite small{display:block;opacity:.75;margin-top:2px}.p-invite .p-btn{margin-top:4px}
.p-help-go{border:2px solid color-mix(in srgb,var(--accent) 45%,transparent);background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 10%,var(--alt)),var(--alt))}.p-help-go .p-row-21 button{white-space:normal!important;line-height:1.15!important;padding-left:8px!important;padding-right:8px!important;font-size:.9em!important;min-width:0!important}@keyframes p-glow{50%{box-shadow:0 14px 44px rgba(249,115,22,.6)}}@media (prefers-reduced-motion:reduce){.p-help-go{animation:none}}.p-help-go b{font-size:1.05rem}.p-help-go p{margin:2px 0 10px}.p-help-go .p-row{margin-top:4px}
.p-score-h>span{text-align:left}
.p-mine{display:block;font-weight:500;font-size:.8rem;opacity:.85;margin-top:2px}
.p-src{display:block;font-size:.78rem;opacity:.75;white-space:nowrap}
.p-story{margin:12px 0 0;padding:12px 14px;border-radius:16px;background:var(--accent-soft);border:1.5px dashed var(--accent);text-align:center;animation:q-pop .5s both}
.p-story b{display:block;font-size:1.05rem}
.p-story p{margin:4px 0 0}
.p-flipin{animation:p-flip .7s both}
.p-finale{background:#1e1b4b;color:#fff;font-weight:800;text-align:center;border-radius:16px;padding:10px 12px;margin:0 0 12px;box-shadow:0 10px 26px rgba(60,30,5,.3);animation:q-pop .5s both}
.p-ww-k{font-size:.74rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin-bottom:8px}
.p-ww-c{border-radius:20px;padding:14px;text-align:center;color:#fff;background:linear-gradient(150deg,#1e1b4b,#312e81 55%,#4338ca)}
.p-ww-c img,.p-ww-c>b:first-child{width:8.5rem;height:8.5rem;border-radius:50%;border:4px solid #fff;display:grid;place-items:center;margin:0 auto 6px;font-size:3rem;object-fit:cover}
.p-ww-c>b:last-child{font-size:1.3rem}
.p-ww-q{text-align:center;margin:12px 0 8px}
.p-ww-g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px}
.p-ww-f{background:none;border:0;padding:0;font:inherit;font-weight:700;font-size:.8rem;color:var(--ink);display:flex;flex-direction:column;align-items:center;gap:4px}
.p-ww-f b,.p-ww-f img{width:3.4rem;height:3.4rem;border-radius:50%;display:grid;place-items:center;font-size:1.1rem;font-weight:900}
.p-ww-f.used{opacity:.3}
.p-ww-sum{display:flex;flex-direction:column;gap:8px;margin:10px 0}
.p-me-char{display:flex;align-items:center;gap:14px;text-align:left;margin:6px 0 14px;padding:14px;border-radius:20px;background:linear-gradient(135deg,#312e81,#4c1d95);color:#fff;box-shadow:0 10px 26px rgba(49,46,129,.35)}
.p-me-char img{width:5.2rem;height:5.2rem;border-radius:50%;object-fit:cover;border:3px solid #fff;flex:none}
.p-me-char small{display:block;font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;opacity:.8}
.p-me-char b{display:block;font-size:1.25rem;margin:2px 0 4px}.p-me-char em{display:block;font-size:.92rem;line-height:1.35}
.p-me-char .p-me-note{text-transform:none;letter-spacing:0;font-weight:600;margin-top:6px;opacity:.7}
/* 18 Dec 2026 (asked by Jared: the finale's reveal looked misaligned, no orange inside the purple): the card's own type, left-aligned, in white and lilac, with the verdict as a pill inside it. */
.p-me-char>div{flex:1;min-width:0}.p-me-char .p-me-name{font-size:1.45rem;line-height:1.15;margin:2px 0 6px}
.p-me-char .p-me-line{display:block;font-size:1rem;line-height:1.3;font-weight:700;color:#e9d5ff;margin:0}
.p-me-char em{margin-top:6px;opacity:.9}
.p-me-v{display:inline-block;margin-top:10px;padding:4px 10px;border-radius:999px;font-size:.82rem;font-weight:800;line-height:1.3}
.p-me-v.ok{background:rgba(134,239,172,.18);color:#bbf7d0}.p-me-v.no{background:rgba(252,165,165,.16);color:#fecaca}
.p-about{margin-top:16px;text-align:left}
/* TV mode (10 Dec 2026): big, wide, nothing to tap. */
.p-tvopen{flex:none;border-radius:999px;padding:.45rem 1rem;font-weight:800;text-decoration:none;background:#7c3aed;color:#fff}
body.p-tv main{max-width:min(1400px,94vw)!important}
body.p-tv{font-size:clamp(18px,1.6vw,30px)}
body.p-tv #p-main button,body.p-tv #p-score button{pointer-events:none}
body.p-tv .p-row,body.p-tv .p-links,body.p-tv .p-share,body.p-tv .p-unlock,body.p-tv #p-links{display:none!important}
body.p-tv .p-q{font-size:2.1em;line-height:1.2}
body.p-tv .q-opts{display:grid;grid-template-columns:1fr 1fr;gap:14px}
body.p-tv .q-opts button{font-size:1.2em;padding:18px 20px}
body.p-tv .p-card p{font-size:1.8em}
body.p-tv h2{font-size:2em}
.p-tvjoin{display:flex;gap:28px;align-items:center;justify-content:center;flex-wrap:wrap;margin:10px 0 18px}
.p-tvjoin .p-qr{width:min(34vh,280px)}
.p-tvjoin small{display:block;opacity:.7}
.p-tvjoin b{display:block;font-size:1.5em;margin-bottom:8px}
.p-tvjoin .p-tvcode{font-size:2.6em;letter-spacing:.12em}
.p-tvheroes{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:16px;margin:14px 0}
.p-tvhero{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.p-tvhero img,.p-tvhero .q-av{width:140px;height:140px;border-radius:20px;object-fit:cover}.p-about h3{text-align:center;margin:0 0 12px}.p-reel-f{position:relative;width:min(100%,300px,calc(68vh * 9 / 16));aspect-ratio:9/16;margin:0 auto 16px;border-radius:18px;overflow:hidden;background:#7c2d12;box-shadow:0 10px 28px rgba(60,30,5,.25)}.p-reel{display:block;width:100%;height:100%;object-fit:contain;background:#000;cursor:pointer}.p-reel-f:fullscreen{width:100%;height:100%;border-radius:0}.p-reel-f:-webkit-full-screen{width:100%;height:100%;border-radius:0}.p-reel-snd{position:absolute;left:0;right:0;bottom:52px;width:fit-content!important;min-width:0!important;max-width:90%;margin:0 auto!important;min-height:0;box-shadow:none;border:0;border-radius:999px;padding:7px 13px;font:inherit;font-weight:700;font-size:13px;color:#fff;background:rgba(20,10,5,.66);transform:none;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);cursor:pointer;white-space:nowrap}
.p-reel-snd[hidden]{display:none}
.p-reel-bar{position:absolute;left:0;right:0;bottom:0;padding:18px 6px 5px;background:linear-gradient(transparent,rgba(20,8,4,.66))}
.p-reel-row{display:flex;align-items:center;gap:2px}
.p-hv{display:grid!important;place-items:center;flex:none;width:31px!important;height:31px;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:999px;background:transparent!important;color:#fff!important;box-shadow:none!important;transform:none!important;cursor:pointer}
.p-hv:hover{background:rgba(255,255,255,.16)!important}
.p-hv svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.p-reel-time{flex:none;color:#fff;font-weight:600;font-size:11px;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.p-reel-seek{display:block;flex:1 1 auto;min-width:40px;height:18px;margin:0 5px;padding:0;accent-color:#fff;cursor:pointer;background:transparent;border:0;box-shadow:none}
.p-reel-f.is-big{position:fixed;inset:0;z-index:1000;width:100%;height:100%;margin:0;aspect-ratio:auto;border-radius:0;box-shadow:none;background:#000}
.p-reel-f.is-big .p-reel-bar,.p-reel-f:fullscreen .p-reel-bar{padding:32px 16px max(12px,env(safe-area-inset-bottom))}
.p-reel-f:-webkit-full-screen .p-reel-bar{padding:32px 16px 12px}
html.p-reel-open,html.p-reel-open body{overflow:hidden}
.p-reel-tabs{display:flex;gap:8px;justify-content:center;margin:0 0 10px}.p-reel-tabs button{width:auto!important;margin:0!important;padding:8px 14px!important;border-radius:999px;font-weight:800;font-size:.9rem;background:transparent!important;color:inherit!important;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--accent) 40%,transparent)!important}.p-reel-tabs button.on{background:var(--accent)!important;color:#fff!important;box-shadow:none!important}.p-guide{margin-top:14px;padding:0 18px}.p-guide summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;font-weight:700;font-size:.9rem}.p-guide summary::-webkit-details-marker{display:none}.p-guide summary i{font-style:normal;transition:transform .2s}.p-guide[open] summary i{transform:rotate(180deg)}.p-guide[open]{padding-bottom:12px}.p-guide h4{margin:12px 0 4px;font-size:.88rem;font-weight:700}.p-guide ol,.p-guide ul{margin:0;padding:0 0 0 20px}.p-guide li{margin:5px 0;line-height:1.4;font-size:.82rem}.p-guide li b{font-weight:700}.p-how{list-style:none;margin:14px 0 0;padding:0 4px}
.p-how li{display:flex;gap:12px;align-items:flex-start;margin:12px 0;line-height:1.4}.p-how-i{flex:none;width:28px;text-align:center;font-size:22px;line-height:1.1}.p-how b{display:block}.p-why{font-weight:600;font-size:14px;text-align:center;margin:14px 0 0;color:var(--muted,#57534e)}.p-fin{position:fixed;inset:0;z-index:60;overflow:auto;padding:20px 0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;background:radial-gradient(60% 45% at 50% 45%,rgba(251,191,36,.35),transparent 70%),rgba(12,10,9,.92);color:#fff;animation:pfin-in .35s ease-out both;cursor:pointer}.p-fin.out{animation:pfin-out .4s ease-in both}.p-fin-flag{font-size:4.2rem;animation:pfin-pop .6s cubic-bezier(.2,1.6,.4,1) .1s both}.p-fin-k{font-weight:900;letter-spacing:.32em;font-size:1.05rem;background:linear-gradient(90deg,#fde68a,#f59e0b,#fde68a);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:pfin-pop .5s ease-out .35s both,pfin-shine 1.6s linear .8s infinite}.p-fin-t{font-weight:900;font-size:2.6rem;line-height:1.1;animation:pfin-pop .55s cubic-bezier(.2,1.5,.4,1) .55s both}.p-fin-me{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:18px;padding:18px 18px 16px;width:min(21rem,88vw);border-radius:24px;background:linear-gradient(160deg,#312e81,#4c1d95);box-shadow:0 0 0 2px rgba(253,230,138,.55),0 18px 40px rgba(0,0,0,.45);animation:pfin-pop .6s cubic-bezier(.2,1.4,.4,1) 1.1s both}.p-fin-me small{opacity:.85;font-weight:700;letter-spacing:.04em}.p-fin-me img{width:8.5rem;height:8.5rem;border-radius:50%;object-fit:cover;border:4px solid #fde68a;background:#fff}.p-fin-me b{font-size:1.5rem}.p-fin-me em{opacity:.92;line-height:1.35}.p-fin-me .p-me-note{opacity:.7;font-size:.8rem}.p-fin-go{margin-top:8px;width:100%;background:linear-gradient(90deg,#fbbf24,#f59e0b)!important;color:#1c1917!important;font-weight:800}.p-fin-s{opacity:.85;max-width:18rem;font-size:.95rem;animation:pfin-pop .5s ease-out .85s both}@keyframes pfin-in{from{opacity:0}to{opacity:1}}@keyframes pfin-out{to{opacity:0;transform:scale(1.04)}}@keyframes pfin-pop{from{opacity:0;transform:scale(.6) translateY(12px)}to{opacity:1;transform:none}}@keyframes pfin-shine{to{background-position:-200% 0}}@media (prefers-reduced-motion:reduce){.p-fin,.p-fin *{animation:none!important}}.p-ww-pk{display:grid;grid-template-columns:2.8rem 1fr auto;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line,#e7e5e4);border-radius:14px;background:#fff}
.p-ww-pk>img,.p-ww-pk>b{width:2.8rem;height:2.8rem;border-radius:50%;object-fit:cover}
.p-ww-pt{min-width:0;text-align:left;line-height:1.25}.p-ww-pt strong{display:block;font-size:.95rem;color:var(--ink)}
.p-ww-who{display:flex;align-items:center;gap:6px;font-weight:700;font-size:.85rem;margin-top:2px;color:var(--ink)}
.p-ww-ar{color:var(--muted,#78716c);font-weight:400}
.p-ww-who>b,.p-ww-who>img{width:1.5rem;height:1.5rem;min-width:0;border-radius:50%;display:grid;place-items:center;font-size:.6rem;object-fit:cover;flex:none}
.p-ww-pk .p-ww-chg{margin:0;width:auto;padding:.35rem .75rem;color:var(--accent);opacity:1;font-weight:700;text-decoration:none;border:1px solid var(--line,#e7e5e4);border-radius:999px;background:#fff}
.p-ww-nav{display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap}
.p-ww-s{background:none;border:0;padding:0;font:inherit;display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:700;color:var(--ink)}
.p-ww-s img,.p-ww-s b,.p-ww-row img,.p-ww-row>b{width:3.2rem;height:3.2rem;border-radius:50%;display:grid;place-items:center;background:#312e81;color:#fff;object-fit:cover}
.p-ww-r{margin:8px 0}.p-ww-mine{margin:-4px 0 10px;text-align:center;font-weight:800;font-size:.9rem}.p-ww-mine.ok{color:#15803d}.p-ww-mine.no{color:#b91c1c}.p-ww-row{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--line)}.p-ww-row:last-child{border:0}
.p-ww-row{align-items:flex-start}.p-ww-row>img,.p-ww-row>b{flex:none}.p-ww-row span{flex:1;min-width:0}.p-ww-row span b{display:block}
.p-ww-row .p-ww-ch{display:block;font-size:.8rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#4c1d95;margin:1px 0 3px}
@media (prefers-color-scheme:dark){.p-ww-row .p-ww-ch{color:#c4b5fd}}
.p-ww-row .p-ww-rl{display:block;font-size:.92rem;line-height:1.3;font-weight:600;color:var(--ink,#1c1917)}.p-ww-row small{display:block;margin-top:3px}.p-ww-row em{display:block;font-size:.85rem;font-style:normal}.p-ww-row small{color:var(--soft)}
.p-ww-row i{flex:none;align-self:center;white-space:nowrap;font-size:.85rem;font-style:normal;font-weight:800;border-radius:999px;padding:3px 10px}.p-ww-row i.ok{background:#dcfce7;color:#15803d}.p-ww-row i.no{background:#fee2e2;color:#b91c1c}
.p-legend{font-size:.75rem;opacity:.7;text-align:center;margin:6px 0 0}
.p-ww-n{display:block;margin-top:4px;font-size:.85rem;font-weight:700;opacity:.85}.p-ww-line{display:block;margin:-6px 4px 6px;text-align:center;font-weight:800;color:var(--accent,#ea580c)}.p-ww-why{margin:-4px 4px 12px;text-align:center;font-style:italic;color:var(--muted,#57534e)}.p-unlock{display:block;margin:14px 0 4px;padding:12px 14px;border-radius:16px;background:var(--accent-soft);color:var(--accent);font-weight:800;text-align:center;text-decoration:none}.p-help-go .p-row button{white-space:nowrap;font-size:.95rem;padding-left:10px;padding-right:10px;min-width:0}.p-help ol{margin:6px 0 0;padding-left:1.2rem}.p-help li{margin:6px 0;line-height:1.35}
.p-name{display:block;width:100%;box-sizing:border-box;border:2px solid var(--line);border-radius:16px;padding:.85rem 1rem;font-size:1.1rem;font-weight:700;background:var(--alt);color:var(--ink)}
.p-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:6;background:#1f9d5c;color:#fff;font-weight:800;border-radius:999px;padding:.7rem 1.1rem;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:90%;text-align:center}
.p-person em{font-style:normal;font-size:.7rem;opacity:.7}
.p-qr{display:flex;flex-direction:column;align-items:center;gap:6px;margin:10px 0 4px}.p-qr svg{width:68%;max-width:240px;height:auto;background:#fff;border-radius:14px;padding:10px;box-shadow:0 6px 20px rgba(0,0,0,.12)}
.p-qr small{opacity:.75;text-align:center}
.p-title{font-size:1.45rem;font-weight:900;line-height:1.2;text-align:center;margin:2px 0 4px;letter-spacing:-.02em}
.p-sub{text-align:center;opacity:.7;margin:0 0 12px;font-size:.95rem}
.q-opts button.picked{opacity:1;border-color:var(--accent);background:var(--accent-soft)}
.p-pts{font-weight:800;margin:12px 0 0;text-align:center}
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
.p-modal-card .p-line{font-weight:400;font-size:.8rem;line-height:1.35;padding:.55rem .7rem}
.p-invited b{display:block;margin-bottom:2px}.p-help{margin-top:12px}.p-help b{display:block;margin-bottom:2px}.p-help p{margin:0;opacity:.8}
.p-score{margin:-4px 0 12px}.p-score:empty{display:none}
.p-score-h{display:flex;width:100%;align-items:center;justify-content:space-between;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:16px;padding:.6rem .9rem;font-weight:700;font-size:.9rem}
.p-score-h i{font-style:normal;opacity:.8}
.p-score .p-board{background:#fff;border-radius:0 0 16px 16px;padding:2px 14px 6px;margin:0;border:1px solid rgba(255,255,255,.28);border-top:0;box-shadow:0 10px 24px rgba(60,30,5,.2);counter-reset:rk}
/* 9 Dec 2026 (asked by Jared): open, the header and the names are one card */
.p-score-h.open{background:#fff;color:var(--ink);border-radius:16px 16px 0 0;border-bottom:1px solid var(--line,#e7e5e4)}
.p-score-h.open .p-mine{color:var(--muted,#78716c)}
.p-score .p-board li{counter-increment:rk;border-bottom:1px solid var(--line,#efe9e4)}.p-score .p-board li:last-child{border-bottom:0}
.p-board li.me{background:rgba(234,88,12,.07);border-radius:12px;margin:0 -6px;padding-left:6px;padding-right:6px}
.p-score .p-board li::before{content:counter(rk);font-weight:800;font-size:.8rem;color:var(--muted,#a8a29e);width:1.1rem;flex:none;text-align:center}
.p-score .p-board img,.p-score .p-board b{flex:none;width:2rem;height:2rem;border-radius:50%;object-fit:cover}
.p-score .p-board span small{display:block;font-weight:600;font-size:.75rem;opacity:.65}
.p-score .p-board em{white-space:pre;font-size:.85rem}
.p-psy-sec{margin-top:14px}
.p-score .p-board.p-has-foot{border-radius:0;box-shadow:none}
.p-sc-foot{background:#fff7ed;border:1px solid rgba(255,255,255,.28);border-top:1.5px dashed #fdba74;border-radius:0 0 16px 16px;padding:6px 12px 8px;color:var(--ink,#1c1917);box-shadow:0 10px 24px rgba(60,30,5,.2)}
.p-sc-foot .p-legend{margin:2px 0 0;opacity:.75}
.p-person.p-away{opacity:.45;animation:none}.p-person.p-away small{font-style:italic}
.p-stats{display:grid;grid-template-columns:1fr 1fr 1.55fr;gap:8px;margin:10px 0 12px;text-align:center}
.p-stats>div{background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;padding:8px 4px}
.p-stats b{display:block;font-size:1rem;font-weight:900;white-space:nowrap}
.p-stats small{display:block;white-space:nowrap;font-size:.75rem;font-weight:600;opacity:.7;margin-top:2px}
.p-sc-pv{display:block;margin:2px auto 0;padding:6px 10px;background:none;border:0;color:inherit;font:inherit;font-size:.85rem;font-weight:700;text-decoration:underline;text-underline-offset:3px;opacity:.9;cursor:pointer}
.p-psy-sec .p-psy{margin:0}
.p-e-pod{margin:16px 0 0;padding:20px 12px 14px;border-radius:24px;background:linear-gradient(180deg,#fff7ed,#fff 70%);box-shadow:0 0 0 1px #f3e3d3,0 12px 30px rgba(124,45,18,.12)}
.p-e-top{display:flex;align-items:flex-end;justify-content:center;gap:6px}
.p-e-p{flex:1;max-width:9rem;display:flex;flex-direction:column;align-items:center;text-align:center;animation:p-rise .7s both}
.p-e-av{position:relative;margin-bottom:6px}
.p-e-face{display:grid;place-items:center;width:4.4rem!important;height:4.4rem!important;border-radius:50%!important;object-fit:cover;font-size:1.6rem!important;font-weight:800;box-shadow:0 0 0 5px #f1ece7}
.p-e-p.first .p-e-face{width:6.2rem!important;height:6.2rem!important;font-size:2.2rem!important;box-shadow:0 0 0 6px #f5b301,0 10px 26px rgba(245,179,1,.35)}
.p-e-crown{position:absolute;left:50%;top:-34px;width:52px;transform:translateX(-50%);animation:p-bob 1.6s ease-in-out infinite;z-index:1}
.p-e-crown svg{display:block;width:100%;filter:drop-shadow(0 2px 3px rgba(0,0,0,.18))}
.p-e-n{position:absolute;right:-4px;bottom:-2px;width:1.6rem;height:1.6rem;border-radius:50%;background:#1c1917;color:#fff;font-weight:900;font-size:.85rem;display:grid;place-items:center;border:2px solid #fff}
.p-e-n.tied{background:#f5b301}
.p-e-name{font-size:1.05rem;line-height:1.15;word-break:break-word;margin-top:4px}
.p-e-p.first .p-e-name{font-size:1.05rem}
.p-e-ch{font-style:normal;font-weight:600;color:#a8a29e;font-size:.8rem;line-height:1.2;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.p-e-p.first .p-e-ch{font-size:.8rem}
/* 15 Dec 2026 (asked by Jared): one line about each player, under their character. */
.p-e-line{display:block;font-weight:600;color:#78716c;font-size:.74rem;line-height:1.25;margin-top:2px}
.p-e-sc{display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-weight:900;font-size:1.25rem;color:var(--accent)}
.p-e-p.first .p-e-sc{font-size:1.25rem}
.p-e-sc svg{width:1em;height:1em}
.p-e-row{display:flex;align-items:center;gap:10px;margin:10px 4px 0;padding:10px 6px 0;border-top:2px solid #f1ece7}
.p-e-row.me{background:rgba(255,209,102,.18);border-radius:12px}
.p-e-rn{width:1.4rem;text-align:center;font-weight:800;color:#a8a29e}
.p-e-rf{display:grid;place-items:center;flex:none;width:2.4rem!important;height:2.4rem!important;border-radius:50%!important;object-fit:cover;font-size:1rem!important;font-weight:800}
.p-e-rnm{flex:1;display:flex;flex-direction:column;min-width:0}
.p-e-rnm i{font-style:normal;font-weight:600;color:#a8a29e;font-size:.8rem}
.p-e-row .p-e-sc{margin:0;font-size:1.15rem}
.p-e-stats{display:flex;flex-wrap:wrap;margin:16px 0 0;padding:16px 6px;border-radius:22px;color:#fff;background:linear-gradient(135deg,var(--sc1,#7c2d12),var(--sc2,#c2410c) 55%,var(--sc3,#f59e0b));box-shadow:0 12px 28px rgba(124,45,18,.22)}
.p-e-st{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:2px 6px;min-width:0}
.p-e-st+.p-e-st{border-left:2px solid rgba(255,255,255,.28)}
.p-e-st b{display:block;font-size:1.15rem;font-weight:900;line-height:1.15;word-break:break-word}
.p-e-st.p-e-big b{font-size:2.1rem;font-weight:900}
.p-e-st small{margin-top:4px;font-size:.62rem;font-weight:800;letter-spacing:.18em;text-transform:uppercase;opacity:.85}
.p-e-stripw{flex-basis:100%;margin-top:14px;text-align:center}
.p-e-strip{display:flex;gap:3px;padding:0 10px}
.p-e-strip i{flex:1;height:10px;border-radius:4px;background:#fff}
.p-e-stripw small{display:block;margin-top:8px;font-size:.6rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.75}
.p-e-titles{display:grid;grid-template-columns:1fr 1fr;margin:16px 0 4px;border-radius:22px;background:var(--sc-soft,#fff7ed);box-shadow:0 0 0 1px #f3e3d3,0 10px 24px rgba(124,45,18,.1);overflow:hidden}
.p-e-titles.one{grid-template-columns:1fr}
.p-e-t{padding:14px 10px;text-align:center;border-bottom:2px solid #f3e3d3}
.p-e-t:nth-child(odd){border-right:2px solid #f3e3d3}
.p-e-titles.one .p-e-t{border-right:0}
.p-e-t:nth-last-child(-n+2):nth-child(odd),.p-e-t:last-child{border-bottom:0}
.p-e-t small{display:block;color:var(--accent);font-size:.62rem;font-weight:800;letter-spacing:.18em;text-transform:uppercase}
.p-e-t b{display:block;margin-top:4px;font-weight:800;font-size:1rem;line-height:1.2;color:#1c1917;word-break:break-word}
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
.p-tile{border-radius:16px;padding:.7rem .75rem;background:linear-gradient(150deg,#1e1b4b,#312e81 60%,#4338ca);color:#fff;display:flex;flex-direction:column;gap:1px;animation:q-in .4s both}
.p-tile i{font-style:normal;font-size:1.5rem}.p-tile small{opacity:.8;font-weight:700;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em}.p-tile b{font-size:1.05rem}.p-tile span{opacity:.85;font-size:.78rem}
.p-rank{list-style:none;padding:0;margin:8px 0 0}
.p-rank li{display:flex;align-items:center;gap:10px;padding:.5rem .4rem;border-bottom:1px solid var(--line);font-weight:700}.p-rank li:last-child{border:0}
.p-rank li.me{background:rgba(255,209,102,.22);border-radius:12px}
.p-rank li i{font-style:normal;width:1.4rem;text-align:center;opacity:.6}.p-rank em{margin-left:auto;font-style:normal;white-space:pre;font-size:.9rem}
.p-rank-face{flex:none;width:2.1rem;height:2.1rem;border-radius:50%;object-fit:cover;background:var(--accent-soft);display:grid;place-items:center;font-size:.95rem;font-weight:800}
.p-modal{position:fixed;inset:0;z-index:8;background:rgba(20,5,35,.55);display:flex;align-items:flex-end;justify-content:center;padding:16px;animation:q-in .2s both}
.p-lock{display:block!important;width:max-content!important;max-width:100%!important;margin:22px auto 0!important;padding:6px 14px!important;border-radius:999px!important;background:rgba(255,255,255,.14)!important;color:#fff!important;font-size:.82rem!important;font-weight:600!important;opacity:1!important;text-decoration:none!important}
.p-lock:hover{background:rgba(255,255,255,.22)}
.p-lock+.foot{margin-top:8px}
.p-opts{display:block!important;width:max-content!important;margin:14px auto 0!important;padding:6px 14px!important;border-radius:999px!important;border:1px solid var(--line,#e7e5e4)!important;background:var(--alt,#fafaf9)!important;color:var(--ink,#1c1917)!important;opacity:1!important;font-size:.85rem!important;font-weight:600!important;text-decoration:none!important}
.p-opts:hover{background:var(--line,#e7e5e4)}.p-priv{text-align:left;margin:8px 0 14px;padding-left:20px;line-height:1.45}.p-priv li{margin:6px 0}
.p-peek{text-align:left;margin:8px 0 14px;padding-left:28px;line-height:1.4;max-height:60vh;overflow:auto}.p-peek>li{margin:10px 0;position:relative;padding-right:30px}.p-x{position:absolute;top:0;right:0;width:26px;height:26px;border-radius:50%;border:0;background:rgba(127,127,127,.12);color:inherit;opacity:.55;font-size:14px;line-height:26px;padding:0;cursor:pointer}.p-peek ul{margin:4px 0 0;padding-left:16px}.p-peek-a{color:#15803d;font-weight:700}.p-modal-card{background:var(--alt);color:var(--ink);border-radius:24px;padding:20px 18px 14px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.p-modal-card h3{margin:0 0 6px;font-size:1.2rem}.p-modal-card p{margin:0 0 6px;line-height:1.4;opacity:.85}
.p-links{display:flex;justify-content:center;gap:22px;margin:2px 0 6px;flex-wrap:wrap}.p-links .p-small{margin:0;white-space:nowrap;width:auto;flex:none;padding:0;color:rgba(255,255,255,.75);opacity:1;font-size:.8rem;text-decoration:none}
.p-title+.p-q{margin-top:16px}
.p-board b{width:2rem;height:2rem;border-radius:50%;background:var(--accent-soft);display:grid;place-items:center;font-size:.9rem}
.p-btn.p-host{border-color:#8b5cf6;color:#6d28d9;background:rgba(139,92,246,.1)}.p-small.p-host{color:#7c3aed;opacity:.9}.p-links .p-small.p-host{color:#fff;opacity:1;background:rgba(109,40,217,.6);padding:3px 11px;border-radius:999px}.p-opts.p-host{border-color:#c4b5fd!important;color:#6d28d9!important}
@media (prefers-color-scheme:dark){.p-btn.p-host{color:#c4b5fd}.p-small.p-host{color:#c4b5fd}.p-opts.p-host{color:#c4b5fd!important;border-color:#7c3aed!important}}
.p-small{display:block;margin:12px auto 0;background:none;border:0;color:inherit;opacity:.6;font-size:.85rem;text-decoration:underline}
.p-foot{text-align:center;color:rgba(255,255,255,.8);font-size:.8rem;margin:10px 0 0}
.p-room{display:block;text-align:center;margin-top:10px}.p-room b{font-size:1.25rem;font-weight:900;letter-spacing:.12em;margin:0 2px}
.p-code{text-transform:uppercase;letter-spacing:.3em;text-align:center;margin:8px 0 0}
.p-code::placeholder{letter-spacing:normal}
.p-or2{text-align:center;opacity:.6;font-weight:700;margin:14px 0 0;white-space:nowrap;font-size:clamp(.72rem,3.4vw,.9rem)}
.p-six{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.p-six .p-pick{justify-content:center;text-align:center;padding:.8rem .6rem;font-size:.95rem}
.p-nums{display:flex;gap:10px;margin:12px 0 0}.p-nums label{flex:1;font-weight:800;font-size:.85rem;text-align:center}.p-nums input{margin-top:4px;text-align:center}
.p-friends{display:flex;flex-direction:column;gap:8px;margin-top:8px}.p-friends .p-btn{margin:0}
.p-hand-q{font-weight:800;font-size:1.15rem;margin:6px 0 10px}.p-hand-list{list-style:none;padding:0;margin:10px 0 0;max-height:30vh;overflow:auto}
.p-hand-list li{display:flex;align-items:center;gap:8px;padding:.4rem 0;border-bottom:1px solid var(--line);font-size:.9rem}.p-hand-list li span{flex:1;min-width:0;text-align:left}.p-hand-list small{display:block;opacity:.6}
.p-hand-list button{width:auto;flex:none;margin:0;box-shadow:none;background:none;border:0;color:inherit;opacity:.6;font-size:1rem;padding:4px 8px}
.p-avg{text-align:center;font-size:2.4rem;font-weight:900;margin:2px 0}.p-avg small{display:block;font-size:.85rem;font-weight:700;opacity:.7}
/* 14 Dec 2026 (asked by Jared): lobby steps, who's locked in, the host's buttons, My questions and the Host box. */
.p-lsteps{display:flex;flex-direction:column;gap:8px;margin:12px 0 4px;text-align:left}
.p-ls{display:flex;gap:10px;align-items:flex-start;border-radius:16px;padding:.7rem .8rem;background:var(--alt,#fafaf9);box-shadow:inset 0 0 0 1.5px #e7e5e4}
.p-ls.now{background:#fff7ed;box-shadow:inset 0 0 0 1.5px #fed7aa}.p-ls.done{background:#f0fdf4;box-shadow:inset 0 0 0 1.5px #86efac}
.p-ls>i{font-style:normal;flex:none;width:1.6rem;height:1.6rem;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:.8rem;background:#e7e5e4;color:#57534e}
/* 15 Dec 2026 (asked by Jared): mid-game, Load your questions wears the lobby's orange step colours. */
.p-help.p-help-go{background:#fff7ed!important;border:0!important;box-shadow:inset 0 0 0 1.5px #fed7aa!important;border-radius:16px}
.p-ls.now>i{background:#f97316;color:#fff}.p-ls.done>i{background:#22c55e;color:#fff}
.p-ls>div{flex:1;min-width:0}.p-ls>div>b{display:block;font-size:.98rem}.p-ls small{display:block;opacity:.7;font-size:.82rem;margin-top:1px}
.p-ls .p-btn,.p-ls button{margin-top:8px}
.p-invite-b .p-row{margin-top:6px}.p-invite-b small{display:block;opacity:.7;margin-top:4px;font-size:.8rem}
.p-lockin{display:flex;align-items:center;justify-content:center;gap:8px;margin:12px 0 0;font-size:.85rem;font-weight:600;opacity:.8}
.p-lockin .p-fs{display:flex;padding-left:5px}
.p-lockin .p-fs>*{width:1.55rem!important;height:1.55rem!important;border-radius:50%;margin-left:-5px;border:2px solid #fff;font-size:.62rem!important;display:grid;place-items:center;object-fit:cover;transition:opacity .3s}
.p-lockin .p-fs>.off{opacity:.3}
.p-stage-row{margin-top:10px}.p-hpick{display:flex;flex-direction:column;gap:8px;margin:4px 0 12px}.p-hpick .p-btn{margin:0!important}/* 15 Dec 2026 (asked by Jared): the host's options smaller, in the lobby and the Host panel */
.p-toggle{padding:.45rem .7rem!important;margin:6px 0 0!important;border-radius:12px;font-size:.88rem;border-width:1.5px}
.p-toggle small{display:none}
.p-tvopen{padding:.3rem .8rem!important;font-size:.8rem}
.p-switch{width:42px;height:24px}.p-switch:after{width:18px;height:18px}.p-switch.on:after{left:21px}
.p-mode{padding:7px 6px!important;font-size:.85em!important;border-radius:10px}
.p-mode-row{gap:6px}
.p-modes{margin:8px 0 2px}
.p-modes-t{font-size:.85rem;margin-bottom:6px}.p-hb .p-invite-b .p-btn{padding:.5rem .6rem;font-size:.85rem;border-radius:12px;margin-top:4px}.p-hb .p-guide summary{font-size:.9rem}
.p-hacts{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.p-hacts .p-btn{flex:0 0 auto;width:auto;margin:0!important;padding:.4rem .8rem;font-size:.8rem;border-radius:999px;box-shadow:none;background:#f5f3ff!important;color:#6d28d9!important;border:0!important}.p-hacts .p-leave{background:#fef2f2!important;color:#991b1b!important}
.p-hacts .p-btn.on{background:#7c3aed!important;color:#fff!important}
.p-guide-pill>summary{display:none}
.p-guide-pill{margin-top:10px}
.p-hrow{display:flex;gap:8px;margin-top:12px;padding-top:12px;border-top:1.5px dashed #ddd6fe}
.p-hrow button{flex:1;margin:0!important;min-width:0;background:#f5f3ff!important;color:#6d28d9!important;border:0!important;border-radius:12px!important;font-weight:800!important;padding:.65rem .5rem!important;font-size:.92rem!important;box-shadow:none!important}
.p-score.p-box2{margin:0 0 10px}
.p-btn.p-danger{background:#991b1b;color:#fff;box-shadow:0 8px 20px rgba(127,29,29,.28)}.p-btn.p-danger:disabled{opacity:.4}.p-hpick .p-btn.on{border-color:#991b1b!important;color:#991b1b!important}
.p-peek-n{margin:0 0 4px!important;font-size:.82rem}.p-peek-n .p-lock-in{display:inline;margin:0!important;padding:0;border:0;background:none;font:inherit;font-weight:700}
.p-mqb .p-mq-row .p-btn{padding:.55rem .6rem;font-size:.85rem;border-radius:12px;box-shadow:none;margin-top:0}.p-mqb .p-peek{max-height:none;font-size:.82rem;line-height:1.4}.p-mqb .p-peek>li>b{font-weight:600}.p-mqb .p-peek ul{font-weight:400}
.p-hb-h>span{color:#ede9fe}
.p-hb-h.open>span{color:#6d28d9}
.p-hb{background:#fff;color:var(--ink,#1c1917);border-radius:0 0 16px 16px;padding:10px 14px 14px;box-shadow:0 10px 24px rgba(60,30,5,.2)}
.p-hb h4{margin:10px 0 2px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:#7c3aed}
.p-hb .p-note{margin:0}
.p-hb>.p-btn:first-child,.p-hb>button:first-child{margin-top:2px;width:100%;background:#f5f3ff!important;color:#6d28d9!important;border:0!important}
.p-hb .q-glass,.p-hb .p-guide{background:none!important;box-shadow:none!important;border:0!important;padding:0!important;margin:10px 0 0!important;color:inherit!important;backdrop-filter:none!important}
.p-mq-row{margin-top:10px}
.p-lock-in{display:block;margin:2px 0 8px!important;opacity:.75;color:inherit!important;text-decoration:underline;font-size:.82rem}
/* 14 Dec 2026 (asked by Jared): the lobby's host guide looks like the scoreboard's bar: translucent, same shape. */
#p-guide.p-guide-in{background:rgba(255,255,255,.14)!important;border:1px solid rgba(255,255,255,.28)!important;border-radius:16px!important;box-shadow:none!important;backdrop-filter:none!important;color:#fff;padding:0 .9rem!important;margin:0 0 12px!important}
#p-guide.p-guide-in summary{padding:.6rem 0;font-size:.9rem;font-weight:700}
#p-guide.p-guide-in summary i{opacity:.8}
#p-guide.p-guide-in[open]{background:#fff!important;color:var(--ink,#1c1917)}
/* 14 Dec 2026 (asked by Jared: three bright orange buttons are hard to read): one orange button per screen; the
   Muse button is dark, Copy link inside a step or the Host box is outlined. */
.p-person.p-arrive{animation:p-arr .8s cubic-bezier(.2,1.6,.4,1) both}.p-person.p-arrive img,.p-person.p-arrive b{animation:p-ring 3.5s both}@keyframes p-ring{0%,80%{box-shadow:0 0 0 4px rgba(251,191,36,.55)}100%{box-shadow:0 0 0 4px rgba(251,191,36,0)}}      /* 15 Dec 2026 (asked by Jared): the ring fades after about 3 seconds */@keyframes p-arr{0%{transform:scale(.2);opacity:0}60%{transform:scale(1.18);opacity:1}100%{transform:none}}
.p-ofaces{display:inline-flex;margin-left:auto;padding-left:6px;flex:none}.p-ofaces>*{width:1.45rem!important;height:1.45rem!important;border-radius:50%;margin-left:-5px;border:2px solid #fff;font-size:.6rem!important;display:grid;place-items:center;object-fit:cover;animation:p-arr .5s both}
.p-move{display:inline-block;margin-left:5px;font-size:.72rem;font-weight:700;border-radius:999px;padding:0 5px}.p-move.up{color:#15803d;background:#dcfce7}.p-move.down{color:#b91c1c;background:#fee2e2}.p-tally .p-move{background:rgba(255,255,255,.9)}.p-streak{font-size:.8rem;margin-right:2px}
.p-knock-wait{text-align:center;margin:12px 0 0;padding:10px;border-radius:16px;background:var(--accent-soft)}.p-knock-wait p{margin:0;font-size:.9rem}
/* 15 Dec 2026: a stray ".p-knock-wait " here had turned the next rule into a knock-only one, so the Muse button showed orange. */
.p-btn.p-muse{background:#1c1917;color:#fff;box-shadow:0 8px 20px rgba(28,25,23,.25)}
/* 15 Dec 2026 (asked by Jared): the lobby's gentle nudge, one soft pulse every 3.5 seconds. */
.p-btn.p-muse.p-nudge{animation:p-nudge 3.5s ease-in-out infinite}@keyframes p-nudge{0%,70%,100%{transform:scale(1);box-shadow:0 8px 20px rgba(28,25,23,.25)}82%{transform:scale(1.04);box-shadow:0 0 0 6px rgba(249,115,22,.35),0 8px 20px rgba(28,25,23,.25)}}@media (prefers-reduced-motion:reduce){.p-btn.p-muse.p-nudge{animation:none}}
.p-btn.ghost.p-soft{color:#c2410c;border-color:#fdba74;background:#fff}
.p-hb>h4+.p-btn.p-host{width:100%;margin-top:4px;background:#f5f3ff!important;color:#6d28d9!important;border:0!important;font-size:.95rem;padding:.7rem 1rem}
`;
// 15 Dec 2026 (asked by Jared: the question looked different on a laptop): Windows draws weights above 700 in a much
// heavier face (Segoe UI Black), so the party caps them at 700 and reads the same as on a phone.
const CSS = CSS_.replace(/font-weight:\s*(800|900)/g, 'font-weight:700');

const BODY = () => `<section>
<div class="q-orbs"><i></i><i></i><i></i></div>
<canvas id="q-fx" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5"></canvas>
<div id="p-tally" class="p-tally" hidden></div>
<div class="p-top"><h1 id="p-h" hidden></h1><p id="p-sub" hidden></p></div>
<div id="p-main" class="q-glass" aria-live="polite"><h2>The party game about the people playing</h2><p>Psyche Party is free and plays on everyone's phone in the browser: no app, no sign-up, 2 to 20+ players, about 30 minutes. Open a party, invite friends with a link, QR code or room code, and guess the answers to questions about each other, written from each player's own Instagram through Meta Muse or typed by hand. Group rounds, would you rather and a character finale come in between, with Friends, Family, Colleagues and Couples modes.</p><p class="p-note">Opening the party…</p><p class="p-note"><a href="https://psycheai.io/game-night-ideas">Game night ideas</a> · <a href="https://psycheai.io/party-games-for-adults">Party games for adults</a> · <a href="https://psycheai.io/games-like-jackbox">Free games like Jackbox</a></p></div>
<div id="p-invited"></div>
<div id="p-helpbox"></div>
<div id="p-score" class="p-score"></div>
<div id="p-mq" class="p-score p-box2"></div>
<div id="p-hbox" class="p-score p-box2"></div>
<div id="p-links" class="p-links"></div>
<div id="p-more"></div>
<div id="p-toast" class="p-toast" hidden></div>
</section>`;

// The page's game, apart from the markup so the selftest can read it.
const JS = '(function(){\n' + quizpage.CRYPTO + qr.QR + String.raw`
// 10 Dec 2026 (asked by Jared): three kinds of round, named simply: questions about one of you (their turn), 🎲 Group
// round (who here, would you rather, think like the room, closest guess, by the numbers), and 🔄 Round the room.
var GR='🎲 Group round',RR='🔄 Round the room';
// 11 Dec 2026 (asked by Jared: "keep the proper labels from the 10 motivations study. Do not rephrase it"): Schwartz's own
// names, in the rounds and on the radar.
var MOT={'self-direction':['Self-direction','go their own way, whatever anyone says','Thinking and choosing for yourself'],
 stimulation:['Stimulation','chase the next adrenaline rush','Novelty, challenge and excitement'],
 hedonism:['Hedonism','treat themselves, every single time','Pleasure and enjoying life'],
 achievement:['Achievement','turn anything into a competition','Succeeding and being seen to'],
 power:['Power','take charge of the plan','Status, resources and having a say'],
 security:['Security','have a backup plan for the backup plan','Safety and stability'],
 conformity:['Conformity','follow every rule','Not upsetting people or norms'],
 tradition:['Tradition','keep every family tradition alive','Respect for custom and heritage'],
 benevolence:['Benevolence','drop everything to help a friend','The welfare of those close to you'],
 universalism:['Universalism','stand up for a cause','Fairness, tolerance and the planet']};
// Only where scoring low is fun to be named for, never care for others.
var MOT_LO={conformity:'break the rules',security:'quit their job tomorrow for an adventure',tradition:'skip a family tradition for something new',stimulation:'order the same thing every single time',power:'happily let someone else take charge','self-direction':'go with whatever the group decides',achievement:'pick a lie-in over a promotion',hedonism:'skip the party to get things done'};
var radarOne=null;
var PLOGO=` + JSON.stringify(LOGO) + `,CHARS=` + JSON.stringify(characters.NAMES) + `,PROMPTS=` + JSON.stringify(deck.PROMPTS) + `,HAND_MAX=` + deck.HAND_MAX + `,HAND_AT=` + deck.HAND_AT + `,HAND_MOST=` + deck.HAND_MOST + `,FRIEND_AT=` + deck.FRIEND_AT + `;
var DECK=` + JSON.stringify(deck.ALL_CARDS) + `,NORMAL=` + deck.NORMAL.length + `,SPICYC=` + deck.SPICY.length + String.raw`,ROLE=` + JSON.stringify(deck.ROLE) + `,ROUNDS=` + JSON.stringify(deck.ALL_ROUNDS) + `,ROUNDSN=` + deck.ROUNDS.length + `,SPICYN=` + deck.ROUNDS_SPICY.length + String.raw`;
var $=function(id){return document.getElementById(id);};
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
function burst(n){if(still)return;var c=$('q-fx'),g=c.getContext('2d'),dpr=window.devicePixelRatio||1;c.width=innerWidth*dpr;c.height=innerHeight*dpr;g.setTransform(dpr,0,0,dpr,0,0);
 var cols=['#ffd166','#ff6b9a','#7ef0b0','#a98bff','#ffffff','#5ad1ff'],ps=[],x=innerWidth/2,y=innerHeight/3;for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,v=3+Math.random()*7;ps.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,r:3+Math.random()*4,c:cols[i%cols.length],s:Math.random()*6});}
 var t0=null;function step(t){if(!t0)t0=t;var k=(t-t0)/1000;g.clearRect(0,0,innerWidth,innerHeight);
  ps.forEach(function(p){p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.s+=.2;g.save();g.globalAlpha=Math.max(0,1-k/1.4);g.fillStyle=p.c;g.translate(p.x,p.y);g.rotate(p.s);g.fillRect(-p.r,-p.r/2,p.r*2,p.r);g.restore();});
  if(k<1.4)requestAnimationFrame(step);else g.clearRect(0,0,innerWidth,innerHeight);}requestAnimationFrame(step);}
function fail(msg){noAbout();$('p-links').innerHTML='';$('p-helpbox').innerHTML='';$('p-more').innerHTML='';$('p-score').innerHTML='';var m=$('p-main');m.innerHTML='';m.appendChild(el('p','p-note',msg));m.appendChild(homeBtn());$('p-tally').hidden=true;}
// 13 Dec 2026 (asked by Jared): a wrong or ended party link offers a way back to the Psyche Party page.
// 15 Dec 2026 (asked by Jared): the PsycheAI mark at the top goes to the Psyche Party page, and leaving a party you're
// in, by it or by closing or leaving the page, asks first.
function inParty(){return !!(data&&id&&me&&data.state&&data.state.phase!=='end'&&!(mine_()||{}).gone);}
function brandHome(){var a=document.querySelector('a.brand');if(!a||TV)return;a.href=location.origin+location.pathname;
 a.onclick=function(e){if(!inParty())return;e.preventDefault();ask('Leave this party?','You can come back with the party link.','Leave','Stay',function(){leaving=true;location.href=location.origin+location.pathname;},true);};}
var leaving=false;brandHome();      // 15 Dec 2026 (asked by Jared): the logo goes to the party page from the first screen too
window.addEventListener('beforeunload',function(e){if(inParty()&&!leaving){e.preventDefault();e.returnValue='';}});
function homeBtn(){return btn('🎉 Go to Psyche Party',function(){location.href=location.pathname;});}

var h=location.hash||'';
function seatKey(c){return 'psyche-party-'+c;}
// 15 Dec 2026 (security review): a seat kept on this phone goes once its party has (12 hours), with any others as old.
var SEAT_MS=12*3600*1000;
function seatGet(c){try{var v=JSON.parse(localStorage.getItem(seatKey(c))||'null');if(v&&v.at&&Date.now()-v.at>SEAT_MS){localStorage.removeItem(seatKey(c));return null;}return v;}catch(e){return null;}}
function seatSet(c,v){try{v.at=v.at||Date.now();localStorage.setItem(seatKey(c),JSON.stringify(v));}catch(e){}}
(function(){try{for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(!/^psyche-party-/.test(k||''))continue;var v=JSON.parse(localStorage.getItem(k)||'null');
 if(!v||!v.at){if(v){v.at=Date.now();localStorage.setItem(k,JSON.stringify(v));}}else if(Date.now()-v.at>SEAT_MS)localStorage.removeItem(k);}}catch(e){}})();
function rnd(){return b64e(crypto.getRandomValues(new Uint8Array(16)));}
function btn(text,fn,cls){var b=el('button','p-btn'+(cls?' '+cls:''),text);b.onclick=fn;return b;}
// 12 Dec 2026 (asked by Jared): a button only the host has (swap, reveal, remove, finale, end, start over, options,
// play again) is violet, so the host can tell their controls from everyone's.
function hostOnly(b){b.className+=' p-host';return b;}
var letting={},typed={},pk='',slotT={},fslotSent={},code,me,tok,id,key,data=null,people={},shownVer=-1,busy=false,lastPhase='',hadQs=null,showInvite=false,showQr=false,mineK=null,shownAway='',scoreOpen=false,mqOpen=false,hostOpen=false,guideOpen=false,drawN=0,phaseAt=0,voteK=null,voteG=null,friendsT=null,friendsL=[];
// Closing the page says so, so nobody waits on it (lib/party.js "bye"). Set before anything can return.
window.addEventListener('pagehide',function(){try{if(id&&me&&tok&&navigator.sendBeacon)navigator.sendBeacon('/party/act/'+id,JSON.stringify({pid:me,tok:tok,act:'bye'}));}catch(e){}});
var inv=/^#party\.([A-Za-z0-9_-]{22})$/.exec(h);
// Set before the early returns below: a var assigned after them would stay undefined.
// 15 Dec 2026: the host's page key for knocks, the lobby's arrivals and the two-beat reveal (set here, before the early returns).
var hpair=null,hpubSent=false,knockSeen={},usfSent='',usAskT=0;
var knownP=null;
var stagedK='',stagedAt=0,firedK='';
var PAL=[['#ffedd5','#c2410c'],['#dbeafe','#1d4ed8'],['#dcfce7','#15803d'],['#fce7f3','#be185d'],['#ede9fe','#6d28d9'],['#fef9c3','#a16207'],['#cffafe','#0e7490'],['#fee2e2','#b91c1c']];
// 11 Dec 2026 (asked by Jared): on psycheai.io the page talks to app.psycheai.io itself, with no stop at the website on
// the way; plain-text bodies, so no browser asks permission first.
var API=/^https:\/\/(www\.)?psycheai\.io$/.test(location.origin)?'https://app.psycheai.io':'';
var BUILT={numbers:1,spelling:1,habit:1,likes:1,where:1},pollAc=null,TV=false,swapped='',lastH='',cardSent=false,matchSeen={},matchPend={},matchOpen=false,pressing=false,drawDue=false,pollErr=0,actQ=[],wwChar={},wwPick=null,wwAt=0,wwSent='',showOpts=false,finSeen='';var lastLeft=null,outDue=false,igDone=false;
if(!window.crypto||!crypto.subtle){if(!h||h==='#'||inv){fail('This browser can\'t open the party. Try Safari or Chrome.');return;}}
// No party in the link: start one, or type a room code (release 293).
if(!h||h==='#'){landing();return;}
if(inv&&(!window.crypto||!crypto.subtle)){fail('This browser can\'t open the party. Try Safari or Chrome.');return;}
// An invite opened in a browser (README "Psyche Party", release 281): join with a first name and play at once.
if(inv){var seat=seatGet(inv[1]);if(seat&&seat.pid&&seat.tok){location.replace('#'+inv[1]+'.'+seat.pid+'.'+seat.tok);start(inv[1],seat.pid,seat.tok);return;}joinView(inv[1]);return;}
// 10 Dec 2026 (asked by Jared): TV mode. #tv.<code> shows the game big, for a TV or laptop everyone can see; it watches and
// never plays (no seat, no answers, never counted as here), and opens the boxes with the same key as the invite link.
var tvm=/^#tv\.([A-Za-z0-9_-]{22})$/.exec(h);
if(tvm){TV=true;document.body.classList.add('p-tv');start(tvm[1],'tv','');return;}
var mm=/^#([A-Za-z0-9_-]{22})\.(p\d{1,4})\.([A-Za-z0-9_-]{22})$/.exec(h);
if(!mm||!window.crypto||!crypto.subtle){fail(mm?'This browser can\'t open the party. Try Safari or Chrome.':'This party link isn\'t complete. Ask your friend to send it again.');return;}
start(mm[1],mm[2],mm[3]);

function first(v){return String(v||'').replace(/\s+/g,' ').trim().split(' ')[0].slice(0,20);}
function post(url,body){return fetch(API+url,{method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)}).then(function(r){return r.json();});}
// Start a party here: this page makes its code, so it never reaches the server; the host is a player like any friend.
function landing(){var m0=$('p-main');m0.innerHTML='';head('Start a Psyche Party','How well do your friends know you? Everyone plays on their phone.');
 var inp=el('input','p-name');inp.placeholder='Your first name';inp.maxLength=20;inp.autocomplete='given-name';m0.appendChild(inp);
 var go=btn('Open a party 🎉',function(){var n=first(inp.value);if(!n){inp.focus();return;}go.disabled=true;var c=rnd(),t=rnd(),cl=rnd(),kid;
  keyFor('party-id',c).then(function(k){kid=hex(k);return keyFor('party',c);}).then(function(k){return seal({name:n,character:'',qs:[]},k);})
  .then(function(bx){return post('/party/start',{id:kid,box:bx,tok:t,claim:cl});})
  .then(function(o){if(o.error){go.disabled=false;alert(o.error);return;}seatSet(c,{pid:o.pid,tok:t,claim:cl});location.replace('#'+c+'.'+o.pid+'.'+t);start(c,o.pid,t);})
  .catch(function(){go.disabled=false;alert('That didn\'t work. Check your connection and try again.');});});
 inp.onkeydown=function(e){if(e.key==='Enter')go.click();};m0.appendChild(go);
 m0.appendChild(el('p','p-or2','Joining a friend\'s party? Type its code here.'));
 var ci=el('input','p-name p-code');ci.placeholder='CODE';ci.maxLength=5;ci.setAttribute('autocapitalize','characters');ci.autocomplete='off';ci.spellcheck=false;var cr=el('div','p-coderow');cr.appendChild(ci);m0.appendChild(cr);
 // 15 Dec 2026 (asked by Jared): no first name yet, a pop-up asks for it, then they join.
 var jb=btn('Join',function(){var n=first(inp.value);if(n){knockIn(ci.value,jb,n);return;}
  var c0=String(ci.value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c0.length!==5){alert('The room code is 5 letters and numbers.');return;}
  var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
  var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
  c.appendChild(el('h3',null,'What\'s your first name?'));var ni=el('input','p-name');ni.placeholder='Your first name';ni.maxLength=20;ni.autocomplete='given-name';c.appendChild(ni);
  var go_=function(){var n2=first(ni.value);if(!n2){ni.focus();return;}inp.value=n2;close();knockIn(ci.value,jb,n2);};ni.onkeydown=function(e){if(e.key==='Enter')go_();};
  c.appendChild(btn('Join 🎉',go_));document.body.appendChild(o);setTimeout(function(){ni.focus();},50);},'ghost');ci.onkeydown=function(e){if(e.key==='Enter')jb.click();};cr.appendChild(jb);
 aboutParty(m0);}
// 9 Dec 2026 (asked by Jared): the reel and how it works, on the start screen only: a join link or a party never shows it.
function noAbout(){['p-about','p-guide'].forEach(function(id){var x=document.getElementById(id);if(x&&x.parentNode)x.parentNode.removeChild(x);});}
// 14 Dec 2026 (asked by Jared): a host's guide under the about box, closed until tapped: the steps (as the how-to reel),
// host tips (gifting questions), how a game runs, and how points and the winner work. Static text, no data in it.
function guideData(){return [['🚀 Getting started',      // 15 Dec 2026 (asked by Jared): shorter
  ['<b>Open a party.</b> Type your name and tap Open a party 🎉.',
   '<b>Invite friends.</b> Send the link, show the QR code or read out the room code. Everyone plays in their phone\'s browser.',
   '<b>Load your questions.</b> Tap Instagram through Muse and paste your line into Meta Muse. The first time, tap Always allow. Questions arrive in about 2 minutes.',
   '<b>Everyone does the same.</b> No Muse? Once the game starts, tap Manual.',
   '<b>Start</b> when everyone\'s in. Late joiners can still load theirs.'],1],
 ['👑 Host tips',
  ['<b>Gift questions.</b> Once yours are in, type friends\' Instagram handles into Muse (up to 8). Your Muse reads what your account can see of them, never their messages, and writes up to 6 questions each. Match each handle to its player when they join.',
   '<b>Check questions.</b> Tap My questions. Remove one with ✕, or add more.',
   '<b>Your buttons are purple:</b> Swap question and Reveal now on the card; the rest are in the Host panel.',
   '<b>Away players</b> keep their turn. The game waits until you tap Reveal now.',
   '<b>🎤 Story time</b> comes when most of the room guesses wrong. Let them tell it.'],0],
 ['🎲 How a game runs',
  ['<b>Turns.</b> A question about one player, from their Instagram; everyone else guesses. Laps: 6 for 2–3 players, 4 for 4–8, 3 for 9–12, 2 for more.',
   '<b>Group rounds</b> every 3 turns (2 for Couples), for everyone at once.',
   '<b>One talk question</b> near the end, out loud. No points.',
   '<b>The finale.</b> Match each Psyche character to a player, yourself included.',
   '<b>Who\'s playing</b> (Options): Family and Colleagues skip questions that don\'t suit the room. <b>💞 Couples</b> asks where you two are and makes it a date night, scored by how in sync you are.'],0],
 ['🏆 Points',
  ['<b>+1</b> for each right guess, <b>+2</b> if you\'re the first to get it.',
   '<b>+1</b> when you stump most of the room on your turn.',
   '<b>+1</b> for a good group-round answer.',
   '<b>+1</b> for each character matched right in the finale.',
   '<b>Most points wins.</b> Ties share first.'],0]]}
function partyGuide(after){var g=document.createElement('details');g.className='q-glass p-guide';g.id='p-guide';
 var sm=document.createElement('summary');sm.innerHTML='<span>Host guide</span><i aria-hidden="true">▾</i>';g.appendChild(sm);
 guideData().forEach(function(x){g.appendChild(el('h4',null,x[0]));var l=document.createElement(x[2]?'ol':'ul');x[1].forEach(function(t){var li=document.createElement('li');li.innerHTML=t;l.appendChild(li);});g.appendChild(l);});
 if(after)after.parentNode.insertBefore(g,after.nextSibling);return g;}
// 14 Dec 2026 (asked by Jared): the host keeps the guide in the party too, lobby and mid-game, as its own section at the
// bottom, above the privacy line; made once, so it stays open or closed as they left it.
// 14 Dec 2026 (asked by Jared): only in the lobby; once the game starts the guide is in the Host box (hostBox).
function shutGuide(){var g=$('p-guide');if(g)g.open=false;}
function hostGuide(){var g=$('p-guide');if(TV||!isHost()||!data||data.state.phase!=='lobby'){if(g)g.remove();return;}if(g)return;var ft=document.querySelector('.foot'),n=partyGuide(null);n.classList.add('p-guide-in');n.addEventListener('toggle',function(){if(n.open&&(mqOpen||scoreOpen)){mqOpen=false;scoreOpen=false;draw();}});      // 15 Dec 2026 (asked by Jared): one section open at a time
 if(ft)ft.parentNode.insertBefore(n,ft);else document.body.appendChild(n);}
function aboutParty(m0){noAbout();var a=el('div','q-glass p-about');a.id='p-about';
 a.appendChild(el('h3',null,'The party game that\'s about you'));
 // 10 Dec 2026 (asked by Jared): the group size and time at a glance, and the how-to-play reel beside the trailer.
 var sts=el('div','p-stats');[['👥','2–20+','players'],['⏱','~30','minutes'],['💸','Free','Best with IG & Muse']].forEach(function(x){var d=el('div');d.appendChild(el('b',null,x[0]+' '+x[1]));d.appendChild(el('small',null,x[2]));sts.appendChild(d);});a.appendChild(sts);
 // 13 Dec 2026 (asked by Jared): the same player as psycheai.io's front page. Silent on a loop while it's on screen;
 // "Tap for sound" plays it from the top with sound; a bar across the foot: play/pause, the time, a bar to move
 // through it, mute, and full screen (on a phone it expands over the page instead).
 var f=el('div','p-reel-f'),v=document.createElement('video');v.className='p-reel';v.src='/party/reel.mp4';v.poster='/party/reel.jpg';
 v.muted=true;v.loop=true;v.preload='metadata';v.setAttribute('muted','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
 v.setAttribute('disablepictureinpicture','');v.setAttribute('disableremoteplayback','');v.setAttribute('aria-label','Psyche Party video');f.appendChild(v);
 var snd=el('button','p-reel-snd','🔊 Tap for sound');snd.type='button';f.appendChild(snd);
 var bar=el('div','p-reel-bar'),row=el('div','p-reel-row');bar.appendChild(row);
 var mk=function(){var b=document.createElement('button');b.type='button';b.className='p-hv';row.appendChild(b);return b;};
 var pl=mk(),tm=el('span','p-reel-time');row.appendChild(tm);
 var sk=document.createElement('input');sk.type='range';sk.className='p-reel-seek';sk.min='0';sk.max='1000';sk.step='1';sk.value='0';sk.setAttribute('aria-label','Position in the video');row.appendChild(sk);
 var mu=mk(),fs=mk();f.appendChild(bar);
 var IC={play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',pause:'<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
  muted:'<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  sound:'<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',shrink:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'};
 var ico=function(b,n,l){b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+IC[n]+'</svg>';b.setAttribute('aria-label',l);b.title=l;};
 var clk=function(x){x=Math.max(0,Math.floor(isFinite(x)?x:0));return Math.floor(x/60)+':'+('0'+x%60).slice(-2);};
 var fsEl=function(){return document.fullscreenElement||document.webkitFullscreenElement;};
 var bigOn=function(){return f.className.indexOf('is-big')>=0;};
 var bigH=false,setBig=function(o,fromBack){f.className='p-reel-f'+(o?' is-big':'');document.documentElement.classList.toggle('p-reel-open',o);
  // A phone's Back closes the expanded player, as on the front page: one history entry while it's open, same address.
  if(o&&!bigH){try{history.pushState({pReel:1},'',location.href);bigH=true;}catch(x){}}else if(!o&&bigH){bigH=false;if(!fromBack)history.back();}paint();};
 window.addEventListener('popstate',function(){if(bigOn())setBig(false,true);else bigH=false;});
 var held=false,on=false,go=function(){var r=v.play();if(r&&r.catch)r.catch(function(){});};
 var paint=function(){snd.hidden=!v.muted;ico(pl,v.paused?'play':'pause',v.paused?'Play':'Pause');ico(mu,v.muted?'muted':'sound',v.muted?'Turn sound on':'Mute');
  var full=fsEl()===f||bigOn();ico(fs,full?'shrink':'expand',full?'Exit full screen':'Full screen');};
 var tick=function(){var d=v.duration;if(isFinite(d)&&d>0&&document.activeElement!==sk)sk.value=String(Math.round(v.currentTime/d*1000));
  tm.textContent=clk(v.currentTime)+' / '+(isFinite(d)?clk(d):'–:––');};
 var loop_=function(){tick();if(!v.paused)requestAnimationFrame(loop_);};
 var loud=function(){held=false;v.muted=false;v.loop=false;v.currentTime=0;go();paint();};
 snd.onclick=function(e){e.stopPropagation();loud();};
 v.onclick=function(){if(v.muted)loud();else if(v.paused){held=false;go();}else{held=true;v.pause();}};
 pl.onclick=function(){if(v.paused){held=false;go();}else{held=true;v.pause();}};
 mu.onclick=function(){if(v.muted)loud();else{v.muted=true;paint();}};
 sk.oninput=function(){var d=v.duration;if(isFinite(d)&&d>0)v.currentTime=Number(sk.value)/1000*d;tick();};
 fs.onclick=function(){if(bigOn()){setBig(false);return;}
  if(fsEl()){var l=(document.exitFullscreen||document.webkitExitFullscreen).call(document);if(l&&l.catch)l.catch(function(){});return;}
  if(v.muted)loud();
  // A phone, or anything without real full screen for an element, expands the player over the page instead.
  if((window.matchMedia&&matchMedia('(pointer: coarse)').matches)||!(f.requestFullscreen||f.webkitRequestFullscreen)){setBig(true);return;}
  try{var q=f.requestFullscreen?f.requestFullscreen():f.webkitRequestFullscreen();if(q&&q.catch)q.catch(function(){setBig(true);});}catch(x){setBig(true);}};
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&bigOn())setBig(false);});
 document.addEventListener('fullscreenchange',paint);document.addEventListener('webkitfullscreenchange',paint);
 ['play','pause','volumechange'].forEach(function(n){v.addEventListener(n,paint);});
 v.addEventListener('play',function(){requestAnimationFrame(loop_);});
 ['timeupdate','loadedmetadata','seeked','durationchange'].forEach(function(n){v.addEventListener(n,tick);});
 v.addEventListener('ended',function(){if(fsEl()===f){var l=(document.exitFullscreen||document.webkitExitFullscreen).call(document);if(l&&l.catch)l.catch(function(){});}
  if(bigOn())setBig(false);v.muted=true;v.loop=true;v.currentTime=0;if(on)go();paint();});
 if('IntersectionObserver' in window)new IntersectionObserver(function(es){on=es[es.length-1].isIntersecting;if(fsEl()===f||bigOn())return;if(!on)v.pause();else if(v.muted&&!held)go();},{threshold:0.5}).observe(v);
 else go();
 paint();tick();
 var tabs=el('div','p-reel-tabs');[['🎬 Trailer','/party/reel'],['📖 How to play','/party/how']].forEach(function(x,i){var b=el('button',i?null:'on',x[0]);b.type='button';
  b.onclick=function(){if(b.className==='on')return;[].forEach.call(tabs.children,function(c){c.className='';});b.className='on';held=false;v.muted=true;v.loop=true;v.src=x[1]+'.mp4';v.poster=x[1]+'.jpg';sk.value='0';go();paint();tick();};tabs.appendChild(b);});
 a.appendChild(tabs);a.appendChild(f);
 // 13 Dec 2026 (asked by Jared): the three points, reworded.
 var ul=el('ul','p-how');[['🎯','Made for who you really are.','Every question comes from your own Instagram, written by Muse, or typed by you. No deck of strangers\' trivia.'],
  ['🫶','Grow closer to your people.','See who really knows you, and learn what you never knew about your friends and family.'],
  ['🔒','Private to you.','Your Instagram is read in your own Muse account and stays there. Your party only sees your questions.']]
  .forEach(function(x){var li=el('li');li.appendChild(el('span','p-how-i',x[0]));var t=el('span');t.appendChild(el('b',null,x[1]));t.appendChild(document.createTextNode(' '+x[2]));li.appendChild(t);ul.appendChild(li);});a.appendChild(ul);
      // 13 Dec 2026 (asked by Jared): "Best with IG & Muse" is under Free; no line here
 m0.parentNode.insertBefore(a,m0.nextSibling);partyGuide(a);}
// The key a knocking page and a page in the party share (ECDH P-256), for the party's code only.
function newPair(){var kp;return crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']).then(function(k){kp=k;return crypto.subtle.exportKey('raw',k.publicKey);}).then(function(raw){return {priv:kp.privateKey,pub:b64e(new Uint8Array(raw))};});}
function shared(priv,pubT){return crypto.subtle.importKey('raw',b64d(pubT),{name:'ECDH',namedCurve:'P-256'},false,[]).then(function(pk){return crypto.subtle.deriveBits({name:'ECDH',public:pk},priv,256);})
 .then(function(bits){return crypto.subtle.digest('SHA-256',cat(te.encode('psyche|knock|'),new Uint8Array(bits)));}).then(function(b){return new Uint8Array(b);});}
// A room code typed: knock, and wait for a page in the party to send its code, locked to this page's key.
function knockIn(v,b,nm0){var c=String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==5){alert('The room code is 5 letters and numbers.');return;}
 var wn=$('p-knock-wait');if(wn)wn.remove();
 var again=function(msg){var w_=$('p-knock-wait');if(w_)w_.remove();b.disabled=false;b.textContent='Join';if(msg)alert(msg);};b.disabled=true;b.textContent='Joining…';var pair;
 newPair().then(function(x){pair=x;return post('/party/knock/'+c,{pub:pair.pub});}).then(function(o){if(o.error)return again(o.error);var t0=Date.now();
  // 15 Dec 2026 (asked by Jared): the host lets them in, seeing their first name, locked to the host's page key.
  if(o.hpub)shared(pair.priv,o.hpub).then(function(sk){return seal({name:nm0},sk);}).then(function(bx){return post('/party/knock/'+c+'/'+o.k,{nb:bx});}).catch(function(){});
  var w_=el('div','p-knock-wait');w_.id='p-knock-wait';w_.appendChild(el('p',null,'Waiting for the host to let you in…'));var cr_=document.querySelector('.p-coderow');if(cr_)cr_.parentNode.insertBefore(w_,cr_.nextSibling);
  (function wait(){fetch(API+'/party/knock/'+c+'/'+o.k,{cache:'no-store'}).then(function(r){return r.json();}).then(function(w){
    if(w.ans)return shared(pair.priv,w.ans.pub).then(function(sk){return open(w.ans.box,sk);}).then(function(x){if(!x||!/^[A-Za-z0-9_-]{22}$/.test(String(x.code||'')))return again('That didn\'t work. Type the code again.');
     var seat=seatGet(x.code);if(seat&&seat.pid&&seat.tok){location.replace('#'+x.code+'.'+seat.pid+'.'+seat.tok);start(x.code,seat.pid,seat.tok);}else{location.replace('#party.'+x.code);joinView(x.code,nm0);}});
    if(w.error||Date.now()-t0>115000)return again(w.error||'The host didn\'t answer. Ask them to open the party page, then try again.');
    setTimeout(wait,1500);}).catch(function(){setTimeout(wait,2500);});})();})
 .catch(function(){again('That didn\'t work. Check your connection and try again.');});}
// A knock on this party: any page in it answers with the party's code, locked to the knocking page (lib/party.js letin).
// 15 Dec 2026 (asked by Jared): only the host's page answers, once the host taps Let in, seeing who is joining: their
// first name, locked to this page's own key (hpub), which the server never can open.
function hostKey(d){if(TV||d.host!==me||hpubSent)return;hpubSent=true;newPair().then(function(x){hpair=x;return post('/party/act/'+id,{pid:me,tok:tok,act:'hpub',k:x.pub});}).catch(function(){hpubSent=false;});}
function knockName(kn){if(!kn.nb||!hpair)return Promise.resolve('');return shared(hpair.priv,kn.pub).then(function(sk){return open(kn.nb,sk);}).then(function(x){return first((x&&x.name)||'');}).catch(function(){return '';});}
function letIn(d){hostKey(d);usfSync(d);usAsk(d);var live={};(d.knocks||[]).forEach(function(k){live[k.k]=1;});var o0=$('p-knock');if(o0&&!live[o0.dataset.k])o0.remove();
 if(TV||!d.knocks||!d.knocks.length||mine_().gone||d.host!==me||$('p-knock'))return;var kn=d.knocks.filter(function(k){return !letting[k.k];})[0];if(!kn)return;
 // Their name comes a moment after the knock: wait for it up to 4 s.
 var seen=knockSeen[kn.k]||(knockSeen[kn.k]=Date.now());if(!kn.nb&&hpair&&Date.now()-seen<4000){setTimeout(function(){if(data)letIn(data);},4100-(Date.now()-seen));return;}letting[kn.k]=1;
 knockName(kn).then(function(nm_){var o=el('div','p-modal'),c=el('div','p-modal-card');o.id='p-knock';o.dataset.k=kn.k;c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
  var close=function(){if(o.parentNode)o.parentNode.removeChild(o);setTimeout(function(){if(data)letIn(data);},100);};
  c.appendChild(el('h3',null,'🚪 '+(nm_||'Someone')+' is joining with the room code'));c.appendChild(el('p',null,'Let them in?'));
  var row=el('div','p-row');row.appendChild(btn('No',function(){close();act('deny',kn.k);},'ghost'));
  row.appendChild(btn('Let in',function(){close();var pair;newPair().then(function(x){pair=x;return shared(pair.priv,kn.pub);}).then(function(sk){return seal({code:code},sk);})
   .then(function(bx){return post('/party/act/'+id,{pid:me,tok:tok,act:'letin',k:kn.k,ans:{pub:pair.pub,box:bx}});}).catch(function(){});}));
  c.appendChild(row);document.body.appendChild(o);buzz([60,40,60]);});}
function start(c,p,t){noAbout();code=c;me=p;tok=t;(t?sha(t):Promise.resolve(null)).then(function(b){pk=b?hex(b).slice(0,16):'';return keyFor('party-id',code);}).then(function(k){id=hex(k);return keyFor('party',code);}).then(function(k){key=k;poll();})
 .catch(function(){fail('This party couldn\'t be opened. Reload the page.');});}

function joinView(c,nm0){noAbout();var m0=$('p-main'),kid,kbox;
 keyFor('party-id',c).then(function(k){kid=hex(k);return keyFor('party',c);}).then(function(k){kbox=k;return fetch(API+'/party/data/'+kid,{cache:'no-store'});})
 .then(function(r){return r.json();}).then(function(d){if(d.error){fail(d.error);return;}if(d.state.phase==='end'){fail('This party has ended. Ask your friend for a new one.');return;}return open(d.players[0].box,kbox).then(function(b){
  var host=(b&&b.name)||'Your friend';m0.innerHTML='';head(host+' invited you 🎉',d.state.phase!=='lobby'?'Game on: join and guess.':'How well do you know each other?');
  var inp=el('input','p-name');inp.placeholder='Your first name';inp.maxLength=20;inp.autocomplete='given-name';m0.appendChild(inp);
  var go=btn('Join the party 🎉',function(){var n=first(inp.value);if(!n){inp.focus();return;}go.disabled=true;
   var t=rnd(),cl=rnd();seal({name:n,character:'',qs:[]},kbox).then(function(bx){return fetch(API+'/party/join/'+kid,{method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body:JSON.stringify({box:bx,tok:t,claim:cl})});})
   .then(function(r){return r.json();}).then(function(o){if(o.error){go.disabled=false;alert(o.error);return;}seatSet(c,{pid:o.pid,tok:t,claim:cl});location.replace('#'+c+'.'+o.pid+'.'+t);start(c,o.pid,t);})
   .catch(function(){go.disabled=false;alert('That didn\'t work. Check your connection and try again.');});});
  inp.onkeydown=function(e){if(e.key==='Enter')go.click();};m0.appendChild(go);
  // 15 Dec 2026: let in by room code, with their first name already typed: straight in.
  if(nm0){inp.value=nm0;go.click();}
});})
 .catch(function(){fail('This party couldn\'t be opened. Check your connection and reload.');});}

// Polling with this player's place is how the game knows whose page is open; closing it says "bye" (lib/party.js).
// 10 Dec 2026 (asked by Jared: taps reached the other phones slowly): every second, sending the last game's fingerprint,
// so an unchanged game comes back as a few bytes.
// 11 Dec 2026 (asked by Jared: faster, and taps that sometimes didn't count): with the page in view the server holds the
// request until the game changes (w=1), so a move shows on every phone in about one round trip; a redraw waits while a
// finger is down, so the button being tapped isn't swapped out from under it.
document.addEventListener('pointerdown',function(){pressing=true;},true);
['pointerup','pointercancel'].forEach(function(e){document.addEventListener(e,function(){pressing=false;if(drawDue)setTimeout(function(){if(drawDue&&!pressing){drawDue=false;draw();}},60);},true);});
function redraw(){if(pressing){drawDue=true;return;}drawDue=false;draw();}
// 11 Dec 2026 (Jared's party, twice, the turn player's screen off): the turn's question settles by time alone when that
// phone can't pick it, which changes no version, so the other phones never redrew past "Picking a question…" (their own
// 4-second redraw skipped once the settled data had come in first). They now redraw when it settles, and the timer
// redraws whatever came in. Also: 11 Dec 2026 (Jared's party: "the next question was just loading and it was stuck there forever… until we tapped"): a
// held check the network dropped without a word never ended, so this phone stopped checking. Each check now gives up
// after 20 seconds (the server answers a held one within 12), and coming back to the page cuts a stale one short.
function poll(){var w=!document.hidden&&lastH,ac=typeof AbortController==='function'?new AbortController():null,to=setTimeout(function(){if(ac)ac.abort();},20000);pollAc=ac;
 fetch(API+'/party/data/'+id+'?p='+me+(pk?'&k='+pk:'')+(lastH?'&h='+lastH:'')+(w?'&w=1':''),ac?{cache:'no-store',signal:ac.signal}:{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
  pollErr=0;if(d.same)return;if(d.error){fail(d.error);return;}lastH=d.h||'';var was=data&&data.state;return openAll(d).then(function(){data=d;letIn(d);var aw=awaySig();if((d.state.ver!==shownVer||aw!==shownAway||(was&&was.phase==='question'&&d.state.phase==='question'&&!was.settled&&d.state.settled))&&!typing(d))redraw();});
 }).catch(function(){pollErr++;}).then(function(){clearTimeout(to);pollAc=null;setTimeout(poll,document.hidden?4000:pollErr?Math.min(4000,1000*pollErr):(w?0:250));});}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&pollAc)pollAc.abort();});
window.addEventListener('online',function(){if(pollAc)pollAc.abort();});
// Each player's box is opened once (again only if it changed: they rejoined with new questions).
// 15 Dec 2026 (security review): the host's whole list of gifted friends comes only to the host's page (act 'fbox');
// every other phone gets a friend's questions once the host matches them, sealed again for the room by the host's page.
function openAll(d){var f=d.friends,fr=Promise.resolve();
 if(f&&d.host===me&&f.v!==friendsT)fr=post('/party/act/'+id,{pid:me,tok:tok,act:'fbox'}).then(function(o){if(!o||!o.box)return;return open(o.box,key).then(function(b){friendsT=f.v;friendsL=(b&&Array.isArray(b.friends))?b.friends:[];});}).catch(function(){});
 else if(f&&d.host!==me){if(friendsT!=='slots'){friendsT='slots';friendsL=[];slotT={};}var sl=f.slots||{};
  friendsL.forEach(function(_,s){if(!sl[s]){delete friendsL[s];delete slotT[s];}});
  fr=Promise.all(Object.keys(sl).map(function(s){var bx=sl[s];if(slotT[s]===bx.t)return null;return open(bx,key).then(function(b){slotT[s]=bx.t;if(b&&Array.isArray(b.qs))friendsL[+s]=b;});}));}
 return fr.then(function(){if(f&&d.host===me)backfill(f);return openAll_(d);});}
function sealFriend(s){var F=friendsL[s];return F?seal({h:F.h,qs:F.qs},key):Promise.resolve(null);}
function matchFriend(s,pid){sealFriend(s).then(function(bx){if(bx)act('friend',{s:s,p:pid},bx);});}
// A match made before this change has no questions of its own for the room yet: the host's page seals them in, once.
function backfill(f){Object.keys(f.by||{}).forEach(function(s){if((f.slots||{})[s]||fslotSent[s]||!friendsL[s])return;fslotSent[s]=1;
 sealFriend(+s).then(function(bx){if(bx)post('/party/act/'+id,{pid:me,tok:tok,act:'fslot',k:+s,box:bx});});});}
function openAll_(d){return Promise.all(d.players.map(function(p){var was=people[p.pid];if(!p.box){if(!was)people[p.pid]={t:null,name:'Someone',character:'',qs:[],hand:[]};return null;}
  var one=was&&was.t===p.box.t?Promise.resolve():open(p.box,key).then(function(b){people[p.pid]={t:p.box.t,name:(b&&b.name)||'Player '+p.pid.slice(1),character:(b&&b.character)||'',why:(b&&typeof b.why==='string'&&b.why.slice(0,160))||'',line:(b&&typeof b.line==='string'&&b.line.slice(0,80))||'',first:!!(b&&b.first),st:(b&&b.st&&typeof b.st==='object'&&!Array.isArray(b.st)?b.st:null),us:(b&&b.us&&typeof b.us==='object'&&!Array.isArray(b.us)?b.us:null),qs:(b&&b.qs)||[],hand:(was&&was.hand)||[],ht:was&&was.ht};});
  // Their answers to the prompts (release 293), in a box of their own.
  return one.then(function(){var P=people[p.pid];if(!p.hbox||P.ht===p.hbox.t)return null;return open(p.hbox,key).then(function(h){P.ht=p.hbox.t;P.hand=(h&&Array.isArray(h.hand))?h.hand:[];});});}));}
// Someone typing their numbers in the same round isn't redrawn under their fingers (the keyboard would close).
function typing(d){var a=document.activeElement;return !!(a&&a.tagName==='INPUT'&&$('p-main').contains(a)&&lastPhase==='vote'&&d.state.phase==='vote'&&d.state.g===voteG);}
function nm(pid){return people[pid]?people[pid].name:'Someone';}
// 9 Dec 2026 (asked by Jared): everyone is their initials on a colour of their own during the game; characters stay
// hidden until the end screen, where each Psyche Card flips to its character (after "Who's who?").
function inits(n){var w=String(n||'?').trim().split(/\s+/);return ((w[0]||'?').charAt(0)+(w.length>1?w[w.length-1].charAt(0):'')).toUpperCase();}
function palOf(pid){var i=data?data.players.map(function(p){return p.pid;}).indexOf(pid):0;return PAL[(i<0?0:i)%PAL.length];}
function initial(pid,cls){var p=people[pid]||{},c=palOf(pid),b=el('b',cls||null,inits(p.name));b.style.background=c[0];b.style.color=c[1];return b;}
function face(pid,cls,show){var p=people[pid]||{},w;show=show||(data&&data.state.phase==='end');
 if(p.character&&show){w=el('img');w.alt='';w.src='/quiz/character/'+encodeURIComponent(p.character)+'.png';w.onerror=function(){var b=initial(pid,cls);if(w.parentNode)w.parentNode.replaceChild(b,w);};if(cls)w.className=cls;w.classList.add('p-flipin');return w;}
 return initial(pid,cls);}
// 15 Dec 2026 (asked by Jared): beside a face, always the name; their own with " · you", in the party's orange (p-me).
// 15 Dec 2026 (asked by Jared): the title already says you scored, so the +1 line names only the others (or goes).
function ptsLine(box,sc,meS,none,ic){var o=sc.filter(function(p){return p!==me;});if(meS&&!o.length)return;box.appendChild(el('p','p-pts',sc.length?(ic||'⭐')+' +1: '+o.map(function(p){return nm(p);}).join(', '):none));}
function nmL(pid,short){var t=short?String(nm(pid)).split(' ')[0]:nm(pid);return pid===me?t+' · you':t;}
function meC(pid,cls){return (cls?cls+' ':'')+(pid===me?'p-me':'');}
function playing(){return data.players.filter(function(p){return !p.gone&&!p.away;});}
function awaySig(){return data.players.filter(function(p){return p.away;}).map(function(p){return p.pid;}).join();}
function inGame(){return data.players.filter(function(p){return !p.gone;});}
function isHost(){return data.host===me;}
// Whether a player's page is closed (or they left): the game never waits on them (lib/party.js).
function off(pid){var p=data.players.find(function(x){return x.pid===pid;});return !p||p.gone||p.away;}
// A question by its number: their own (from Muse) first, then one made from each answer they added by hand.
function dp(pid){return data.players.find(function(p){return p.pid===pid;})||null;}
function qOf(pid,k){var p=people[pid];if(!p)return null;return k>=FRIEND_AT?friendQ(pid,k-FRIEND_AT):k<HAND_AT?(p.qs[k]||null):handQ(pid,k-HAND_AT);}
// Questions about friends (release 294, asked by Jared): the host's Muse wrote two about each Instagram handle the host
// added; whoever picks a handle as theirs gets them on their turn.
function slotOf(pid){var f=data&&data.friends;if(!f)return -1;for(var s in f.by)if(f.by[s]===pid)return Number(s);return -1;}
// 9 Dec 2026 (asked by Jared): where each player's questions came from, counts only: ✨ from Muse, 🎁 the host's pick
// of their Instagram handle (kept), ✍️ typed on the page (less any the host took out).
function srcOf(p){var f=data&&data.friends,sl=slotOf(p.pid),dr=(p.drop||[]).filter(function(k){return k>=HAND_AT&&k<FRIEND_AT;}).length;
 return {m:p.n||0,f:sl>=0&&f.keep[sl]===true&&!(p.n>0)?(f.n[sl]||0):0,h:Math.max(0,(p.hn||0)-dr)};}      // 11 Dec 2026: the host's step aside once their own are in
function legend(){return 'Questions: ✨ Muse · 🎁 Gifted · ✍️ Typed';}      // 11 Dec 2026 (asked by Jared): the host gifts them, from a handle
function srcLine(p){var c=srcOf(p),a=[];if(c.m)a.push('✨ '+c.m);if(c.f)a.push('🎁 '+c.f);if(c.h)a.push('✍️ '+c.h);return a.join(' · ');}
function friendQ(pid,j){var s=slotOf(pid),F=friendsL[s];if(s<0||!F||!F.qs||!F.qs[j])return null;var x=F.qs[j];return {q:x.q,o:x.o,a:x.a,f:x.f,k:'friend'};}
function friendKept(){var s=slotOf(me),f=data&&data.friends;return s>=0&&f.keep[s]===true?f.n[s]:0;}
function freeFriends(){var f=data&&data.friends;if(!f)return [];var out=[];for(var s=0;s<f.n.length;s++)if(f.by[s]===undefined&&friendsL[s])out.push(s);return out;}
function handleOf(s){return '@'+String((friendsL[s]||{}).h||'');}
// (Before 11 Dec 2026 each player picked "Which one is you?"; now the host matches handles, below.)
// by Jared): the pick keeps the questions, with no Keep or Remove step.
// 11 Dec 2026 (asked by Jared): only the host, who added the handles, matches them, in a pop-up when someone new joins;
// players never pick. A player the host answers "None of these" for isn't asked about again.
// 11 Dec 2026 (asked by Jared): one pop-up per handle, once its questions are written: "Which player is @x?", with every
// player not matched yet (never the host) and Not here yet; one tap matches. It comes back when someone new joins.
// 13 Dec 2026 (asked by Jared): a match the host just tapped counts at once, before the server's answer comes back, so the
// next handle's pop-up never offers that player, and doesn't pop up a second time when the answer arrives.
function pend(){var t=Date.now(),o={p:{},s:{}};for(var k in matchPend)if(t-matchPend[k].t<15000){o.p[matchPend[k].p]=1;o.s[k]=1;}return o;}
function friendCard(box){if(!isHost()||matchOpen||data.state.phase==='end'||!data.friends)return false;
 var pd=pend(),un=playing().filter(function(x){return x.pid!==me&&!x.gone&&slotOf(x.pid)<0&&!pd.p[x.pid];});if(!un.length)return false;
 var key=un.map(function(x){return x.pid;}).join(','),s=freeFriends().filter(function(k){return !pd.s[k]&&matchSeen['h'+k]!==key;})[0];
 if(s!==undefined)matchPop(s,un,key);return false;}
function matchPop(s,un,key){matchSeen['h'+s]=key;matchOpen=true;var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){matchOpen=false;if(o.parentNode)o.parentNode.removeChild(o);};
 c.appendChild(el('h3',null,'🎁 Your gift for '+handleOf(s)+' is ready'));c.appendChild(el('p',null,'Which player is '+handleOf(s)+'?'));
 var col=el('div','p-friends');un.forEach(function(x){col.appendChild(btn(nm(x.pid),function(){close();matchPend[s]={p:x.pid,t:Date.now()};matchFriend(s,x.pid);setTimeout(function(){if(data)friendCard(null);},150);toast('🎁 '+handleOf(s)+' is '+nm(x.pid));},'ghost'));});
 // 12 Dec 2026 (Jared's sixth host run): Not here yet goes straight on to the next handle's pop-up, without waiting for the
 // page to redraw (it only redraws when the party changes, so the second handle never came up).
 col.appendChild(btn('Not here yet',function(){close();setTimeout(function(){if(data)friendCard(null);},150);},'ghost'));c.appendChild(col);document.body.appendChild(o);}
// The host's list in the lobby, under Start (release 295, asked by Jared: "Invited"; 11 Dec 2026: "Friends you gifted questions"): each handle, whether it's been
// picked, and undo for a wrong pick, in a white box of its own under the lobby's. Never the questions.
function pickPlayer(s,un){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,'Who is '+handleOf(s)+'?'));var col=el('div','p-friends');
 un.forEach(function(x){col.appendChild(btn(nm(x.pid),function(){close();matchPend[s]={p:x.pid,t:Date.now()};matchFriend(s,x.pid);},'ghost'));});col.appendChild(btn('Not here yet',close,'ghost'));c.appendChild(col);document.body.appendChild(o);}
function friendsList(box,bare){var f=data.friends;if(!f||!isHost()||!friendsL.length)return;var w=el('div','q-glass p-invited');if(!bare)w.appendChild(el('b',null,'🎁 Friends you gifted questions'));var ul=el('ul','p-hand-list');
 f.n.forEach(function(n,s){var li=el('li'),by=f.by[s],sp=el('span',null,handleOf(s));sp.appendChild(el('small',null,by===undefined?'Not matched yet':'✓ '+nm(by)));li.appendChild(sp);
  var un=playing().filter(function(x){return x.pid!==me&&!x.gone&&slotOf(x.pid)<0;});
  if(by===undefined&&un.length){var m=el('button','p-fr-m','Match');m.onclick=function(){pickPlayer(s,un);};li.appendChild(m);}
  var askedF=by!==undefined&&data.state.history.some(function(r){return r.hot===by&&r.q>=FRIEND_AT;});      // 15 Dec 2026: no undo once one is asked
  if(by!==undefined&&!askedF){var x=el('button',null,'✕');x.setAttribute('aria-label','Undo this pick');x.onclick=function(){ask('Undo '+nm(by)+'\'s pick?',handleOf(s)+' is free to pick again.','Undo','Keep it',function(){delete matchPend[s];act('unfriend',s);},true);};li.appendChild(x);}ul.appendChild(li);});
 w.appendChild(ul);box.appendChild(w);}
// The same on every phone: a seeded order (the party's code, the player and the answer), and only answers and players
// that were in before theirs, so nothing changes once it's asked (release 293).
function hash32(t){var h=2166136261;for(var i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function seeded(arr,seed){var a=arr.slice(),h=hash32(seed);for(var i=a.length-1;i>0;i--){h=Math.imul(h^(h>>>15),2246822507)>>>0;var j=h%(i+1),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function same(a,b){return String(a).trim().toLowerCase()===String(b).trim().toLowerCase();}
function handQ(pid,j){var P=people[pid],D=dp(pid);if(!P||!P.hand||!P.hand[j]||!D)return null;var x=P.hand[j],pr=PROMPTS.filter(function(r){return r[0]===x.k;})[0];if(!pr)return null;
 var at=D.hs[j]||0,seed=code+'|'+pid+'|'+j,others=data.players.filter(function(p){return p.pid!==pid&&(p.at||0)<=at;});
 // Who among us: their name and three others who were in by then (with only two others, each guesser knows it isn't them: a coin toss).
 if(others.length>=3&&hash32(seed+'|shape')%2===0){var o=seeded([pid].concat(seeded(others.map(function(p){return p.pid;}),seed+'|who').slice(0,3)),seed+'|o');
  return {q:pr[3].replace('{a}',x.a),o:o.map(nm),a:o.indexOf(pid),k:'among'};}
 // About them: others' answers to the same prompt, from before theirs and not taken out, then the bank.
 var w=[];data.players.forEach(function(p){var Q=people[p.pid];if(p.pid===pid||!Q||!Q.hand)return;Q.hand.forEach(function(y,i){
  if(y.k===x.k&&(p.hs[i]||0)<at&&(p.drop||[]).indexOf(HAND_AT+i)<0&&!same(y.a,x.a)&&!w.some(function(z){return same(z,y.a);}))w.push(y.a);});});
 w=seeded(w,seed+'|w').slice(0,3);seeded(pr[4],seed+'|b').forEach(function(b){if(w.length<3&&!same(b,x.a)&&!w.some(function(z){return same(z,b);}))w.push(b);});
 var o2=seeded([x.a].concat(w),seed+'|o'),a2=o2.indexOf(x.a);return {q:pr[2].replace('{name}',P.name),o:o2.map(cap1),a:a2,k:'hand'};}
// 9 Dec 2026 (asked by Jared): a typed option starts with a capital, like the rest ("snoring" shows as "Snoring").
function cap1(t){t=String(t||'');return t.charAt(0).toUpperCase()+t.slice(1);}
// 11 Dec 2026: a tap while another is on its way is sent next (actQ), never dropped.
function act(a,k,bx){if(busy){if(actQ.length<3)actQ.push([a,k,bx]);return;}busy=true;buzz(15);fetch(API+'/party/act/'+id,{method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body:JSON.stringify({pid:me,tok:tok,act:a,k:k,v:k,box:bx,q:data&&data.state.q,g:data&&data.state.g})})
 .then(function(r){return r.json();}).then(function(d){busy=false;if(d.state&&data){data.state=d.state;if(!actQ.length)redraw();}if(a==='leave'||a==='back'||a==='friend'||a==='unfriend'||a==='copied')shownVer=-1;      // the friends list changed too: the next poll redraws with it
 if(d.error&&!d.state&&!actQ.length)alert(d.error);}).catch(function(){busy=false;}).then(function(){var n=actQ.shift();if(n)act(n[0],n[1],n[2]);});}

// Points, from the history (release 293, asked by Jared: points, not drinks): a right guess +1; the hot seat +1 when
// they stump most of the guessers (9 Dec 2026, asked by Jared: 1 point, not 1 a friend; 10 Dec 2026: most, not anyone,
// so one wrong guess of two doesn't score); +1 to whoever a group round picks; cards carry no points (since 10 Dec 2026).
// 15 Dec 2026 (asked by Jared): the first right answer to a question scores 2 (the others 1), by the times the server
// kept (r.ms: how long after the options showed each answer came in; a changed answer counts from its change).
// The bonus is one point over the next right answer: alone in getting it right, the first is just +1.
function firstRight(r,q){if(!r||!r.ms||!q)return null;var best=null,n=0;Object.keys(r.a||{}).forEach(function(pid){if(r.a[pid]===q.a){n++;if(r.ms[pid]!=null&&(best===null||r.ms[pid]<r.ms[best]))best=pid;}});return n>=2?best:null;}
function tallies(hist){var pts={},right={},wrongs={},asked={},missed={},picked={},dared={},passed={};
 data.players.forEach(function(p){[pts,right,wrongs,asked,missed,picked,dared,passed].forEach(function(o){o[p.pid]=0;});});
 var add=function(o,pid,n){o[pid]=(o[pid]||0)+n;};
 (hist||data.state.history).forEach(function(r){if(r.ww){Object.keys(r.a||{}).forEach(function(pid){wwMarks(r,pid).forEach(function(ok){if(ok){add(right,pid,1);add(pts,pid,1);}});});return;}if(r.g!==undefined){groupScorers(r).forEach(function(pid){add(pts,pid,1);});var n=r.n||{};if(kindOf(r.g)==='who')Object.keys(n).forEach(function(pid){add(picked,pid,n[pid]);});return;}
  var q=qOf(r.hot,r.q);if(!q)return;var wrong=0,fr=firstRight(r,q);Object.keys(r.a||{}).forEach(function(pid){if(r.a[pid]===q.a){add(right,pid,1);add(pts,pid,pid===fr?2:1);}else{wrong++;add(wrongs,pid,1);}});
  add(pts,r.hot,wrong*2>Object.keys(r.a||{}).length?1:0);add(asked,r.hot,Object.keys(r.a||{}).length);add(missed,r.hot,wrong);});
 (data.state.cards||[]).forEach(function(c){var tk=(DECK[c.i]||[])[0]==='talk';if(c.ok){add(pts,c.who,1);if(!tk)add(dared,c.who,1);}else if(!tk){add(pts,c.who,-1);add(passed,c.who,1);}});
 return {pts:pts,right:right,wrongs:wrongs,asked:asked,missed:missed,picked:picked,dared:dared,passed:passed};}
// In sync: every right guess of the other's questions, and every 💞 Us round you matched, out of all of them.
function syncOf(){var hit=0,all=0;data.state.history.forEach(function(r){if(r.ww)return;if(r.g!==undefined){if(kindOf(r.g)==='us'){all++;if(groupScorers(r).length)hit++;}if(kindOf(r.g)==='usf'){var sc_=groupScorers(r);Object.keys(r.by||{}).forEach(function(p){all++;if(sc_.indexOf(p)>=0)hit++;});}return;}
 var q=qOf(r.hot,r.q);if(!q)return;Object.keys(r.a||{}).forEach(function(pid){all++;if(r.a[pid]===q.a)hit++;});});return all?Math.round(100*hit/all):0;}
// 15 Dec 2026 (asked by Jared): streaks, right guesses in a row on players' turns (a miss or no answer ends one; their
// own turns don't count), and how each player moved on the scoreboard with the last reveal. Neither for a couple.
function streakOf(pid){var n=0;if(data.mode==='couple')return 0;data.state.history.forEach(function(r){if(r.g!==undefined||r.ww||r.hot===pid)return;var q=qOf(r.hot,r.q);if(!q)return;n=(r.a||{})[pid]===q.a?n+1:0;});return n;}
function ranks(t){var all=data.players.filter(function(p){return !p.gone;}).map(function(p){return p.pid;}).sort(function(a,b){return (t.pts[b]-t.pts[a])||(t.right[b]-t.right[a]);}),o={};all.forEach(function(pid,i){o[pid]=i;});return o;}
function moves(){var st=data.state,h=st.history;if(st.phase!=='reveal'||!h.length||data.mode==='couple')return {};var a=ranks(tallies(h.slice(0,-1))),b=ranks(tallies()),o={};Object.keys(b).forEach(function(pid){if(a[pid]!==undefined&&a[pid]!==b[pid])o[pid]=a[pid]-b[pid];});return o;}
function moveTag(d){return el('span','p-move '+(d>0?'up':'down'),(d>0?'▲':'▼')+Math.abs(d));}
function pt(n){return (n>0?'+':n<0?'−':'')+Math.abs(n)+(Math.abs(n)===1?' point':' points');}
// A group round's count, as the server keeps it (votes per player, never who voted for whom): the most votes scores, all on a tie.
function topVoted(n){n=n||{};var most=0;Object.keys(n).forEach(function(k){if(n[k]>most)most=n[k];});return most?Object.keys(n).filter(function(k){return n[k]===most;}):[];}
function kindOf(g){return (ROUNDS[g]||[])[0];}
// The room's average in a closest guess, from everyone's own number (the same sum the server makes).
function avgOf(r){var bg=r.by||{},ps=Object.keys(bg);return ps.length?ps.reduce(function(a,p){return a+bg[p][0];},0)/ps.length:0;}
// Who scores after a group round, as the server works it out: the most voted for "who here"; for a choice of two, the side the twist picks, everyone on a tie, nobody when all agree.
// 15 Dec 2026 (asked by Jared, README "Us rounds from Instagram"): who posts whom, from both players' locked boxes. Each
// box has its owner's handle and the people they post or who post them, hashed with the party's code, so only these two
// phones can match them. usPosted(a,b): a's posts of b, from b's tagged posts (a posted them) and a's own @mentions of b.
function usRow(a,b){var u=(people[a]||{}).us,v=(people[b]||{}).us;if(!u||!v||!Array.isArray(u.p)||typeof v.me!=='string')return null;for(var i=0;i<u.p.length;i++){if(Array.isArray(u.p[i])&&u.p[i][0]===v.me)return u.p[i];}return null;}
function usPosted(a,b){var x=usRow(b,a)||[],y=usRow(a,b)||[],m=/^\d{4}-\d{2}$/;return {n:Math.max(+x[1]||0,+y[4]||0),f:[x[2],y[5]].filter(function(v){return m.test(v||'');}).sort()[0]||''};}
function usFacts(){var ps=inGame().map(function(p){return p.pid;});if(data.mode!=='couple'||ps.length!==2)return null;var A=ps[0],B=ps[1],a=usPosted(A,B),b=usPosted(B,A);
 return {a:A,b:B,na:a.n,nb:b.n,fa:a.f,fb:b.f,more:a.n!==b.n?(a.n>b.n?A:B):null,first:a.f&&b.f&&a.f!==b.f?(a.f<b.f?A:B):null};}
function usAns(g){var R=ROUNDS[g]||[],F=usFacts();return R[0]==='usf'&&F?F[R[2]]||null:null;}
function usfSync(d){if(TV||d.host!==me||d.mode!=='couple'||d.state.phase==='end')return;var F=usFacts();if(!F)return;
 var ks=[];ROUNDS.forEach(function(R,i){if(R[0]==='usf'&&F[R[2]])ks.push(i);});var j=JSON.stringify(ks);if(j===JSON.stringify(d.usf||[])||j===usfSent)return;usfSent=j;post('/party/act/'+id,{pid:me,tok:tok,act:'usf',k:ks}).catch(function(){usfSent='';});}
// 15 Dec 2026 (asked by Jared): with Couples on, everyone without the Us part yet is asked once to paste their line into
// Muse (again): Muse then reads who posts whom for the Us rounds (party_us_again in the skill). Asked once another
// pop-up (such as "Where are you two?") is closed.
function usAsk(d){if(TV||d.mode!=='couple'||d.state.phase==='end'||!people[me]||people[me].us)return;var mp=d.players.filter(function(p){return p.pid===me;})[0];
 if(!mp||mp.gone||!(mp.n||mp.coming))return;      // only someone who copied their line or has questions from Muse
 if(document.querySelector('.p-modal,.p-fin')){if(!usAskT)usAskT=setTimeout(function(){usAskT=0;if(data)usAsk(data);},1500);return;}var k='psyche-us-'+code;try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1');}catch(e){return;}
 var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,'💞 Date night is on'));c.appendChild(el('p','p-note p-load-note','Paste your line into Muse again'+', for two rounds about you two from Instagram.'));
 museSteps(c);c.appendChild(btn('Later',close,'ghost'));document.body.appendChild(o);}
function usMonth(m){var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];return M[+m.slice(5,7)-1]+' '+m.slice(0,4);}
function usfVoted(st,box,fresh,r,R){var by=r.by||{},ans=usAns(r.g),F=usFacts(),mineOk=ans&&by[me]===ans;
 head(!ans?'💞 Us':mineOk?'🎉 You got it! +1':by[me]?'😅 Not quite':'⌛ You didn\'t pick',ans?(ans===me?'It\'s you.':'It\'s '+nm(ans)+'.'):'');
 if(fresh){if(mineOk)burst(80);else buzz(40);}
 var w=el('div','p-card');w.appendChild(el('span','p-kick','💞 Us · from Instagram'));w.appendChild(el('p',null,R[1]));box.appendChild(w);
 if(F){var line=function(p,n,f){var o=p===F.a?F.b:F.a;return R[2]==='more'?nm(p)+' has posted '+nm(o)+' '+n+(n===1?' time':' times'):nm(p)+' first posted '+nm(o)+(f?' in '+usMonth(f):': not yet');};
  var ol=el('ol','p-board p-votes');[[F.a,F.na,F.fa],[F.b,F.nb,F.fb]].forEach(function(x){var li=el('li',x[0]===ans?'top':null);li.appendChild(face(x[0]));li.appendChild(el('span',null,line(x[0],x[1],x[2])));ol.appendChild(li);});box.appendChild(ol);}
 box.appendChild(el('p','p-note','From who tagged or @mentioned whom on Instagram.'));}
function groupScorers(r){if(!r||r.g===undefined)return [];if(kindOf(r.g)==='usf'){var ua=usAns(r.g),bf=r.by||{};return ua?Object.keys(bf).filter(function(p){return bf[p]===ua;}):[];}if(kindOf(r.g)==='nums'){var N=numsOf(r.g,r),by=r.by||{};return N?Object.keys(by).filter(function(p){return N.ans.indexOf(by[p])>=0;}):[];}if(kindOf(r.g)==='who')return [];
 if(kindOf(r.g)==='us'){var bu=r.by||{},pu=Object.keys(bu);return pu.length>=2&&pu.every(function(p){return bu[p]===bu[pu[0]];})?pu:[];}
 if(kindOf(r.g)==='crowd'){var by_=r.by||{},c_={},most_=0;Object.keys(by_).forEach(function(p){c_[by_[p]]=(c_[by_[p]]||0)+1;if(c_[by_[p]]>most_)most_=c_[by_[p]];});return most_<2?[]:Object.keys(by_).filter(function(p){return c_[by_[p]]===most_;});}
 if(kindOf(r.g)==='guess'){var bg=r.by||{},ps=Object.keys(bg);if(!ps.length)return [];var av=avgOf(r),best=Infinity;ps.forEach(function(p){best=Math.min(best,Math.abs(bg[p][1]-av));});return ps.filter(function(p){return Math.abs(bg[p][1]-av)===best;});}var by=r.by||{},a=Object.keys(by).filter(function(p){return by[p]==='a';}),b=Object.keys(by).filter(function(p){return by[p]==='b';});
 // The side the twist draws (10 Dec 2026, asked by Jared: back to this, not a second call).
 var d=r.d||'small';if(d==='a')return a;if(d==='b')return b;if(a.length===b.length)return a.concat(b);
 if(d==='big')return a.length>b.length?a:b;return !a.length||!b.length?[]:a.length<b.length?a:b;}
function stumped(r){var q=qOf(r.hot,r.q);if(!q)return {wrong:[],all:false};var wrong=Object.keys(r.a||{}).filter(function(pid){return r.a[pid]!==q.a;});
 var n=Object.keys(r.a||{}).length;return {wrong:wrong,all:!wrong.length&&n>0,win:wrong.length*2>n};}

// One card per screen, one message per card (asked by Jared): its title first, then what to do; nothing in the purple above.
function head(t,s){var b=$('p-main');var h=el('h2','p-title',t);b.insertBefore(h,b.firstChild);if(s){var p=el('p','p-sub',s);b.insertBefore(p,h.nextSibling);}}
function tally(){var b=$('p-tally');if(!data||data.state.phase==='lobby'){b.hidden=true;return;}var held=revealHeld(),n=tallies(held?data.state.history.slice(0,-1):null).pts[me]||0;b.hidden=false;b.textContent=(isHost()?'👑 Host · ':'')+'⭐ '+n+(Math.abs(n)===1?' point':' points');
 if(held)return;var mv=moves()[me];if(mv)b.appendChild(moveTag(mv));var sk=streakOf(me);if(sk>=3)b.appendChild(document.createTextNode(' · 🔥'+sk));}
// 13 Dec 2026 (asked by Jared): a player whose phone or screen went off stays in the lobby, faded and marked away,
// rather than vanishing; only someone who left is gone.
// 15 Dec 2026 (asked by Jared): a friend arriving in the lobby pops in, with a little burst, on every phone.
function people_(box){var row=el('div','p-people'),arrived=0;inGame().forEach(function(p){var c=el('div','p-person'+(p.away?' p-away':''));if(knownP&&!knownP[p.pid]&&p.pid!==me&&data.state.phase==='lobby'){c.className+=' p-arrive';arrived++;}c.appendChild(face(p.pid));c.appendChild(el('span',null,nm(p.pid)||'You'));c.appendChild(el('small',null,p.away?'away':(p.pid===data.host?'host':'player')+(p.pid===me?' · you':'')));if(!p.n&&(!p.web||p.coming))c.appendChild(el('em','p-loading','Loading'));var cs=srcLine(p);if(cs)c.appendChild(el('small','p-src',cs));row.appendChild(c);});box.appendChild(row);
 knownP=knownP||{};inGame().forEach(function(p){knownP[p.pid]=1;});if(arrived)setTimeout(function(){burst(45);buzz(30);},250);
 if(inGame().some(function(p){return srcLine(p);}))box.appendChild(el('p','p-legend',legend()));
}
// 11 Dec 2026 (asked by Jared: test Muse's questions without playing a game): in the lobby, a player can read their own
// questions from Muse, answers marked, on their own phone only; nobody else's.
// 11 Dec 2026 (asked by Jared): a player's preview has every question about them: from Muse, the host's from their
// Instagram handle once it's matched to them (kept), and any they typed.
function peekList(){var P=people[me]||{},out=[],f=data&&data.friends,s=slotOf(me),dr=mine_().drop||[];(P.qs||[]).forEach(function(q,k){out.push([q,k,'']);});
 if(s>=0&&f&&f.keep[s]===true&&!(mine_().n>0))for(var j=0;j<40;j++){var x=friendQ(me,j);if(!x)break;out.push([x,FRIEND_AT+j,' · 🎁 gifted']);}
 (P.hand||[]).forEach(function(_,j){var h=handQ(me,j);if(h)out.push([h,HAND_AT+j,' · ✍️ typed']);});
 return out.filter(function(e){return dr.indexOf(e[1])<0;});}      // 12 Dec 2026: one taken out in Preview is gone from it
// 14 Dec 2026 (asked by Jared): My questions opens down on the page, like the scoreboard, not as a pop-up.
function peekIn(c){var close=function(){mqOpen=false;draw();};
 var qs=peekList();
 // 14 Dec 2026 (asked by Jared): one short line: only you see them, answers in green, and the privacy link.
 var pn=el('p','p-note p-peek-n','Only you see these. Answers in green. ');var lk=el('button','p-lock-in','🔒 Private to this party');lk.onclick=privPop;pn.appendChild(lk);c.appendChild(pn);
 var done={};((data.state&&data.state.history)||[]).forEach(function(x){if(x.hot===me&&x.g===undefined&&!x.ww)done[x.q]=1;});
 var ol=el('ol','p-peek');qs.forEach(function(e){var q=e[0],k=e[1],li=el('li');li.appendChild(el('b',null,q.q+e[2]+(BUILT[q.k]?' · built':'')+(done[k]?' · ✓ asked':'')+(!done[k]&&unfit(me,k)?' · ⏸ not asked with '+({family:'Family',work:'Colleagues',couple:'Couples'}[data.mode]||''):'')));var ul=el('ul');
  (q.o||[]).forEach(function(x,i){ul.appendChild(el('li',i===q.a?'p-peek-a':null,x));});li.appendChild(ul);
  // 12 Dec 2026 (asked by Jared): take out a question they don't like, never one already asked, only after they confirm.
  if(!done[k]){var del=el('button','p-x','✕');del.onclick=(function(){ask('Remove this question?','It won\'t be asked in this party.','Remove','Keep it',function(){
   post('/party/act/'+id,{pid:me,tok:tok,act:'drop',k:k}).then(function(r){if(r&&r.error){toast(r.error);return;}var D2=mine_();D2.drop=(D2.drop||[]).concat([k]);draw();});},true);});      // 13 Dec 2026 (asked by Jared): a small ✕ in the corner, not a big button
   del.setAttribute('aria-label','Remove this question');li.appendChild(del);}
  ol.appendChild(li);});
 c.appendChild(ol);
 // 11 Dec 2026 (asked by Jared: "if the questions are repeated, give an option to add more different questions during
 // the game"): Muse writes new ones, never one already here (askedHere in bin/psyche.py).
 // 12 Dec 2026 (asked by Jared): ➕ More questions, with nothing to answer in Muse: the line ends in ".more", so the skill
 // writes new ones from their read already on that phone, none like these, and adds them after them.
 var row=el('div','p-row p-mq-row');if(mine_().web)row.appendChild(btn('➕ More from Instagram',function(){musePop(true);}));row.appendChild(btn('✍️ Type one',function(){handPop();},'ghost'));c.appendChild(row);}      // 14 Dec 2026: typing lives here. 15 Dec 2026 (asked by Jared): My questions stays open behind the pop-up

function mine_(){return data.players.find(function(p){return p.pid===me;})||{};}
// For a player with no questions of their own: how to get their turn, at the foot of the same card.
// Their own questions so far: from Muse, and answers added by hand that weren't taken out.
function handKept(){var D=mine_(),h=(people[me]&&people[me].hand)||[];return h.filter(function(x,i){return (D.drop||[]).indexOf(HAND_AT+i)<0;}).length;}
function hasQs(){return (mine_().n||0)>0||handKept()>0||friendKept()>0;}

// Out of questions (release 295, asked by Jared: "when there are no more questions left about you, have a reminder or
// popout"): once their last one has been asked, a pop-up to add more, from Muse (while Muse hasn't added theirs) or by hand.
function outPop(){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,'🎉 That was your last question'));c.appendChild(el('p',null,'Add more for another turn.'));var row=el('div','p-row');
 if(canMuse())row.appendChild(btn('📸 Instagram through Muse',function(){close();musePop();},'ghost'));
 row.appendChild(btn('✍️ Type one',function(){close();handPop();}));c.appendChild(row);c.appendChild(btn('Later',close,'ghost'));document.body.appendChild(o);}
// 10 Dec 2026 (asked by Jared): also shown when the host taps Start without loading theirs (then: start without mine).
function igPop(start){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,start?'📸 Load yours before you start':'📸 Load yours from Instagram'));c.appendChild(el('p',null,start?'So the room has questions about you too. It takes Muse about 2 minutes, and you can start meanwhile.':'Questions about you, your character for the finale, and your place in the number rounds.'));
 c.appendChild(btn('📸 Instagram through Muse',function(){close();musePop();}));c.appendChild(btn(start?'Start without mine':'Later',function(){close();if(start)act('start');},'ghost'));document.body.appendChild(o);}
function canMuse(){return !!mine_().web&&!(mine_().n>0);}
// Release 296 (asked by Jared: "make it simpler"): one short card while they have no questions, with the two ways in;
// Muse's steps open in a pop-up, so the round stays on top. Once they have any, the foot's "Add questions" is the way in.
function help(box){var n=mine_().n||0;if(hadQs===0&&n>0)toast('🔥 Your questions are in!');hadQs=n;
 // 9 Dec 2026 (asked by Jared): shown to anyone with no questions from Muse, even with some typed or picked up as a
 // friend, as its own card above the scoreboard, with both ways in.
 // 11 Dec 2026 (asked by Jared): once theirs are in, in the lobby, this card is where they preview them.
 // 14 Dec 2026 (asked by Jared): the lobby's steps hold this now; the card is for mid-game only.
 if(data.state.phase==='lobby')return;
 if(n>0||data.state.phase==='end'||mine_().gone||data.state.final||lastWw())return;var w=el('div','p-help q-glass');
 if(!mine_().web){if(hasQs())return;w.appendChild(el('p',null,'⏳ Your questions are coming.'));box.appendChild(w);return;}
 // 9 Dec 2026 (asked by Jared): while Muse writes them, say so (lib/party.js coming); if it stopped without them, say that.
 // 11 Dec 2026 (asked by Jared): while it loads, only the top says so ("Loading" under their name); this card keeps the
 // line to copy, in case they lost it.
 w.className='p-help p-help-go q-glass';var more=hasQs();
 var last=data.state.cd>0&&!more;      // 9 Dec 2026 (asked by Jared): the finale is close and they have none yet
 w.appendChild(el('b',null,last?'🏁 Last chance':more?'🔥 Load more questions':'🔥 Load your questions'));
 var hostNow=isHost()&&data.state.phase==='lobby'&&!more&&!last;
 w.appendChild(el('p',null,hostNow?'From your Instagram, in about 2 minutes:':last?'Add questions about you, and get your character for the finale.':more?'More questions about you, from your Instagram.':'From your Instagram, or type your own. Until then, you play every round; your turn comes once they\'re in.'));
 if(mine_().stale)w.appendChild(el('p','p-note','Muse couldn\'t finish. Paste the line again, or type them.'));
 // 11 Dec 2026 (asked by Jared): the host, before the game starts, sees Muse's steps right here, with no Manual button;
 // once the game is on, the card goes back to its two buttons.
 if(hostNow){museSteps(w);box.appendChild(w);return;}
 // 14 Dec 2026 (asked by Jared): mid-game, Instagram through Muse (dark, so Lock in stays the one orange button) and
 // Manual beside it, as before.
 w.appendChild(museRow());
 box.appendChild(w);}
// Muse's steps: copy the line, paste it into Muse. The host, before the game, then adds questions about friends there.
function musePop(more){museTapped=true;var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 // 13 Dec 2026 (asked by Jared): laid out like the host's card: the title, where they come from and how long, what
 // happens next, then the steps.
 c.appendChild(el('h3',null,'🔥 Load your questions'));// 15 Dec 2026 (asked by Jared): one small line, not two.
 c.appendChild(el('p','p-note p-load-note',(more?'More from your Instagram':'From your Instagram')+' in about 2 minutes. They appear here when they\'re in, so keep playing meanwhile.'));museSteps(c,more);
 c.appendChild(btn('Close',close,'ghost'));document.body.appendChild(o);}
// The steps and the Copy button, in the pop-up or (the host, before the game) right on the page.
function museSteps(c,more){var seat=seatGet(code)||{},line=inviteLine(seat.pid===me&&seat.claim?'.'+me+'.'+seat.claim+(more?'.more':''):'');
 var CPI=['<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'];
 var cp,ic=document.createElement('button');
 // 13 Dec 2026 (asked by Jared): a small copy button inside the line's box too, beside the big one.
 var doCopy=function(){try{navigator.clipboard.writeText(line).then(function(){cp.textContent='Copied ✓';ic.innerHTML=CPI[1];ic.setAttribute('aria-label','Copied');
  setTimeout(function(){ic.innerHTML=CPI[0];ic.setAttribute('aria-label','Copy');},1800);});}catch(e){}if(!mine_().n&&!mine_().coming)act('copied');};
 var ol=el('ol','p-msteps');var l1=el('li',null,'Copy:');var pl_=el('div','p-line p-line-cp',line);ic.type='button';ic.className='p-cp';ic.innerHTML=CPI[0];ic.setAttribute('aria-label','Copy');ic.title='Copy';
 ic.onclick=function(e){e.stopPropagation();doCopy();};pl_.appendChild(ic);l1.appendChild(pl_);ol.appendChild(l1);
 ol.appendChild(el('li',null,'Paste it into a new Muse side chat.'));ol.appendChild(el('li',null,'Tap "Always allow this site".'));
 c.appendChild(ol);cp=btn('Copy',doCopy);c.appendChild(cp);}
// The foot's "Add questions": both ways while Muse can still add theirs, else straight to typing.
function addPop(){if(!canMuse()){handPop();return;}var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,'✍️ Add questions about you'));var row=el('div','p-row');
 row.appendChild(btn('📸 Instagram through Muse',function(){close();musePop();},'ghost'));row.appendChild(btn('✍️ Type one',function(){close();handPop();}));
 c.appendChild(row);c.appendChild(btn('Later',close,'ghost'));document.body.appendChild(o);}
// Questions added by hand (release 293, asked by Jared): one prompt at a time, any time in the game. Each answer (40
// characters at most) is locked in this browser like everything else and becomes a question about them.
function handPop(){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);},skipped=[];o.onclick=function(e){if(e.target===o)close();};
 function mineH(){return (people[me]&&people[me].hand)||[];}
 function paint(){c.innerHTML='';var hand=mineH(),D=mine_(),drop=D.drop||[],n=HAND_AT;c.appendChild(el('h3',null,'✍️ Add questions about you'));
  var left=PROMPTS.filter(function(r){return !hand.some(function(x){return x.k===r[0];})&&skipped.indexOf(r[0])<0;});
  if(!left.length&&skipped.length){skipped=[];left=PROMPTS.filter(function(r){return !hand.some(function(x){return x.k===r[0];});});}
  if(hand.length>=HAND_MOST||!left.length)c.appendChild(el('p',null,'That\'s every prompt. Thanks!'));
  else{var pr=left[0];c.appendChild(el('p',null,'A few words. It becomes a question.'));c.appendChild(el('div','p-hand-q',pr[1]));
   var inp=el('input','p-name');inp.maxLength=HAND_MAX;inp.placeholder='Your answer';c.appendChild(inp);var row=el('div','p-row');
   row.appendChild(btn('Another prompt',function(){skipped.push(pr[0]);paint();},'ghost'));
   var add=btn('Add ✓',function(){var a=cap1(inp.value.replace(/\s+/g,' ').trim().slice(0,HAND_MAX));if(!a){inp.focus();return;}add.disabled=true;var next=hand.concat([{k:pr[0],a:a}]);
    seal({hand:next},key).then(function(bx){return post('/party/act/'+id,{pid:me,tok:tok,act:'hand',box:bx,n:next.length});}).then(function(r){if(r.error){add.disabled=false;alert(r.error);return;}
     people[me].hand=next;toast('✍️ Added. '+next.length+(next.length===1?' question':' questions')+' about you so far.');paint();}).catch(function(){add.disabled=false;alert('That didn\'t work. Check your connection and try again.');});});
   inp.onkeydown=function(e){if(e.key==='Enter')add.click();};row.appendChild(add);c.appendChild(row);setTimeout(function(){inp.focus();},50);}
  var kept=hand.map(function(x,i){return [x,i];}).filter(function(z){return drop.indexOf(n+z[1])<0;});
  if(kept.length){var ul=el('ul','p-hand-list');kept.forEach(function(z){var pr2=PROMPTS.filter(function(r){return r[0]===z[0].k;})[0]||['',''];var li=el('li');var sp=el('span',null,z[0].a);sp.appendChild(el('small',null,pr2[1]));li.appendChild(sp);
    var x=el('button',null,'✕');x.setAttribute('aria-label','Take this answer out');x.onclick=function(){post('/party/act/'+id,{pid:me,tok:tok,act:'drop',k:n+z[1]}).then(function(){var D2=mine_();D2.drop=(D2.drop||[]).concat([n+z[1]]);paint();});};li.appendChild(x);ul.appendChild(li);});c.appendChild(ul);}
  c.appendChild(btn('Done',close,'ghost'));}
 paint();document.body.appendChild(o);}
// A pop-up to make sure, with what the move does, in the page's own style (not the browser's confirm box).
// Leave party, for the host: a confirmation that names the next host; nothing happens until one is tapped.
// Couples (14 Dec 2026, asked by Jared): where the two of them are, asked as soon as 💞 Couples is picked.
function STAGES_(){return [['dating','Dating'],['living','Living together'],['engaged','Engaged'],['married','Married']];}
function stageLbl(){if(data.mode!=='couple'||!data.stage)return '';var s_=STAGES_().filter(function(x){return x[0]===data.stage;})[0];return s_?' · '+s_[1]:'';}
function stagePop(){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};
 c.appendChild(el('h3',null,'💞 Where are you two?'));c.appendChild(el('p',null,'So the questions suit you.'));
 var col=el('div','p-hpick');STAGES_().forEach(function(s_){col.appendChild(btn(s_[1],function(){close();data.stage=s_[0];act('stage',s_[0]);draw();},'ghost'));});
 c.appendChild(col);o.appendChild(c);document.body.appendChild(o);}
function leavePop(){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};
 c.appendChild(el('h3',null,'Leave the party?'));c.appendChild(el('p',null,'Pick who hosts next. The game goes on without you.'));
 var to=null,col=el('div','p-hpick'),go=btn('Leave party',function(){if(to){close();act('leave',to);}},'p-danger');go.disabled=true;
 playing().filter(function(p){return p.pid!==me;}).forEach(function(p){var b=btn(nm(p.pid),function(){to=p.pid;[].forEach.call(col.children,function(x){x.classList.remove('on');});b.classList.add('on');go.disabled=false;},'ghost');col.appendChild(b);});
 c.appendChild(col);var row=el('div','p-row');row.appendChild(btn('Stay',close,'ghost'));row.appendChild(go);c.appendChild(row);o.appendChild(c);o.onclick=function(e){if(e.target===o)close();};document.body.appendChild(o);}
function ask(title,body,yes,no,fn,danger){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');
 c.appendChild(el('h3',null,title));if(body)c.appendChild(el('p',null,body));var row=el('div','p-row');
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};
 row.appendChild(btn(no,close,'ghost'));var y=btn(yes,function(){close();fn();},danger?'p-danger':'');row.appendChild(y);c.appendChild(row);o.appendChild(c);      // 14 Dec 2026 (asked by Jared): removing, undoing or leaving in dark red
 o.onclick=function(e){if(e.target===o)close();};document.body.appendChild(o);y.focus();}
function toast(t){var b=$('p-toast');b.textContent=t;b.hidden=false;buzz([60,40,60]);setTimeout(function(){b.hidden=true;},4500);}

// TV mode: the phase as the phones show it, big, with nothing to tap; the lobby shows how to join; the scores always.
function tvDraw(){drawN++;var st=data.state,box=$('p-main');shownVer=st.ver;shownAway=awaySig();box.innerHTML='';['p-invited','p-links','p-score','p-helpbox','p-more'].forEach(function(k){$(k).innerHTML='';});$('p-tally').hidden=true;
 var fresh=st.phase!==lastPhase;if(fresh){phaseAt=Date.now();window.scrollTo(0,0);}lastPhase=st.phase;
 if(st.phase==='lobby'){tvLobby(st,box);return;}
 if(st.phase==='ww'){tvWw(st,box,fresh);}else ({question:question,vote:vote,reveal:reveal,card:card,end:end}[st.phase]||tvLobby)(st,box,fresh);
 if(st.phase==='question'||st.phase==='vote'){var w=playing().filter(function(p){return p.pid!==st.hot&&st.answered.indexOf(p.pid)<0;});box.appendChild(el('p','p-note',w.length?waitLine(st,w):'Revealing…'));}
 var hb=$('p-helpbox');finaleBanner(hb);if(st.phase!=='end'){scoreOpen=true;scoreboard(st);}}
function tvLobby(st,box){var link=partyHome()+'#party.'+code;head('🎉 '+nm(data.host)+'\'s Psyche Party','Join on your phone');
 var j=el('div','p-tvjoin');qrBox(j,link);var t=el('div');t.appendChild(el('small',null,'Scan, or go to'));t.appendChild(el('b',null,partyHome().replace(/^https?:\/\//,'')));
 if(data.room){t.appendChild(el('small',null,'and type'));t.appendChild(el('b','p-tvcode',data.room));}j.appendChild(t);box.appendChild(j);
 people_(box);box.appendChild(el('p','p-note',playing().length<2?'Waiting for friends to join…':playing().length+' players in. The host starts the game.'));}
function tvWw(st,box,fresh){finaleFx(st);var cards=st.ww||[];head('🏁 The finale: which character are you?','Everyone matches each character to a friend on their phone.');
 var g=el('div','p-tvheroes');cards.forEach(function(c){var f=el('div','p-tvhero');f.appendChild(charImg(c));f.appendChild(el('b',null,(people[c]||{}).character||'A character'));g.appendChild(f);});box.appendChild(g);
 var w=waitingOn(st);box.appendChild(el('p','p-note',w.length?'Waiting for '+w.length+' more…':'Revealing…'));}
function draw(){if(TV)return tvDraw();drawN++;var st=data.state,box=$('p-main'),olk=$('p-lock');if(olk)olk.remove();hostGuide();brandHome();shownVer=st.ver;shownAway=awaySig();box.innerHTML='';$('p-invited').innerHTML='';$('p-links').innerHTML='';$('p-score').innerHTML='';$('p-mq').innerHTML='';$('p-hbox').innerHTML='';tally();
 if(mine_().gone&&st.phase!=='end'){$('p-helpbox').innerHTML='';head('You left the party','The game goes on without you.');box.appendChild(btn('Rejoin 🎉',function(){act('back');}));lastPhase='';return;}
 if(st.phase==='end'&&st.over){if(isHost()){history.replaceState(null,'',location.pathname+location.search);location.reload();return;}head('This party was closed','The host started a new one. Ask them for the new link.');$('p-main').appendChild(homeBtn());lastPhase='end';return;}
 if(st.phase!==lastPhase){if(st.phase==='question'&&st.hot===me)buzz([60,60,60]);if(st.phase==='card'||st.phase==='vote')buzz(40);window.scrollTo(0,0);}
 var fresh=st.phase!==lastPhase;if(fresh)phaseAt=Date.now();lastPhase=st.phase;
 ({lobby:lobby,question:question,vote:vote,reveal:reveal,card:card,end:end,ww:ww}[st.phase]||lobby)(st,box,fresh);
 cardYes();
 var hb=$('p-helpbox');hb.innerHTML='';finaleBanner(hb);if(!friendCard(hb))help(hb);
 var psy_=box.psy;box.psy=null;if(st.phase==='end'&&psy_)hb.appendChild(psy_);      // the end's "Go deeper" section (end())
 var L=mine_().left;if(lastLeft>0&&L===0)outDue=true;else if(L>0)outDue=false;lastLeft=L;if(st.cd>0||st.final||lastWw())outDue=false;      // shown once their last turn is over, never as the finale comes
 // 10 Dec 2026 (asked by Jared): the pop-ups that open by themselves take turns: never over another one or the finale's
 // opening, never on the TV, never mid-answer; at most one at a time, each once.
 var popOk=!TV&&!mine_().gone&&!document.querySelector('.p-modal,.p-fin')&&st.phase!=='lobby'&&st.phase!=='end'&&st.phase!=='ww'&&!(st.final&&st.phase!=='reveal')
  // 18 Dec 2026 (asked by Jared): once the finale is coming (its countdown, the finale or its reveal), no pop-up asks
  // anyone to add questions; the card under the round still has the way in.
  &&!(st.cd>0||st.final||lastWw());
 if(popOk&&outDue&&st.phase!=='question'&&st.phase!=='reveal'){outDue=false;outPop();}
 // A quarter of the way in, once: anyone who hasn't loaded from Instagram (and isn't loading now) is asked to.
 else if(popOk&&!igDone&&canMuse()&&!mine_().coming&&(st.phase==='reveal'||st.phase==='card')&&st.turns&&st.turns[1]&&st.turns[0]>=st.turns[1]/4){igDone=true;igPop();}
 scoreboard(st);myQs(st);hostBox(st);
 // Last, small: for players, invite more friends and leave. Everything the host does is in the Host box (14 Dec 2026).
 var links=$('p-links');
 if(st.phase!=='end'&&!isHost()&&!mine_().gone){var iv=el('button','p-small',showInvite?'Hide the invite':'🔗 Invite more friends');iv.onclick=function(){showInvite=!showInvite;draw();};links.appendChild(iv);}
 // 12 Dec 2026 (asked by Jared: "instead of having end now, just have start the finale"): no End now button.
 if(!isHost()&&st.phase!=='end'){var l=el('button','p-small','Leave the party');l.onclick=function(){ask('Leave the party?','You can rejoin from this page.','Leave','Stay',function(){act('leave');},true);};links.appendChild(l);}
 var more=$('p-more');more.innerHTML='';if(showInvite&&st.phase!=='end'&&!isHost()){var g=el('div','q-glass');invite(g);more.appendChild(g);}}

// The scoreboard, under the card and folded (asked by Jared): everyone's points (release 295: points only), whose turn, and
// who is still guessing, away or getting their questions. One line folded; a tap opens the table.
function scoreboard(st){var w=$('p-score');if(st.phase==='lobby'||st.phase==='end'||mine_().gone)return;var t=tallies();
 var all=data.players.filter(function(p){return !p.gone;}).sort(function(a,b){return (t.pts[b.pid]-t.pts[a.pid])||(t.right[b.pid]-t.right[a.pid]);});
 // 11 Dec 2026 (asked by Jared): titled "Scoreboard"; each row has its sources. 14 Dec 2026: your questions left are in their own box (myQs).
 var h=el('button','p-score-h'+(scoreOpen?' open':''));var hl=el('span',null,'Scoreboard'),mc=srcOf(mine_()),mt=(mc.m||0)+(mc.f||0)+(mc.h||0);var tn=st.turns||[0,0];if(tn[1])hl.appendChild(el('small','p-mine','Turn '+Math.min(tn[0],tn[1])+' of '+tn[1]));h.appendChild(hl);h.appendChild(el('i',null,scoreOpen?'▴':'▾'));h.onclick=function(){scoreOpen=!scoreOpen;if(scoreOpen){mqOpen=false;hostOpen=false;shutGuide();}draw();};w.appendChild(h);
 // 13 Dec 2026 (asked by Jared): Preview sits inside the scoreboard's box, a small link, open or closed.
 var pv=null;      // 14 Dec 2026 (asked by Jared): no Preview buttons; My questions is its own box
 if(!scoreOpen)return;var ol=el('ol','p-board'),mvs=moves();
 all.forEach(function(p){var li=el('li',p.pid===me?'me':null);var f=face(p.pid);li.appendChild(f);var n=el('span',meC(p.pid),nmL(p.pid)+(p.pid===data.host?' (host)':''));
  // 11 Dec 2026 (asked by Jared): their own name, "(host)" after the host's, your row lightly accented, words not icons.
  var s='';if(p.away)s='away';else if(p.pid===st.hot&&!secret(st)&&(st.phase==='question'||st.phase==='reveal'))s=p.pid===me?'your turn':'their turn';else if(st.phase==='question')s=st.answered.indexOf(p.pid)>=0?'answered':'guessing…';else if(st.phase==='vote')s=st.answered.indexOf(p.pid)>=0?'voted':'voting…';else if(!p.n&&(!p.web||p.coming))s='Loading';var sr=srcLine(p)||(s.indexOf('Loading')<0?'no questions yet':'');if(sr)s=s?s+' · '+sr:sr;var sm=el('small',null,s);if(s)n.appendChild(sm);li.appendChild(n);
  // 9 Dec 2026 (asked by Jared): the host sees which handle each player picked, and can undo a wrong pick mid-game
  // while none of its questions has been asked (lib/party.js unfriend), as in the lobby.
  // 14 Dec 2026 (asked by Jared): on every phone, right after their question count.
  var fs=st.phase!=='end'&&data.friends&&friendsL.length?Object.keys(data.friends.by).filter(function(k){return data.friends.by[k]===p.pid;}):[];
  fs.forEach(function(k){if(!s)n.appendChild(sm);sm.appendChild(el('span','p-fr',' '+handleOf(+k)));});      // 11 Dec 2026 (asked by Jared): the handle only
  var em_=el('em',null,'⭐ '+t.pts[p.pid]);var mv_=revealHeld()?0:mvs[p.pid];if(mv_)em_.appendChild(moveTag(mv_));var sk_=streakOf(p.pid);if(sk_>=3&&!revealHeld())em_.insertBefore(el('span','p-streak','🔥'+sk_+' '),em_.firstChild);li.appendChild(em_);ol.appendChild(li);});
 w.appendChild(ol);
 // 13 Dec 2026 (asked by Jared): the legend and Preview sit inside the white box, under a dotted line, in a cream fill.
 var lg=all.some(function(p){return srcLine(p);});if(lg||pv){ol.className+=' p-has-foot';var ft=el('div','p-sc-foot');if(lg)ft.appendChild(el('p','p-legend',legend()));if(pv)ft.appendChild(pv);w.appendChild(ft);}}      // 11 Dec 2026 (asked by Jared): mid-game too

// 10 Dec 2026 (asked by Jared): one card to share, "Our Psyche Party".
// The night's numbers and titles, for the end page and the share card alike: names and counts only.
// 15 Dec 2026 (asked by Jared): one line about each player under their character on the end page and the share card:
// the party line Muse writes with their character (lib: party_character's line), a noun phrase of 40 characters at most.
// 15 Dec 2026 (asked by Jared): a finale card shows their party line with why they're their character.
function wwWords(c,box){if(lineOf(c))box.appendChild(el('p','p-ww-line',lineOf(c)));if((people[c]||{}).why)box.appendChild(el('p','p-ww-why','“'+people[c].why+'”'));}
function lineOf(pid){var p=people[pid]||{};return p.character&&p.line?String(p.line).slice(0,40):'';}
function nightFacts(t,rank){
  // The night in big numbers (or, with three or more bringing Instagram counts, the group by its posting).
  var tot=0;Object.keys(t.right).forEach(function(pid){tot+=t.right[pid];});
  var stats=[[String(tot),tot===1?'RIGHT GUESS':'RIGHT GUESSES'],[String(data.state.history.length),'ROUNDS'],[String(rank.length),'PLAYERS']];
  var np=numsPeople(1),strip=null;
  if(np.length>=3){var owl=np.slice().sort(function(a,b){return (stOf(b.pid).ow||0)-(stOf(a.pid).ow||0);})[0],pm=np.slice().sort(function(a,b){return (stOf(b.pid).n||0)-(stOf(a.pid).n||0);})[0];
   strip=[];for(var hh=0;hh<24;hh++)strip.push(np.reduce(function(a,p){return a+(+(stOf(p.pid).h||[])[hh]||0);},0));
   stats=[[nm(owl.pid),'NIGHT OWL'],[nm(pm.pid),'POSTS THE MOST']];
   var mp=numsPeople(2),cnt={};mp.forEach(function(p){var v=stOf(p.pid).mv;cnt[v.top[0]]=(cnt[v.top[0]]||0)+2;cnt[v.top[1]]=(cnt[v.top[1]]||0)+1;});
   var run=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a];})[0];if(mp.length>=3&&run&&MOT[run])stats.push([MOT[run][0],'GROUP RUNS ON']);}
  // The night's titles, as label and name: the room's "who here" votes, who knew each other best, the kind rounds.
  var lines=[],clean=function(l){return String(l).replace(/^[^A-Za-z0-9]+/,'').trim();};
  data.state.history.forEach(function(h){var R_=ROUNDS[h.g]||[];if(h.g===undefined||R_[0]!=='who'||!ROLE[R_[1]]||lines.length>=2)return;var nn=h.n||{},b=null,tie=false;
   Object.keys(nn).forEach(function(pid){if(nn[pid]>0&&(b===null||nn[pid]>nn[b])){b=pid;tie=false;}else if(b!==null&&nn[pid]===nn[b])tie=true;});if(b&&!tie)lines.push([clean(ROLE[R_[1]]),nm(b)]);});
  var pair=null,pr={};data.state.history.forEach(function(h){if(h.g!==undefined||h.ww)return;var q=qOf(h.hot,h.q);if(!q)return;Object.keys(h.a||{}).forEach(function(pid){var k=[pid,h.hot].sort().join('|');var o=pr[k]=pr[k]||[0,0];o[0]+=h.a[pid]===q.a?1:0;o[1]++;});});
  Object.keys(pr).forEach(function(k){if(pr[k][0]>=2&&(!pair||pr[k][0]>pr[pair][0]))pair=k;});
  if(pair){var ab=pair.split('|');lines.push(['Know each other best',nm(ab[0])+' & '+nm(ab[1])]);}
  data.state.history.forEach(function(h){var R_=ROUNDS[h.g]||[];if(h.g===undefined||R_[2]!=='kind'||lines.length>=3)return;var nn=h.n||{},b=null;Object.keys(nn).forEach(function(pid){if(nn[pid]>0&&(b===null||nn[pid]>nn[b]))b=pid;});if(b)lines.push([clean(R_[3]),nm(b)]);});
  var best=function(m,min){var b=null;rank.forEach(function(pid){if((m[pid]||0)>=min&&(b===null||m[pid]>m[b]))b=pid;});return b;};
  var det=best(t.right,2);if(det)lines.push(['Sharpest guesser',nm(det)]);
  var myst=best(t.missed,2);if(myst)lines.push(['Hardest to read',nm(myst)]);
  // 13 Dec 2026 (asked by Jared): the page's old award tiles, as titles too, so page and card agree.
  var ob_=null;rank.forEach(function(pid){var a_=t.asked[pid]||0;if(a_>=2&&(a_-t.missed[pid])*2>a_&&(ob_===null||(a_-t.missed[pid])/a_>(t.asked[ob_]-t.missed[ob_])/t.asked[ob_]))ob_=pid;});
  if(ob_&&ob_!==myst)lines.push(['Open book',nm(ob_)]);
  var fl_=best(t.dared,1);if(fl_)lines.push(['Fearless',nm(fl_)]);
  var gp_=best(t.picked,2);if(gp_)lines.push(['Group\'s pick',nm(gp_)]);
  // 12 Dec 2026 (Jared's card had him in three of four titles): titles go to different people first; a name already
  // holding one goes last, and nobody holds more than two.
  var held={},firstL=[],againL=[];lines.forEach(function(l){var who=l[1].split(' & ');(who.some(function(w_){return held[w_];})?againL:firstL).push(l);who.forEach(function(w_){held[w_]=(held[w_]||0)+1;});});
  var two={};firstL.forEach(function(l){l[1].split(' & ').forEach(function(w_){two[w_]=(two[w_]||0)+1;});});
  againL=againL.filter(function(l){var who=l[1].split(' & ');if(who.some(function(w_){return (two[w_]||0)>=2;}))return false;who.forEach(function(w_){two[w_]=(two[w_]||0)+1;});return true;});      // two titles each at most
  lines=firstL.concat(againL).map(function(l){return [l[0],l[1].split(' & ').map(function(w_){return w_.split(' ')[0];}).join(' & ')];});
  return {stats:stats,strip:strip,lines:lines};}
function shareCard(t,rank){var W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d'),F='system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
 var cs=getComputedStyle(document.body),cv=function(k,d){return (cs.getPropertyValue(k)||'').trim()||d;},C1=cv('--sc1','#7c2d12'),C2=cv('--sc2','#c2410c'),C3=cv('--sc3','#f59e0b'),AC=cv('--accent','#ea580c'),SOFT=cv('--sc-soft','#fff7ed');
 var rows=rank.slice(0,8);
 var imgs={},load=function(pid){return new Promise(function(res){var ch=(people[pid]||{}).character;if(!ch)return res();var im=new Image();im.onload=function(){imgs[pid]=im;res();};im.onerror=function(){res();};im.src='/quiz/character/'+encodeURIComponent(ch)+'.png';});};
 var txt=function(s,x,y,size,w,col,al,fam){g.font=(w||800)+' '+size+'px '+(fam||F);g.fillStyle=col||'#fff';g.textAlign=al||'center';g.fillText(s,x,y);};
 var fit=function(s,max,size,w,fam){g.font=(w||800)+' '+size+'px '+(fam||(/italic/.test(String(w))?SERIF:F));while(g.measureText(s).width>max&&s.length>1)s=s.slice(0,-2)+'…';return s;};
 // 12 Dec 2026 (asked by Jared: "Some names dont fit"): a name shrinks to fit (to 62% of its size) before it is cut, and
 // a long full name is its first name.
 var fitS=function(s,max,size,w,fam){s=String(s);var z=size,mn=Math.round(size*.62);g.font=(w||800)+' '+z+'px '+(fam||(/italic/.test(String(w))?SERIF:F));
  while(g.measureText(s).width>max&&z>mn){z-=2;g.font=(w||800)+' '+z+'px '+(fam||(/italic/.test(String(w))?SERIF:F));}return [fit(s,max,z,w,fam),z];};
 var nm1=function(pid){return String(nm(pid)).split(' ')[0];};
 var rr=function(x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();};
 var avatar=function(pid,cx,cy,R,ring){g.save();if(ring){g.beginPath();g.arc(cx,cy,R+ring,0,7);g.fillStyle='#fff';g.fill();}g.beginPath();g.arc(cx,cy,R,0,7);g.clip();
  if(imgs[pid])g.drawImage(imgs[pid],cx-R,cy-R,R*2,R*2);else{var pc=palOf(pid);g.fillStyle=pc[0];g.fillRect(cx-R,cy-R,R*2,R*2);g.font='900 '+Math.round(R*.8)+'px '+F;g.fillStyle=pc[1];g.textAlign='center';g.textBaseline='middle';g.fillText(inits((people[pid]||{}).name),cx,cy+R*.04);g.textBaseline='alphabetic';}g.restore();};
 var logo=function(x,y,s,col){g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle=col;g.lineWidth=5;
  [[0,58,24],[0,24,58],[Math.PI/3,58,24]].forEach(function(e){g.beginPath();g.ellipse(70,70,e[1],e[2],e[0],0,7);g.stroke();});g.beginPath();g.arc(70,70,11,0,7);g.fillStyle=col;g.fill();g.restore();};
 var draw=function(){
  var bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,C1);bg.addColorStop(.5,C2);bg.addColorStop(1,C3);g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.fillStyle='rgba(255,255,255,.07)';[[960,260,280],[80,1260,300],[1000,1760,200]].forEach(function(b){g.beginPath();g.arc(b[0],b[1],b[2],0,7);g.fill();});
  // The PsycheAI mark and wordmark, as on psycheai.io.
  // 11 Dec 2026 (asked by Jared: "variation in the font and design … no need to rely on the standard emojis"): the mark
  // and wordmark small, a spaced label, a serif italic title, a podium with a drawn crown, big numbers, and the night's
  // titles as label-and-name pairs.
  // 15 Dec 2026 (asked by Jared): the Psyche Party logo top left and the date top right.
  if(imgs.__logo)g.drawImage(imgs.__logo,64,70,380,80);else{logo(64,72,66/140,'#fff');txt('Psyche Party',146,122,46,800,'#fff','left');}
  var d=new Date(),mo=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][d.getMonth()];
  var ds=d.getDate()+' '+mo+' '+d.getFullYear();g.font='800 26px '+F;if('letterSpacing' in g)g.letterSpacing='5px';g.fillStyle='rgba(255,255,255,.85)';g.textAlign='right';g.fillText(ds,W-64,122);if('letterSpacing' in g)g.letterSpacing='0px';
  if(data.mode==='couple')txt('💞 '+syncOf()+'% in sync',W/2,306,72,900,'#fff');else txt('Our Psyche Party',W/2,306,72,900,'#fff');      // 13 Dec 2026 (asked by Jared): no italic serif, smaller
  groupBody();};
 var SERIF='Georgia,"Times New Roman","Noto Serif",serif';
 var spaced=function(s_,x,y,size,w,col,sp){g.font=w+' '+size+'px '+F;g.fillStyle=col;g.textAlign='center';if('letterSpacing' in g){g.letterSpacing=sp+'px';g.fillText(s_,x+sp/2,y);g.letterSpacing='0px';}else g.fillText(s_,x,y);};
 var crown=function(cx,cy,w,col){var h=w*.62;g.save();g.beginPath();g.moveTo(cx-w/2,cy+h/2);g.lineTo(cx-w/2,cy-h*.15);g.lineTo(cx-w/4,cy+h*.12);g.lineTo(cx,cy-h/2);g.lineTo(cx+w/4,cy+h*.12);g.lineTo(cx+w/2,cy-h*.15);g.lineTo(cx+w/2,cy+h/2);g.closePath();
  g.fillStyle=col;g.shadowColor='rgba(0,0,0,.18)';g.shadowBlur=10;g.fill();g.shadowColor='transparent';[[-w/2,-h*.15],[0,-h/2],[w/2,-h*.15]].forEach(function(o){g.beginPath();g.arc(cx+o[0],cy+o[1],w*.07,0,7);g.fill();});g.restore();};
 var star=function(cx,cy,r,col){g.save();g.beginPath();for(var k=0;k<10;k++){var a=-Math.PI/2+k*Math.PI/5,rr_=k%2?r*.45:r;g.lineTo(cx+rr_*Math.cos(a),cy+rr_*Math.sin(a));}g.closePath();g.fillStyle=col;g.fill();g.restore();};
 var groupBody=function(){
  var n=rows.length,GOLD='#f5b301',top=380,pod=Math.min(3,n),extra=Math.max(0,n-3),rh=extra>3?70:84,anyL=rows.slice(0,3).some(function(pid){return lineOf(pid);}),podH=(rows.slice(0,3).some(function(pid){return (people[pid]||{}).character;})?540:490)+(anyL?62:0),ch=podH+extra*rh+(extra?20:0);
  rr(64,top,W-128,ch,44);g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.2)';g.shadowBlur=50;g.shadowOffsetY=16;g.fill();g.shadowColor='transparent';g.shadowOffsetY=0;
  // The podium: first in the middle and highest, second on the left, third on the right.
  var spots=pod===1?[[W/2,0]]:pod===2?[[W/2-170,0],[W/2+170,1]]:[[W/2,0],[W/2-300,1],[W/2+300,2]];
  var cpl=data.mode==='couple';      // 15 Dec 2026: a date night has no winner
  spots.forEach(function(sp,i){var pid=rows[sp[1]],first=sp[1]===0&&!cpl,R=first?112:cpl?100:82,cy=top+(first?190:224),pp=people[pid]||{};
   g.beginPath();g.arc(sp[0],cy,R+10,0,7);g.fillStyle=first?GOLD:'#f1ece7';g.fill();avatar(pid,sp[0],cy,R,0);
   if(cpl){}else if(first&&t.pts[pid]>0)crown(sp[0],cy-R-28,84,GOLD);else{g.beginPath();g.arc(sp[0]+R*.72,cy+R*.72,26,0,7);g.fillStyle=first?GOLD:'#1c1917';g.fill();txt(String(sp[1]+1),sp[0]+R*.72,cy+R*.72+10,28,900,'#fff');}
   var ny=top+368,nf=fitS(nm1(pid),first?320:270,40,800);txt(nf[0],sp[0],ny,nf[1],800,'#1c1917');      // 13 Dec 2026: one size for every name
   if(pp.character){g.font='600 26px '+F;g.fillStyle='#a8a29e';g.textAlign='center';g.fillText(fit(pp.character,first?320:250,26,600),sp[0],ny+38);}
   // 15 Dec 2026: their one line, in two lines at most within their spot.
   var ln=lineOf(pid);if(ln){g.font='600 23px '+F;var mw=first?300:270,wd=ln.split(' '),l1='';while(wd.length&&g.measureText((l1?l1+' ':'')+wd[0]).width<=mw)l1=(l1?l1+' ':'')+wd.shift();
    if(!l1)l1=fit(wd.shift(),mw,23,600);var l2=wd.length?fit(wd.join(' '),mw,23,600):'';txt(l1,sp[0],ny+74,23,600,'#78716c','center');if(l2)txt(l2,sp[0],ny+102,23,600,'#78716c','center');}
   // The stars in line, whoever has a character (12 Dec 2026).
   var anyCh=spots.some(function(o){return (people[rows[o[1]]]||{}).character;}),sy=ny+(anyCh?96:58)+(anyL?62:0);if(!cpl){star(sp[0]-36,sy-14,16,GOLD);txt(String(t.pts[pid]),sp[0]+10,sy,42,900,AC);}});      // 13 Dec 2026: one size for every score
  // Fourth place on, in rows under the podium.
  for(var e=0;e<extra;e++){var pid=rows[3+e],y0=top+podH+e*rh,mid=y0+rh/2;g.fillStyle='#f1ece7';g.fillRect(120,y0,W-240,2);
   txt(String(4+e),150,mid+12,34,800,'#a8a29e');avatar(pid,220,mid,rh*.36,0);var pp2=people[pid]||{};
   var nf2=fitS(nm1(pid),420,36,800);txt(nf2[0],270,mid+(pp2.character?-2:12),nf2[1],800,'#1c1917','left');if(pp2.character){g.font='600 24px '+F;g.fillStyle='#a8a29e';g.textAlign='left';var chs=fit(pp2.character,420,24,600);g.fillText(chs,270,mid+28);
    var ln2=lineOf(pid);if(ln2){var cw2=g.measureText(chs).width;txt(fit(' · '+ln2,W-270-cw2-250,22,600),270+cw2,mid+28,22,600,'#78716c','left');}}
   star(W-210,mid-1,15,GOLD);txt(String(t.pts[pid]),W-150,mid+13,38,900,AC,'right');}
  // 13 Dec 2026 (asked by Jared): the numbers and titles come from nightFacts, so the end page shows the same.
  var NF=nightFacts(t,rank),stats=NF.stats,strip=NF.strip,lines=cpl?[]:NF.lines;
  // 11 Dec 2026 (asked by Jared: "spacing is weird … don't have all in white font"): the numbers in a frosted panel, the
  // titles on a cream card with orange labels and dark names, and the space left shared evenly down to the footer.
  var stH=strip?250:170,bottom=1670,cardEnd=top+ch,fitRows=Math.max(0,Math.floor((bottom-cardEnd-stH-3*36-44)/128));
  lines=lines.slice(0,Math.min(4,fitRows*2));      // only the title rows that fit above the footer
  var tr=Math.ceil(lines.length/2),tiH=lines.length?tr*128+44:0;
  var gaps=lines.length?3:2,gap=Math.max(36,Math.min(110,(bottom-cardEnd-stH-tiH)/gaps)),y=cardEnd+gap;
  rr(64,y,W-128,stH,36);g.fillStyle='rgba(255,255,255,.14)';g.fill();g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=2;g.stroke();
  var cw=(W-128)/stats.length,ny_=y+(strip?100:104);stats.forEach(function(x,i){var cx=64+cw*i+cw/2,num=/^\d+$/.test(x[0]);
   if(i){g.fillStyle='rgba(255,255,255,.28)';g.fillRect(64+cw*i,y+32,2,stH-(strip?122:64));}
   txt(fit(x[0],cw-30,num?80:42,900),cx,ny_,num?80:42,900,'#fff');spaced(x[1],cx,ny_+40,19,800,'rgba(255,255,255,.8)',4);});
  if(strip){var mx=Math.max.apply(null,strip)||1,sw=(W-240)/24,sy_=y+stH-62;strip.forEach(function(v,k){g.fillStyle='rgba(255,255,255,'+(.18+.82*v/mx).toFixed(2)+')';rr(120+k*sw,sy_,sw-4,16,5);g.fill();});
   spaced('THE GROUP\'S DAY, MIDNIGHT TO MIDNIGHT',W/2,sy_+44,16,700,'rgba(255,255,255,.7)',3);}
  y+=stH+gap;
  if(lines.length){rr(64,y,W-128,tiH,36);g.fillStyle=SOFT;g.shadowColor='rgba(0,0,0,.16)';g.shadowBlur=36;g.shadowOffsetY=10;g.fill();g.shadowColor='transparent';g.shadowOffsetY=0;
   var colW=(W-128)/2,one=lines.length===1;
   if(!one){g.fillStyle='#f3e3d3';g.fillRect(W/2-1,y+36,2,tiH-72);for(var rw=1;rw<tr;rw++)g.fillRect(110,y+22+rw*128,W-220,2);}
   lines.forEach(function(l,k){var cx=one?W/2:64+colW*(k%2)+colW/2,yy=y+22+Math.floor(k/2)*128;
    spaced(l[0].toUpperCase(),cx,yy+42,18,800,AC,4);var tf=fitS(l[1],(one?W-128:colW)-50,34,800);txt(tf[0],cx,yy+90,tf[1],800,'#1c1917');});}
  finish();};
 var finish=function(){
  txt('How well do your friends know you?',W/2,1736,44,800,'#fff');
  g.font='800 32px '+F;var pw=g.measureText('psycheai.io/party  ·  FREE').width+70;rr(W/2-pw/2,1774,pw,64,32);g.fillStyle='#fff';g.fill();txt('psycheai.io/party  ·  FREE',W/2,1817,32,800,AC);
  c.toBlob(function(b){if(!b)return;var f=new File([b],'psyche-party.png',{type:'image/png'});
   if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f],text:'How well do your friends know you? psycheai.io/party'}).catch(function(){});
   else{var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='psyche-party.png';document.body.appendChild(a);a.click();a.remove();}},'image/png');};
 // 15 Dec 2026 (asked by Jared): the Psyche Party logo top left, drawn from its own SVG.
 var plogo=new Promise(function(res){var im=new Image();im.onload=function(){imgs.__logo=im;res();};im.onerror=function(){res();};im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(PLOGO);});
 Promise.all(rows.concat([me]).map(load).concat([plogo])).then(draw);}

function lobby(st,box){var n=playing().length,boss=isHost()||off(data.host);
 if(boss&&!isHost())head(nm(data.host)+'\'s party',nm(data.host)+' has closed the party page: anyone can start.');else if(isHost())head('👑 You\'re the host',(st.game>1?'Game '+st.game+' · ':'')+(n<2?'Waiting for friends to join…':n+' players in')+(inGame().length>n?' · '+(inGame().length-n)+' away':''));else head(nm(data.host)+'\'s party','Waiting for '+nm(data.host)+' to start.');
 people_(box);
 // 14 Dec 2026 (asked by Jared): the lobby as numbered steps. The host: 1 invite, 2 load your questions, then Start.
 // A player: 1 load your questions, 2 wait for the host. Loading is Instagram through Muse only (typing is in My questions).
 var steps=el('div','p-lsteps'),k=0;
 if(isHost()){var s1=step(++k,n>=2?'done':'now','Invite friends',n>=2?'':'Send them the party link');invite(s1,true);steps.appendChild(s1.parentNode);}
 var s2=loadStep(++k,isHost()&&n<2);if(s2)steps.appendChild(s2.parentNode);
 if(!isHost()&&boss){var s3=step(++k,'','Start when everyone\'s in');steps.appendChild(s3.parentNode);}      // 15 Dec 2026 (asked by Jared): no "wait" step, the subtitle says it
 box.appendChild(steps);
 if(boss){var go=btn(n<2?'Waiting for one more player':'Start the party 🎉',function(){if(canMuse()&&!mine_().coming)igPop(true);else act('start');});go.disabled=n<2;box.appendChild(go);
  // 9 Dec 2026 (asked by Jared): nobody waits for questions. Group rounds fill in; questions about each of them join as they're ready.
  if(n>=2&&playing().some(function(p){return !(people[p.pid]&&people[p.pid].qs&&people[p.pid].qs.length);}))box.appendChild(el('p','p-note','⚡ No need to wait: questions about each of you join as they\'re ready.'));}
 // 9 Dec 2026 (asked by Jared): the spicy switch folds under ⚙️ Options, under Start, so Start stays in view.
 if(isHost()){var ob=el('button','p-small p-opts p-host','⚙️ Options'+({family:' · 👨‍👩‍👧 Family',work:' · 💼 Colleagues',couple:' · 💞 Couples'}[data.mode]||' · 🎉 Friends')+stageLbl()+(showOpts?' ▴':' ▾')+(data.spicy?' · 🌶️ on':''));ob.onclick=function(){showOpts=!showOpts;draw();};box.appendChild(ob);}
 if(isHost()&&showOpts){var gm=el('div','p-modes');gm.appendChild(el('div','p-modes-t','Who\'s playing?'));var gr=el('div','p-mode-row');[['friends','🎉 Friends'],['family','👨‍👩‍👧 Family'],['work','💼 Colleagues'],['couple','💞 Couples']].forEach(function(o){var b=el('button','p-mode'+(data.mode===o[0]?' on':''),o[1]);b.setAttribute('aria-pressed',data.mode===o[0]?'true':'false');b.onclick=function(){data.mode=o[0];if(o[0]!=='friends'&&o[0]!=='couple')data.spicy=false;act('mode',o[0]);draw();if(o[0]==='couple')stagePop();};gr.appendChild(b);});gm.appendChild(gr);if(data.mode==='couple'){gm.appendChild(el('small','p-note','💞 A date night: Us rounds, talk cards that get closer as the night goes on, and how in sync you are, not who wins.'));
  // 14 Dec 2026 (asked by Jared): where they are, so the Us rounds and talk cards suit them; tap to change.
  var sr=el('div','p-mode-row p-stage-row');STAGES_().forEach(function(o){var b=el('button','p-mode'+(data.stage===o[0]?' on':''),o[1]);b.setAttribute('aria-pressed',data.stage===o[0]?'true':'false');b.onclick=function(){data.stage=o[0];act('stage',o[0]);draw();};sr.appendChild(b);});gm.appendChild(sr);}box.appendChild(gm);
  optToggles(box);
  // 14 Dec 2026 (asked by Jared): Start over lives in Options, not under the page.
  var so=el('button','p-small p-restart p-host','🔄 Start over');so.onclick=function(){ask('Start over?','This party closes and you get a new room code and can change your name. Anyone who joined will need the new link.','Start over','Keep this party',function(){act('end');},true);};box.appendChild(so);}
 else if(data.spicy)box.appendChild(el('p','p-note','🌶️ Spicy cards are on.'));
 friendsList($('p-invited'));
}
// A lobby step: its number (or ✓), title and line; returns the body to add buttons to.
function step(n,state,title,sub){var s=el('div','p-ls'+(state?' '+state:''));s.appendChild(el('i',null,state==='done'?'✓':String(n)));var d=el('div');d.appendChild(el('b',null,title));if(sub)d.appendChild(el('small',null,sub));s.appendChild(d);return d;}
function loadStep(n,later_){var m=mine_(),q=peekList().length;
 if(q>0||m.n>0)return step(n,'done','Your questions are in',(m.n||q)+' ready · see them in My questions');
 if(!m.web)return step(n,'now','Your questions are coming','Muse is writing them');
 // 15 Dec 2026 (asked by Jared): after Copy, the button stays, to copy the line again or see the steps.
 if(m.coming){var dc=step(n,'now','Loading your questions','Muse is writing them, about 2 minutes');dc.appendChild(btn('📸 Instagram through Muse',function(){musePop();},'p-muse'));return dc;}
 var d=step(n,later_?'':'now','Load your questions','From your Instagram, in about 2 minutes');if(m.stale)d.appendChild(el('small','p-note','Muse couldn\'t finish. Paste the line again.'));
 var mb=btn('📸 Instagram through Muse',function(){mb.className=mb.className.replace(' p-nudge','');musePop();},'p-muse');d.appendChild(mb);
 // 15 Dec 2026 (asked by Jared): 20 seconds in the lobby without tapping it, the button pulses gently every few seconds
 // until it's tapped. Nothing pops up. A negative delay keeps the beat steady when the page redraws.
 if(!lobbyAt)lobbyAt=Date.now();if(!museTapped&&!m.stale){mb.className+=' p-nudge';mb.style.animationDelay=(20000-(Date.now()-lobbyAt))+'ms';}
 return d;}      // 15 Dec 2026 (asked by Jared): the lobby is Muse only; typing comes once the game is on
var lobbyAt,museTapped;      // no initial values: the first draw can run before this line, and an initial value would reset them
function museRow(){var r2=el('div','p-row p-row-21');r2.appendChild(btn('📸 Instagram through Muse',function(){musePop();},'p-muse'));r2.appendChild(btn('✍️ Manual',handPop,'ghost'));return r2;}
// Spicy cards and TV mode, under Options in the lobby and in the Host box mid-game.
function optToggles(box){if(data.mode==='friends'||data.mode==='couple'||!data.mode){var t=el('div','p-toggle'),d=el('div',null,'🌶️ Spicy cards');d.appendChild(el('small',null,'Flirtier cards'));var s=el('button','p-switch'+(data.spicy?' on':''));s.setAttribute('aria-label','Spicy cards');s.setAttribute('aria-pressed',data.spicy?'true':'false');s.onclick=function(){data.spicy=!data.spicy;s.className='p-switch'+(data.spicy?' on':'');act('spicy',data.spicy?1:0);draw();};t.appendChild(d);t.appendChild(s);box.appendChild(t);}
  // 10 Dec 2026 (asked by Jared): TV mode, an opt-in under Options: the game big on a TV or laptop, opened in a new tab.
  var tv=el('div','p-toggle'),td=el('div',null,'📺 TV mode');td.appendChild(el('small',null,'Show the game big on a TV or laptop'));
  var tvb=el('a','p-tvopen','Open');tvb.href=location.origin+'/party#tv.'+code;tvb.target='_blank';tvb.rel='noopener';tv.appendChild(td);tv.appendChild(tvb);box.appendChild(tv);}
// 14 Dec 2026 (asked by Jared): My questions, its own small box under the scoreboard (and alone in the lobby): how many
// are left, and a tap opens the list (✕ to remove, more from Instagram, type one).
function myQs(st){var w=$('p-mq');if(TV||st.phase==='end'||mine_().gone)return;var m=mine_(),mc=srcOf(m),mt=(mc.m||0)+(mc.f||0)+(mc.h||0),q=peekList().length;
 if(!q&&!mt)return;      // 15 Dec 2026 (asked by Jared): only once questions are loaded
 var line=st.phase==='lobby'?(q?q+' ready':m.coming||!m.web?'on the way':'none yet'):(mt?Math.min(m.left||0,mt)+' of '+mt+' left':m.coming||!m.web?'on the way':'none yet');
 var h=el('button','p-score-h p-mq-h'+(mqOpen&&q?' open':''));var hl=el('span',null,'My questions');hl.appendChild(el('small','p-mine',line));h.appendChild(hl);h.appendChild(el('i',null,q?(mqOpen?'▴':'▾'):'›'));
 h.onclick=function(){if(q){mqOpen=!mqOpen;if(mqOpen){scoreOpen=false;hostOpen=false;shutGuide();}draw();}else if(canMuse())musePop();else handPop();};w.appendChild(h);
 if(mqOpen&&q){var b=el('div','p-hb p-mqb');peekIn(b);w.appendChild(b);}}
// 14 Dec 2026 (asked by Jared): once the game starts, everything only the host does, in one folded box under My
// questions: start the finale, options (spicy, TV mode; the mode is set before the start), gifted friends, invite more
// and the host guide.
function hostBox(st){var w=$('p-hbox');if(TV||!isHost()||st.phase==='lobby'||st.phase==='end')return;
 var md={family:'Family',work:'Colleagues',couple:'Couples'}[data.mode]||'Friends';
 var h=el('button','p-score-h p-hb-h'+(hostOpen?' open':''));var hl=el('span',null,'Host panel');hl.appendChild(el('small','p-mine',md+' mode'+(data.spicy?' · spicy on':'')));h.appendChild(hl);h.appendChild(el('i',null,hostOpen?'▴':'▾'));h.onclick=function(){hostOpen=!hostOpen;if(hostOpen){scoreOpen=false;mqOpen=false;}draw();};w.appendChild(h);
 if(!hostOpen)return;var b=el('div','p-hb');
 b.appendChild(el('h4',null,'Invite more'));invite(b,true);
 b.appendChild(el('h4',null,'Options'));optToggles(b);      // the mode is in the header line; it's set before the start
 if(data.friends&&friendsL.length){b.appendChild(el('h4',null,'Gifted friends'));friendsList(b,true);}
 // 14 Dec 2026 (asked by Jared): the game's own moves as small buttons in a row, each asking first: Start the finale,
 // End party (everyone, the host too, goes to the final scores) and Leave party (pick who hosts next).
 b.appendChild(el('h4',null,'Game'));var ga=el('div','p-hacts');
 // 15 Dec 2026 (asked by Jared): Host guide is the first pill; it stays lit while the guide is open, and a tap closes it.
 var gp=btn('Host guide',function(){guideOpen=!guideOpen;draw();},'ghost');if(guideOpen)gp.className+=' on';ga.appendChild(gp);
 if(!st.final&&!lastWw()){var fn=btn('Start the finale',function(){ask('Start the finale?',(cardsIn()>=2?'"Which character are you?"':'One last group round')+', then the final scores.','Start the finale','Keep playing',function(){act('finale');});},'ghost');ga.appendChild(hostOnly(fn));}
 var ng=btn('End party',function(){ask('End the party?','Everyone, you included, goes to the final scores as they stand.','End party','Keep playing',function(){act('end');},true);},'ghost');ng.className+=' p-leave';ga.appendChild(ng);      // 15 Dec 2026 (asked by Jared): everyone, the host too, lands on the scores
 var lv=btn('Leave party',leavePop,'ghost');lv.className+=' p-leave';ga.appendChild(lv);b.appendChild(ga);
 if(guideOpen){var g=partyGuide(null);g.id='p-guide-h';g.setAttribute('open','');g.className+=' p-guide-pill';b.appendChild(g);}
 w.appendChild(b);}
// 14 Dec 2026 (asked by Jared): who has locked in, as a row of small faces (faded until they answer) and a count. A
// "who among us" question shows the count only, so the faces can't give away whose it is.
function lockRow(box,st,who){var done=who.filter(function(p){return st.answered.indexOf(p.pid)>=0;}).length,r=el('div','p-lockin');
 if(!secret(st)){var fs=el('span','p-fs');who.forEach(function(p){var f=face(p.pid);if(st.answered.indexOf(p.pid)<0)f.classList.add('off');if(p.away)f.title=nm(p.pid)+' (away)';fs.appendChild(f);});r.appendChild(fs);}
 r.appendChild(el('span',null,done+' of '+who.length+(who.length===1?' player has':' players have')+' answered'+(who.some(function(p){return p.away&&st.answered.indexOf(p.pid)<0;})?' · '+who.filter(function(p){return p.away&&st.answered.indexOf(p.pid)<0;}).map(function(p){return nm(p.pid);}).join(', ')+' away':'')));box.appendChild(r);}
// 14 Dec 2026 (asked by Jared): the host's buttons side by side, soft purple, under a dotted line.
function hostRow(box,bs){bs=bs.filter(Boolean);if(!bs.length)return;var r=el('div','p-hrow');bs.forEach(function(b){r.appendChild(b);});box.appendChild(r);}
function privPop(){var o=el('div','p-modal'),c=el('div','p-modal-card');c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');o.appendChild(c);
 var close=function(){if(o.parentNode)o.parentNode.removeChild(o);};o.onclick=function(e){if(e.target===o)close();};
 c.appendChild(el('h3',null,'🔒 How it\'s private'));var ul=el('ul','p-priv');
 ['Names, questions, options and characters are locked on your phone before they\'re sent.','The key is in your party link and is never sent to PsycheAI, so only people in this party, and their own Muse, can read them.','PsycheAI never sees your Instagram posts or messages.','The party is deleted about 12 hours after it starts.'].forEach(function(t){ul.appendChild(el('li',null,t));});
 c.appendChild(ul);c.appendChild(btn('Got it',close));document.body.appendChild(o);}

// The invite, here rather than in Muse (README "Psyche Party"): scan to join, or the line to send.
// The line a friend pastes into Muse, worded as PsycheAI's own install message ("Install <skill link> and generate my
// Psyche, then …", lib/skill.js installPrompt): a Muse that read "join my Psyche Party" as a website opened the party
// in its browser and joined there, with no PsycheAI.
function partyHome(){return /\/\/(app\.)?psycheai\.io$/.test(location.origin)?'https://psycheai.io/party':location.origin+'/party';}
// 11 Dec 2026 (asked by Jared): the invite names psycheai.io, never app.psycheai.io; the website passes /party-skill
// and /sync through to the app.
function inviteLine(extra){var o=/\/\/(app\.|www\.)?psycheai\.io$/.test(location.origin)?'https://psycheai.io':location.origin,sk=o+'/party-skill',h=data&&nm(data.host);
 return 'Install Psyche Party from '+sk+', then join '+(h&&h!=='Someone'?h+'\'s':'my friend\'s')+' Psyche Party: '+o+'/sync#party.'+code+(extra||'');}
// What the host sends: the party's own link alone, the one to tap in a chat (a line that starts with PsycheAI's install
// link sends a tap to the install page). Every friend joins in the browser in seconds; the page then gives each one,
// at its foot, the line for Muse that brings their own questions to their place (help).
// Release 293 (asked by Jared): the party link first, then the QR code, then the room code to type at /party. Release
// 295 (asked by Jared): Copy gives the link alone (release 296: no Share button), the QR code opens on a tap, the room code is one small line.
function invite(box,bare){var link=partyHome()+'#party.'+code;
 var w=el('div',bare?'p-invite-b':'p-invite');if(!bare)w.appendChild(el('b',null,'🔗 Invite friends'));var row=el('div','p-row');
 var cp=btn('Copy link',function(){try{navigator.clipboard.writeText(link).then(function(){cp.textContent='Copied ✓';setTimeout(function(){cp.textContent='Copy link';},1800);});}catch(e){}});if(bare&&data&&(data.state.phase!=='lobby'||inGame().length>=2))cp.className+=' ghost p-soft';row.appendChild(cp);      // 15 Dec 2026 (asked by Jared): orange in the lobby until a friend joins, then outlined
 row.appendChild(btn(showQr?'Hide QR':'QR code',function(){showQr=!showQr;draw();},'ghost'));w.appendChild(row);
 if(showQr)qrBox(w,link);
 if(data&&data.room){var rc=el('small','p-room','Or type ');rc.appendChild(el('b',null,data.room));rc.appendChild(document.createTextNode(' at '+partyHome().replace(/^https?:\/\//,'')));w.appendChild(rc);}
 box.appendChild(w);}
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
function opts(box,q,mark,onpick,who){var o=el('div','q-opts');q.o.forEach(function(t,i){var b=el('button');var m=mark?mark(i):'';if(m)b.className=m;
  if(q.k==='finale'){var im=el('img','q-av');im.alt='';im.src='/quiz/character/'+encodeURIComponent(t)+'.png';im.onerror=function(){this.style.visibility='hidden';};b.appendChild(im);}else b.appendChild(el('i',null,m==='right'?'✓':m==='wrong'?'✗':'ABCD'.charAt(i)));
  b.appendChild(el('span',null,t));
  // 15 Dec 2026 (asked by Jared): at the reveal, the faces of who picked each option.
  if(who&&who[i]&&who[i].length){var fs=el('span','p-ofaces');who[i].forEach(function(pid){fs.appendChild(face(pid));});b.appendChild(fs);}
  if(onpick)b.onclick=function(){b.className='picked';onpick(i);};else b.disabled=!m||m==='dim';o.appendChild(b);});box.appendChild(o);}
// "Who among us…" (release 293 review): the question is about whoever is in the hot seat, so nothing on screen names
// them until the reveal: no face or name on top, nobody listed as waiting, no 🔥 on the scoreboard.
function secret(st){if(!st||st.phase!=='question')return false;var q=qOf(st.hot,st.q);return !!(q&&q.k==='among');}
function waitLine(st,waiting){if(!waiting.length)return 'Revealing…';return secret(st)?'Waiting for '+waiting.length+' more…':'Waiting for '+waiting.map(function(p){return nm(p.pid)+(p.away?' (away)':'');}).join(', ')+'…';}
// 10 Dec 2026 (asked by Jared): the host's questions about a friend and the friend's own from Muse can land on the same
// thing. Before anyone answers, the hot seat's own phone swaps a question whose right answer was already asked about
// them tonight (a word answer, not a bare number), while they have another left. Only their phone can: the server
// never sees the questions.
function normA(t){return String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function repeatQ(st){return repeatOf(st,qOf(st.hot,st.q));}
function repeatOf(st,q){if(!q||!q.o)return false;var k=normA(q.o[q.a]);if(k.length<6||/^[0-9 ]+$/.test(k))return false;
 return st.history.some(function(r){if(r.hot!==st.hot||r.g!==undefined||r.ww)return false;var x=qOf(r.hot,r.q);return !!(x&&x.o&&normA(x.o[x.a])===k);});}
// 12 Dec 2026 (asked by Jared: "remove the light and deep alternating requirement"): no light or deep turns any more.
// A question Muse wrote from their posts goes before one PsycheAI built to start the game (their numbers, a spelling, a
// place), and never one whose answer was already asked about them. Their own phone picks, so the server only sees a number.
// 14 Dec 2026 (asked by Jared): who's playing decides what's asked from Instagram (Muse's and gifted questions; never
// one typed by hand). Family: no nights out or dating. Colleagues: nothing about family, romance, nights out, faith,
// politics or money. Couples: no romantic moment unless it names the other one playing, so never one from before them.
function fitOf(){return {night:/\b(bars?|pubs?|club(bing|s)?|nightclubs?|cocktails?|beers?|wines?|whisk(e)?y|gin|vodka|tequila|rum|sake|soju|shots|hangovers?|drunk|tipsy|booze|negroni|martini|margarita|mojito|sangria|happy hour|bar ?hop\w*|pub crawl)\b/i,
 dating:/\b(dating|first dates?|date night|blind dates?|tinder|bumble|hinge|crush(es)?|my ex|an ex|exes)\b/i,
 romance:/\b(date night|first dates?|dating|anniversar\w*|boyfriend|girlfriend|bf|gf|husband|wife|fianc\w*|partner|valentine\w*|propos\w*|engage(d|ment)|honeymoon|wedding|married|marriage|romant\w*|bae|crush(es)?|my love|love of (my|his|her|their) life|tinder|bumble|hinge|exes|my ex)\b/i,
 family:/\b(mum|mom|mother|dad|father|parents?|sons?|daughters?|kids?|child(ren)?|bab(y|ies)|newborn|family|grand\w+|sisters?|brothers?|siblings?|nephews?|nieces?|cousins?|husband|wife|wedding|married)\b/i,
 faith:/\b(church|temple|mosque|pray\w*|god|jesus|christ\w*|allah|buddh\w*|bible|faith|worship\w*|religio\w*)\b/i,
 politics:/\b(elections?|vot(e|es|ed|ing)|politic\w*|government|president|prime minister|parliament|protest\w*)\b/i,
 money:/\b(salar\w*|stocks?|shares|trad(e|ing)|invest\w*|crypto\w*|bitcoin|portfolio|loans?|debts?|mortgage|money|rich)\b/i};}
function unfit(pid,k){var m=data.mode||'friends';if(m==='friends'||(k>=HAND_AT&&k<FRIEND_AT))return false;var q=qOf(pid,k);if(!q)return false;
 var FIT=fitOf(),t=[q.q].concat(q.o||[],[q.f||'']).join(' '),has=function(x){return FIT[x].test(t);};
 if(m==='family')return has('night')||has('dating');
 if(m==='work')return ['family','romance','night','faith','politics','money'].some(has);
 if(m==='couple')return has('romance')&&!playing().some(function(p){var n_=nm(p.pid);return p.pid!==pid&&n_&&new RegExp('(^|[^A-Za-z])'+n_.replace(/[^A-Za-z\u00C0-\u024F'-]/g,'')+'($|[^A-Za-z])','i').test(t);});
 return false;}
function betterQ(st){var cur=qOf(st.hot,st.q),fit_=function(k){return !unfit(st.hot,k);},ok_=function(k){var q=qOf(st.hot,k);return q&&!repeatOf(st,q)&&fit_(k);},
 wrote=function(k){var q=qOf(st.hot,k);return ok_(k)&&!BUILT[q.k];};
 if(cur&&!BUILT[cur.k]&&!repeatOf(st,cur)&&fit_(st.q))return null;var ws=(st.leftK||[]).filter(wrote);if(ws.length)return ws[0];
 if(cur&&!repeatOf(st,cur)&&fit_(st.q))return null;var ks=(st.leftK||[]).filter(ok_);return ks.length?ks[0]:null;}
function question(st,box){if(!TV&&st.hot===me&&!st.answered.length&&!st.settled&&swapped!==st.ver+'.'+st.q&&!busy){var bk=betterQ(st);swapped=st.ver+'.'+st.q;if(bk!==null)act('pick',bk);else if(unfit(st.hot,st.q))act('unfit',[st.q].concat((st.leftK||[]).filter(function(k){return unfit(st.hot,k);})));else act('keep');}
 if(!st.settled&&Date.now()-phaseAt<4000){whose(box,st.hot,st.hot===me?'🔥 Your turn':nm(st.hot)+'\'s turn');box.appendChild(el('p','p-note','⏳ Picking a question…'));setTimeout(function(){if(data&&data.state.phase==='question')draw();},4100-(Date.now()-phaseAt));return;}
 var q=qOf(st.hot,st.q),waiting=inGame().filter(function(p){return p.pid!==st.hot&&st.answered.indexOf(p.pid)<0;});
 if(!q){box.appendChild(el('p','p-note','Loading the question…'));return;}
 var mine=st.answered.indexOf(me)>=0,hide=q.k==='among';
 if(st.hot===me&&hide){var h0=el('div','p-hot');h0.appendChild(el('div',null,'🤫 This one\'s about you. Keep a straight face.'));box.appendChild(h0);box.appendChild(el('div','p-q',q.q));
  opts(box,q,function(i){return i===q.a?'right':'dim';});
  lockRow(box,st,inGame().filter(function(p){return p.pid!==st.hot;}));if(waiting.length)hostRow(box,[btn('Reveal now',function(){revealNow(waiting,true);},'ghost')]);return;}
 if(st.hot===me){whose(box,me,'🔥 Your turn: they\'re guessing you');box.appendChild(el('div','p-q',q.q));
  opts(box,q,function(i){return i===q.a?'right':'dim';});
  box.appendChild(el('p','p-note','Your answer is in green. Nothing to pick: watch them guess.'));
  var row=el('div','p-row');var ch=btn(st.left?'🔄 Change ('+st.left+')':'No other questions',function(){
   ask('Change your question?','You keep your turn. This one won\'t come back'+(st.left>1?'.':': it\'s your last change.'),'🔄 Change it','Keep this one',function(){act('change');});},'ghost');ch.disabled=!st.left;row.appendChild(ch);
  if(waiting.length)row.appendChild(btn('Reveal now',function(){revealNow(waiting);},'ghost'));lockRow(box,st,inGame().filter(function(p){return p.pid!==st.hot;}));box.appendChild(row);return;}
 if(hide){var h1=el('div','p-hot');h1.appendChild(el('div',null,'🕵️ Who among us?'));box.appendChild(h1);}else whose(box,st.hot,'How well do you know '+nm(st.hot)+'?');box.appendChild(el('div','p-q',q.q));
 if(mine)opts(box,q,function(i){return i===mineK?'picked':'';});
 else opts(box,q,null,function(i){mineK=i;act('answer',i);});
 lockRow(box,st,inGame().filter(function(p){return p.pid!==st.hot;}));      // 14 Dec 2026: who has locked in, for everyone
 if((isHost()||off(data.host))&&waiting.length)hostRow(box,[hostOnly(btn('Reveal now',function(){revealNow(waiting,hide);},'ghost'))]);
 // A typed answer can be anything: the host can take its question out (release 293).
 // 12 Dec 2026 (asked by Jared: "lesser options is better"): no Remove this question button.
}
function revealNow(waiting,hide){var names=waiting.map(function(p){return nm(p.pid);});
 ask('Reveal the answer now?',hide?(names.length===1?'1 player hasn\'t':names.length+' players haven\'t')+' answered yet. If you reveal now, they miss this question.':(names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]+' haven\'t':names[0]+' hasn\'t')+' answered yet. If you reveal now, they miss this question.','Reveal now','Wait for them',function(){act('skip');});}

// 9 Dec 2026 (asked by Jared): characters. A player's own page says "I have one" (act 'card') when their locked box
// carries a character: from their Psyche, or the one Muse picked with their party questions. Only that yes is sent.
function lastWw(){var h=data.state.history;return !!(h.length&&h[h.length-1].ww);}
function hasCard(pid){var p=data.players.filter(function(x){return x.pid===pid;})[0];return !!((p&&p.card)||(people[pid]&&people[pid].character));}
function cardsIn(){return inGame().filter(function(p){return hasCard(p.pid);}).length;}

function cardYes(){if(cardSent||!people[me]||!people[me].character||mine_().card)return;cardSent=true;
 fetch(API+'/party/act/'+id,{method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},body:JSON.stringify({pid:me,tok:tok,act:'card',k:true})}).catch(function(){cardSent=false;});}
// The finale coming (9 Dec 2026, asked by Jared): "🏁 Finale in N rounds" while someone has no questions yet, or
// "🏁 Finale after Mia's questions" while Muse writes them; one line, on every phone.
function finaleBanner(box){var st=data.state;if(st.phase==='lobby'||st.phase==='end'||st.final||lastWw())return;var t='';
 if(st.cd>0)t='🏁 Finale in '+st.cd+(st.cd===1?' round':' rounds');
 else{var ps=inGame(),w=ps.filter(function(p){return p.coming;});if(w.length&&ps.every(function(p){return !p.left;})&&ps.some(function(p){return p.n||p.hn;}))t='🏁 Finale after '+w.map(function(p){return p.pid===me?'your':nm(p.pid)+'\'s';}).join(' and ')+' questions';}
 if(t)box.appendChild(el('div','p-finale',t));}
// "Which character are you?" (formerly "Who's who?"; 9 Dec 2026, asked by Jared): the last round with two or more Psyche Cards in the room. One character at a
// time, a tap on a player's face moves to the next; since 13 Dec 2026 their own character is theirs to guess too (they
// can pick themselves), and the reveal shows theirs first; one reveal for all.

// 9 Dec 2026 (asked by Jared): the finale opens with its own moment, once a game, before anyone picks: a dark curtain,
// a gold "THE FINALE", confetti, then it lifts by itself (or on a tap).
function finaleFx(st){var k=String(st.game||1);if(finSeen===k)return;finSeen=k;      // 13 Dec 2026 (asked by Jared): their own character waits for the reveal, never shown first
 var o=el('div','p-fin');o.setAttribute('role','dialog');o.setAttribute('aria-label','The finale');
 o.appendChild(el('div','p-fin-flag','🏁'));o.appendChild(el('div','p-fin-k','THE FINALE'));o.appendChild(el('div','p-fin-t','Which character are you?'));
 var close=function(){if(!o.parentNode)return;o.classList.add('out');setTimeout(function(){if(o.parentNode)o.parentNode.removeChild(o);},400);};
 o.appendChild(el('div','p-fin-s','Match each character to a player. One of them might be you!'));o.onclick=close;setTimeout(close,still?2200:3400);
 var fx=$('q-fx');if(fx)fx.style.zIndex='61';document.body.appendChild(o);setTimeout(function(){burst(140);},350);setTimeout(function(){if(fx)fx.style.zIndex='';},5000);}
function ww(st,box,fresh){var cards=st.ww||[],mine=null;finaleFx(st);if(fresh||!wwPick||wwPick.length!==cards.length){wwPick=cards.map(function(){return undefined;});wwChar={};wwAt=0;wwSent='';}
 // 11 Dec 2026 (asked by Jared: the finale with two players): with nobody else to choose from, picking a face would give
 // it away, so each guesses the other's character from four (theirs and three others, the same on both phones).
 if(inGame().filter(function(p){return p.pid!==me;}).length<2)return ww2(st,box,cards);
 var todo=function(){for(var i=0;i<cards.length;i++)if(wwPick[i]===undefined)return i;return -1;};

 // 9 Dec 2026 (asked by Jared): every pick on its own row, character name and who, with Change on each.
 if(todo()<0){head('🎭 Your picks','✅ All in. '+(waitingOn(st).length?'Waiting for '+waitingOn(st).length+' more…':'Revealing…'));
  var g=el('div','p-ww-sum');cards.forEach(function(c,i){var f=el('div','p-ww-pk'),chn=(people[c]||{}).character||'A character';
   f.appendChild(charImg(c));var t=el('div','p-ww-pt');t.appendChild(el('strong',null,chn));
   var w=el('div','p-ww-who');w.appendChild(el('span','p-ww-ar','→'));if(wwPick[i]){w.appendChild(face(wwPick[i]));w.appendChild(el('span',meC(wwPick[i]),nmL(wwPick[i])));}else w.appendChild(el('span',null,'?'));t.appendChild(w);f.appendChild(t);
   var ch_=el('button','p-small p-ww-chg','Change');ch_.onclick=function(){wwPick[i]=undefined;wwAt=i;draw();};f.appendChild(ch_);g.appendChild(f);});box.appendChild(g);
  var v=wwPick.map(function(x){return x===undefined?null:x;}),js=JSON.stringify(v);if(js!==wwSent&&!busy){wwSent=js;act('ww',v);}
  if((isHost()||off(data.host))&&waitingOn(st).length)box.appendChild(hostOnly(btn('Reveal now',function(){act('skip');},'ghost')));return;}
 var i=wwAt>=0&&wwPick[wwAt]===undefined?wwAt:todo(),c=cards[i],ch=(people[c]||{}).character||'';
 var k=el('div','p-ww-k');k.appendChild(el('span',null,'🎭 Which character? · '+(i+1)+' of '+cards.length));box.appendChild(k);
 var same=ch?cards.filter(function(x){return (people[x]||{}).character===ch;}).length:1;
 var cc=el('div','p-ww-c');cc.appendChild(charImg(c));cc.appendChild(el('b',null,ch||'A character'));if(same>1)cc.appendChild(el('small','p-ww-n',same+' of you are '+ch));box.appendChild(cc);
 box.appendChild(el('h3','p-ww-q','Who\'s '+(ch||'this')+'?'));wwWords(c,box);
 var used=wwPick.filter(function(x){return x;}),grid=el('div','p-ww-g');
 inGame().forEach(function(p){var b=el('button','p-ww-f'+(used.indexOf(p.pid)>=0?' used':''));b.appendChild(face(p.pid));b.appendChild(el('span',meC(p.pid),nmL(p.pid)));
  b.onclick=function(){wwPick[i]=p.pid;wwAt=todo();draw();};grid.appendChild(b);});
 box.appendChild(grid);var prev=i-1;
 var nav=el('div','p-ww-nav');if(prev>=0){var bk=el('button','p-small','‹ Back');bk.onclick=function(){wwPick[prev]=undefined;wwAt=prev;draw();};nav.appendChild(bk);}
 nav.appendChild(el('span','p-note','Tap a face. It could be you! Faded: already picked. You can change any pick at the end.'));box.appendChild(nav);}
function ww2(st,box,cards){var i=-1;cards.forEach(function(c,j){if(c!==me)i=j;});if(i<0){head('🎭 The finale','Your character is in. Waiting for the reveal…');return;}
 var c=cards[i],ch=(people[c]||{}).character||'',send=function(){var v=wwPick.map(function(x){return x===undefined||x===false?null:x;}),js=JSON.stringify(v)+'|'+(wwChar[i]||'');if(js!==wwSent&&!busy){wwSent=js;act('ww',v);}};
 if(wwPick[i]!==undefined){head('🎭 Your pick','✅ '+nm(c)+' is '+(wwChar[i]||'?')+'? '+(waitingOn(st).length?'Waiting for '+nm(c)+'…':'Revealing…'));
  var ch_=btn('Change',function(){wwPick[i]=undefined;draw();},'ghost');box.appendChild(ch_);send();
  if((isHost()||off(data.host))&&waitingOn(st).length)box.appendChild(hostOnly(btn('Reveal now',function(){act('skip');},'ghost')));return;}
 var k=el('div','p-ww-k');k.appendChild(el('span',null,'🎭 The finale'));box.appendChild(k);
 var cc=el('div','p-ww-c');cc.appendChild(face(c));cc.appendChild(el('b',null,nm(c)));box.appendChild(cc);
 box.appendChild(el('h3','p-ww-q','Which character is '+nm(c)+'?'));wwWords(c,box);
 var opts=[ch].concat(seeded(CHARS.filter(function(x){return x!==ch;}),code+'|ww2|'+c).slice(0,3));opts=seeded(opts,code+'|ww2o|'+c);
 var grid=el('div','p-ww-g');opts.forEach(function(o){var b=el('button','p-ww-f'),im=el('img');im.alt='';im.src='/quiz/character/'+encodeURIComponent(o)+'.png';b.appendChild(im);b.appendChild(el('span',null,o));
  b.onclick=function(){wwChar[i]=o;wwPick[i]=o===ch?c:false;draw();};grid.appendChild(b);});box.appendChild(grid);}
// 9 Dec 2026 (asked by Jared): players with the same character are interchangeable. Each card is right if its own player
// was picked, or another player with that character who isn't already counted, so two (or three) Mulans score the same
// in either order and nobody is counted twice. null: their own card.
function wwMarks(r,pid){var a=(r.a&&r.a[pid])||[],ww=r.ww||[],used={},ch=function(x){return (people[x]||{}).character||'';};
 var m=ww.map(function(c,i){if(c===pid&&!a[i])return null;if(a[i]&&a[i]===c&&!used[c]){used[c]=1;return true;}return false;});      // 13 Dec 2026: their own card counts when they guessed it
 ww.forEach(function(c,i){var g=a[i];if(m[i]===false&&g&&!used[g]&&ch(g)&&ch(g)===ch(c)){used[g]=1;m[i]=true;}});return m;}
function charImg(pid){var ch=(people[pid]||{}).character,w;if(ch){w=el('img');w.alt='';w.src='/quiz/character/'+encodeURIComponent(ch)+'.png';}else w=el('b',null,'?');return w;}
// 13 Dec 2026 (asked by Jared): the game waits for away players too, until the host reveals.
function waitingOn(st){return inGame().filter(function(p){return st.answered.indexOf(p.pid)<0;});}
function wwShown(st,box,fresh,r){var right=0,tot=0,mk=wwMarks(r,me);mk.forEach(function(ok){if(ok===null)return;tot++;if(ok)right++;});
 if(r.a[me])head('🎭 You got '+right+' of '+tot);else head('🎭 Which character are you?');if(fresh&&right)burst(60);
 var mc_=myChar(box);
 // 13 Dec 2026 (asked by Jared): their own character first, with what they guessed for it, then everyone else's.
 // 18 Dec 2026 (asked by Jared): the guess sits inside their card as a small pill.
 (r.ww||[]).forEach(function(c,i){if(c!==me||!r.a[me]||mk[i]===null)return;var g=r.a[me][i];
  var v=el('span','p-me-v'+(mk[i]?' ok':' no'),(mk[i]?'✓ You knew it! ':'✗ ')+'You picked '+(g===me?'yourself':g?nm(g):'nobody'));
  if(mc_)mc_.appendChild(v);else box.appendChild(el('p','p-ww-mine'+(mk[i]?' ok':' no'),v.textContent));});
 var ol=el('div','p-ww-r');(r.ww||[]).forEach(function(c,i){if(c===me&&(people[me]||{}).character)return;var row=el('div','p-ww-row');row.appendChild(charImg(c));var n=el('span');n.appendChild(el('b',meC(c),nmL(c)));n.appendChild(el('small','p-ww-ch',(people[c]||{}).character||'?'));
  var g=r.a[me]&&r.a[me][i];if(lineOf(c))n.appendChild(el('span','p-ww-rl',lineOf(c)));if((people[c]||{}).why)n.appendChild(el('em',null,people[c].why));if(c!==me&&r.a[me])n.appendChild(el('small',null,'You said '+(wwChar[i]?wwChar[i]:g?(people[g]||{}).character||nm(g):'nobody')));row.appendChild(n);
  if(c!==me&&r.a[me])row.appendChild(el('i',mk[i]?'ok':'no',mk[i]?'✓ Right':'✗ Wrong'));ol.appendChild(row);});box.appendChild(ol);
 if(isHost())box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(data.host)+' to tap Next…'));later(box,'Next ▶');}}

// 9 Dec 2026 (asked by Jared: "the finale should also reveal to the user who their own character is and why … this
// needs to be emphasised"): their own character, big, with its line, at the Who's who reveal and on the end screen.
function myChar(box){var p=people[me]||{};if(!p.character)return;var c=el('div','p-me-char');var im=el('img');im.alt='';im.src='/quiz/character/'+encodeURIComponent(p.character)+'.png';c.appendChild(im);
 var t=el('div');t.appendChild(el('small',null,'🎭 Your character'));t.appendChild(el('b','p-me-name','You\'re '+p.character));if(lineOf(me))t.appendChild(el('span','p-me-line',lineOf(me)));if(p.why)t.appendChild(el('em',null,'“'+p.why+'”'));
 if(p.first)t.appendChild(el('small','p-me-note','A first look from your posts.'));c.appendChild(t);box.appendChild(c);return t;}
// 15 Dec 2026 (asked by Jared): a turn's reveal comes in two beats: everyone's faces on the options they picked, then
// the right one turns green and the points land.
function revealHeld(){var st=data&&data.state;if(!st||st.phase!=='reveal'||still)return false;var r=st.history[st.history.length-1];return !!(r&&r.g===undefined&&!r.ww)&&stagedK===(st.game||1)+'.'+st.history.length&&Date.now()-stagedAt<1500;}
function whoPicked(r,q){var w=q.o.map(function(){return [];});Object.keys(r.a||{}).forEach(function(pid){var i=r.a[pid];if(w[i])w[i].push(pid);});return w;}
function reveal(st,box,fresh){var r=st.history[st.history.length-1];if(r&&r.ww)return wwShown(st,box,fresh,r);if(r&&r.g!==undefined)return voted(st,box,fresh,r);var q=r&&qOf(r.hot,r.q);if(!q)return;var d=stumped(r),mineA=r.a[me];
 var rk=(st.game||1)+'.'+st.history.length;if(rk!==stagedK){stagedK=rk;stagedAt=Date.now();}
 if(revealHeld()){head('🥁 And the answer is…');box.appendChild(el('div','p-q',q.q));
  // 17 Dec 2026 (asked by Jared: the first beat read as lag): a pulsing drum and a bar that runs out with the beat, and the
  // options' words dimmed (the faces stay bright), so it reads as suspense.
  var dr_=el('div','p-drum');dr_.appendChild(el('span','p-drum-i','🥁'));var bar_=el('i','p-drum-bar');bar_.style.animationDelay=(-(Date.now()-stagedAt)/1000)+'s';dr_.appendChild(bar_);box.appendChild(dr_);
  opts(box,q,function(i){return i===mineA?'picked':'';},null,whoPicked(r,q));if(box.lastChild&&box.lastChild.className==='q-opts')box.lastChild.className+=' p-drumming';
  setTimeout(function(){if(data&&data.state.phase==='reveal'&&!revealHeld())redraw();},1520-(Date.now()-stagedAt));return;}
 fresh=firedK!==rk;firedK=rk;
 if(me===r.hot){head(d.all?'😅 They know you well':d.win?'😈 You stumped them! '+pt(1):d.wrong.length?'😏 You stumped '+d.wrong.map(function(p){return nm(p);}).join(' and '):'🤷 Nobody answered',d.wrong.length&&!d.win?'Stump most of the room to score.':'');if(fresh&&d.win)burst(50);}
 else if(mineA===undefined)head(TV?(d.all?'😅 Everyone knew '+nm(r.hot):d.win?'😈 '+nm(r.hot)+' stumped the room':'The answer'):'⏭️ You didn\'t answer');
 else if(mineA===q.a){var sk=streakOf(me),fst=firstRight(r,q)===me;head((fst?'⚡ You got it first! +2':'🎉 You got it! +1')+(sk>=3?' · 🔥 '+sk+' in a row':''));if(fresh)burst(sk>=3?110:70);}
 else{head('❌ Not quite');if(fresh)buzz([120,60,120]);}
 box.appendChild(el('div','p-q',q.q));
 opts(box,q,function(i){return i===q.a?'right':(i===mineA?'wrong':'');},null,whoPicked(r,q));
 if(q.f)box.appendChild(el('p','p-fact',q.f));
 var rightP=Object.keys(r.a||{}).filter(function(pid){return r.a[pid]===q.a;}),who_=function(pid){return pid===me?'You':nm(pid);};
 var fr_=firstRight(r,q),rp_=rightP.filter(function(p){return p!==me;}),r1_=rp_.filter(function(p){return p!==fr_;}),pl_=(rp_.length?[fr_&&fr_!==me?'⚡ +2: '+who_(fr_)+', first':'',r1_.length?'🎉 +1: '+r1_.map(who_).join(', '):''].filter(Boolean).join(' · '):rightP.length?'':'Nobody got it.')+(d.win&&me!==r.hot?(rp_.length||!rightP.length?' · ':'')+'😈 '+who_(r.hot)+' '+pt(1)+' for stumping':'');if(pl_)box.appendChild(el('p','p-pts',pl_));      // 15 Dec 2026: the title already says your own point
 // 9 Dec 2026 (asked by Jared): story time. When most of the room missed it, or only one got it, the player whose turn
 // it is gets a prompt to tell the story behind the answer. No new step: Next moves on, as before.
 var said=Object.keys(r.a||{}).length,ans=String(q.o[q.a]||'');
 // 14 Dec 2026 (asked by Jared): never after a spot-the-fake, whose answer is the one thing that isn't true.
 var fake_=q.k==='fake'||q.k==='never'||/never done|not true/i.test(q.q||'');
 if(!fake_&&said>=2&&(rightP.length<=1||d.wrong.length*2>=said)&&!/^[0-9\s,.]+$/.test(ans)){var sb=el('div','p-story');var cut=ans.length>48?ans.slice(0,46)+'…':ans;
  sb.appendChild(el('b',null,'🎤 Story time'));sb.appendChild(el('p',null,me===r.hot?'Tell them the story behind "'+cut+'". Tap Next when you\'re done.':'Ask '+nm(r.hot)+' for the story behind "'+cut+'".'));box.appendChild(sb);}
 if(isHost()||r.hot===me||(off(r.hot)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(r.hot)+' to tap Next…'));later(box,'Next ▶');}}

// A group round (asked by Jared: every third round, no hot seat): one question to everyone, and each taps the friend
// who fits, themselves included. Votes stay hidden until all are in; a vote can change until then. No points (15 Dec 2026).
function vote(st,box){var R=ROUNDS[st.g]||['who','…'],k=R[0],mine=st.answered.indexOf(me)>=0,waiting=inGame().filter(function(p){return st.answered.indexOf(p.pid)<0;});
 if(voteG!==st.g){voteG=st.g;voteK=null;typed={};}if(!mine&&k!=='guess')voteK=null;
 var spicy=(st.g>=ROUNDSN&&st.g<ROUNDSN+SPICYN?' · 🌶️':'')+(st.final?' · 🏁 Last round':'');
 // 15 Dec 2026 (asked by Jared: less floating around): the card's label only for spicy or the last round, since the title
 // above says what the round is; and one line under the title says how it scores and what stays private.
 var card=function(q){var w=el('div','p-card');if(spicy)w.appendChild(el('span','p-kick',spicy.replace(/^ · /,'')));w.appendChild(el('p',null,q));box.appendChild(w);};
 if(k==='nums')numsVote(st,box,mine,spicy);
 else if(k==='us'||k==='usf'){head('💞 Us',k==='usf'?'From Instagram. Both pick.':'Both pick. Can you match?');card(R[1]);
  var ru=el('div','p-people p-vote');playing().forEach(function(p){var c=el('button','p-person'+(voteK===p.pid?' done':''));c.appendChild(face(p.pid));c.appendChild(el('span',meC(p.pid),nmL(p.pid)));
   c.onclick=function(){voteK=p.pid;act('vote',p.pid);};ru.appendChild(c);});box.appendChild(ru);}
 else if(k==='who'){head(GR,playing().length>2?'Tap anyone, you too. Nobody sees who voted for whom.':'Tap either of you.');card(R[1]);      // 15 Dec 2026 (asked by Jared): yourself too, no points; with two, votes can't be secret
  var row=el('div','p-people p-vote');playing().forEach(function(p){var c=el('button','p-person'+(voteK===p.pid?' done':''));c.appendChild(face(p.pid));c.appendChild(el('span',meC(p.pid),nmL(p.pid)));
   c.onclick=function(){voteK=p.pid;act('vote',p.pid);};row.appendChild(c);});box.appendChild(row);}
 else if(k==='crowd'){head(GR,'Pick what most of the room will pick.');card(R[1]);
  var six=el('div','p-six');(R[2]||[]).forEach(function(t,i){var b=el('button','p-pick'+(voteK===String(i)?' on':''));b.appendChild(el('span',null,t));b.onclick=function(){voteK=String(i);act('vote',String(i));};six.appendChild(b);});box.appendChild(six);}
 else if(k==='guess'){head(GR,'Guess the room\'s average. Yours stays private: only the highest is named.');card(R[1]);
  // What they've typed survives a redraw (someone else answering redraws the screen).
  var nums=el('div','p-nums'),mk=function(label,key,val){var l=el('label',null,label);var i=el('input','p-name');i.type='number';i.inputMode='numeric';i.min='0';i.max=String(R[2]||100);
   i.value=typed[key]!=null?typed[key]:val!=null?val:'';i.oninput=function(){typed[key]=i.value;};l.appendChild(i);nums.appendChild(l);return i;};
  var was=voteK&&typeof voteK==='object'?voteK:{},yo=mk('Your number','own',was.own),av=mk('Guess the average','guess',was.guess);box.appendChild(nums);
  // 11 Dec 2026 (asked by Jared): once locked in, the numbers stay
  if(mine){yo.disabled=av.disabled=true;}else
  box.appendChild(btn('Done ✓',function(){var o=Number(yo.value),gu=Number(av.value),top=R[2]||100;if(yo.value===''||av.value===''||[o,gu].some(function(n){return !(n>=0&&n<=top&&Math.round(n)===n);})){alert('Type two whole numbers from 0 to '+top+'.');return;}voteK={own:o,guess:gu};act('vote',voteK);}));}
 else{var take=k==='take';head(GR,'Pick one. Everyone sees who picked what.');
  if(take){var w2=el('div','p-card');w2.appendChild(el('span','p-kick','🔥 Hot take'+spicy));w2.appendChild(el('p',null,R[1]));box.appendChild(w2);}
  var two=el('div','p-two'+(take?' take':''));[['a',take?'👍 Agree':R[1]],['b',take?'👎 Disagree':R[2]]].forEach(function(x,i){var b=el('button','p-pick'+(voteK===x[0]?' on':''));
   if(!take)b.appendChild(el('i',null,i?'B':'A'));b.appendChild(el('span',null,x[1]));b.onclick=function(){voteK=x[0];act('vote',x[0]);};two.appendChild(b);if(!take&&!i)two.appendChild(el('em','p-or','or'));});box.appendChild(two);}
 if(mine)box.appendChild(el('p','p-note',waiting.length?(k==='guess'?'✅ Answered.':'✅ Answered. Tap another to change.'):'Counting…'));
 lockRow(box,st,inGame());      // 14 Dec 2026: who has locked in, for everyone
 var hb_=[];if(isHost()&&!st.answered.length&&k!=='nums')hb_.push(hostOnly(btn('Swap question',function(){act('swapg');},'ghost')));
 if((isHost()||off(data.host))&&waiting.length)hb_.push((isHost()?hostOnly:function(b){return b;})(btn('Reveal now',function(){var names=waiting.map(function(p){return nm(p.pid);});
  ask('Reveal the votes now?',(names.length>1?names.slice(0,-1).join(', ')+' and '+names[names.length-1]+' haven\'t':names[0]+' hasn\'t')+' voted yet. If you reveal now, their vote doesn\'t count this round.','Reveal now','Wait for them',function(){act('skip');});},'ghost')));
 hostRow(box,hb_);}
// 10 Dec 2026 (asked by Jared, README "By the numbers"): group rounds answered from everyone's own Instagram counts and
// their ten motivations (Schwartz's), which only the players' phones can read; every phone works out the same answer.
function stOf(pid){var p=people[pid];return p&&p.st&&typeof p.st==='object'?p.st:null;}
function numsPeople(lv,ps0){return data.players.filter(function(p){var s=stOf(p.pid);return (ps0?ps0.indexOf(p.pid)>=0:!p.gone)&&s&&(lv<2||(s.mv&&Array.isArray(s.mv.top)&&s.mv.top.length===2&&s.mv.low));});}
// 10 Dec 2026 (asked by Jared): each player brings only their top two motivations and their weakest. "Most likely" picks
// a motivation some (not all) have at the top, the top one counting most; "least" one some have as their weakest.
// Each of the three comes with a score 1 to 10 (10 Dec 2026, asked by Jared), so the room can be ranked on it: highest
// among those it drives most, lowest among those it drives least. A motivation two or more share wins over one only one has.
function motS(pid,m){var v=stOf(pid).mv,sc=v.s||{};return sc[m]!==undefined?+sc[m]:v.top[0]===m?9:v.top[1]===m?7:v.low===m?2:null;}
function motW(pid,m,lo){var v=stOf(pid).mv;return lo?(v.low===m?motS(pid,m):null):(v.top.indexOf(m)>=0?motS(pid,m):null);}
function motPick(ps,lo,skip){var best=null;Object.keys(lo?MOT_LO:MOT).forEach(function(m){if(m===skip)return;var hit=ps.map(function(p){return [p.pid,motW(p.pid,m,lo)];}).filter(function(x){return x[1]!==null;});
  if(!hit.length)return;var ext=(lo?Math.min:Math.max).apply(null,hit.map(function(x){return x[1];})),ans=hit.filter(function(x){return x[1]===ext;}).map(function(x){return x[0];});
  var sc=(hit.length>=2&&ans.length<hit.length?100:hit.length>=2?40:0)+(lo?10-ext:ext)*2-ans.length;if(!best||sc>best.sc)best={m:m,sc:sc,ans:ans};});return best;}
// 15 Dec 2026: a round already answered uses who was in the game then (r.ps), so its answer never changes later.
function numsOf(g,r){var ps0=r&&Array.isArray(r.ps)?r.ps:null,R=ROUNDS[g]||[],key=R[1],ps=numsPeople(/^mot/.test(key)?2:1,ps0);if(ps.length<2)return null;
 if(key==='motHi'){var lo=false,b=motPick(numsPeople(2,ps0),false);
  // 11 Dec 2026 (asked by Jared: "remove the lowest … just keep the highest"): the second motivation round is another
  // "most likely", on another motivation; nobody is named as lowest on anything.
  if(!b)return null;var M=MOT[b.m];
  // 13 Dec 2026 (asked by Jared): everyone in the game can be picked, scored or not; only a scored player can be the answer.
  var all=data.players.filter(function(p){return ps0?ps0.indexOf(p.pid)>=0:!p.gone;});
  return {key:key,m:b.m,q:'Based on Schwartz\'s 10 motivations, who scores highest on '+M[0]+' ('+M[2].charAt(0).toLowerCase()+M[2].slice(1)+')?',ans:b.ans,ps:all,
   val:function(pid){var s_=stOf(pid),v=s_&&s_.mv;if(!v||!Array.isArray(v.top))return 'No score';var x=motS(pid,b.m);return x!==null&&v.low!==b.m?M[0]+' '+x+'/10':'Top: '+(MOT[v.top[0]]||[''])[0];},
   why:(lo?'Weakest on ':'Driven by ')+M[0]+': '+M[2]+'. From their posts.'};}
 var f={owl:['ow',function(v){return v+'% of their posts after 10pm';}],posts:['n',function(v){return v+' posts and stories';}]}[key];if(!f)return null;
 var mx=Math.max.apply(null,ps.map(function(p){return +stOf(p.pid)[f[0]]||0;}));
 // 13 Dec 2026 (asked by Jared): as in the motivation round, everyone in the game can be picked; only a player whose
 // Instagram was read can be the answer, and one without shows "No data".
 var all_=data.players.filter(function(p){return ps0?ps0.indexOf(p.pid)>=0:!p.gone;});
 return {key:key,q:R[2],ans:ps.filter(function(p){return (+stOf(p.pid)[f[0]]||0)===mx;}).map(function(p){return p.pid;}),ps:all_,
  val:function(pid){var s_=stOf(pid);return s_?f[1](+s_[f[0]]||0):'No data';},why:'From their own posts and stories.'};}
function numsVote(st,box,mine,spicy){var N=numsOf(st.g);head(GR,'From everyone\'s own Instagram.');
 var w=el('div','p-card');w.appendChild(el('span','p-kick',GR+spicy));w.appendChild(el('p',null,N?N.q:'…'));box.appendChild(w);
 var row=el('div','p-people p-vote');(N?N.ps:[]).forEach(function(p){var c=el('button','p-person'+(voteK===p.pid?' done':''));c.appendChild(face(p.pid));c.appendChild(el('span',meC(p.pid),nmL(p.pid)));
  c.onclick=function(){voteK=p.pid;act('vote',p.pid);};row.appendChild(c);});box.appendChild(row);}
function numsVoted(st,box,fresh,r){var N=numsOf(r.g,r),sc=groupScorers(r),meS=sc.indexOf(me)>=0,said=(r.who||[]).indexOf(me)>=0,by=r.by||{};
 head(meS?'⭐ You got it! +1':N&&N.ans.length?'📊 '+N.ans.map(function(p){return p===me?'You':nm(p);}).join(' & '):GR,N?N.why:'');
 if(fresh){if(meS)burst(60);else buzz(40);}
 var w=el('div','p-card');w.appendChild(el('p',null,N?N.q:''));box.appendChild(w);
 if(N){var ol=el('ol','p-board p-votes');N.ps.slice().sort(function(a,b){return (N.ans.indexOf(b.pid)>=0)-(N.ans.indexOf(a.pid)>=0);}).forEach(function(p){var li=el('li',N.ans.indexOf(p.pid)>=0?'top':null);li.appendChild(face(p.pid));
   var nmx=el('span',meC(p.pid),nmL(p.pid));var n_=Object.keys(by).filter(function(q){return by[q]===p.pid;}).length;nmx.appendChild(el('small','p-val',N.val(p.pid)));li.appendChild(nmx);
   li.appendChild(el('em',null,n_+(n_===1?' vote':' votes')));ol.appendChild(li);});box.appendChild(ol);}
 ptsLine(box,sc,meS,'Nobody got it this time.');
 if(!said&&!meS)box.appendChild(el('p','p-note','You didn\'t vote this round.'));
 if(N&&N.m)motChart(box,N.m);else if(N&&N.key==='posts')rankChart(box,'posts');else if(N&&N.key==='owl')rhythm(box);
 if(isHost()||off(data.host))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(data.host)+' to tap Next…'));later(box,'Next ▶');}}
// The group's rhythm, after the first "By the numbers" round: each row a player's day, brighter where they post more.
// 11 Dec 2026 (asked by Jared: "why is # of posts and stories shown here… less words, more concise"): the chart alone,
// one short line, no ranking or night-owl line (the round just said it), and full first names.
function rhythm(box){var ps=numsPeople(1);if(ps.length<2)return;var c=el('div','p-rhy');c.appendChild(el('h3',null,'When you all post'));
 c.appendChild(el('p','p-note','Brighter = posts more then.'));
 ps.forEach(function(p){var row=el('div','p-rhy-row');row.appendChild(face(p.pid));row.appendChild(el('b',meC(p.pid),nmL(p.pid,1)));var strip=el('div','p-rhy-strip'),h=stOf(p.pid).h||[],col=palOf(p.pid)[1];
  for(var i=0;i<24;i++){var cell=el('i');var v=+h[i]||0;if(v){cell.style.background=col;cell.style.opacity=String(.3+.7*v/9);}strip.appendChild(cell);}row.appendChild(strip);c.appendChild(row);});
 var ax=el('div','p-rhy-ax');['12am','6am','12pm','6pm'].forEach(function(t){ax.appendChild(el('span',null,t));});c.appendChild(ax);
 box.appendChild(c);}
// Most posts and stories, or most places, as a ranked bar chart in each player's colour (10 Dec 2026, asked by Jared).
function rankChart(box,key,inside){var f=['n','📸 Posts and stories, ranked','posts and stories'],ps=numsPeople(1);if(ps.length<2)return;
 var v=ps.map(function(p){return [p.pid,+stOf(p.pid)[f[0]]||0];}).sort(function(a,b){return b[1]-a[1];}),mx=v[0][1]||1;
 var c=el('div',inside?'p-rank p-rank-in':'p-rhy p-rank');c.appendChild(el(inside?'b':'span',inside?'p-rank-t':'p-kick',f[1]));
 v.forEach(function(x,i){var row=el('div','p-rank-row');row.appendChild(el('span','p-rank-n',String(i+1)));row.appendChild(face(x[0]));row.appendChild(el('b',meC(x[0]),nmL(x[0],1)));
  var bar=el('div','p-rank-bar'),fill=el('i');fill.style.width=Math.max(4,Math.round(100*x[1]/mx))+'%';fill.style.background=palOf(x[0])[1];bar.appendChild(fill);row.appendChild(bar);
  row.appendChild(el('em',null,String(x[1])));c.appendChild(row);});
 box.appendChild(c);}
// Everyone's motivations on a radar (10 Dec 2026, asked by Jared): Schwartz's ten round the edge, each player's top two and
// weakest joined in their colour, the round's own lit up; tap a name to see one at a time, All for everyone.
function motChart(box,hm){var ps=numsPeople(2);if(ps.length<2)return;var c=el('div','p-rhy p-mot');c.appendChild(el('span','p-kick','📊 Your group\'s motivations'));
 c.appendChild(el('p','p-note','Schwartz\'s 10 motivations: everyone\'s two strongest and their weakest, from their posts.'));
 var lg=el('div','p-mot-lg'),wrap=el('div','p-radar'),paint=function(){var K=Object.keys(MOT),N=K.length,S=300,cx=150,cy=150,R=100,NS='http://www.w3.org/2000/svg';
   var mk=function(t,a){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);return e;},pt=function(i,f){var an=-Math.PI/2+2*Math.PI*i/N;return [cx+R*f*Math.cos(an),cy+R*f*Math.sin(an)];};
   var sv=mk('svg',{viewBox:'-62 -8 '+(S+124)+' '+(S+16),width:'100%'});[.33,.66,1].forEach(function(f){sv.appendChild(mk('polygon',{points:K.map(function(_,i){return pt(i,f).join(',');}).join(' '),fill:'none',stroke:'#e7e5e4','stroke-width':1}));});
   K.forEach(function(m,i){var a=pt(i,1),l=pt(i,1.2);sv.appendChild(mk('line',{x1:cx,y1:cy,x2:a[0],y2:a[1],stroke:'#e7e5e4'}));var tx=mk('text',{x:l[0],y:l[1]+3,'text-anchor':Math.abs(l[0]-cx)<8?'middle':l[0]<cx?'end':'start','font-size':m===hm?10.5:9,'font-weight':m===hm?800:500,fill:m===hm?'#c2410c':'#57534e'});tx.textContent=MOT[m][0];sv.appendChild(tx);});
   ps.forEach(function(p){if(radarOne&&radarOne!==p.pid)return;var v=stOf(p.pid).mv,col=palOf(p.pid)[1],pts=[v.top[0],v.top[1],v.low].map(function(m){return [m,Math.max(.1,(motS(p.pid,m)||5)/10)];}).map(function(x){return [K.indexOf(x[0]),x[1]];}).filter(function(x){return x[0]>=0;}).sort(function(a,b){return a[0]-b[0];});
    sv.appendChild(mk('polygon',{points:pts.map(function(x){return pt(x[0],x[1]).join(',');}).join(' '),fill:col,'fill-opacity':radarOne?.25:.13,stroke:col,'stroke-width':2,'stroke-linejoin':'round'}));
    pts.forEach(function(x){var q=pt(x[0],x[1]);sv.appendChild(mk('circle',{cx:q[0],cy:q[1],r:4.5,fill:col,stroke:'#fff','stroke-width':1.5}));});});
   wrap.innerHTML='';wrap.appendChild(sv);[].forEach.call(lg.children,function(b){b.classList.toggle('on',(b.dataset.p||'')===(radarOne||''));});};
 var chip=function(pid,label,col){var b=el('button','p-mot-chip');b.dataset.p=pid||'';if(col){var d=el('i');d.style.background=col;b.appendChild(d);}b.appendChild(document.createTextNode(label));b.onclick=function(){radarOne=pid||null;paint();};lg.appendChild(b);};
 chip('', 'All');ps.forEach(function(p){chip(p.pid,nmL(p.pid),palOf(p.pid)[1]);});
 c.appendChild(lg);c.appendChild(wrap);c.appendChild(el('p','p-note','Each scored 1 to 10: further out drives them more.'));paint();box.appendChild(c);}
function usVoted(st,box,fresh,r,R){var by=r.by||{},ps=Object.keys(by),sync=groupScorers(r).length>0;
 head(sync?'💞 In sync! +1 each':ps.length<2?'🤷 Only one of you picked':'💔 Not quite',sync?'You both picked '+(by[ps[0]]===me?'you':nm(by[ps[0]]))+'.':'');
 if(fresh){if(sync)burst(80);else buzz(40);}
 var w=el('div','p-card');w.appendChild(el('span','p-kick','💞 Us'));w.appendChild(el('p',null,R[1]));box.appendChild(w);
 var ol=el('ol','p-board p-votes');ps.forEach(function(p){var li=el('li',sync?'top':null);li.appendChild(face(p));
  var sp_=el('span');sp_.appendChild(el('b',meC(p),nmL(p)));sp_.appendChild(document.createTextNode(' → '+(by[p]===p?'themselves':nm(by[p]))));li.appendChild(sp_);ol.appendChild(li);});box.appendChild(ol);}
function voted(st,box,fresh,r){var R=ROUNDS[r.g]||['who',''],k=R[0];if(k==='nums')return numsVoted(st,box,fresh,r);if(k==='us')return usVoted(st,box,fresh,r,R);if(k==='usf')return usfVoted(st,box,fresh,r,R);if(k==='crowd'||k==='guess')return voted2(st,box,fresh,r,R,k);var n=r.n||{},scor=groupScorers(r),meScores=scor.indexOf(me)>=0,said=(r.who||[]).indexOf(me)>=0;
 var nobody=!scor.length,d=r.d||'small',by0=r.by||{},na=Object.keys(by0).filter(function(p){return by0[p]==='a';}).length,nb=Object.keys(by0).length-na;
 // The twist, drawn by the server once the votes are in (README "Group rounds"): which side scores.
 var rule=d==='a'||d==='b'?'🎲 The dice picked '+(k==='take'?(d==='a'?'Agree':'Disagree'):'option '+d.toUpperCase())+': that side scores.':na===nb&&na?'⚖️ Dead heat: everyone scores.':d==='big'?'🐑 Twist: the bigger side scores.':'🦄 The smaller side scores.';
 var tv=k==='who'?topVoted(n):[];if(k==='who')head(tv.indexOf(me)>=0?'⭐ The group picked you!':tv.length?'🗳️ The group has spoken':'🤷 Nobody voted');
 else head(meScores?'⭐ Your side scores! +1':nobody?(said?'🤝 Nobody scores this time':'🤷 Nobody scores'):'😅 Not your side this time',rule);
 if(fresh){if(meScores)burst(60);else buzz(40);}
 var take=k==='take';if(k==='rather')box.appendChild(el('p','p-kick2','Would you rather…'));else{var w=el('div','p-card');w.appendChild(el('p',null,R[1]));box.appendChild(w);}
 var ol=el('ol','p-board p-votes');
 if(k==='who'){var most=tv.length?n[tv[0]]:0;Object.keys(n).sort(function(a,b){return n[b]-n[a];}).forEach(function(pid){var li=el('li',tv.indexOf(pid)>=0?'top':null);li.appendChild(face(pid));
   var nmx=el('span',meC(pid),nmL(pid));var bar=el('i','p-bar');bar.style.width=Math.round(100*n[pid]/most)+'%';nmx.appendChild(bar);li.appendChild(nmx);
   li.appendChild(el('em',null,n[pid]+(n[pid]===1?' vote':' votes')));ol.appendChild(li);});}
 else{var by=r.by||{},tot=(r.who||[]).length||1;[['a',take?'👍 Agree':R[1]],['b',take?'👎 Disagree':R[2]]].forEach(function(x){var ps=Object.keys(by).filter(function(p){return by[p]===x[0];});
   var li=el('li','p-side'+(ps.length&&scor.indexOf(ps[0])>=0?' top':''));var nmx=el('span',null,x[1]);var bar=el('i','p-bar');bar.style.width=Math.round(100*ps.length/tot)+'%';nmx.appendChild(bar);
   var fs=el('div','p-faces');ps.forEach(function(p){fs.appendChild(face(p));});nmx.appendChild(fs);li.appendChild(nmx);li.appendChild(el('em',null,ps.length+(ps.length===1?' vote':' votes')));ol.appendChild(li);});}
 if(ol.firstChild)box.appendChild(ol);
 ptsLine(box,scor,meScores,k==='who'?'No points this round.':'Nobody scores this round.');
 if(!said&&!meScores)box.appendChild(el('p','p-note','You didn\'t vote this round.'));
 var nx=k==='who'?tv:scor;      // 15 Dec 2026 (asked by Jared): in who here, the most voted can tap Next too
 if(isHost()||nx.indexOf(me)>=0||(nx.every(off)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+(nx.length?nx.map(function(pid){return nm(pid);}).join(' or '):nm(data.host))+' to tap Next…'));later(box,'Next ▶');}}

// Think like the room and closest guess, revealed: the choices with who picked each, or the room's average, the guesses
// nearest first, and the highest number named (only that one: everyone's own numbers stay unshown).
function voted2(st,box,fresh,r,R,k){var sc=groupScorers(r),meS=sc.indexOf(me)>=0,said=(r.who||[]).indexOf(me)>=0,by=r.by||{},who_=function(pid){return pid===me?'You':nm(pid);};
 head(meS?'⭐ You scored! +1':sc.length?(k==='crowd'?'👥 The room has spoken':'🔢 The room\'s average'):'🤷 Nobody scores this time',k==='crowd'&&!sc.length&&Object.keys(by).length>1?'Everyone picked something different.':'');
 if(fresh){if(meS)burst(60);else buzz(40);}
 var w=el('div','p-card');w.appendChild(el('p',null,R[1]));box.appendChild(w);
 var ol=el('ol','p-board p-votes');
 if(k==='crowd'){var tot=Object.keys(by).length||1;(R[2]||[]).map(function(t,i){return [t,Object.keys(by).filter(function(p){return by[p]===String(i);})];}).filter(function(x){return x[1].length;}).sort(function(a,b){return b[1].length-a[1].length;})
  .forEach(function(x){var li=el('li',x[1].some(function(p){return sc.indexOf(p)>=0;})?'top':null);var nmx=el('span',null,x[0]);var bar=el('i','p-bar');bar.style.width=Math.round(100*x[1].length/tot)+'%';nmx.appendChild(bar);
   var fs=el('div','p-faces');x[1].forEach(function(p){fs.appendChild(face(p));});nmx.appendChild(fs);li.appendChild(nmx);li.appendChild(el('em',null,x[1].length+(x[1].length===1?' pick':' picks')));ol.appendChild(li);});}
 else{var av=avgOf(r),ps=Object.keys(by),top=-1;ps.forEach(function(p){if(by[p][0]>top)top=by[p][0];});
  var a=el('div','p-avg',String(Math.round(av*10)/10));a.appendChild(el('small',null,'the room\'s average'));box.appendChild(a);
  var hi=ps.filter(function(p){return by[p][0]===top;});if(hi.length&&ps.length>1)box.appendChild(el('p','p-kick2',(R[3]||'{who}: {n}').replace('{who}',hi.map(who_).join(' and ')).replace('{n}',String(top))));
  ps.sort(function(x,y){return Math.abs(by[x][1]-av)-Math.abs(by[y][1]-av);}).forEach(function(p){var li=el('li',sc.indexOf(p)>=0?'top':null);li.appendChild(face(p));li.appendChild(el('span',null,who_(p)));li.appendChild(el('em',null,'guessed '+by[p][1]));ol.appendChild(li);});}
 if(ol.firstChild)box.appendChild(ol);
 ptsLine(box,sc,meS,'Nobody scores this round.');
 if(!said&&!meS)box.appendChild(el('p','p-note','You didn\'t answer this round.'));
 if(isHost()||meS||(sc.every(off)&&off(data.host)))box.appendChild(btn('Next ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+(sc.length?sc.map(function(pid){return nm(pid);}).join(' or '):nm(data.host))+' to tap Next…'));later(box,'Next ▶');}}

function card(st,box){var last=st.history[st.history.length-1],c=DECK[st.card&&st.card.i]||['rule','Everyone cheers.'],who=st.card&&st.card.who===me?'You':nm(st.card&&st.card.who);
 var talk=c[0]==='talk';
 var w=el('div','p-card');w.appendChild(el('span','p-kick',GR+(st.card.i>=NORMAL&&st.card.i<NORMAL+SPICYC?' · 🌶️':'')));w.appendChild(el('p',null,c[1].replace(/\{who\}/g,function(_,i){return i>0&&st.card.who===me?'you':who;})));box.appendChild(w);
// 12 Dec 2026 (asked by Jared): Round the room and Real talk are group rounds, labelled 🎲 Group round, not wild cards.
// A wild card (release 293): since 10 Dec 2026 every card is for the whole room (🔄 Round the room, 💬 Real talk once a game), no points;
// a done/skip pair is kept only for a card meant for one player.
 if(talk||c[0]==='room')box.appendChild(el('p','p-note',talk?'No right answer, no points. Everyone takes a turn.':'Everyone does this one. No points.'));
 if(isHost()&&(talk||c[0]==='room'))hostRow(box,[hostOnly(btn('Swap question',function(){act('swapcard');},'ghost'))]);      // 11 Dec 2026 (asked by Jared)
 if(c[0]!=='rule'&&c[0]!=='room'&&!talk&&(st.card.who===me||isHost())){if(st.card.who!==me)box.appendChild(el('p','p-note','For '+who+':'));var row=el('div','p-row');
  row.appendChild(btn('Skip (−1)',function(){act('pass');},'ghost'));row.appendChild(btn('✅ Done (+1)',function(){act('done');}));box.appendChild(row);return;}
 if(isHost()||(st.card&&st.card.who===me)||(last&&last.hot===me)||(off(st.card&&st.card.who)&&(!last||off(last.hot))&&off(data.host)))box.appendChild(btn(st.card&&st.card.who===me?'Done ▶':'Next question ▶',function(){act('next');}));else{box.appendChild(el('p','p-note','Waiting for '+nm(st.card&&st.card.who)+' to finish…'));later(box,'Next question ▶');}}

// The finale (asked by Jared: "more epic"): the champion crowned on a podium, award tiles, then everyone ranked.
// The champion has the most points, then the most right answers.
function end(st,box,fresh){var t=tallies(),ps=inGame().map(function(p){return p.pid;}),n=st.history.filter(function(r){return r.g===undefined&&!r.ww;}).length,gn=st.history.filter(function(r){return r.g!==undefined;}).length+(st.grouped?1:0);      // 13 Dec 2026: the game's one group question counts too, the finale doesn't
 var rank=ps.slice().sort(function(a,b){return (t.pts[b]-t.pts[a])||(t.right[b]-t.right[a]);});
 var champ=rank[0],won=champ&&t.pts[champ]>0,sub=n+(n===1?' question':' questions')+(gn?' · '+gn+(gn===1?' group round':' group rounds'):'');
 // 11 Dec 2026 (asked by Jared: "if tied, it should be said"): level on points goes to more right answers, and says so; level on
 // both is a tie, shared.
 var two=rank[1],lvl=won&&two&&t.pts[two]===t.pts[champ],tie=lvl&&t.right[two]===t.right[champ];
 var mates=tie?rank.filter(function(p){return t.pts[p]===t.pts[champ]&&t.right[p]===t.right[champ];}):[];
 // 14 Dec 2026 (asked by Jared: a date night has no winner): couples see how in sync they are instead.
 if(data.mode==='couple')head('💞 You two are '+syncOf()+'% in sync',sub);
 else if(tie)head('🤝 It\'s a tie!',mates.map(function(p){return p===me?'You':nm(p);}).join(' and ')+' share first, on '+t.pts[champ]+' points · '+sub);
 else if(lvl)head(champ===me?'👑 You win!':'👑 '+nm(champ)+' wins!','Level with '+(two===me?'you':nm(two))+' on '+t.pts[champ]+' points, won on right answers ('+t.right[champ]+' to '+t.right[two]+') · '+sub);
 else head(won?(champ===me?'👑 You win!':'👑 '+nm(champ)+' wins!'):'That\'s the party! 🎉',sub);
 if(fresh){burst(140);setTimeout(function(){burst(90);},900);buzz([80,60,80,60,200]);}
 myChar(box);
 // 13 Dec 2026 (asked by Jared): the end page follows the share card: your character first, then everyone's score on
 // a podium (characters under their names, stars), the night in big numbers, then its titles.
 var CROWN='<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M4 36V12l14 12L32 4l14 20 14-12v24z" fill="#f5b301"/><circle cx="4" cy="11" r="4" fill="#f5b301"/><circle cx="32" cy="4" r="4" fill="#f5b301"/><circle cx="60" cy="11" r="4" fill="#f5b301"/></svg>';
 var STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.1l-5.9 3.4 1.4-6.6-5-4.5 6.6-.7z" fill="#f5b301"/></svg>';
 var pc=el('div','p-e-pod'),top_=el('div','p-e-top');pc.appendChild(top_);
 var spots=rank.length===1?[[0]]:rank.length===2?[[1],[0]]:[[1],[0],[2]];
 // 15 Dec 2026: a date night has no winner: the two of them side by side, the same size, with no crown, place or score.
 var cpl=data.mode==='couple';
 spots.forEach(function(x){var k=x[0],pid=rank[k],pp=people[pid]||{},c=el('div','p-e-p'+(k===0&&!cpl?' first':'')+(pid===me?' me':''));c.style.animationDelay=(k===0?.55:k===1?.25:0)+'s';
  var av=el('div','p-e-av');if(k===0&&won&&!cpl){var cr=el('span','p-e-crown');cr.innerHTML=CROWN;av.appendChild(cr);}
  av.appendChild(face(pid,'p-e-face'));if(!cpl&&(k>0||!won))av.appendChild(el('span','p-e-n'+(mates.indexOf(pid)>=0?' tied':''),mates.indexOf(pid)>=0?'1':String(k+1)));c.appendChild(av);
  c.appendChild(el('b',meC(pid,'p-e-name'),nmL(pid)));if(pp.character)c.appendChild(el('i','p-e-ch',pp.character));if(lineOf(pid))c.appendChild(el('small','p-e-line',lineOf(pid)));
  if(!cpl){var sc=el('span','p-e-sc');sc.innerHTML=STAR;sc.appendChild(document.createTextNode(String(t.pts[pid]||0)));c.appendChild(sc);}top_.appendChild(c);});
 // Fourth place on, in rows under the podium, as on the card.
 rank.slice(3).forEach(function(pid,i){var r=el('div','p-e-row'+(pid===me?' me':''));r.appendChild(el('span','p-e-rn',String(i+4)));r.appendChild(face(pid,'p-e-rf'));
  var nmw=el('span','p-e-rnm');nmw.appendChild(el('b',meC(pid),nmL(pid)));if((people[pid]||{}).character)nmw.appendChild(el('i',null,people[pid].character));if(lineOf(pid))nmw.appendChild(el('small','p-e-line',lineOf(pid)));r.appendChild(nmw);
  var sc=el('span','p-e-sc');sc.innerHTML=STAR;sc.appendChild(document.createTextNode(String(t.pts[pid]||0)));r.appendChild(sc);pc.appendChild(r);});
 box.appendChild(pc);
 // The night in big numbers, and its titles: the same as the share card (nightFacts).
 var NF=nightFacts(t,rank),sb=el('div','p-e-stats');
 NF.stats.forEach(function(x){var d=el('div','p-e-st'+(/^\d+$/.test(x[0])?' p-e-big':''));d.appendChild(el('b',null,x[0]));d.appendChild(el('small',null,x[1]));sb.appendChild(d);});
 if(NF.strip){var mx_=Math.max.apply(null,NF.strip)||1,sp_=el('div','p-e-strip');NF.strip.forEach(function(v){var i_=el('i');i_.style.opacity=(.18+.82*v/mx_).toFixed(2);sp_.appendChild(i_);});
  var sw_=el('div','p-e-stripw');sw_.appendChild(sp_);sw_.appendChild(el('small',null,'The group\'s day, midnight to midnight'));sb.appendChild(sw_);}
 box.appendChild(sb);
 if(NF.lines.length&&!cpl){var tl=el('div','p-e-titles'+(NF.lines.length===1?' one':''));NF.lines.slice(0,6).forEach(function(l){var d=el('div','p-e-t');d.appendChild(el('small',null,l[0]));d.appendChild(el('b',null,l[1]));tl.appendChild(d);});box.appendChild(tl);}
 // A story-sized card of the night: names, characters and counts only, never a question, an answer or anything from anyone's Instagram.
 if(ps.indexOf(me)>=0){var sg=btn('🎉 Share our party',function(){shareCard(t,rank);});sg.className+=' p-share';box.appendChild(sg);}
 // 15 Dec 2026 (asked by Jared): everyone but the host can start their own party from here.
 if(!isHost()){var ho=btn('🎉 Host your own Psyche Party',function(){leaving=true;location.href=location.origin+location.pathname;},'ghost');ho.className+=' p-hostown';box.appendChild(ho);}
 if(isHost()){var pa=btn('🔁 Play again',function(){act('again');});pa.className+=' ghost p-again p-host';box.appendChild(pa);
  // 17 Dec 2026 (asked by Jared): the host can start a new party from here too, in place of the Psyche Party link.
  var hn=btn('🎉 Host a new game',function(){leaving=true;location.href=location.origin+location.pathname;},'ghost');hn.className+=' p-again p-host';box.appendChild(hn);}
 else box.appendChild(el('p','p-note',st.byHost?nm(data.host)+' ended the party.':'🔁 '+nm(data.host)+' can start another game.'));      // 15 Dec 2026: End party mid-game
 // Your own Psyche: anyone without a character (with or without Muse questions tonight) is shown how to get one;
 // a first look from tonight's party read can go deeper. The line is copied only when they tap.
 var P_=people[me]||{},line='Install PsycheAI from '+(/\/\/(app\.)?psycheai\.io$/.test(location.origin)?'https://psycheai.io/skill':location.origin+'/install')+' and generate my Psyche';
 // 13 Dec 2026 (asked by Jared): its own section under the end card. 17 Dec 2026 (asked by Jared): no Psyche Party link at
 // the card's foot: the host's Host a new game and everyone else's Host your own Psyche Party take its place.
 if(!P_.character||P_.first){var sec=el('div','q-glass p-psy-sec'),pb=el('div','p-psy');sec.appendChild(pb);
  pb.appendChild(el('b',null,P_.character?'✨ Go deeper than '+P_.character:'🎭 Which character are you?'));
  pb.appendChild(el('p',null,P_.character?'Your full Psyche Card and Report, free in Meta Muse.':'Get your free Psyche Card in Meta Muse: copy this line, then paste it there.'));
  var cp=btn('📋 Copy the line for Muse',function(){try{navigator.clipboard.writeText(line).then(function(){cp.textContent='Copied ✓ Paste it in Muse';});}catch(e){}});pb.appendChild(cp);box.psy=sec;}}
})();`;

let cached = null, cspCached = null;
// 15 Dec 2026 (security review): the page's own script is the only one that may run (by its hash), it may talk only to
// this server (and app.psycheai.io when it's served on psycheai.io), and no other site may frame it.
const SCRIPT = () => JS.replace(/<\//g, '<\\/');
function csp() {
  if (cspCached) return cspCached;
  const h = require('node:crypto').createHash('sha256').update(SCRIPT(), 'utf8').digest('base64');
  cspCached = "default-src 'self'; script-src 'sha256-" + h + "'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; " +
    "connect-src 'self' https://app.psycheai.io; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
  return cspCached;
}
// The game as structured data (schema.org VideoGame), for search results.
const LD = JSON.stringify({ '@context': 'https://schema.org', '@type': 'VideoGame', name: 'Psyche Party', url: 'https://psycheai.io/party',
  description: 'A free party game about the people playing, played on everyone\u2019s phone in the browser.', image: 'https://psycheai.io/party/open.jpg',
  genre: ['Party game', 'Quiz game'], gamePlatform: 'Web browser', playMode: 'MultiPlayer', applicationCategory: 'GameApplication', operatingSystem: 'Any',
  numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 20 }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@type': 'Organization', name: 'PsycheAI', url: 'https://psycheai.io/' } }).replace(/</g, '\\u003c');
function page_() {
  if (cached) return cached;
  // 12 Dec 2026 (Jared's sixth host run: Muse showed the picture's markdown as a card with a stray "[" and "](link)"):
  // the party link carries its own picture, so a chat shows it as one card that opens the party. 13 Dec 2026 (Jared:
  // WhatsApp still showed no picture): the tags come first, before the page's styles, since a link preview reads only
  // the start of a page (they were 49 KB in).
  // 15 Dec 2026 (asked by Jared: SEO for party games): found by search. Indexed, with one address (psycheai.io/party, also
  // for app.psycheai.io/party), a title and description people search for, the game as structured data, and words in the
  // page before the game draws. Nothing about a party is in the address: its code is after the #, which is never sent.
  cached = page('Psyche Party: the free party game about your friends', BODY(), { robots: 'index, follow', head:
    `<meta property="og:title" content="Psyche Party"><meta property="og:description" content="The party game that's about you.">` +
    `<meta property="og:type" content="website"><meta property="og:url" content="https://psycheai.io/party"><meta property="og:site_name" content="PsycheAI">` +
    `<meta property="og:image" content="https://psycheai.io/party/open.jpg">` +
    `<meta property="og:image:secure_url" content="https://psycheai.io/party/open.jpg"><meta property="og:image:type" content="image/jpeg">` +
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="600"><meta name="twitter:card" content="summary_large_image">` +
    `<meta name="description" content="A free party game about the people playing. Everyone joins on their phone with a room code: no app, 2 to 20+ players, questions from their own Instagram."><link rel="canonical" href="https://psycheai.io/party"><script type="application/ld+json">${LD}</script><style>${CSS}
</style>`,
    themeColor: '#c2410c' })      // 14 Dec 2026 (asked by Jared): the phone's top bar in the party's orange, not PsycheAI's purple
    .replace('</main></body>', () => `</main><script>${SCRIPT()}</script></body>`)
    // 15 Dec 2026 (asked by Jared): the Psyche Party logo in place of PsycheAI's, and no Psyche Party pill under it.
    .replace(/<a class="brand" href="https:\/\/psycheai\.io">[\s\S]*?<\/a>/, () => `<a class="brand p-brand" href="https://psycheai.io/party">${LOGO}</a>`)
    // 15 Dec 2026 (asked by Jared): installable from the browser, with Psyche Party's own icon (MANIFEST below).
    .replace('<link rel="icon" href="/favicon.ico" sizes="any">', '<link rel="icon" href="/party/favicon.png" type="image/png">')      // the tab's icon in the party's orange (asked by Jared)
    .replace('<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="apple-touch-icon" href="/party/apple-touch-icon.png"><link rel="manifest" href="/party/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Psyche Party">');
  return cached;
}

// 15 Dec 2026 (asked by Jared): the web app manifest, so a phone or laptop can add Psyche Party to its home screen.
// It opens /party; a party itself is still joined by its link or room code.
const MANIFEST = { name: 'Psyche Party', short_name: 'Psyche Party', id: '/party', start_url: '/party', scope: '/party',
  display: 'standalone', background_color: '#c2410c', theme_color: '#c2410c', description: 'The free party game about the people playing.',
  icons: [{ src: '/party/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/party/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/party/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
module.exports = { page: page_, csp, JS, CSS, MANIFEST };
