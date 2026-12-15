// Psyche Pair from the website: the profile (PLAN.md "Psyche Pair from the website", build step 1).
//
// The single source for Pair's fields, as lib/schema.js is for the Muse connector's Pair, which is switched off in
// build step 6. docs/pair-principles.md says why each field exists; this file says what it holds.
//
// A profile is what the user pressed Share on: the read the Pair skill made in Muse (six fields and up to 3 facts),
// what they answered on the website, and their Show / Match only / Off choice per field. A field set to Off never
// reaches here. Every cell is { value, confidence, source }: source 'read' (the Pair skill) or 'stated' (they
// answered or changed it); a stated cell has confidence 1.
//
// Activity and travel arrive as counts, never as a value: the value is worked out here from fixed cut-offs, so the
// same posts always give the same value and the model never judges a scale.

const { MOTIVATORS, GENDERS, RELIGIONS } = require('./schema');

// ---------- the lists ----------

// Schwartz's ten values in their order around his circle (lib/schema.js MOTIVATORS), in the words Pair shows.
const MOTIVATION_WORDS = {
  freedom: 'self-direction', excitement: 'stimulation', enjoyment: 'hedonism', achievement: 'achievement', influence: 'power',
  security: 'security', 'belonging and respect': 'conformity', tradition: 'tradition',
  'caring for people close to me': 'benevolence', 'fairness and the wider world': 'universalism',
};
const MOTIVATIONS = Object.keys(MOTIVATION_WORDS);
const PUBLIC_MOTIVATIONS = 3;     // the rest are private: they count, and are never shown

const INTEREST_GROUPS = {
  sport: ['tennis', 'golf', 'running', 'gym', 'yoga', 'pilates', 'cycling', 'swimming', 'football', 'basketball', 'badminton', 'padel', 'pickleball', 'climbing', 'martial arts', 'dance'],
  outdoors: ['hiking', 'camping', 'diving', 'surfing', 'skiing', 'sailing', 'nature', 'gardening'],
  travel: ['travel', 'road trips', 'theme parks'],
  'food and drink': ['food', 'cooking', 'baking', 'street food', 'fine dining', 'coffee', 'tea', 'wine', 'cocktails', 'craft beer'],
  culture: ['musicals', 'theatre', 'live music', 'film', 'TV series', 'books', 'art', 'museums', 'history', 'photography', 'comedy', 'writing', 'anime', 'fashion', 'design', 'architecture'],
  'making music': ['playing music', 'singing', 'DJing'],
  games: ['gaming', 'board games', 'puzzles', 'chess'],
  ideas: ['technology', 'AI', 'space', 'science', 'cars', 'startups', 'investing', 'current affairs', 'philosophy', 'psychology', 'languages'],
  causes: ['animals', 'dogs', 'cats', 'volunteering', 'environment', 'community'],
  wellbeing: ['wellness', 'meditation', 'festivals'],
};
const INTEREST_ITEMS = Object.values(INTEREST_GROUPS).flat();
const ITEM_KEY = Object.fromEntries(INTEREST_ITEMS.map(i => [i.toLowerCase(), i]));

const FACT_KINDS = ['achievement', 'adventure', 'creative', 'culture', 'fitness and sports', 'caring', 'learning', 'faith'];
const CARE = ['time together', 'words', 'gifts', 'doing things for people'];
const MBTI_PAIRS = { ei: ['E', 'I'], ns: ['N', 'S'], tf: ['T', 'F'], jp: ['J', 'P'] };
const STRENGTHS = ['slight', 'moderate', 'clear'];

const PETS = ['dog', 'cat', 'other', 'none'];
const WORK_STATUS = ['studying', 'working'];
const WORK_KINDS = ['tech', 'finance', 'business and consulting', 'sales and marketing', 'creative and media', 'design', 'engineering',
  'science and research', 'healthcare', 'education', 'law', 'public service', 'hospitality and food', 'trades', 'running my own business', 'other'];
const QUALIFICATIONS = ['secondary', 'diploma', 'bachelor', 'master', 'doctorate'];

const READ_FIELDS = ['motivations', 'mbti', 'activity', 'travel', 'interests', 'care'];
const STATED_FIELDS = ['pets', 'work', 'qualification'];
const SHAREABLE = [...READ_FIELDS, ...STATED_FIELDS, 'facts', 'line'];
const SHARE = ['show', 'match'];          // Off is deleted before anything is sent, so it never arrives

const INTERESTS_MIN = 1, INTERESTS_MAX = 20, WORD_MAX = 30;
const FACTS_MAX = 3, FACT_MAX = 100;
const LINE_MAX = 50, LINE_WORDS = [3, 8];      // In a few words: one line, never scored (15 Dec 2026, asked by Jared)

// ---------- the basics and dealbreakers, answered on the website (build step 3) ----------
//
// Everything here is their own answer, never read or inferred (docs/pair-principles.md "Rules"). The basics decide who
// can meet whom (filters both ways); each dealbreaker is Must or Nice: a Must rules out anyone whose answer clashes
// with theirs, a Nice is only shown. Height, politics and drugs are optional and never a filter.

const INTENTS_PAIR = ['serious', 'open', 'casual'];
const PACES = ['now', 'slow'];
const DISTANCES = [5, 10, 25, 50, 100, 0];      // km; 0 is anywhere in their city
const DEALBREAKERS = {
  kids: { have: ['yes', 'no'], want: ['yes', 'open', 'no'] },
  marriage: ['yes', 'open', 'no'],
  religion: RELIGIONS,
  faith: ['not', 'some', 'very'],              // how much religion matters to them
  drinking: ['never', 'sometimes', 'often'],
  smoking: ['no', 'sometimes', 'yes'],
};
const POLITICS_ANSWERS = ['left', 'centre', 'right', 'none', 'private'];
const DRUGS = ['never', 'sometimes', 'private'];
const AGE_MIN = 18, AGE_MAX = 99;
const NAME = /^[\p{L}][\p{L}' .-]{0,29}$/u;
const HANDLE = /^[a-z0-9._]{1,30}$/;
const BASICS_REQUIRED = ['name', 'age', 'gender', 'seeking', 'ages', 'city', 'distance', 'intent', 'pace', 'kids', 'marriage', 'religion', 'drinking', 'smoking', 'handle'];

const oneOf = (list, v) => (list.includes(v) ? v : undefined);
const must = x => !!(x && x.must === true);

/**
 * Their answers in, the kept answers out. Partial is fine (the page saves as they go); `missing` lists what Share still
 * needs. A wrong answer is dropped, never guessed.
 */
function validateBasics(input) {
  const b = input || {}, out = {};
  const name = clean(b.name);
  if (name && NAME.test(name) && !IDENT.test(name)) out.name = name;
  const age = Number(b.age);
  if (Number.isInteger(age) && age >= AGE_MIN && age <= AGE_MAX) out.age = age;
  if (oneOf(GENDERS, b.gender)) out.gender = b.gender;
  const seeking = [...new Set(Array.isArray(b.seeking) ? b.seeking.filter(g => GENDERS.includes(g)) : [])];
  if (seeking.length) out.seeking = seeking;
  const ages = Array.isArray(b.ages) ? b.ages.map(Number) : [];
  if (ages.length === 2 && ages.every(n => Number.isInteger(n) && n >= AGE_MIN && n <= AGE_MAX) && ages[0] <= ages[1]) out.ages = ages;
  const city = clean(b.city).slice(0, 40);
  if (city && !IDENT.test(city)) out.city = city;
  if (DISTANCES.includes(Number(b.distance))) out.distance = Number(b.distance);
  if (oneOf(INTENTS_PAIR, b.intent)) out.intent = b.intent;
  if (oneOf(PACES, b.pace)) out.pace = b.pace;
  if (b.kids && oneOf(DEALBREAKERS.kids.have, b.kids.have) && oneOf(DEALBREAKERS.kids.want, b.kids.want)) out.kids = { have: b.kids.have, want: b.kids.want, must: must(b.kids) };
  for (const k of ['marriage', 'drinking', 'smoking']) if (b[k] && oneOf(DEALBREAKERS[k], b[k].value)) out[k] = { value: b[k].value, must: must(b[k]) };
  if (b.religion && oneOf(RELIGIONS, b.religion.value) && oneOf(DEALBREAKERS.faith, b.religion.matters)) out.religion = { value: b.religion.value, matters: b.religion.matters, must: must(b.religion) };
  const height = Number(b.height);
  if (Number.isInteger(height) && height >= 120 && height <= 230) out.height = height;
  if (oneOf(POLITICS_ANSWERS, b.politics)) out.politics = b.politics;
  if (oneOf(DRUGS, b.drugs)) out.drugs = b.drugs;
  const handle = clean(b.handle).replace(/^@/, '').toLowerCase();
  if (HANDLE.test(handle)) out.handle = handle;     // revealed only on a mutual yes
  // Pets, work and qualification are answered here too, and shared from the review screen like the read's fields.
  if (b.pets && PETS.includes(b.pets.have) && ['yes', 'no'].includes(b.pets.ok)) out.pets = { have: b.pets.have, ok: b.pets.ok };
  if (b.work && WORK_STATUS.includes(b.work.status)) out.work = { status: b.work.status, kind: WORK_KINDS.includes(b.work.kind) ? b.work.kind : null };
  if (QUALIFICATIONS.includes(b.qualification)) out.qualification = b.qualification;
  return { basics: out, missing: BASICS_REQUIRED.filter(k => out[k] === undefined) };
}

// Whether two answers to a dealbreaker clash: kids and marriage only yes against no ("open" fits both); drinking and
// smoking two steps apart, or a non-smoker against any smoking; religion a different one, when it matters to them.
const DEALBREAK = {
  kids: (x, y) => (x.want === 'yes' && y.want === 'no') || (x.want === 'no' && (y.want === 'yes' || y.have === 'yes')),
  marriage: (x, y) => (x.value === 'yes' && y.value === 'no') || (x.value === 'no' && y.value === 'yes'),
  religion: (x, y) => x.matters !== 'not' && x.value !== 'prefer_not_to_say' && x.value !== y.value,
  drinking: (x, y) => Math.abs(DEALBREAKERS.drinking.indexOf(x.value) - DEALBREAKERS.drinking.indexOf(y.value)) >= 2,
  smoking: (x, y) => (x.value === 'no' && y.value !== 'no') || Math.abs(DEALBREAKERS.smoking.indexOf(x.value) - DEALBREAKERS.smoking.indexOf(y.value)) >= 2,
};

// ---------- the counted scales (docs/pair-principles.md; PLAN.md has Jared's values they were set from) ----------

/** Activity from the kinds of sport and outdoors they did themselves in the last 3 years, and how often. */
function activityFrom(counts) {
  const kinds = Object.values(counts && counts.kinds || {}).filter(d => Number.isFinite(d) && d > 0);
  const months = Math.min(36, Math.max(1, Number(counts && counts.months) || 36));
  const n = kinds.length;
  const base = n === 0 ? 1 : n === 1 ? 2 : n <= 3 ? 3 : n <= 5 ? 4 : 5;
  const perMonth = kinds.reduce((a, b) => a + b, 0) / months;
  return Math.min(5, base + (n > 0 && perMonth >= 2 ? 1 : 0));
}

/** Travel from trips a year, averaged over the last 3 years shown. */
function travelFrom(counts) {
  const years = Object.entries(counts && counts.trips || {}).filter(([y, n]) => /^\d{4}$/.test(y) && Number.isFinite(n) && n >= 0)
    .sort((a, b) => b[0] - a[0]).slice(0, 3);
  if (!years.length) return null;
  const avg = years.reduce((s, [, n]) => s + n, 0) / years.length;
  return avg < 0.5 ? 1 : avg < 1.5 ? 2 : avg < 2.5 ? 3 : avg < 4.5 ? 4 : 5;
}

// ---------- what free words may never carry (interests and Things about me) ----------

// Names, handles, addresses, numbers and other people's calls to action never leave Muse; the server checks again.
const IDENT = /@[a-z0-9_.]{2,}|https?:\/\/|www\.|\.(com|io|net|org|sg)\b|\b\d{6,}\b|\b(dm|follow|subscribe|link in bio|use code|click|swipe up)\b/i;
// Never in a fact: people in their life, family events and relationships, health, looks, weight or diet. Their own work may be
// described, never named, and a place only by area (16 Dec 2026, Jared): READ.md says so; names and addresses are caught by IDENT.
// Politics may be a fact (16 Dec 2026, Jared), untagged like faith: it never counts and never fills the politics question.
const POLITICS = /\b(politic\w*|election\w*|vot\w*|protest\w*|impeach\w*|democra\w*|parliament\w*|party member)\b/i;
const FACT_NEVER = [
  /\b(wife|husband|boyfriend|girlfriend|partner|fianc[eé]e?|ex|son|daughter|baby|babies|kids?|children|mum|mom|dad|father|mother|brother|sister|cousin|grand\w*|friends?|colleagues?|boss|wedding|engage\w*|divorc\w*|pregnan\w*|funeral|passed away)\b/i,
  /\b(hospital|surgery|cancer|diagnos\w*|therap\w*|depress\w*|anxiety|illness|disab\w*|rehab|medic\w*)\b/i,
  /\b(weight|kg|kilos?|pounds|lbs|diet\w*|fasting|calories|body|abs|looks?|pretty|handsome|beautiful)\b/i,
];

const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// ---------- checking a shared profile ----------

const num = (x, lo, hi) => (Number.isFinite(x) && x >= lo && x <= hi ? x : null);
const confOf = (c, source) => (source === 'stated' ? 1 : num(Number(c), 0.3, 1) || 0.5);
const cell = (value, c, source) => ({ value, confidence: confOf(c, source), source });

function checkWords(list, problems, at) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    const word = clean(x && x.word).slice(0, WORD_MAX);
    if (!word) continue;
    if (IDENT.test(word)) { problems.push(at + ': "' + word + '" looks like a handle, address or call to action'); continue; }
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const item = ITEM_KEY[clean(x.item).toLowerCase()] || ITEM_KEY[key] || null;
    out.push({ word, item });
  }
  return out;
}

/**
 * A shared profile in, the stored profile and what was dropped out. Unknown keys are dropped, Off fields never
 * arrive, counted scales are worked out here, and free words and facts are checked again.
 */
function validatePairProfile(input) {
  const problems = [];
  const read = (input && input.read) || {}, stated = (input && input.stated) || {}, share = (input && input.share) || {};
  const p = { read: {}, stated: {}, facts: [], share: {} };
  const srcOf = c => (c && c.source === 'stated' ? 'stated' : 'read');

  if (read.motivations) {
    const v = Array.isArray(read.motivations.value) ? read.motivations.value.map(clean) : [];
    if (v.length === MOTIVATIONS.length && new Set(v).size === v.length && v.every(m => MOTIVATIONS.includes(m))) p.read.motivations = cell(v, read.motivations.confidence, srcOf(read.motivations));
    else problems.push('motivations: all ten, each once, in order');
  }
  if (read.mbti) {
    const v = {}, given = read.mbti.value || {};
    for (const [k, letters] of Object.entries(MBTI_PAIRS)) {
      const g = given[k];
      if (g && letters.includes(g.letter) && STRENGTHS.includes(g.strength)) v[k] = { letter: g.letter, strength: g.strength };
    }
    if (Object.keys(v).length === 4) p.read.mbti = cell(v, read.mbti.confidence, srcOf(read.mbti));
    else problems.push('mbti: each of the four letters with its strength');
  }
  if (read.activity) {
    const v = srcOf(read.activity) === 'stated' && !read.activity.counts ? num(read.activity.value, 1, 5) : activityFrom(read.activity.counts);
    if (v) p.read.activity = cell(v, read.activity.confidence, srcOf(read.activity));
  }
  if (read.travel) {
    const v = srcOf(read.travel) === 'stated' && !read.travel.counts ? num(read.travel.value, 1, 5) : travelFrom(read.travel.counts);
    if (v) p.read.travel = cell(v, read.travel.confidence, srcOf(read.travel));
    // The journeys the count came from (16 Dec 2026): month and country, for them to check; never shown to anyone else.
    const js = read.travel.counts && Array.isArray(read.travel.counts.journeys) ? read.travel.counts.journeys : [];
    if (v && js.length) p.read.travel.journeys = js.filter(x => x && /^\d{4}-\d\d$/.test(x.when) && typeof x.where === 'string' && x.where.length <= 40 && !IDENT.test(x.where))
      .slice(0, 60).map(x => ({ when: x.when, where: clean(x.where) }));
    else if (srcOf(read.travel) !== 'stated') problems.push('travel: trips per year are needed');
  }
  if (read.interests) {
    const v = checkWords(read.interests.value, problems, 'interests').slice(0, INTERESTS_MAX);
    if (v.length >= INTERESTS_MIN) p.read.interests = cell(v, read.interests.confidence, srcOf(read.interests));
  }
  if (read.care) {
    const v = [...new Set((Array.isArray(read.care.value) ? read.care.value : []).filter(c => CARE.includes(c)))].slice(0, 2);
    if (v.length) p.read.care = cell(v, read.care.confidence, srcOf(read.care));
  }

  if (stated.pets && PETS.includes(stated.pets.have) && ['yes', 'no'].includes(stated.pets.ok)) p.stated.pets = cell({ have: stated.pets.have, ok: stated.pets.ok }, 1, 'stated');
  if (stated.work && WORK_STATUS.includes(stated.work.status)) {
    p.stated.work = cell({ status: stated.work.status, kind: WORK_KINDS.includes(stated.work.kind) ? stated.work.kind : null }, 1, 'stated');
  }
  if (QUALIFICATIONS.includes(stated.qualification)) p.stated.qualification = cell(stated.qualification, 1, 'stated');

  for (const f of (Array.isArray(input && input.facts) ? input.facts : []).slice(0, FACTS_MAX)) {
    const text = clean(f && f.fact);
    if (!text) continue;
    if (text.length > FACT_MAX) { problems.push('a fact is over ' + FACT_MAX + ' characters'); continue; }
    if (IDENT.test(text) || FACT_NEVER.some(rx => rx.test(text))) { problems.push('a fact was left out: "' + text + '"'); continue; }
    const kind = FACT_KINDS.includes(f.kind) ? f.kind : null;
    if (!kind) { problems.push('a fact needs a kind'); continue; }
    // A faith fact gets no tags and never counts (docs/pair-principles.md "Sharing").
    const tags = kind === 'faith' || POLITICS.test(text) ? [] : checkWords(f.tags, problems, 'a fact\'s tags').slice(0, 3);
    p.facts.push({ fact: text, kind, tags, source: f.source === 'stated' ? 'stated' : 'read' });
  }

  const line = clean(input && input.line);
  if (line) {
    const n = line.split(/\s+/).length;
    if (line.length > LINE_MAX || n < LINE_WORDS[0] || n > LINE_WORDS[1]) problems.push('the line must be ' + LINE_WORDS.join(' to ') + ' words, ' + LINE_MAX + ' characters at most');
    else if (IDENT.test(line) || FACT_NEVER.some(rx => rx.test(line)) || /["\u201c\u201d]|\b(he|she|his|her)\b/i.test(line)) problems.push('the line was left out: "' + line + '"');
    else p.line = line;
  }
  const present = new Set([...Object.keys(p.read), ...Object.keys(p.stated), ...(p.facts.length ? ['facts'] : []), ...(p.line ? ['line'] : [])]);
  for (const k of SHAREABLE) if (present.has(k)) p.share[k] = SHARE.includes(share[k]) ? share[k] : 'match';
  return { profile: p, problems };
}

// ---------- what another person may see ----------

/**
 * What one person's profile shows another, by stage: 'drop' (fields set to Show, top 3 motivations only), 'picked'
 * (the same, plus Things about me if shown). Match only and private values never appear; the explainer sees only this.
 */
function visible(profile, stage = 'drop') {
  const out = {};
  const shown = k => profile.share && profile.share[k] === 'show';
  for (const k of READ_FIELDS) {
    const c = profile.read[k];
    if (!c || !shown(k)) continue;
    out[k] = k === 'motivations' ? c.value.slice(0, PUBLIC_MOTIVATIONS) : k === 'mbti' ? mbtiShown(c.value) : c.value;
  }
  for (const k of STATED_FIELDS) if (profile.stated[k] && shown(k)) out[k] = k === 'pets' ? profile.stated.pets.value.have : profile.stated[k].value;
  if (stage === 'picked' && shown('facts') && profile.facts.length) out.facts = profile.facts.map(f => f.fact);
  if (stage === 'picked' && shown('line') && profile.line) out.line = profile.line;      // after a pick, as Things about me
  return out;
}

/** ENxP: a slight letter shows as x. */
const mbtiShown = v => Object.keys(MBTI_PAIRS).map(k => (v[k].strength === 'slight' ? 'x' : v[k].letter)).join('');

module.exports = {
  MOTIVATION_WORDS, MOTIVATIONS, PUBLIC_MOTIVATIONS, INTEREST_GROUPS, INTEREST_ITEMS, FACT_KINDS, CARE, MBTI_PAIRS, STRENGTHS,
  PETS, WORK_STATUS, WORK_KINDS, QUALIFICATIONS, READ_FIELDS, STATED_FIELDS, SHAREABLE, FACTS_MAX, FACT_MAX, LINE_MAX,
  activityFrom, travelFrom, validatePairProfile, validateBasics, DEALBREAK, DEALBREAKERS, INTENTS_PAIR, PACES, DISTANCES, POLITICS_ANSWERS, DRUGS, BASICS_REQUIRED, ITEM_KEY, visible, mbtiShown, IDENT, FACT_NEVER, POLITICS, MOTIVATORS,
};
