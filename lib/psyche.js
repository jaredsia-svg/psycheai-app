// The PsycheAI read, on the Muse path.
//
// The PsycheAI skill makes the whole Psyche in Muse: it reads their Instagram,
// writes the read against the guide signed with the skill (skill/guide.json),
// lays out the report and draws the card, all in their own Muse workspace
// (README "Nothing leaves Muse unless they Sync"). This server never sees the
// read. psycheai.io no longer checks or keeps reads either (README "One server
// for Muse", 16 Dec 2026): the plain connector, without the skill, is told
// that a Psyche is made with the skill.
//
// What is kept, for READ_DAYS and then deleted: the card-level summary the
// skill sends only when they Sync (save_card), to draw the card image and the
// Sync. It's kept locked under a key this server never stores (lib/keys.js):
// the key goes back to the user's workspace and into the card picture's own
// link (README "Nothing readable kept").

const store = require('./store');
const links = require('./links');
const keys = require('./keys');

const READ_DAYS = 7;
// What the plain connector says when asked to make a Psyche (README "One server for Muse"): no
// install line or link, since a tool result beside private data must carry neither (CLAUDE.md).
const SKILL_ONLY = 'A Psyche is now made with the PsycheAI skill in Muse, which keeps the read and the report in their own Muse workspace. The PsycheAI website shows how to add it.';
const TABLE = 'psyche';

/**
 * One of the guides signed with the skill (skill/guide.json): kind 'sync' { spec, brief, schema }.
 * A short specification of the document, never a prompt: a tool result that sets the assistant's
 * role reads to a host as prompt injection (README "The read guide is a spec").
 */
let pinned = null;
function fetchGuide(kind = 'sync') {
  if (kind !== 'sync') return { error: SKILL_ONLY };
  try { pinned = pinned || require('../skill/guide.json'); } catch { return { error: 'The PsycheAI guide is unavailable right now. Try again in a minute.' }; }
  const g = pinned.sync || {};
  return typeof g.spec === 'string' && g.schema ? { spec: g.spec, schema: g.schema, ...(typeof g.brief === 'string' ? { brief: g.brief } : {}) } : { error: 'The PsycheAI guide is unavailable right now. Try again in a minute.' };
}

// The motivators by the names psycheai.io's card uses (docs/copy.js
// STRUCTURED.motivators), so the card here says what the site's does.
const MOTIVATOR_LABELS = { 'self-direction': 'Self-direction', stimulation: 'Stimulation', hedonism: 'Enjoyment', achievement: 'Achievement', power: 'Influence',
  security: 'Security', conformity: 'Conformity', tradition: 'Tradition', benevolence: 'Care for your people', universalism: 'Care for the wider world' };

const list = (value, pick, max) => (Array.isArray(value) ? value.map(pick).filter(Boolean).slice(0, max) : []);
// Too long, a line ends at a word with "…", never mid-word ("…more than puni" on a card's value).
const text = (value, max) => {
  if (typeof value !== 'string') return null;
  const t = value.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return (cut.includes(' ') ? cut.replace(/\s+\S*$/, '') : cut).replace(/[,;:.\s]+$/, '') + '…';
};

/** The card-level summary of a merged answer: what a shared Psyche Card shows, no more. */
// The card's write-up as psycheai.io's card picks it (docs/app.js cardBlurb):
// the first two sentences of cardHighlights, the text written for the card.
// Without it, the character's why; never the report's summary, which isn't
// card text and isn't kept here.
const sentences = t => String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);
const blurb = (a, essence) => text(sentences(a.cardHighlights || essence.why).slice(0, 2).join(' '), 400);

function summarize(answer, name) {
  const a = answer && typeof answer === 'object' ? answer : {};
  const essence = a.essence || {};
  const big = a.bigFive || {};
  const love = (a.relationship && a.relationship.loveLanguages) || {};
  const letters = a.mbti && Array.isArray(a.mbti.letters) ? a.mbti.letters : [];
  return {
    firstName: text(String(name || '').split(/\s+/)[0], 40) || 'You',
    fullName: text(name, 60),
    confidence: a.confidence && Number.isFinite(Number(a.confidence.score)) ? Math.round(Number(a.confidence.score)) : null,
    letters: letters.slice(0, 4).map(l => ({ letter: text(l && l.choice, 1), strength: text(l && l.strength, 12) })).filter(l => l.letter && /^[EINSTFJP]$/.test(l.letter)),
    character: text(essence.character, 40),
    why: blurb(a, essence),
    headline: text(a.card && a.card.headline, 120),
    mbti: text(a.mbti && a.mbti.type, 4),
    patterns: list(a.patterns, p => text(p && p.name, 40), 3),
    motivators: list(a.topMotivators, m => MOTIVATOR_LABELS[m] || text(m, 30), 3),
    interests: list(a.interests, i => text(i && (i.name || i), 60), 6),
    // Three values and a belief, as psycheai.io's card shows them.
    values: [...list(a.values, v => text(v && (v.value || v), 60), 3), ...list(a.beliefs, b => text(b && (b.belief || b), 60), 1)].slice(0, 4),
    bigFive: Object.fromEntries(['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism']
      .map(k => [k, big[k] && Number.isFinite(Number(big[k].score)) ? Math.round(Number(big[k].score)) : null])),
    loveGiving: list(love.giving, l => text(l && l.language, 30), 2),
  };
}

// How the chat shows a publish result: also in the signed SKILL.md (README "Result lines are signed").
const showFor = (hasSections, pdf, hasView) => 'For the chat:' + (hasSections ? ' sections is the report in short, each a title and its points (its finding as bullets);' : '') +
      (hasView ? ' view is the whole report for the widget: its scores and one-line readings, without the evidence (with the PsycheAI skill, python3 bin/psyche.py show summary saves the whole report, evidence included, as one HTML file to attach after the card instead);' : '') +
      ' image is their Psyche Card as a picture' +
      (pdf ? (pdf.includes('#') ? '; pdf opens the report as a PDF, with their Psyche Card on its first page, unlocked in their browser on psycheai.io (with the PsycheAI skill, python3 bin/psyche.py show pdf saves it as a file)'
        : '; the PDF is the file, with their Psyche Card on its first page (pdf is its link, for when it can\'t be attached; it works for 30 minutes; with the PsycheAI skill, attached only when they ask for it)') : '') +
      '. Nothing of the report is kept on PsycheAI\'s servers, so there is no link to it on psycheai.io.';

// The card summary the PsycheAI skill sends instead of the read (README "The report stays in Muse"):
// the fields summarize() makes, checked and clipped here as summarize clips them, nothing else kept.
// The ten motivations a card can carry as scores (README "What motivates you, side by side"): sent by the
// skill only with the card a Sync uses, kept as numbers under these names and nothing else.
const MOTIVES = ['self-direction', 'stimulation', 'hedonism', 'achievement', 'power', 'security', 'conformity', 'tradition', 'benevolence', 'universalism'];
function cleanMotives(m, num) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const out = {};
  for (const k of MOTIVES) if (num(m[k]) !== null) out[k] = num(m[k]);
  return Object.keys(out).length === MOTIVES.length ? out : null;
}

// When they're active, as numbers only (README "When you're each active"): four whole shares of the day, the
// weekend's share and a day's short name, all of it or none.
const ACTIVITY = ['late', 'morning', 'afternoon', 'evening', 'weekend'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function cleanActivity(a, num) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !DAYS.includes(a.day)) return null;
  const out = {};
  for (const k of ACTIVITY) { if (num(a[k]) === null) return null; out[k] = num(a[k]); }
  out.day = a.day;
  return out;
}

function cleanCard(card) {
  if (!card || typeof card !== 'object' || Array.isArray(card)) return null;
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null);
  const strs = (xs, max, n) => (Array.isArray(xs) ? xs.map(x => text(x, max)).filter(Boolean).slice(0, n) : []);
  const big = card.bigFive && typeof card.bigFive === 'object' ? card.bigFive : {};
  const out = {
    firstName: text(card.firstName, 40) || 'You', fullName: text(card.fullName, 60), confidence: num(card.confidence),
    letters: (Array.isArray(card.letters) ? card.letters : []).slice(0, 4).map(l => ({ letter: text(l && l.letter, 1), strength: text(l && l.strength, 12) }))
      .filter(l => l.letter && /^[EINSTFJP]$/.test(l.letter)),
    character: text(card.character, 40), why: text(card.why, 400), headline: text(card.headline, 120), mbti: text(card.mbti, 4),
    patterns: strs(card.patterns, 40, 3), motivators: strs(card.motivators, 30, 3), interests: strs(card.interests, 60, 6), values: strs(card.values, 60, 4),
    bigFive: Object.fromEntries(['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'].map(k => [k, num(big[k])])),
    loveGiving: strs(card.loveGiving, 30, 2),
  };
  const motives = cleanMotives(card.motives, num);
  if (motives) out.motives = motives;
  const activity = cleanActivity(card.activity, num);
  if (activity) out.activity = activity;
  return out.character || out.mbti ? out : null;
}

/**
 * Save the card of a read the skill laid out in Muse (README "The report stays in Muse"): only the
 * card summary arrives, locked here under a key handed back and never kept, for the card picture
 * and Syncs, exactly as publish keeps it. The read itself never reaches PsycheAI.
 */
function saveCard(user, card, now = Date.now()) {
  const clean = cleanCard(card);
  if (!clean) return { ok: false, error: 'card must be the card summary of their read' };
  const cardKey = keys.newCardKey();
  store.kvSet(TABLE, user.id, { sealed: keys.lock(clean, keys.keyFrom(cardKey)), expiresAt: now + READ_DAYS * 86400000, readId: null });
  store.updateUser(user.id, { psycheAt: now });
  const image = links.cardLinks(user.id, user.id, 'psyche', 0, cardKey).image;
  return { ok: true, image, cardKey, show: 'For the chat: image is their Psyche Card as a picture. Their report was laid out in Muse and never sent to PsycheAI.' };
}

/** publish_psyche without the skill: a Psyche is made with the skill now, so nothing is checked or kept here. */
async function publish() {
  return { ok: false, error: SKILL_ONLY };
}

/** Whether there's a live card, without opening it. */
function has(userId, now = Date.now()) {
  const kept = store.kvGet(TABLE, userId);
  if (!kept) return false;
  if (kept.expiresAt < now) { store.kvDel(TABLE, userId); return false; }
  return true;
}

/**
 * The card summary for a user's latest read, if it hasn't expired and its key
 * came with the request (or is given). A Psyche Pair account's card (pair:
 * true, from a psycheai.io read joined to Pair before 16 Dec 2026) is kept as Pair
 * profiles are, since Pair matches on the server.
 */
function card(userId, now = Date.now(), key = keys.cardKeyOf(userId)) {
  if (!has(userId, now)) return null;
  const kept = store.kvGet(TABLE, userId);
  if (kept.pair) return kept.card || null;
  return kept.sealed ? keys.unlock(kept.sealed, keys.keyFrom(String(key || ''))) : null;
}

/** Cards kept readable before they were locked: gone, so nothing readable stays. */
function forgetUnlocked() {
  for (const [id, row] of store.kvAll(TABLE)) if (row && !row.sealed && !row.pair) store.kvDel(TABLE, id);
}

function sweep(now = Date.now()) {
  for (const [id, kept] of store.kvAll(TABLE)) if (kept.expiresAt < now) store.kvDel(TABLE, id);
}

module.exports = { MOTIVES, cleanMotives, cleanActivity, text, showFor, cleanCard, saveCard, READ_DAYS, fetchGuide, SKILL_ONLY, publish, summarize, card, has, forgetUnlocked, sweep };
