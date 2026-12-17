// Psyche Pair server: the MCP connector at /mcp, and the few web pages email
// links need. Plain node:http, no framework.
//
//   POST /mcp                 the connector (bearer token required)
//   GET  /.well-known/oauth-protected-resource, /.well-known/oauth-authorization-server
//   POST /oauth/register      dynamic client registration (lib/oauth.js)
//   GET  /oauth/authorize     sign-in: email, then a 6-digit code
//   POST /oauth/login, /oauth/verify, /oauth/consent, /oauth/token
//   GET  /read/:id            the private read as a page to save as PDF (lib/reads.js)
//   GET  /card/:token.png     a card as an image, for the chat (lib/cardimage.js)
//   GET  /m/:token            the card page; POST /m/:token/:action for its buttons
//   GET  /, /add-to-muse, /privacy, /terms, /safety   301 to psycheai.io/skill and the /muse-* pages (lib/site.js)
//   GET  /intro/:id?t=&a=     answer an intro from an email link
//   GET  /chat/:id?t=         the private chat page for a mutual match
//   POST /chat/:id?t=         send a message from that page (form post)
//   POST /dev/signup          dev only (PSYCHE_DEV=1): make a user, get a token
//   GET  /health

const http = require('node:http');
const store = require('./lib/store');
const mcp = require('./lib/mcp');
const pairform = require('./lib/pairform');
const skill = require('./lib/skill');
// The two sample reports (/sample, /together/sample) may be framed only by psycheai.io, whose front page opens them in a pop-up.
const SAMPLE_FRAMED = "frame-ancestors 'self' https://psycheai.io https://www.psycheai.io";
const usage = require('./lib/usage');
const photos = require('./lib/photos');
const weekly = require('./lib/weekly');
const chat = require('./lib/chat');
const oauth = require('./lib/oauth');
const notify = require('./lib/notify');
const reads = require('./lib/reads');
const psyche = require('./lib/psyche');
const keys = require('./lib/keys');
const sync = require('./lib/sync');
const plus = require('./lib/plus');
const links = require('./lib/links');
const pages = require('./lib/pages');
const site = require('./lib/site');
const { renderCard, renderAvatar } = require('./lib/cardimage');

const PORT = Number(process.env.PORT || 8787);
const DEV = process.env.PSYCHE_DEV === '1';
const BODY_LIMIT = 256 * 1024;

// The address the edge saw, which a client can't set; the first X-Forwarded-For entry it can.
// Through psycheai.io's Worker (tools/cloudflare-worker.js), every request comes from Cloudflare, so the
// Worker passes the asker's address, trusted only with the shared secret (README "One name: psycheai.io").
// 15 Dec 2026 (security review): Cloudflare's own address headers are believed only when the request really came from
// Cloudflare (the last hop is one of its addresses); anyone reaching the server directly could otherwise send any
// address and get round every limit by address. Cloudflare's published ranges (cloudflare.com/ips).
const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18',
  '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14',
  '172.64.0.0/13', '131.0.72.0/22'].map(c => { const [a, n] = c.split('/'); return [a.split('.').reduce((x, o) => x * 256 + Number(o), 0), Number(n)]; });
const CF_V6 = ['2400:cb00:', '2606:4700:', '2803:f800:', '2405:b500:', '2405:8100:', '2a06:98c', '2a06:98d', '2a06:98e', '2a06:98f', '2c0f:f248:'];
function fromCloudflare(ip) {
  ip = String(ip || '').replace(/^::ffff:/i, '').toLowerCase();
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (m) { const v = m.slice(1).reduce((x, o) => x * 256 + Number(o), 0); return CF_V4.some(([a, n]) => Math.floor(v / 2 ** (32 - n)) === Math.floor(a / 2 ** (32 - n))); }
  return CF_V6.some(p => ip.startsWith(p));
}
function clientIp(req) {
  const edge = process.env.PSYCHE_EDGE_SECRET;
  const viaEdge = edge && edge.length >= 32 && req.headers['x-psyche-edge'] === edge;
  const hop = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;
  return (viaEdge && String(req.headers['x-psyche-client-ip'] || '').trim())
    || (fromCloudflare(hop) && String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || '').trim())
    || hop;
}

function readBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > BODY_LIMIT) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null')); }
      catch { reject(Object.assign(new Error('bad json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

// Every answer goes with its exact length, never chunked: on some hosts' networks a
// chunked answer reached Python cut short while curl got it whole (README "Updates
// that arrive whole"), and a stated length lets a short read be told from a whole one.
// Phones waiting on a party (11 Dec 2026, see /party/data's w=1): each is answered once its game changes, or after 12 s.
const partyWaiters = new Map();
function partyWake(id) {
  const ws = partyWaiters.get(id);
  if (ws) for (const w of [...ws]) w();
}
// Any change to a party, from a phone or from someone's Muse, wakes its waiting phones (lib/party.js setRoom).
require('./lib/party').onChange(id => setImmediate(() => partyWake(id)));
function partySend(res, out, h) {
  const body = Buffer.from(JSON.stringify(Object.assign({}, out, { h })), 'utf8');
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Content-Length': body.length });
  res.end(body);
}
function partyHold(req, res, id, pid, h0) {
  const party = require('./lib/party'), started = Date.now();
  let done = false, timer = null;
  const ws = partyWaiters.get(id) || new Set();
  partyWaiters.set(id, ws);
  const stop = () => { done = true; clearTimeout(timer); ws.delete(check); if (!ws.size) partyWaiters.delete(id); };
  function check() {
    if (done) return;
    const out = party.data(id, Date.now(), pid);
    if (out.error) { stop(); return send(res, 404, out, 'application/json', { 'X-Robots-Tag': 'noindex' }); }
    const h = require('node:crypto').createHash('sha256').update(JSON.stringify(out)).digest('base64url').slice(0, 16);
    if (h !== h0) { stop(); return partySend(res, out, h); }
    if (Date.now() - started > 12000) { stop(); return send(res, 200, { same: true, h }, 'application/json', { 'X-Robots-Tag': 'noindex' }); }
    clearTimeout(timer);
    timer = setTimeout(check, 2000);      // changes wake it at once; this catches only what time alone changes (who's away)
  }
  ws.add(check);
  req.on('close', () => { if (!done) stop(); });
  timer = setTimeout(check, 2000);
}

function send(res, status, body, type = 'application/json', headers = {}) {
  const data = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': data.length, ...headers });
  res.end(data);
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Mcp-Protocol-Version' };

/** A form body or a JSON body, as URLSearchParams either way. */
async function readParams(req, limit) {
  const raw = await readBody(req, limit);
  if (/json/.test(req.headers['content-type'] || '')) {
    try { return new URLSearchParams(Object.entries(JSON.parse(raw || '{}')).map(([k, v]) => [k, String(v)])); }
    catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
  }
  return new URLSearchParams(raw);
}

function sendResult(res, r) {
  if (r.cookie) res.setHeader('Set-Cookie', r.cookie);
  if (r.location) { res.writeHead(r.status, { Location: r.location, 'Cache-Control': 'no-store' }); return res.end(); }
  if (r.html) return send(res, r.status, r.html, 'text/html');
  return send(res, r.status, r.body, 'application/json', CORS);
}

const theme = require('./lib/theme');
const preview = require('./lib/preview');
let sampleHtml = null;
const sampleReport = () => (sampleHtml = sampleHtml || require('node:fs').readFileSync(require('node:path').join(__dirname, 'assets', 'sample-report.html')));
let togetherSampleHtml = null;
const togetherSample = () => (togetherSampleHtml = togetherSampleHtml || require('node:fs').readFileSync(require('node:path').join(__dirname, 'assets', 'together-sample.html')));
// PsycheAI's app icon, at the addresses hosts and browsers look for it.
const ICONS = Object.fromEntries([['/favicon.ico', 'favicon.ico', 'image/x-icon'], ['/icon.png', 'icon-512.png', 'image/png'],
  ['/icon-192.png', 'icon-192.png', 'image/png'], ['/apple-touch-icon.png', 'apple-touch-icon.png', 'image/png'],
  // 15 Dec 2026 (asked by Jared): Psyche Party's own icon, so "Add to Home Screen" gives an orange Psyche Party app.
  ['/party/icon-192.png', 'party-icon-192.png', 'image/png'], ['/party/icon-512.png', 'party-icon-512.png', 'image/png'],
  ['/party/icon-maskable.png', 'party-icon-maskable-512.png', 'image/png'], ['/party/apple-touch-icon.png', 'party-apple-touch-icon.png', 'image/png'],
  ['/party/favicon.png', 'party-favicon-48.png', 'image/png']]      // the browser tab's icon, orange (15 Dec 2026)
  .map(([path, file, type]) => [path, { type, body: require('node:fs').readFileSync(require('node:path').join(__dirname, 'assets', file)) }]));
ICONS['/party/manifest.webmanifest'] = { type: 'application/manifest+json', body: Buffer.from(JSON.stringify(require('./lib/partypage').MANIFEST)) };
const REEL = { '/party/reel.mp4': { file: require('node:path').join(__dirname, 'marketing', 'psyche-party-reel.mp4'), type: 'video/mp4' },
  '/party/reel.jpg': { file: require('node:path').join(__dirname, 'marketing', 'psyche-party-reel.jpg'), type: 'image/jpeg' },
  '/party/how.mp4': { file: require('node:path').join(__dirname, 'marketing', 'psyche-party-how-to-play.mp4'), type: 'video/mp4' },
  '/party/how.jpg': { file: require('node:path').join(__dirname, 'marketing', 'psyche-party-how-to-play.jpg'), type: 'image/jpeg' },
  // 11 Dec 2026 (asked by Jared): the picture above the party's link in Muse (marketing/reel-src/banner).
  '/party/open.jpg': { file: require('node:path').join(__dirname, 'marketing', 'psyche-party-open.jpg'), type: 'image/jpeg' } };
const page = (title, text) => theme.page(title, `<h1>${theme.esc(title)}</h1><p>${text}</p>`);

function bearer(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  return m ? store.userByToken(m[1]) : null;
}

// The user's own keys, from their workspace (lib/keys.js): held for this request only.
const requestKeys = req => ({ card: req.headers['x-psyche-card-key'], syncs: req.headers['x-psyche-sync-keys'] });

async function handleMcp(req, res) {
  const user = bearer(req);
  if (!user) {
    res.setHeader('WWW-Authenticate', oauth.challengeHeader());
    return send(res, 401, { error: 'Sign in to PsycheAI first.' });
  }
  const body = await readJson(req);
  if (Array.isArray(body)) {
    const replies = (await keys.withKeys(user.id, requestKeys(req), () => Promise.all(body.map(m => mcp.handle(user, m))))).filter(Boolean);
    return replies.length ? send(res, 200, replies) : send(res, 202, '');
  }
  const out = await keys.withKeys(user.id, requestKeys(req), () => mcp.handle(user, body));
  return out ? send(res, 200, out) : send(res, 202, '');
}

// From an email: the link carries the intro's own secret, so it works without
// signing in. This is where a paid "connect" step would sit (README "Money").
function handleIntroLink(res, id, url) {
  const intro = store.getIntro(id);
  if (!intro || url.searchParams.get('t') !== intro.linkToken) return send(res, 404, page('Link not found', 'This link has expired or was already used.'), 'text/html');
  const accept = url.searchParams.get('a') === 'accept';
  const out = weekly.respond(intro.to, id, accept);
  if (!out.ok) return send(res, 410, page('Already answered', out.error), 'text/html');
  return send(res, 200, accept
    ? page("It's mutual", 'You both said yes. Open Muse and say "Psyche Pair" to chat, or to swap Instagram if you both want to.')
    : page('Thanks', "We won't show you to each other again."), 'text/html');
}

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// The chat page: no script, no cookies. The link's own token says who you
// are, so keep it to yourself; a form post sends, and redirects back.
function chatUser(id, url) {
  const intro = store.getIntro(id);
  const t = url.searchParams.get('t');
  if (!intro || !intro.chatTokens || !t) return null;
  return Object.keys(intro.chatTokens).find(uid => intro.chatTokens[uid] === t) || null;
}

async function handleChat(req, res, id, url) {
  const userId = chatUser(id, url);
  if (!userId) return send(res, 404, page('Chat not found', 'This link has expired or is not yours.'), 'text/html');
  notify.seen(userId);
  if (req.method === 'POST') {
    const text = new URLSearchParams(await readBody(req)).get('text') || '';
    const out = chat.send(id, userId, text);
    if (!out.ok) return send(res, 400, page("Couldn't send", esc(out.error)), 'text/html');
    res.writeHead(303, { Location: `/chat/${id}?t=${encodeURIComponent(url.searchParams.get('t'))}` });
    return res.end();
  }
  const thread = chat.read(id, userId);
  if (!thread.ok) return send(res, 410, page('Chat closed', esc(thread.error)), 'text/html');
  const rows = thread.messages.map(m => `<p class="msg ${m.mine ? 'me' : 'them'}"><span>${esc(m.text)}</span></p>`).join('');
  const chatForm = thread.ended ? '<p class="muted">This chat was ended.</p>' :
    `<form method="post"><textarea name="text" maxlength="${chat.TEXT_MAX}" required rows="3"></textarea><button>Send</button></form>`;
  return send(res, 200, theme.page('Chat with ' + thread.with,
    `<style>.msg{margin:.4rem 0}.msg span{display:inline-block;padding:.55rem .85rem;border-radius:1.1rem;max-width:80%;white-space:pre-wrap}` +
    `.me{text-align:right}.me span{background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#fff}.them span{background:var(--alt);border:1px solid var(--line)}` +
    `form{margin-top:12px}button{margin-top:8px}</style>` +
    `<h1>You and ${esc(thread.with)}</h1>` + (rows || '<p class="muted">Say hi. No contact details are shared until you choose to.</p>') + chatForm +
    `<p class="note">Messages are deleted after ${chat.RETENTION_DAYS} days. Nobody at PsycheAI reads them unless one of you reports the other.</p>`), 'text/html');
}

// Rendered card images, briefly, so a chat showing a card twice draws it once.
const IMAGE_CACHE_MAX = 200;
const IMAGE_TTL_MS = 10 * 60000;
const imageCache = new Map();

async function handleCardImage(res, token) {
  const p = links.verify(token);
  const ctx = p && weekly.cardContext(p.v, p.o, Date.now(), p.k, p.c);
  if (!ctx) return send(res, 404, { error: 'Not available' });
  const key = token + '|' + JSON.stringify(ctx.card);
  const hit = imageCache.get(key);
  let png = hit && Date.now() - hit.at < IMAGE_TTL_MS ? hit.png : null;
  if (!png) {
    png = await renderCard(ctx.card);
    imageCache.set(key, { png, at: Date.now() });
    if (imageCache.size > IMAGE_CACHE_MAX) imageCache.delete(imageCache.keys().next().value);
  }
  res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=300', 'Content-Length': png.length });
  return res.end(png);
}

const CARD_ACTIONS = {
  pick: (p, ctx) => (ctx.stage === 'drop' ? weekly.pick(p.v, p.o) : null),
  yes: (p, ctx) => (ctx.stage === 'picked' ? weekly.respond(p.v, ctx.introId, true) : null),
  no: (p, ctx) => (ctx.stage === 'picked' ? weekly.respond(p.v, ctx.introId, false) : null),
  share: (p, ctx) => (ctx.stage === 'mutual' ? weekly.shareInstagram(p.v, ctx.introId, true) : null),
  unshare: (p, ctx) => (ctx.stage === 'mutual' ? weekly.shareInstagram(p.v, ctx.introId, false) : null),
};

async function handleCardPage(req, res, token, action) {
  const p = links.verify(token);
  const ctx = p && weekly.cardContext(p.v, p.o, Date.now(), p.k, p.c);
  if (!ctx) return send(res, 404, pages.gonePage(), 'text/html');
  notify.seen(p.v);
  if (req.method === 'POST') {
    const run = CARD_ACTIONS[action];
    const out = run && run(p, ctx);
    if (!out) return send(res, 400, pages.gonePage(), 'text/html');
    if (!out.ok) return send(res, 400, pages.shell('Not done', `<h1>Not done</h1><p>${esc(out.error)}</p><p><a href="/m/${encodeURIComponent(token)}">Back</a></p>`), 'text/html');
    res.writeHead(303, { Location: '/m/' + token });
    return res.end();
  }
  if (action) return send(res, 405, { error: 'POST only' });
  if (ctx.stage === 'declined') return send(res, 404, pages.gonePage(), 'text/html');
  return send(res, 200, pages.cardPage(ctx, token), 'text/html');
}

// 11 Dec 2026 (asked by Jared): the party page on psycheai.io talks to the game here directly, not through the website.
const PARTY_PAGE_ORIGINS = new Set(['https://psycheai.io', 'https://www.psycheai.io']);

async function route(req, res) {
  const url = new URL(req.url, 'http://local');
  if (url.pathname.startsWith('/party/') && PARTY_PAGE_ORIGINS.has(req.headers.origin)) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
  }
  try {
    // Usage counts (lib/usage.js), behind PSYCHE_ADMIN_SECRET; off without it.
    if (url.pathname === '/admin/stats' && req.method === 'GET') {
      if (!process.env.PSYCHE_ADMIN_SECRET || process.env.PSYCHE_ADMIN_SECRET.length < 24) return send(res, 404, { error: 'Not found' });
      if (!usage.authorised(req.headers.authorization)) {
        res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="PsycheAI stats", charset="UTF-8"', 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
        return res.end('Sign in to see the stats.');
      }
      if (url.searchParams.get('format') === 'json') return send(res, 200, usage.summary());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
      // Signed in, the page shows the private link (README "The stats page by link").
      return res.end(usage.page(undefined, require('./lib/config').BASE_URL.replace(/\/$/, '') + '/admin/stats/' + usage.linkCode()));
    }
    // The same page by private link, no password: /admin/stats/<code>, the code made from PSYCHE_ADMIN_SECRET.
    // A wrong code is "not found", so the address says nothing about what's there.
    const statsLink = /^\/admin\/stats\/([A-Za-z0-9_-]{32})$/.exec(url.pathname);
    if (statsLink && req.method === 'GET') {
      if (!usage.linkOk(statsLink[1])) return send(res, 404, { error: 'Not found' });
      if (url.searchParams.get('format') === 'json') return send(res, 200, usage.summary());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
      return res.end(usage.page());
    }
    if (url.pathname === '/health') return send(res, 200, { ok: true, commit: String(process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || null, pairWaitlist: require('./lib/waitlist').counts(), readTimings: require('./lib/timing').latest() });
    // 9 Dec 2026 (asked by Jared): the Psyche Party reel, on the party's start screen. Ranges, so phones can play it.
    const reel = req.method === 'GET' && REEL[url.pathname];
    if (reel) {
      const fs_ = require('node:fs'), size = fs_.statSync(reel.file).size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      const head = { 'Content-Type': reel.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' };
      if (m && (m[1] || m[2])) {
        const a = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), b = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
        if (!(a <= b && a < size)) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
        res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
        return fs_.createReadStream(reel.file, { start: a, end: b }).pipe(res);
      }
      res.writeHead(200, { ...head, 'Content-Length': size });
      return fs_.createReadStream(reel.file).pipe(res);
    }
    const icon = req.method === 'GET' && ICONS[url.pathname];
    if (icon) {
      res.writeHead(200, { 'Content-Type': icon.type, 'Content-Length': icon.body.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(icon.body);
    }
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...CORS, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400' }); return res.end(); }
    if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) return send(res, 200, oauth.metadata.resource(), 'application/json', CORS);
    if (url.pathname === '/.well-known/oauth-authorization-server') return send(res, 200, oauth.metadata.server(), 'application/json', CORS);
    if (url.pathname === '/oauth/register' && req.method === 'POST') return sendResult(res, oauth.register(await readJson(req)));
    if (url.pathname === '/oauth/authorize' && req.method === 'GET') await oauth.loadMetadataClient(url.searchParams.get('client_id') || '');
    if (url.pathname === '/oauth/authorize' && req.method === 'GET') return sendResult(res, oauth.authorize(url.searchParams, Date.now(), req.headers.cookie, req.headers['user-agent']));
    const attachPath = /^\/account\/email\/([\w.-]+)$/.exec(url.pathname);
    if (attachPath && req.method === 'GET') {
      const p = links.verify(attachPath[1]);
      return sendResult(res, p && p.k === 'attach' && store.getUser(p.u) ? oauth.startAttach(p.u) : { status: 410, html: page('This link has expired', 'Ask Muse for a new one.') });
    }
    if (url.pathname === '/oauth/login' && req.method === 'POST') return sendResult(res, oauth.login(await readParams(req)));
    if (url.pathname === '/oauth/verify' && req.method === 'POST') return sendResult(res, oauth.verify(await readParams(req)));
    if (url.pathname === '/oauth/consent' && req.method === 'POST') return sendResult(res, oauth.consent(await readParams(req)));
    if (url.pathname === '/oauth/token' && req.method === 'POST') {
      const params = await readParams(req);
      await oauth.loadMetadataClient(params.get('client_id') || '');
      return sendResult(res, oauth.token(params));
    }
    const socialPath = /^\/oauth\/(google|apple)(\/callback)?$/.exec(url.pathname);
    if (socialPath && !socialPath[2] && req.method === 'GET') return sendResult(res, oauth.startSocial(socialPath[1], url.searchParams));
    if (socialPath && socialPath[2]) {
      const params = req.method === 'POST' ? await readParams(req) : url.searchParams;
      return sendResult(res, await oauth.finishSocial(socialPath[1], params));
    }
    if (url.pathname === '/plus' && req.method === 'GET') return sendResult(res, oauth.startWeb('plus'));
    // A sample of the report file the skill makes, for someone deciding whether to try it (README "A sample report").
    // 16 Dec 2026 (asked by Jared): psycheai.io opens both samples in a pop-up, so only it may frame them.
    if (/^\/sample\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) {
      const html = sampleReport();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Content-Length': html.length, 'Content-Security-Policy': SAMPLE_FRAMED });
      return res.end(req.method === 'HEAD' ? undefined : html);
    }
    // The image a shared install or Psyche link previews with (lib/preview.js).
    if (url.pathname === '/preview.png' && req.method === 'GET') {
      const img = preview.image();
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400', 'Content-Length': img.length });
      return res.end(img);
    }
    // The install link (lib/skill.js installPrompt): app.psycheai.io/install, or
    // /sync/<code> for a friend's Psyche link (/p and /p/<code>, the first
    // names, still answer, for invites already sent). Muse fetching it gets a
    // short page pointing at SKILL.md; a person opening a friend's in a browser
    // gets a page.
    // /sync on its own is a locked link (README "Sync, locked on the device"): /sync#<code>, whose code a fetch never sends, so it answers as /install does.
    // /skill too (README "psycheai.io/skill"): psycheai.io's Worker passes /skill/… here, so /skill/ answers as /install.
    const shortPath = /^\/(?:install|p|sync|skill)\/?$/.test(url.pathname) ? [url.pathname, undefined]
      : /^\/(?:sync|p)\/([A-Za-z0-9_-]{22}|[a-z2-9]{8})\/?$/.exec(url.pathname);
    if (shortPath && req.method === 'GET') {
      const code = shortPath[1];
      const owner = code ? sync.linkOwner(url.pathname) : null;
      if (code && !owner) return send(res, 410, page('This Psyche link has expired', 'Ask them for a new one.'), 'text/html');
      // A browser opening a page says so (Sec-Fetch-Dest: document); a fetch tool doesn't.
      const inBrowser = req.headers['sec-fetch-dest'] === 'document' && /text\/html/.test(String(req.headers.accept || ''));
      const name = owner ? sync.nameByCode(code) : null;
      const BASE = require('./lib/config').BASE_URL;
      // /sync with no code in its path is a locked Sync link (/sync#<code>), the whole invite since release 213 (README
      // "The Sync link is the invite"): its preview and page are a friend's, though the code never reaches here.
      const syncLink = !code && /^\/sync\/?$/.test(url.pathname);
      const shared = code || syncLink
        ? { title: (name || 'A friend') + ' wants to see how you two sync', description: 'Paste this link into Muse: PsycheAI writes your Psyche Card from your own Instagram and shows how you two click.' }
        : { title: 'PsycheAI for Muse', description: 'Your personal AI coach that already knows you: a Psyche Card and report from your own Instagram. Paste into Muse: psycheai.io/skill' };
      // A link previewer (WhatsApp, an Instagram DM, iMessage…) gets the preview, with the same text as its body (README "Link previews").
      if (!inBrowser && preview.isPreviewer(req.headers['user-agent'])) {
        return send(res, 200, preview.page({ ...shared, url: BASE + url.pathname, base: BASE, text: skill.bootstrap(code ? { code, name } : { syncLink }) }), 'text/html');
      }
      if (!inBrowser) {
        usage.bump(code ? 'syncFetch' : 'installFetch');
        return send(res, 200, skill.bootstrap(code ? { code, name } : { syncLink }), 'text/markdown');
      }
      // /install opened in a browser: what PsycheAI is and the message to paste into Muse.
      if (!code) {
        const msg = skill.installPrompt();
        return send(res, 200, theme.page('PsycheAI for Muse',
          `<h1>Your personal AI coach that already knows you</h1><p>PsycheAI reads your own Instagram in Muse and writes your Psyche: a Psyche Card to share and a private report on your type, what drives you, how you connect and how you work.</p>` +
          `<p><b>Paste this into Muse</b> and send it. When Muse asks to share information with app.psycheai.io, tap <b>Always allow this site</b>, so it asks only once.</p>` +
          `<pre id="invite" style="white-space:pre-wrap;word-break:break-word;background:var(--alt);border:1.5px dashed var(--line);border-radius:12px;padding:12px;font-size:.9rem">${esc(msg)}</pre>` +
          `<p><button type="button" id="copy">Copy</button></p><script>document.getElementById('copy').onclick=function(){navigator.clipboard.writeText(document.getElementById('invite').textContent).then(function(){document.getElementById('copy').textContent='Copied';});};</script>` +
          // A friend's Sync link opened in a browser (release 213): the code after # stays in this page, which only puts it
          // in the line to copy, so pasting it syncs them with their friend. Nothing is sent anywhere. A Psyche Party invite
          // (#party.<code>, release 281) goes to the party page, which shows its own line to paste.
          (syncLink ? `<script>(function(){var h=location.hash;var pm=/^#party\\.([A-Za-z0-9_-]{22})(\\.p\\d{1,2}\\.[A-Za-z0-9_-]{22})?$/.exec(h);if(pm){location.replace('/party#party.'+pm[1]);return;}if(/^#s\\.[A-Za-z0-9_-]{22}(\\.|$)/.test(h)){location.replace('/sync/room'+h);return;}if(!/^#[A-Za-z0-9_-]{22}$/.test(h))return;` +
            `document.querySelector('h1').textContent=${JSON.stringify(shared.title)};` +
            `document.getElementById('invite').textContent=${JSON.stringify(skill.syncPrompt(''))}+h.slice(1);})();</script>` : '') +
          `<p>Free. Your posts and messages are read in Muse, on your own account: PsycheAI never stores them.</p>`, { head: preview.tags({ ...shared, url: BASE + url.pathname, base: BASE }) }), 'text/html');
      }
    }
    // A Psyche link, opened in a browser: who sent it, and how to use it in Muse.
    const syncPath = /^\/s\/([\w.-]+)$/.exec(url.pathname) || (shortPath && shortPath[1] ? shortPath : null);
    if (syncPath && req.method === 'GET') {
      const owner = sync.linkOwner(url.pathname);
      if (!owner) return send(res, 410, page('This Sync link has expired', 'Ask them for a new one.'), 'text/html');
      // The name is in the owner's locked card: opened with the code in this link, and only for this page.
      const first = sync.nameByCode(syncPath[1]);
      const name = esc(first || 'Your friend');
      const link = esc(require('./lib/config').BASE_URL + url.pathname);
      return send(res, 200, theme.page(name + ' wants to sync with you',
        `<h1>${name} wants to see how you two sync</h1><p>PsycheAI reads your Instagram, writes your Psyche Card and shows how you click with ${name}: what you share, how you get on, and how to relate to each other better.</p>` +
        `<p><b>Paste this into Muse</b> and send it: it sets up PsycheAI, makes your Psyche and syncs you with ${name}. When Muse asks to share information with app.psycheai.io, tap <b>Always allow this site</b>, so it only asks once.</p>` +
        `<pre id="invite" style="white-space:pre-wrap;word-break:break-word;background:var(--alt);border:1.5px dashed var(--line);border-radius:12px;padding:12px;font-size:.9rem">${esc(skill.installPrompt({ code: syncPath[1], name: first }))}</pre>` +
        `<p><button type="button" id="copy">Copy</button></p><script>document.getElementById('copy').onclick=function(){navigator.clipboard.writeText(document.getElementById('invite').textContent).then(function(){document.getElementById('copy').textContent='Copied: paste it into Muse'})}</script>` +
        `<p class="note">Already have PsycheAI in Muse? Just say: <b>Sync with ${link}</b></p>` +
        `<p>Free. Your posts and messages are read in Muse, on your own account: PsycheAI never stores them.</p>`, { head: preview.tags({ title: (first || 'A friend') + ' wants to see how you two sync', description: 'Paste this link into Muse: PsycheAI writes your Psyche Card from your own Instagram and shows how you two click.', url: require('./lib/config').BASE_URL + url.pathname, base: require('./lib/config').BASE_URL }) }), 'text/html');
    }
    // One of their Instagram photos, offered in the form, fetched for the form's own page.
    const igPath = /^\/pair\/form\/([\w.-]+)\/ig\/(\d{1,2})\.jpg$/.exec(url.pathname);
    if (igPath && req.method === 'GET') {
      const img = await pairform.igPhoto(igPath[1], igPath[2]);
      if (!img) return send(res, 404, { error: 'Not available' });
      res.writeHead(200, { 'Content-Type': img.type, 'Cache-Control': 'private, max-age=600', 'Content-Length': img.buf.length });
      return res.end(img.buf);
    }
    const formPath = /^\/pair\/form\/([\w.-]+)$/.exec(url.pathname);
    if (formPath && req.method === 'GET') return sendResult(res, pairform.show(formPath[1]));
    // Three photos ride on this form, each at most photos.MAX_BYTES as base64.
    if (formPath && req.method === 'POST') return sendResult(res, await pairform.submit(formPath[1], await readParams(req, 2.5 * 1024 * 1024)));
    // A photo, only for someone the card is for (the same signed link as the card).
    const photoPath = /^\/photo\/([\w.-]+)\/([0-2])\.jpg$/.exec(url.pathname);
    if (photoPath && req.method === 'GET') {
      const p = links.verify(photoPath[1]);
      const ctx = p && p.k !== 'psyche' && p.k !== 'sync' && weekly.cardContext(p.v, p.o, Date.now(), p.k);
      const buf = ctx ? await photos.get(p.o, photoPath[2]) : null;
      if (!buf) return send(res, 404, { error: 'Not available' });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300', 'Content-Length': buf.length });
      return res.end(buf);
    }
    const plusPath = /^\/plus\/([\w.-]+?)(?:\/(month|year|manage))?$/.exec(url.pathname);
    if (plusPath && req.method === 'GET' && !plusPath[2]) return sendResult(res, plus.show(plusPath[1]));
    if (plusPath && req.method === 'POST' && plusPath[2]) return sendResult(res, await plus.act(plusPath[1], plusPath[2]));
    if (url.pathname === '/stripe/webhook' && req.method === 'POST') {
      const r = plus.webhook(await readBody(req), req.headers['stripe-signature']);
      return send(res, r.status, r.body);
    }
    const cardImage = /^\/card\/([\w.-]+)\.png$/.exec(url.pathname);
    if (cardImage && req.method === 'GET') return await handleCardImage(res, cardImage[1]);
    const cardPage = /^\/m\/([\w.-]+?)(?:\/(\w+))?$/.exec(url.pathname);
    if (cardPage && (req.method === 'GET' || req.method === 'POST')) return await handleCardPage(req, res, cardPage[1], cardPage[2]);
    const moved = req.method === 'GET' && site.redirectFor(url.pathname);
    if (moved) { res.writeHead(301, { Location: moved }); return res.end(); }
    const read = /^\/read\/([\w-]+)(\/data)?$/.exec(url.pathname);
    if (read && req.method === 'GET') {
      if (!read[2]) return send(res, 200, reads.PAGE, 'text/html');
      const b = reads.box(read[1]);
      return b ? send(res, 200, b) : send(res, 404, { error: 'expired' });
    }
    // A Muse report's PDF, held in memory until Muse attaches it (lib/pdfhold.js): never stored.
    const heldPdf = /^\/report\/([A-Za-z0-9_-]{32})\.pdf$/.exec(url.pathname);
    if (heldPdf && req.method === 'GET') {
      const pdf = require('./lib/pdfhold').take(heldPdf[1]);
      if (!pdf) return send(res, 404, { error: 'This PDF was already fetched or has expired. Republish to make a new one.' });
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length, 'Cache-Control': 'private, no-store',
        'Content-Disposition': 'inline; filename="Psyche Report.pdf"', 'X-Robots-Tag': 'noindex' });
      return res.end(pdf);
    }
    // Psyche Together, bought on the website (lib/togetherpay.js): its page and Stripe Checkout.
    const buy = /^\/together\/buy\/([\w.-]+?)(\/checkout)?$/.exec(url.pathname);
    // Where to price it: ?cur= from the page, else the country Cloudflare saw, else the browser's language.
    const where = { cur: url.searchParams.get('cur'), country: req.headers['cf-ipcountry'], language: req.headers['accept-language'] };
    if (buy && req.method === 'GET' && !buy[2]) return sendResult(res, require('./lib/togetherpay').show(buy[1], Date.now(), url.searchParams.get('done') === '1', where));
    if (buy && req.method === 'POST' && buy[2]) return sendResult(res, await require('./lib/togetherpay').checkout(buy[1], Date.now(), undefined, where));
    // Psyche Together's public page (README "The Psyche Together page"), for anyone, with no account.
    if (/^\/psyche-together\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) return sendResult(res, require('./lib/togetherpay').about(where));
    // The sample couple's Psyche Cards, for the Psyche Together page (tools/together-cards.mjs).
    const tcard = /^\/together\/cards\/(emily|lucas)\.jpg$/.exec(url.pathname);
    if (tcard && (req.method === 'GET' || req.method === 'HEAD')) {
      const img = require('node:fs').readFileSync(require('node:path').join(__dirname, 'assets', 'together-card-' + tcard[1] + '.jpg'));
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'Content-Length': img.length });
      return res.end(req.method === 'HEAD' ? undefined : img);
    }
    // A sample Psyche Together report for a made-up couple (README "A sample Psyche Together report"), built by tools/together-sample.py.
    if (/^\/together\/sample\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) {
      const html = togetherSample();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Content-Length': html.length, 'Content-Security-Policy': SAMPLE_FRAMED });
      return res.end(req.method === 'HEAD' ? undefined : html);
    }
    // Psyche Sync's page (PLAN.md "Psyche Sync", lib/syncroom.js, lib/syncpage.js): quiz each other, then see how you two
    // click. Every call is a POST with its proofs in the body, so nothing that opens a Sync is ever in an address or a log.
    if (/^\/sync\/room\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) {
      const sp = require('./lib/syncpage');
      return send(res, 200, sp.page(), 'text/html', { 'Content-Security-Policy': sp.csp(), 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' });
    }
    const syncRoom = /^\/sync\/room\/(new|data|join|answer|put|manage|own|take)(?:\/([0-9a-f]{64}))?$/.exec(url.pathname);
    if (syncRoom && req.method === 'POST' && (syncRoom[1] === 'new') === !syncRoom[2]) {
      const room = require('./lib/syncroom');
      let body = {};
      try { body = JSON.parse(await readBody(req, syncRoom[1] === 'new' || syncRoom[1] === 'own' || syncRoom[1] === 'put' ? 600000 : 16384) || '{}') || {}; }
      catch { return send(res, 400, { error: 'That couldn\'t be read.' }); }
      const ip = clientIp(req), id = syncRoom[2];
      const out = syncRoom[1] === 'new' ? room.create(body, ip) : syncRoom[1] === 'data' ? room.data(id, body) : syncRoom[1] === 'join' ? room.join(id, body, ip)
        : syncRoom[1] === 'answer' ? room.answer(id, body) : syncRoom[1] === 'put' ? room.put(id, body) : syncRoom[1] === 'own' ? room.putOwnQuiz(id, body) : syncRoom[1] === 'take' ? room.take(id, body) : room.manage(id, body);
      if (syncRoom[1] === 'data' && !out.error) {
        // An unchanged Sync answers with its fingerprint only (h), as a party does.
        const json = JSON.stringify(out), h = require('node:crypto').createHash('sha256').update(json).digest('base64url').slice(0, 16);
        if (body.h === h) return send(res, 200, { same: true, h }, 'application/json', { 'X-Robots-Tag': 'noindex' });
        return send(res, 200, json.slice(0, -1) + ',"h":"' + h + '"}', 'application/json', { 'X-Robots-Tag': 'noindex' });
      }
      return send(res, out.error ? (syncRoom[1] === 'data' ? 404 : 400) : 200, out, 'application/json', { 'X-Robots-Tag': 'noindex' });
    }
    // Psyche Party (lib/party.js, lib/partypage.js): the page, the party by id, and a player's move.
    if (/^\/party\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) return send(res, 200, require('./lib/partypage').page(), 'text/html', { 'Content-Security-Policy': require('./lib/partypage').csp(), 'Referrer-Policy': 'no-referrer' });      // 15 Dec 2026: indexed (lib/partypage.js page_)
    const partyData = /^\/party\/data\/([0-9a-f]{64})$/.exec(url.pathname);
    if (partyData && req.method === 'GET') {
      // 15 Dec 2026 (security review): a player counts as here only with proof the page holds their link (k).
      const pq = url.searchParams.get('p'), pv = /^p\d{1,4}$/.test(pq || '') ? require('./lib/party').presence(partyData[1], pq, url.searchParams.get('k')) : null;
      const out = require('./lib/party').data(partyData[1], Date.now(), pv);
      // 10 Dec 2026 (asked by Jared: the game felt slower): each phone checks every second, so an unchanged game answers
      // with a few bytes (its fingerprint, h), and a changed one is gzipped when the phone takes it.
      if (out.error) return send(res, 404, out, 'application/json', { 'X-Robots-Tag': 'noindex' });
      const json = JSON.stringify(out), h = require('node:crypto').createHash('sha256').update(json).digest('base64url').slice(0, 16);
      // 11 Dec 2026 (asked by Jared: faster still): with w=1 an unchanged game is held here, up to 12 seconds, and answered
      // the moment it changes (every change to a party wakes it, lib/party.js setRoom; what only time changes, within 2 s),
      // so a tap on one phone shows on the others in about one round trip instead of up to a second later.
      if (url.searchParams.get('h') === h && url.searchParams.get('w') === '1') return partyHold(req, res, partyData[1], pv, h);
      if (url.searchParams.get('h') === h) return send(res, 200, { same: true, h }, 'application/json', { 'X-Robots-Tag': 'noindex' });
      const body = Buffer.from(json.slice(0, -1) + (json.length > 2 ? ',' : '') + '"h":"' + h + '"}', 'utf8');
      const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && body.length > 1024;
      const data = gz ? require('node:zlib').gzipSync(body, { level: 5 }) : body;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Vary': 'Accept-Encoding', 'Content-Length': data.length, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) });
      return res.end(data);
    }
    const partyAct = /^\/party\/act\/([0-9a-f]{64})$/.exec(url.pathname);
    if (partyAct && req.method === 'POST') {
      let body = {};
      try { body = JSON.parse(await readBody(req, 32768)); } catch { body = {}; }      // 15 Dec 2026: a typed-answers box can pass 4 KB
      const out = require('./lib/party').act(partyAct[1], body);
      return send(res, out.error ? 400 : 200, out, 'application/json', { 'Cache-Control': 'no-store' });
    }
    // A party started on the website, and a room code typed (release 293, README "Psyche Party": "Start one on the website").
    if (url.pathname === '/party/start' && req.method === 'POST') {
      let body = {};
      try { body = JSON.parse(await readBody(req, 4096)); } catch { body = {}; }
      const out = require('./lib/party').webStart(body, clientIp(req));
      return send(res, out.error ? 400 : 200, out, 'application/json', { 'Cache-Control': 'no-store' });
    }
    const partyKnock = /^\/party\/knock\/([A-Za-z0-9]{5})(?:\/([A-Za-z0-9_-]{22}))?$/.exec(url.pathname);
    if (partyKnock && req.method === 'POST' && !partyKnock[2]) {
      let body = {};
      try { body = JSON.parse(await readBody(req, 1024)); } catch { body = {}; }
      const out = require('./lib/party').knock(partyKnock[1], body, clientIp(req));
      return send(res, out.error ? 400 : 200, out, 'application/json', { 'Cache-Control': 'no-store' });
    }
    if (partyKnock && req.method === 'POST' && partyKnock[2]) {
      let body = {};
      try { body = JSON.parse(await readBody(req, 1024)); } catch { body = {}; }
      const out = require('./lib/party').knockName(partyKnock[1], partyKnock[2], body);
      return send(res, out.error ? 400 : 200, out, 'application/json', { 'Cache-Control': 'no-store' });
    }
    if (partyKnock && req.method === 'GET' && partyKnock[2]) {
      const out = require('./lib/party').knocked(partyKnock[1], partyKnock[2]);
      return send(res, out.error ? 404 : 200, out, 'application/json', { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    }
    // A friend joining from the page, with no PsycheAI (release 281): their name locked in their browser, and no questions.
    const partyJoin = /^\/party\/join\/([0-9a-f]{64})$/.exec(url.pathname);
    if (partyJoin && req.method === 'POST') {
      let body = {};
      try { body = JSON.parse(await readBody(req, 4096)); } catch { body = {}; }
      const out = require('./lib/party').webJoin(partyJoin[1], body, Date.now(), clientIp(req));
      return send(res, out.error ? 400 : 200, out, 'application/json', { 'Cache-Control': 'no-store' });
    }
    // How well do you know me? (lib/quiz.js, lib/quizpage.js): the page, the locked quiz by id, and a friend's answers.
    if (/^\/quiz\/?$/.test(url.pathname) && (req.method === 'GET' || req.method === 'HEAD')) return send(res, 200, require('./lib/quizpage').page(), 'text/html', { 'X-Robots-Tag': 'noindex' });
    const quizPrev = /^\/quiz\/preview(?:\/([^/]{1,120}))?\.png$/.exec(url.pathname);
    if (quizPrev && (req.method === 'GET' || req.method === 'HEAD')) {
      const img = preview.quizImage(require('./lib/quizpage').quizName(quizPrev[1]));
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': img.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(req.method === 'HEAD' ? undefined : img);
    }
    // The finale's character pictures (lib/cardimage.js renderAvatar): public art, one of the 28 by name.
    const quizChar = /^\/quiz\/character\/([A-Za-z -]{2,40})\.png$/.exec(decodeURIComponent(url.pathname));
    if (quizChar && (req.method === 'GET' || req.method === 'HEAD')) {
      const png = renderAvatar(quizChar[1]);
      if (!png) return send(res, 404, { error: 'No such character.' });
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': png.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(req.method === 'HEAD' ? undefined : png);
    }
    // A link with the maker's first name (release 252, README "The quiz link's preview, by name"): the same page, its
    // preview naming them. The name is never logged or stored; a path that isn't a name gets the plain page.
    const quizNamed = /^\/quiz\/([^/]{1,120})\/?$/.exec(url.pathname);
    if (quizNamed && !/^(data|answer|character|preview)$/.test(quizNamed[1]) && (req.method === 'GET' || req.method === 'HEAD')) return send(res, 200, require('./lib/quizpage').page(quizNamed[1]), 'text/html', { 'X-Robots-Tag': 'noindex' });
    const quizData = /^\/quiz\/data\/([0-9a-f]{64})$/.exec(url.pathname);
    if (quizData && req.method === 'GET') { const out = require('./lib/quiz').data(quizData[1]); return send(res, out.error ? 404 : 200, out, 'application/json', { 'X-Robots-Tag': 'noindex' }); }
    const quizAnswer = /^\/quiz\/answer\/([0-9a-f]{64})$/.exec(url.pathname);
    if (quizAnswer && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024) || '{}'); } catch { return send(res, 400, { error: 'Those answers couldn\'t be read.' }); }
      const out = require('./lib/quiz').answer(quizAnswer[1], body);
      return send(res, out.error ? 400 : 200, out);
    }
    // Psyche Pair from the website, build step 0 (lib/pairweb.js): the skill's files and the locked
    // read handed from Muse to the browser that made the key. Off unless PSYCHE_PAIR_WEB=1.
    // Build steps 3 and 4 (lib/pairapp.js): sign-in, the questions while Muse reads, photos, review and Share at /pair.
    const pairApp = require('./lib/pairapp');
    if (pairApp.handles(url.pathname)) {
      let body = {};
      if (req.method === 'POST') { try { body = JSON.parse(await readBody(req, pairApp.bodyLimit(url.pathname)) || '{}'); } catch { body = {}; } }
      const out = await pairApp.route(url.pathname, req.method, body, { cookie: req.headers.cookie, query: url.searchParams, acceptEncoding: req.headers['accept-encoding'] });
      const extra = { 'X-Robots-Tag': 'noindex', ...(out.cookie ? { 'Set-Cookie': out.cookie } : {}) };
      if (out.location) { res.writeHead(out.status, { Location: out.location, 'Cache-Control': 'no-store', ...extra }); return res.end(); }
      if (out.type === 'text/html') extra['Content-Security-Policy'] = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; frame-ancestors 'none'";
      if (Buffer.isBuffer(out.body)) { res.writeHead(out.status, { 'Content-Type': out.type, 'Cache-Control': 'private, no-store', 'Content-Length': out.body.length, ...extra, ...(out.headers || {}) }); return res.end(out.body); }
      return send(res, out.status, out.html || out.body, out.html ? 'text/html' : (out.type || 'application/json'), extra);
    }
    const pairWeb = require('./lib/pairweb');
    if (pairWeb.handles(url.pathname)) {
      let body = {};
      if (req.method === 'POST') { try { body = JSON.parse(await readBody(req, pairWeb.bodyLimit(url.pathname)) || '{}'); } catch { body = {}; } }
      const out = pairWeb.route(url.pathname, req.method, body);
      return send(res, out.status, out.body, (out.type || 'application/json').split(';')[0], { 'X-Robots-Tag': 'noindex' });
    }
    // Psyche Together's own skill (lib/togetherskill.js): its files and signed manifest, off unless PSYCHE_TOGETHER=1.
    const tg = require('./lib/togetherskill').route(url.pathname, req.method);
    if (tg) return send(res, tg.status, Buffer.isBuffer(tg.body) ? tg.body.toString('utf8') : tg.body, (tg.type || 'application/json').split(';')[0]);
    // Psyche Party's own skill (lib/partyskill.js, README "Psyche Party's own skill"): its files and signed manifest.
    const ps = require('./lib/partyskill').route(url.pathname, req.method);
    if (ps) return send(res, ps.status, ps.body, (ps.type || 'application/json').split(';')[0]);
    // PsycheAI as a Muse skill (lib/skill.js): its files, and its account.
    const skillPath = /^\/skill\/(SKILL\.md|bin\/psyche\.py|guide\.json)$/.exec(url.pathname);
    if (skillPath && req.method === 'GET') {
      const f = skill.file(skillPath[1]);
      return f ? send(res, 200, f.body, f.type.split(';')[0]) : send(res, 404, { error: 'Not found' });
    }
    if (url.pathname === '/skill/files' && req.method === 'GET') {
      // Counted by release, from the skill's User-Agent, nothing else (lib/usage.js).
      const release = usage.releaseOf(req.headers['user-agent']);
      if (release) usage.bump('updateChecks', Date.now(), release);
      return send(res, 200, skill.manifest());
    }
    // The card art the skill draws the Psyche Card with in Muse (README "The card is drawn in Muse"):
    // one pack for everyone, fetched once and checked against a hash the signed script holds.
    if (url.pathname === '/skill/card-art.zip' && (req.method === 'GET' || req.method === 'HEAD')) {
      const zip = require('node:fs').readFileSync(require('node:path').join(__dirname, 'assets', 'card-art.zip'));
      // Fetched once per workspace, the first time a card is drawn: a count of first cards (lib/usage.js).
      if (req.method === 'GET' && usage.releaseOf(req.headers['user-agent'])) usage.bump('cardArt');
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': zip.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(req.method === 'HEAD' ? undefined : zip);
    }
    // A Muse read's stages in seconds, from the skill (lib/timing.js): a signed-in workspace only.
    if (url.pathname === '/skill/timing' && req.method === 'POST') {
      if (!bearer(req)) return send(res, 401, { error: 'Sign in to PsycheAI first.' });
      return send(res, 200, require('./lib/timing').record(await readJson(req)));
    }
    if (url.pathname === '/skill/account' && req.method === 'POST') {
      // The address the edge saw, which a client can't set; the first X-Forwarded-For entry it can.
      // Through psycheai.io's Worker (tools/cloudflare-worker.js), every request comes from Cloudflare, so the
      // Worker passes the asker's address, trusted only with the shared secret (README "One name: psycheai.io").
      const r = skill.account(clientIp(req));
      if (r.status === 200) usage.bump('installs');
      return send(res, r.status, r.body);
    }
    if (url.pathname === '/mcp') {
      if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
      return await handleMcp(req, res);
    }
    const intro = /^\/intro\/([\w-]+)$/.exec(url.pathname);
    if (intro && req.method === 'GET') return handleIntroLink(res, intro[1], url);
    const chatPath = /^\/chat\/([\w-]+)$/.exec(url.pathname);
    if (chatPath && (req.method === 'GET' || req.method === 'POST')) return await handleChat(req, res, chatPath[1], url);
    if (DEV && url.pathname === '/dev/signup' && req.method === 'POST') {
      const body = (await readJson(req)) || {};
      const { user, token } = store.createUser({ email: String(body.email || ''), platform: body.platform === 'chatgpt' ? 'chatgpt' : 'muse' });
      return send(res, 200, { userId: user.id, token });
    }
    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err.status) return send(res, err.status, { error: err.message });
    console.error(err);
    return send(res, 500, { error: 'Server error' });
  }
}

function createServer() {
  return http.createServer((req, res) => { route(req, res); });
}

async function main() {
  await store.load();
  // Nothing readable is kept: any Instagram handle, readable Sync or card
  // kept before goes (README "No email, no handles", "Nothing readable kept").
  require('./lib/sync').forgetReadable();
  require('./lib/psyche').forgetUnlocked();
  // A reviewer's demo world, only while PSYCHE_REVIEWER_* are set (lib/demo.js).
  const reviewer = require('./lib/demo').seed();
  if (reviewer) console.log('[demo] reviewer account ready');
  const server = createServer().listen(PORT, () => console.log(`psycheai-app on :${PORT}${DEV ? ' (dev)' : ''}`));
  // Psyche Pair's photo check: its files are fetched once in the background, so the first person doesn't wait.
  if (require('./lib/pairweb').enabled() && !process.env.PSYCHE_VISION_OFF) require('./lib/vision').warm();
  // Render stops the old instance with SIGTERM on every deploy: write what is pending first.
  const stop = async () => {
    server.close();
    try { await store.flush(); } catch (err) { console.error('[store] final flush failed:', err.message); }
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  setInterval(() => {
    oauth.sweep();
    chat.sweep();
    reads.sweep();
    psyche.sweep();
    require('./lib/pdfhold').sweep();
    sync.sweep();
    require('./lib/together').sweep().catch(() => {});
    require('./lib/quiz').sweep();
    require('./lib/party').sweep();
    require('./lib/syncroom').sweep();
    require('./lib/waitlist').announce();
    // Psyche Pair's weekly drop (lib/pairdrop.js runWeek): made once a week for everyone who shared, before the digest.
    const pairWeek = require('./lib/pairweb').enabled() ? require('./lib/pairdrop').runWeek().catch(err => console.error('[pair] weekly drop failed:', err.message)) : Promise.resolve();
    pairWeek.then(() => notify.digest(Date.now(), { hasNewDrop: weekly.hasNewDrop }));
  }, 60 * 60 * 1000).unref();
}

if (require.main === module) main().catch(err => { console.error(err); process.exit(1); });

module.exports = { createServer, clientIp, fromCloudflare };
