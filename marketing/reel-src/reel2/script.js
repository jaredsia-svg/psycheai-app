const LOGO = `__LOGO__`;
const S = document.getElementById('stage');
const H = (h, par) => { const d = document.createElement('div'); d.innerHTML = h.trim(); const e = d.firstChild; (par || S).appendChild(e); return e; };
const cl = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => cl((t - a) / (b - a));
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const back = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function show(el, t, a, b, o = {}) {
  const d = o.d || .32, i = seg(t, a, a + d), u = 1 - seg(t, b - d, b);
  const v = Math.min(i, u), y = (o.y ?? 26) * (1 - easeOut(i)), s = o.s ? (o.s + (1 - o.s) * back(i)) : 1, r = o.r || 0;
  el.style.opacity = v; el.style.transform = `translateY(${y}px) scale(${s}) rotate(${r}deg)`; el.style.visibility = v <= 0 ? 'hidden' : 'visible';
}
function pop(el, t, at, d = .35) { const x = seg(t, at, at + d); el.style.opacity = x; el.style.transform = `scale(${x ? back(x) : 0})`; }
const vis = (el, on) => { el.style.display = on ? '' : 'none'; };
const DUR = 38;
// Each friend's Psyche character, from the sample cards on psycheai.io.
const P = { Emily: ['av-emily.png', '#fc4a8a'], Jake: ['av-ethan.png', '#4facfe'], Leo: ['av-leo.png', '#2fd08a'], Maya: ['av-maya.png', '#b07cf0'] };
const NAMES = Object.keys(P);
const ini = (n, s = 62) => `<div class="ini" style="width:${s}px;height:${s}px;background:#fff url(${P[n][0]}) center/cover;box-shadow:0 0 0 ${Math.max(2, Math.round(s / 20))}px ${P[n][1]},0 6px 14px rgba(60,10,0,.2)"></div>`;
const STATS = `<div class="stats"><div><small>PLAYERS</small>👥 2–20+</div><div><small>TIME</small>⏱ ~30 min</div><div class="w"><small>BEST WITH</small>📸 Instagram & Muse ✨</div></div>`;

const orbs = [[-60, 120, 220], [380, 40, 160], [400, 640, 260], [-80, 760, 180]].map(([x, y, r]) => H(`<div class="orb" style="left:${x}px;top:${y}px;width:${r}px;height:${r}px"></div>`));
const brand = H(`<div class="brand">${LOGO}<span>Psyche Party</span></div>`);

// 0: title
const title = H(`<div class="title"><small>HOW TO PLAY</small><h1>Psyche<br>Party 🎉</h1></div>`);
const tAvs = H(`<div class="people" style="top:520px">${NAMES.map(n => `<div class="person">${ini(n, 82)}<span>${n}</span></div>`).join('')}</div>`);
const stS = H(`<div class="stbox">${STATS}</div>`);

const badge = (n, txt) => H(`<div class="badge"><b>${n}</b><span>${txt}</span></div>`);
const b1 = badge(1, 'Open a party'), b2 = badge(2, 'Invite friends'), b3 = badge(3, 'Load your questions'), b3b = badge(3, 'Paste into Muse'), b4 = badge(4, 'Play!');
const flowB = H(`<div class="flowb"><i>✦</i><span>Muse</span><em>➜</em><span>${LOGO} Party</span></div>`);
const lockB = H(`<div class="lockb">🔒 Private to your party only</div>`);
const tip1 = H(`<div class="tip"><span>💡 TIP</span><p>Joined late? Load questions any time</p></div>`);
const tip2 = H(`<div class="tip"><span>👑 HOST TIP</span><p>Add questions about friends by handle</p></div>`);

const phone = H(`<div class="phone"><div class="notch"></div><div class="who"></div></div>`);
const who = phone.querySelector('.who');
const scr = (h) => H(`<div class="scr">${h}</div>`, phone);
const hdr = `<div class="ph-h">${LOGO}<span>Psyche Party</span></div>`;
const LOADC = (id, sub) => `<div class="load2"><h4>🔥 Load your questions</h4><div class="btnrow"><div class="btn b2" id="${id}">📸 Instagram through Muse</div><div class="btn w b1" id="${id}m">✍️ Manual</div></div></div>`;

// S1 landing
const urlbar = H(`<div class="urlbar"><span class="lk">🔒</span><span class="ut"></span><span class="car"></span></div>`, phone);
const ut = urlbar.querySelector('.ut'), ucar = urlbar.querySelector('.car');
const blank = scr(`<div class="blank"><b>🔍</b><span>Search or type a web address</span></div>`);
const s1 = scr(`${hdr}<div class="lab">Host name:</div><div class="in" style="margin-top:6px"><span class="tx"></span><span class="car"></span></div><div class="btn" id="startA">Open a party 🎉</div>`);
s1.style.top = '132px';
const s1tx = s1.querySelector('.tx'), s1car = s1.querySelector('.car'), startA = s1.querySelector('#startA');
// S2 lobby (host)
const s2 = scr(`<div class="ph-h"><span>Emily's party</span></div>
 <div class="inv"><div class="btn w lk">🔗 Copy link</div><div class="code">or room code<b>K7P2X</b></div></div>
 <div class="circles">${NAMES.map(n => `<div data-n="${n}">${ini(n)}<span>${n}</span>${n === 'Emily' ? '<span class="crown">👑</span>' : ''}<small></small></div>`).join('')}</div>
 <div class="ldg"><b>✦</b><div><span>Muse is loading Maya's questions…</span><div class="lbar"><i></i></div></div></div>
 <div class="btn go2" style="margin-top:22px">Start the party 🎉</div>`);
const ldg = s2.querySelector('.ldg'), lbar = s2.querySelector('.lbar i'), ldgT = s2.querySelector('.ldg span');
const s2lk = s2.querySelector('.lk'), s2inv = s2.querySelector('.inv'), s2c = [...s2.querySelectorAll('.circles>div')], s2go = s2.querySelector('.go2');
// S3 Maya's phone
const s3 = scr(`<div class="ph-h"><span>Emily's party</span></div>
 <div class="circles" style="margin-top:14px">${NAMES.map(n => `<div>${ini(n, 50)}<span>${n}</span></div>`).join('')}</div>${LOADC('fromIG', 'From your Instagram, or type your own.')}`);
const fromIG = s3.querySelector('#fromIG');
const sheet = H(`<div class="sheet"><h4>Copy into Muse</h4><div class="line">Load my questions for Emily's Psyche Party: psycheai.io/party#K7P2X…</div><div class="btn" id="cp">📋 Copy</div></div>`, phone);
const cp = sheet.querySelector('#cp');
// S4 Muse chat
const mchat = H(`<div class="mchat"><div class="mtop"><i>✦</i><span>Muse</span></div>
 <div class="msg me" id="m1" style="top:70px"><p>Load my questions for Emily's Psyche Party: psycheai.io/party#K7P2X…</p></div>
 <div class="msg mu" id="m2" style="top:170px"><div class="mav">✦</div><p><span class="dotsx"><b></b><b></b><b></b></span></p></div>
 <div class="msg mu" id="m3" style="top:170px"><div class="mav">✦</div><p>On it! Writing your questions for Emily's party 🎉</p></div>
 <div class="allow"><h5>Allow psycheai.io?</h5><div class="a">Always allow this site</div><div class="b">Allow once</div></div>
 <div class="mbar"><div class="f"><span class="ph">Ask Muse anything…</span></div><div class="s">↑</div></div></div>`, phone);
const m1 = mchat.querySelector('#m1'), m2 = mchat.querySelector('#m2'), m3 = mchat.querySelector('#m3'), allow = mchat.querySelector('.allow'), alwaysB = allow.querySelector('.a'), mf = mchat.querySelector('.f');
// S5 question
const s5 = scr(`<div class="ph-h"><span>Turn 1 of 16</span></div>
 <div class="qq"><span class="k">JAKE'S TURN 🔥</span><h3>What would Jake most want to do after retiring?</h3>
 <div class="o"><i>A</i>Open a surf shack in Bali</div><div class="o"><i>B</i>Road-trip around Iceland</div><div class="o"><i>C</i>Run a vineyard in Tuscany</div><div class="o"><i>D</i>Sail around the world</div></div>`);
const s5opts = [...s5.querySelectorAll('.o')];
// S6 Leo mid-game
const s6 = scr(`<div class="ph-h"><span>Turn 4 of 16</span></div>
 <div class="qq" style="opacity:.55"><span class="k">MAYA'S TURN 🔥</span><h3>What's Maya secretly obsessed with?</h3></div>${LOADC('fromIG2', 'You haven\'t added any yet.')}`);
const fromIG2 = s6.querySelector('#fromIG2'), man2 = s6.querySelector('#fromIG2m');
// S7 host Muse
const mchat2 = H(`<div class="mchat"><div class="mtop"><i>✦</i><span>Muse</span></div>
 <div class="msg mu" style="top:70px"><div class="mav">✦</div><p>Your questions are in! 🎉<br>🎁 To gift questions to friends who are coming, <b id="addF">type their Instagram handles here</b></p></div>
 <div class="msg me" id="n1" style="top:210px"><p>@jake.wanders</p></div>
 <div class="msg mu" id="n2" style="top:280px"><div class="mav">✦</div><p>🎁 Your gift for @jake.wanders is in ✓</p></div>
 <div class="mbar"><div class="f"><span class="tx2"></span><span class="ph ph2">Type their handles…</span></div><div class="s">↑</div></div></div>`, phone);
const addF = mchat2.querySelector('#addF'), n1 = mchat2.querySelector('#n1'), n2 = mchat2.querySelector('#n2'), tx2 = mchat2.querySelector('.tx2'), ph2 = mchat2.querySelector('.ph2'), msend2 = mchat2.querySelector('.s');

const toast = H(`<div class="toast"><span></span></div>`);
const flashP = H(`<div class="flashp"></div>`), letsgo = H(`<div class="letsgo">LET'S PLAY! 🎉</div>`);
const cannons = Array.from({ length: 40 }, (_, i) => H(`<div class="fx" style="font-size:24px">${['🎉', '🎊', '✨', '⭐', '💥'][i % 5]}</div>`));
const bigIn = H(`<div class="bigin"><span>✨ Maya's questions are in!</span></div>`);
const flyQ = Array.from({ length: 6 }, (_, i) => H(`<div class="flyq">${['📝', '❓', '📸', '💬', '📝', '❓'][i]}</div>`));
const tapR = H(`<div class="tap"></div>`), finger = H(`<div class="finger">👆</div>`);
const sparks = Array.from({ length: 14 }, (_, i) => H(`<div class="spark">${['✨', '⭐', '💫'][i % 3]}</div>`));
const conf = Array.from({ length: 36 }, (_, i) => H(`<div class="fx" style="font-size:22px">${['🎉', '✨', '🎊', '⭐'][i % 4]}</div>`));

const end = H(`<div class="end"><div class="endavs">${NAMES.map(n => `<img src="${P[n][0]}" style="border-color:${P[n][1]}">`).join('')}</div>
 <div class="endmark">${LOGO}</div><h1>Psyche Party</h1><div class="free">FREE</div>
 <small>The party game that's about you</small>
 <div class="endpanel"><div class="url">psycheai.io/party</div>${STATS}</div></div>`);

// When each scene starts
const T1 = 3.0, T2 = 7.6, T3 = 11.6, T4 = 14.8, T4B = 18.6, T5 = 22.6, T6 = 26.0, T7 = 30.6, TE = 34.6;
const TAPS = [[6.55, () => startA], [8.4, () => s2lk], [12.4, () => fromIG], [13.7, () => cp], [17.15, () => alwaysB], [23.1, () => s2go], [27.2, () => fromIG2], [31.6, () => mchat2.querySelector('.mbar .f')], [33.0, () => msend2]];
function tapFx(t) {
  let cur = null;
  for (const [at, f] of TAPS) if (t > at - .7 && t < at + .55) cur = [at, f()];
  if (!cur || cur[1].offsetParent === null) { finger.style.opacity = 0; tapR.style.opacity = 0; return; }
  const [at, el] = cur, r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const g = easeOut(seg(t, at - .7, at - .1)), press = seg(t, at - .1, at) - seg(t, at, at + .15);
  finger.style.opacity = Math.min(seg(t, at - .7, at - .5), 1 - seg(t, at + .3, at + .55));
  finger.style.left = (x - 14 + (1 - g) * 90) + 'px'; finger.style.top = (y - 4 + (1 - g) * 140) + 'px';
  finger.style.transform = `scale(${1 - .15 * press})`;
  const rp = seg(t, at, at + .5); tapR.style.opacity = t >= at ? 1 - rp : 0;
  tapR.style.left = x + 'px'; tapR.style.top = y + 'px'; tapR.style.transform = `scale(${.4 + rp * 1.4})`;
  el.style.transform = `scale(${1 - .05 * press})`;
}
function burst(els, t, at, cx, cy, sp = 200, d = 1.4) {
  const b = seg(t, at, at + d);
  els.forEach((c, i) => {
    if (b <= 0 || b >= 1) { c.style.opacity = 0; return; }
    const ang = (i / els.length) * Math.PI * 2 + at, s = sp * (.6 + ((i * 37) % 100) / 200);
    c.style.opacity = 1 - b; c.style.left = (cx + Math.cos(ang) * s * b - 11) + 'px';
    c.style.top = (cy + Math.sin(ang) * s * b + 220 * b * b - 11) + 'px'; c.style.transform = `rotate(${b * 540 + i * 20}deg)`;
  });
}
const typed = (s, t, a, b) => s.slice(0, Math.round(s.length * seg(t, a, b)));

function render(t) {
  orbs.forEach((o, i) => { o.style.transform = `translate(${Math.sin(t * .6 + i) * 18}px,${Math.cos(t * .5 + i * 2) * 22}px)`; });
  show(brand, t, T1 + .1, T6, { y: -10 });
  // 0: title
  show(title, t, 0, T1, { s: .6, y: 0 });
  show(tAvs, t, .3, T1);
  [...tAvs.children].forEach((p, i) => { pop(p, t, .45 + i * .14); p.style.transform += ` translateY(${Math.sin(t * 7 + i * 1.3) * 5}px)`; });
  show(stS, t, .8, T1, { y: 30 });

  show(phone, t, T1, TE, { y: 120, d: .45 });
  const sc = t < T2 ? 1 : t < T3 ? 2 : t < T4 ? 3 : t < T4B ? 4 : t < 23.85 ? 2 : t < T6 ? 5 : t < T7 ? 6 : 7;
  [s1, s2, s3, mchat, s5, s6, mchat2].forEach((e, i) => vis(e, sc === i + 1));
  const loaded = t >= 2.9; vis(urlbar, sc === 1); vis(blank, sc === 1 && !loaded); if (sc === 1) vis(s1, loaded);
  s1.style.opacity = sc === 1 ? 1 : '';
  ut.textContent = 'psycheai.io/party'; ucar.style.opacity = 0;
  urlbar.classList.remove('go');
  vis(sheet, sc === 3 && t > 12.55);
  sheet.style.transform = `translateY(${(1 - easeOut(seg(t, 12.55, 12.9))) * 260}px)`;
  let k = 1; for (const s of [T2, T3, T4, T4B, T6, T7]) { const x = Math.abs(t - s); if (x < .18) k = Math.min(k, x / .18); }
  phone.style.transform += ` scaleX(${.15 + .85 * k})`;
  const owner = sc === 6 ? 'Leo' : sc === 3 || sc === 4 ? 'Maya' : 'Emily';
  who.innerHTML = `${ini(owner, 22)} ${owner}'s phone`; who.querySelector('.ini').style.boxShadow = 'none';

  // 1: start
  show(b1, t, T1 + .15, T2, { s: .6, y: 0 });
  s1tx.textContent = typed('Emily', t, 4.7, 5.6); s1car.style.opacity = Math.sin(t * 12) > 0 ? 1 : 0;
  startA.classList.toggle('ok', t > 6.6); startA.textContent = t > 6.6 ? '🎉 Party open!' : 'Open a party 🎉';

  // 2: invite, and the lobby again while Maya's questions load
  show(b2, t, T2 + .1, T3, { s: .6, y: 0 });
  vis(s2inv, t < T4B);
  s2lk.classList.toggle('ok', t > 8.45); s2lk.textContent = t > 8.45 ? '✓ Link copied!' : '🔗 Copy link';
  const late = t > T4B;
  s2c.forEach((c, i) => {
    const n = c.dataset.n;
    if (i) pop(c, t, [0, 9.4, 9.9, 10.4][i], .4); else c.style.opacity = 1;
    const got = Math.min(6, Math.floor(seg(t, 19.3, 20.6) * 6.999));
    c.querySelector('small').textContent = !late ? '' : n === 'Maya' ? (got ? `✨ ${got} question${got > 1 ? 's' : ''}` : '⏳ getting ready') : n === 'Leo' ? '' : n === 'Jake' ? '✨ 7 questions' : '✨ 6 questions';
    if (n === 'Maya' && late) c.style.transform = `scale(${1 + .12 * (seg(t, 20.6, 20.8) - seg(t, 20.8, 21.2))})`;
  });
  s2go.style.opacity = late ? 1 : .45; vis(s2go, !(late && t < T5));
  s2go.classList.toggle('ok', t > 23.15); s2go.textContent = t > 23.15 ? "Let's go! 🎉" : 'Start the party 🎉';

  // 3: load
  show(b3, t, T3 + .1, T4, { s: .6, y: 0 });
  cp.classList.toggle('ok', t > 13.75); cp.textContent = t > 13.75 ? '✓ Copied!' : '📋 Copy';
  fromIG.classList.toggle('ok', t > 12.45);

  // 3b: Muse
  show(b3b, t, T4 + .1, T4B, { s: .6, y: 0 });
  const pasted = t > 15.2, sent = t > 15.65;
  mf.innerHTML = pasted && !sent ? "<span>Load my questions for Emily's Psyche Party…</span>" : '<span class="ph">Ask Muse anything…</span>';
  mf.style.borderColor = pasted && !sent ? '#a78bfa' : '';
  show(m1, t, 15.65, 99, { y: 20 });
  show(m2, t, 15.95, 16.2, { y: 10, d: .12 });
  m2.querySelectorAll('.dotsx b').forEach((d, i) => d.style.transform = `translateY(${Math.sin(t * 14 - i) * 3}px)`);
  show(m3, t, 16.2, 99, { y: 14 });
  show(allow, t, 16.35, 17.7, { y: 60, d: .2 });
  alwaysB.textContent = t > 17.2 ? '✓ Always allowed' : 'Always allow this site';

  // 3c: Muse loads the questions into the party, private to it
  show(flowB, t, T4B + .1, T5, { s: .6, y: 0 });
  vis(ldg, late && t < T5);
  const lp = seg(t, 19.2, 20.55); lbar.style.width = (lp * 100) + '%';
  ldgT.textContent = lp >= 1 ? "✓ Maya's 6 questions are in" : `Muse is loading Maya's questions… ${Math.floor(lp * 6.99)}/6`;
  ldg.classList.toggle('done', lp >= 1);
  const mayaC = s2c[3].querySelector('.ini');
  flyQ.forEach((q, i) => {
    const a = 19.2 + i * .22, x = easeOut(seg(t, a, a + .55));
    if (t < a || x >= 1 || sc !== 2) { q.style.opacity = 0; return; }
    const r = mayaC.getBoundingClientRect(), o = flowB.querySelector('i').getBoundingClientRect(), ex = r.left + r.width / 2 - 24, ey = r.top + r.height / 2 - 24, sx = o.left, sy = o.top;
    q.style.opacity = 1; q.style.left = (sx + (ex - sx) * x) + 'px'; q.style.top = (sy + (ey - sy) * x - Math.sin(x * Math.PI) * 80) + 'px';
    q.style.transform = `scale(${1.2 - .5 * x}) rotate(${(1 - x) * 30}deg)`;
  });
  show(bigIn, t, 20.6, T5, { s: .3, y: 0, d: .3 });
  show(lockB, t, 21.0, T5, { s: .6, y: 20 });

  // 4: play
  show(b4, t, T5 + .1, T6, { s: .6, y: 0 });
  s5opts.forEach((o, i) => pop(o, t, 24.3 + i * .12, .3));
  show(s5.querySelector('.qq'), t, 24.0, 99, { s: .7, y: 0 });

  // tips
  show(tip1, t, T6 + .1, T7, { s: .6, y: 0 });
  fromIG2.classList.toggle('ok', t > 27.25); fromIG2.textContent = t > 27.25 ? '✓ Muse is on it' : '📸 Instagram through Muse';
  { const g = seg(t, 28.35, 28.6) - seg(t, 30.0, 30.3); man2.style.boxShadow = g ? `0 0 0 ${4 + 3 * Math.sin(t * 10)}px rgba(255,255,255,${g})` : 'none'; man2.style.transform = `scale(${1 + .07 * g})`; }
  show(tip2, t, T7 + .1, TE, { s: .6, y: 0 });
  const h = typed('@jake.wanders', t, 31.95, 32.7); tx2.textContent = t < 33.0 ? h : ''; ph2.style.display = h && t < 33.0 ? 'none' : '';
  show(n1, t, 33.0, 99, { y: 20 });
  show(n2, t, 33.6, 99, { y: 14 });

  const T = toast.querySelector('span');
  const tt = t > 28.35 && t < 30.3 ? '✍️ Or tap Manual to type your own' : t > 33.7 && t < 34.55 ? '✨ Added for Jake' : '';
  if (tt) T.textContent = tt;
  toast.style.opacity = tt ? 1 : 0;

  // Start the party: a flash, the phone punches in, LET'S PLAY slams down, confetti cannons from both sides
  flashP.style.opacity = 0; letsgo.style.opacity = 0;
  cannons.forEach((c, i) => {
    const b = seg(t, 23.2, 24.9), side = i % 2 ? 1 : -1;
    if (true) { c.style.opacity = 0; return; }
    const ang = (-62 - (i * 23) % 22) * Math.PI / 180, sp = 950 + (i * 53) % 300;
    c.style.opacity = 1 - b * b;
    c.style.left = (side < 0 ? -20 + Math.cos(ang) * -sp * b * -1 : 540 - Math.cos(ang) * sp * b) + 'px';
    c.style.top = (980 + Math.sin(ang) * sp * b + 760 * b * b) + 'px';
    c.style.transform = `rotate(${b * 720 + i * 30}deg)`;
  });
  show(end, t, TE, DUR + 1, { s: .85, y: 0 });
  tapFx(t);
  burst(sparks, t, 20.6, 270, 560, 170, 1.2);
  const at = t > TE + .1 ? TE + .1 : t > 6.6 ? 6.6 : -9;
  burst(conf, t, at, 270, 420, 230, 1.6);
}
window.render = render;
render(0);
