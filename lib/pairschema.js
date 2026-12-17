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
const PUBLIC_MOTIVATIONS = 3;     // the top 3 and the lowest one are shown with a line each; the rest count, and are never shown
// One line on each motivation, for "What I value" (16 Dec 2026, asked by Jared: "1 line elaboration on each top 3
// motivation… also add the lowest 1 motivations with an explanation"): high when it's in their top 3, low when it's last.
const MOTIVATION_LINES = {
  freedom: { high: 'Charts my own course and keeps a life of my own.', low: 'Happy to fit in with plans; I don\'t need everything my way.' },
  excitement: { high: 'Always up for something new, the bolder the better.', low: 'Not chasing thrills: I like what I know works.' },
  enjoyment: { high: 'Makes time for good food, good company and fun.', low: 'Not one to put fun first; I find it in getting things done.' },
  achievement: { high: 'Sets goals and loves seeing them through.', low: 'Not driven by ticking off goals or proving anything.' },
  influence: { high: 'Likes to lead and make things happen.', low: 'No need to be in charge or the centre of attention.' },
  security: { high: 'Builds a steady, safe base for the long run.', low: 'Comfortable with uncertainty; I don\'t need everything nailed down.' },
  'belonging and respect': { high: 'Values doing right by the people and places I belong to.', low: 'Not swayed much by what others expect.' },
  tradition: { high: 'Holds on to the customs and roots that made me.', low: 'Open to doing things my own way, whatever the custom.' },
  'caring for people close to me': { high: 'Shows up for the people I love, every time.', low: 'Care for my people quietly, rather than it driving my choices.' },
  'fairness and the wider world': { high: 'Cares about fairness and the world beyond my own circle.', low: 'Focused on my own world more than causes.' },
};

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

const PETS = ['other', 'none'];      // has a pet or not: all the pets question asks
const WORK_STATUS = ['studying', 'working'];
const WORK_KINDS = ['tech', 'finance', 'business and consulting', 'sales and marketing', 'creative and media', 'design', 'engineering',
  'science and research', 'healthcare', 'education', 'law', 'public service', 'hospitality and food', 'trades', 'running my own business', 'other'];
const QUALIFICATIONS = ['secondary', 'diploma', 'bachelor', 'master', 'doctorate'];

const READ_FIELDS = ['motivations', 'mbti', 'activity', 'travel', 'interests', 'care', 'traits'];
const STATED_FIELDS = ['pets', 'work', 'qualification'];
const SHAREABLE = [...READ_FIELDS, ...STATED_FIELDS, 'facts', 'line', 'bio'];
const SHARE = ['show', 'match'];          // Off is deleted before anything is sent, so it never arrives

// Up to 30 (16 Dec 2026, Jared: "there should be many interests… sports, politics, activities, food").
const INTERESTS_MIN = 1, INTERESTS_MAX = 30, WORD_MAX = 30;
const FACTS_MAX = 6, FACT_MAX = 100;
// Things about me as prompt and answer (16 Dec 2026, asked by Jared): the Pair skill picks the heading that fits each fact
// best, each once; all are shown, and they remove any they like. The same list is PROMPTS in pair/bin/pair.py.
// Headings that stand on their own (16 Dec 2026, Jared: "make the starting phrase more generic like 'Something I geek out
// on'… so that the sentence can start fresh"): each answer is a whole sentence, never the end of the heading's words.
const PROMPTS = ['A story I always end up telling', "A first I'm proud of", "Something I'm weirdly good at", 'Current obsession', 'Worth travelling far for',
  "The most unexpected place I've woken up", 'My happy place', 'Something I geek out on', 'Ask me about', 'Best trip so far', 'A challenge I loved', "Something I'll never stop doing"];
// The headings before then, for profiles shared with them.
const PROMPT_WAS = { 'The story I always end up telling': 'A story I always end up telling', "I'm weirdly good at": "Something I'm weirdly good at",
  'Currently obsessed with': 'Current obsession', "A thing I'll travel far for": 'Worth travelling far for', 'I geek out on': 'Something I geek out on',
  "The best trip I've taken": 'Best trip so far', 'A challenge I loved taking on': 'A challenge I loved' };
const LINE_MAX = 50, LINE_WORDS = [3, 8];      // In a few words: one line, never scored (15 Dec 2026, asked by Jared)
// About me (17 Dec 2026, asked by Jared: "a 3-5 sentence paragraph about the user, covering the user's personality, values,
// motivations, interests, passions, phrased in a positive manner"): in their own voice, first person, from the same read
// as Things about me and under the same rules; never scored, shown only after a pick, theirs to edit or remove.
const BIO_MAX = 600, BIO_SENTENCES = [3, 5];
const sentences = t => (t.match(/[^.!?]+[.!?]+(\s|$)/g) || []).length;

// ---------- about you, and who you want to meet (build steps 3 and 4, reworked 16 Dec 2026) ----------
//
// Asked by Jared, 16 Dec 2026: "split them into questions about your info vs. your preferences in a partner… reduce any
// input required until it is really critical". Two sets, both their own answers, never read or inferred
// (docs/pair-principles.md "Rules"):
//   About you: who they are. Asked once while Muse reads; on their profile beside the read, each Visible or Private.
//   Who you want: what they look for. Only who and what they're looking for are asked; ages, distance and every
//   dealbreaker start from a default and are changed any time from the matches page. Every dealbreaker starts as Nice:
//   a Must is only ever turned on by them.

const FAMILY = { both: { marriage: 'yes', kids: 'yes' }, marriage: { marriage: 'yes', kids: 'no' }, open: { marriage: 'open', kids: 'open' }, neither: { marriage: 'no', kids: 'no' } };
const DRINKING = ['never', 'sometimes', 'often'];
const SMOKING = ['no', 'sometimes', 'yes'];
const DOES = ['student', ...WORK_KINDS.filter(k => k !== 'other'), 'other'];
const POLITICS_ANSWERS = ['left', 'centre', 'right', 'none', 'private'];
const INTENTS_PAIR = ['serious', 'open', 'casual'];
const DISTANCES = [5, 10, 25, 50, 100, 0];      // km; 0 is anywhere in their city
const MUSTS = ['family', 'religion', 'drinking', 'smoking'];
const AGE_MIN = 18, AGE_MAX = 99, DISTANCE_DEFAULT = 25;
// The ages bar runs 18 to 60, and its top is "60+" (stored as AGE_MAX). Its default comes from their own age and stated
// gender (16 Dec 2026, Jared): a man's from 10 years younger to 2 years older, a woman's from 2 years younger to 10 years
// older, anyone else's 5 years either way. They drag either end; nothing is inferred.
const AGE_TOP = 60;
const AGE_DEFAULT = { man: [-10, 2], woman: [-2, 10] }, AGE_DEFAULT_ELSE = [-5, 5];
function agesDefault(age, gender) {
  const [lo, hi] = AGE_DEFAULT[gender] || AGE_DEFAULT_ELSE;
  return agesTop([Math.max(AGE_MIN, age + lo), Math.max(AGE_MIN, age + hi)]);
}
const agesTop = ([a, b]) => [Math.min(a, AGE_TOP), b >= AGE_TOP ? AGE_MAX : b];
const NAME = /^[\p{L}][\p{L}' .-]{0,29}$/u;
// Height is asked of everyone (16 Dec 2026, Jared: "Height is important, and should be in partner's preferences"), so a
// partner-height preference always has both heights to compare. Drugs is no longer asked (same day: "Remove drugs").
// Marital status (16 Dec 2026, asked by Jared: "single, divorced, separated. what else?") and the highest qualification
// (same day: "not optional") are asked of everyone.
const ABOUT_REQUIRED = ['name', 'born', 'gender', 'city', 'height', 'marital', 'religion', 'family', 'drinking', 'smoking', 'does', 'qualification'];
const MARITAL = ['never_married', 'divorced', 'separated', 'widowed'];
// "Other" for what they do opens a few words of their own (16 Dec 2026, asked by Jared): never an employer, no handle or
// address (IDENT), DOES_OTHER_MAX characters.
const DOES_OTHER_MAX = 40;
const HEIGHT_MIN = 120, HEIGHT_MAX = 230;
// Their partner's height: any (the default), taller or shorter than them, or at least / at most a height in cm. A rule,
// like a dealbreaker: lib/pairscore.js ruledOut.
const HEIGHT_RULES = ['any', 'taller', 'shorter', 'min', 'max'];
// Pets, one question in who you want (16 Dec 2026, asked by Jared: "just ask if they are open to pets or not"): "I have
// one" is kept as a third answer so "Rather not" can still leave out someone who has one.
const PET_ANSWERS = ['have', 'open', 'no'];
// Politics is not asked (16 Dec 2026, Jared: "no need to ask about politics… only if it appears in interests then show
// it"): news and politics they follow show only as an interest (current affairs), never which side they take.
const ABOUT_OPTIONAL = ['languages'];
// Languages they speak (16 Dec 2026, asked by Jared, from his questionnaire): optional, up to 5, from this list. The Pair
// skill may suggest the ones they write in themselves; they confirm. Shown as they choose, never scored.
const LANGUAGES = ['English', 'Mandarin', 'Cantonese', 'Hokkien', 'Malay', 'Indonesian', 'Tamil', 'Hindi', 'Bengali', 'Urdu', 'Punjabi',
  'Tagalog', 'Thai', 'Vietnamese', 'Burmese', 'Khmer', 'Japanese', 'Korean', 'Arabic', 'Hebrew', 'Persian', 'Turkish', 'Russian',
  'Ukrainian', 'Polish', 'German', 'Dutch', 'French', 'Spanish', 'Portuguese', 'Italian', 'Greek', 'Swedish', 'Norwegian', 'Danish', 'Finnish'];
const LANGUAGES_MAX = 5;
// Languages offered first (16 Dec 2026, Jared: "Languages is too many options now. just put the top 5 most common
// languages based on IG profile / location"): the ones they already have (from their Instagram or picked), then the
// common ones where their city is, then English and the world's most spoken, LANGUAGES_TOP in all. Every other language
// stays one tap away under More, so nobody's is missing.
const LANGUAGES_TOP = 5;
const COUNTRY_LANGUAGES = {
  SG: ['English', 'Mandarin', 'Malay', 'Tamil', 'Hokkien'], MY: ['Malay', 'English', 'Mandarin', 'Cantonese', 'Tamil'], ID: ['Indonesian', 'English', 'Mandarin'],
  PH: ['Tagalog', 'English'], TH: ['Thai', 'English'], VN: ['Vietnamese', 'English'], MM: ['Burmese', 'English'], KH: ['Khmer', 'English'],
  HK: ['Cantonese', 'English', 'Mandarin'], MO: ['Cantonese', 'Portuguese', 'Mandarin'], CN: ['Mandarin', 'Cantonese', 'English'], TW: ['Mandarin', 'Hokkien', 'English'],
  JP: ['Japanese', 'English'], KR: ['Korean', 'English'], IN: ['Hindi', 'English', 'Bengali', 'Tamil', 'Punjabi'], PK: ['Urdu', 'Punjabi', 'English'],
  BD: ['Bengali', 'English'], LK: ['Tamil', 'English'], AE: ['Arabic', 'English', 'Hindi', 'Urdu'], SA: ['Arabic', 'English'], QA: ['Arabic', 'English'],
  EG: ['Arabic', 'English'], IL: ['Hebrew', 'Arabic', 'English', 'Russian'], IR: ['Persian'], TR: ['Turkish', 'English'], RU: ['Russian', 'English'],
  UA: ['Ukrainian', 'Russian', 'English'], PL: ['Polish', 'English'], DE: ['German', 'English', 'Turkish'], AT: ['German', 'English'], CH: ['German', 'French', 'Italian', 'English'],
  NL: ['Dutch', 'English'], BE: ['Dutch', 'French', 'English'], FR: ['French', 'English', 'Arabic'], ES: ['Spanish', 'English'], PT: ['Portuguese', 'English'],
  IT: ['Italian', 'English'], GR: ['Greek', 'English'], SE: ['Swedish', 'English'], NO: ['Norwegian', 'English'], DK: ['Danish', 'English'], FI: ['Finnish', 'Swedish', 'English'],
  GB: ['English', 'Punjabi', 'Urdu', 'Polish'], IE: ['English'], US: ['English', 'Spanish', 'Mandarin', 'Tagalog', 'Vietnamese'], CA: ['English', 'French', 'Mandarin', 'Punjabi'],
  MX: ['Spanish', 'English'], BR: ['Portuguese', 'English', 'Spanish'], AR: ['Spanish', 'English'], AU: ['English', 'Mandarin', 'Arabic', 'Vietnamese', 'Cantonese'], NZ: ['English', 'Mandarin', 'Hindi'],
};
const LANGUAGES_WORLD = ['English', 'Mandarin', 'Spanish', 'Hindi', 'Arabic', 'French'];
function topLanguages(country, have = []) {
  const out = [];
  for (const l of [...have, ...(COUNTRY_LANGUAGES[country] || []), ...LANGUAGES_WORLD]) if (LANGUAGES.includes(l) && !out.includes(l)) out.push(l);
  return out.slice(0, Math.max(LANGUAGES_TOP, have.length));
}
// What they value most in a partner, up to 3 (16 Dec 2026, asked by Jared, from his questionnaire). Optional, never a
// filter or in the score: each is a broad wish for the matchmaker at the weekly drop (lib/pairdrop.js wishesFor). Physical
// attraction is their own stated wish (Jared, 16 Dec 2026: "allow physical attraction as option"); nothing ever judges
// looks to meet it, so it is never a wish for the matchmaker.
const PARTNER_VALUES = ['kindness', 'honesty', 'humour', 'loyalty', 'ambition', 'empathy', 'intelligence', 'generosity', 'adventurous',
  'stability', 'authenticity', 'reflective', 'physical attraction'];
const PARTNER_VALUES_MAX = 3;
// Their own top traits, read from their Instagram (16 Dec 2026, asked by Jared: "can we also generate based on instagram
// data what the user's top traits are, so we can match them easier?"): up to 3 from the same list as what people value
// in a partner, so a wish and a trait meet by the same word (lib/pairscore.js wanted). Muse reads all of them ("just try
// to read them by Muse. don't exclude specifically"). A hidden field (Jared: "should not appear on profile"): scored,
// never shown to anyone, so it is Private or Don't use, never Visible (HIDDEN).
const TRAITS = PARTNER_VALUES.filter(v => v !== 'physical attraction');
const TRAITS_READ = TRAITS;
const TRAITS_MAX = 3;
const HIDDEN = ['traits'];      // scored, never on a profile
// Anything else your matchmaker should know (16 Dec 2026, asked by Jared: "this is important for an AI matchmaker app";
// "if they press enter, it goes into a new entry"). Their own words, optional: up to NOTES_MAX short entries of NOTE_MAX
// characters. Never on a card and never shown to anyone; an entry with a handle, web address or call to action is
// refused (IDENT).
const NOTE_MAX = 120, NOTES_MAX = 6;
const MUST_INTO_MAX = 3;
// Answers the Pair skill may suggest from their Instagram (16 Dec 2026, asked by Jared: "as much as possible, reduce amount
// of input required"). Only where the posts show it; the page fills an unanswered question with it and they confirm it.
// Never religion, politics, drinking, smoking, kids or marriage, gender, age or who they want: those stay asked.
const SUGGESTIBLE = ['does', 'qualification', 'languages', 'city', 'pets'];
const PREFS_REQUIRED = ['seeking', 'intent', 'pets'];
// Where each answer about them starts on their profile: Visible (show) or Private (match). Name, age, gender and city
// are always on it; an optional answer may also be taken off.
// Who sees each part to begin with, in one place (16 Dec 2026, Jared: item 6 of the review): show is Visible, match is
// Private. The page starts from this and the server falls back to it. Name, age, gender and city are always visible.
const VISIBILITY = {
  // Activity and travel are counted for scoring and Private to begin with; how they show care is Visible (16 Dec 2026,
  // asked by Jared).
  line: 'show', bio: 'show', motivations: 'show', mbti: 'match', activity: 'match', travel: 'match', interests: 'show', care: 'show', traits: 'match', facts: 'show',
  pets: 'show', work: 'show', qualification: 'show',
  height: 'show', marital: 'show', religion: 'show', family: 'show', drinking: 'show', smoking: 'show', languages: 'show',
};
const ABOUT_KEYS = ['height', 'marital', 'religion', 'family', 'drinking', 'smoking', 'languages'];
const ABOUT_SHARE = Object.fromEntries(ABOUT_KEYS.map(k => [k, VISIBILITY[k]]));

/** Whole years from a birthday (YYYY-MM-DD) to now, or null. */
function ageOf(born, now = Date.now()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(born || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  const t = new Date(now);
  let age = t.getUTCFullYear() - d.getUTCFullYear();
  if (t.getUTCMonth() < d.getUTCMonth() || (t.getUTCMonth() === d.getUTCMonth() && t.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

const oneOf = (list, v) => list.includes(v);

/** About you in, the kept answers out; partial is fine (the page saves as they go). A wrong answer is dropped, never guessed. */
function validateBasics(input, now = Date.now()) {
  const b = input || {}, out = {};
  const name = clean(b.name);
  if (name && NAME.test(name) && !IDENT.test(name)) out.name = name;
  const age = ageOf(b.born, now);
  if (age !== null && age >= AGE_MIN && age <= AGE_MAX) out.born = b.born;
  if (oneOf(GENDERS, b.gender)) out.gender = b.gender;
  const city = clean(b.city).slice(0, 40);
  if (city && !IDENT.test(city)) out.city = city;
  // Their phone's position, rounded to about a kilometre (lib/places.js), only with a city and never shown to anyone.
  const place = Array.isArray(b.place) && b.place.length === 2 ? require('./places').round(b.place[0], b.place[1]) : null;
  if (place && out.city) out.place = place;
  if (oneOf(RELIGIONS, b.religion)) out.religion = b.religion;
  if (b.family in FAMILY) out.family = b.family;
  if (b.hasKids === true) out.hasKids = true;
  if (oneOf(DRINKING, b.drinking)) out.drinking = b.drinking;
  if (oneOf(SMOKING, b.smoking)) out.smoking = b.smoking;
  if (oneOf(DOES, b.does)) out.does = b.does;
  const other = clean(b.doesOther).slice(0, DOES_OTHER_MAX);
  if (out.does === 'other' && other && !IDENT.test(other)) out.doesOther = other;
  if (oneOf(MARITAL, b.marital)) out.marital = b.marital;
  if (oneOf(QUALIFICATIONS, b.qualification)) out.qualification = b.qualification;
  const height = Number(b.height);
  if (Number.isInteger(height) && height >= HEIGHT_MIN && height <= HEIGHT_MAX) out.height = height;
  const langs = [...new Set(Array.isArray(b.languages) ? b.languages.filter(l => LANGUAGES.includes(l)) : [])].slice(0, LANGUAGES_MAX);
  if (langs.length) out.languages = langs;
  const missing = ABOUT_REQUIRED.filter(k => out[k] === undefined);
  return { basics: out, missing, tooYoung: age !== null && age < AGE_MIN };
}

/** Who they want in, with every default filled from their age; only who and what they're looking for are needed. */
function validatePrefs(input, age, { fill = true, gender } = {}) {
  const p = input || {}, out = {};
  const seeking = [...new Set(Array.isArray(p.seeking) ? p.seeking.filter(g => GENDERS.includes(g)) : [])];
  if (seeking.length) out.seeking = seeking;
  if (oneOf(INTENTS_PAIR, p.intent)) out.intent = p.intent;
  const ages = Array.isArray(p.ages) ? p.ages.map(Number) : [];
  if (ages.length === 2 && ages.every(n => Number.isInteger(n) && n >= AGE_MIN && n <= AGE_MAX) && ages[0] <= ages[1]) out.ages = agesTop(ages);
  else if (fill && age) out.ages = agesDefault(age, gender);
  if (DISTANCES.includes(Number(p.distance))) out.distance = Number(p.distance);
  else if (fill) out.distance = DISTANCE_DEFAULT;
  out.must = Object.fromEntries(MUSTS.map(k => [k, !!(p.must && p.must[k] === true)]));
  if (oneOf(PET_ANSWERS, p.pets)) out.pets = p.pets;
  // An empty list is kept: they cleared the suggested ones (16 Dec 2026: the page suggests three to begin with).
  if (Array.isArray(p.partnerValues)) out.partnerValues = [...new Set(p.partnerValues.filter(v => PARTNER_VALUES.includes(v)))].slice(0, PARTNER_VALUES_MAX);
  // "I need my partner to be into …" (16 Dec 2026, asked by Jared: "ask it more like a dealbreaker"): up to 3 items
  // from the interests list, each one a match must have (lib/pairscore.js ruledOut).
  const into = [...new Set(Array.isArray(p.mustInto) ? p.mustInto.map(x => ITEM_KEY[clean(x).toLowerCase()]).filter(Boolean) : [])].slice(0, MUST_INTO_MAX);
  if (into.length) out.mustInto = into;
  const h = p.height || {}, cm = Number(h.cm);
  if (h.rule === 'taller' || h.rule === 'shorter') out.height = { rule: h.rule };
  else if ((h.rule === 'min' || h.rule === 'max') && Number.isInteger(cm) && cm >= HEIGHT_MIN && cm <= HEIGHT_MAX) out.height = { rule: h.rule, cm };
  let noteProblem = null;
  const notes = [];
  for (const x of (Array.isArray(p.note) ? p.note : p.note ? [p.note] : [])) {
    const n = clean(x).slice(0, NOTE_MAX);
    if (!n || notes.includes(n)) continue;
    if (IDENT.test(n)) { noteProblem = 'Leave out handles, web addresses and calls to action.'; continue; }
    if (notes.length < NOTES_MAX) notes.push(n);
  }
  if (notes.length) out.note = notes;
  return { prefs: out, missing: PREFS_REQUIRED.filter(k => out[k] === undefined), noteProblem };
}

/** The pets answer as the stated pets cell scoring uses (lib/pairscore.js ruledOut): "Rather not" never meets "I have one". */
const petsCell = pets => ({ have: pets === 'have' ? 'other' : 'none', ok: pets === 'no' ? 'no' : 'yes' });

/**
 * Pets, work or qualification as a scored cell, from the one place each is kept (16 Dec 2026, review item 5): their own
 * answers (about.does, about.qualification, prefs.pets) on a profile shared from the website, and only while it isn't Don't
 * use; profile.stated only on a profile built without them (the step 1 tests).
 */
function statedOf(p, k) {
  if (!p || !p.about) return (p && p.stated && p.stated[k]) || null;
  if (!p.share || !p.share[k]) return null;
  const a = p.about;
  const v = k === 'pets' ? (p.prefs && p.prefs.pets ? petsCell(p.prefs.pets) : null)
    : k === 'work' ? (a.does ? (a.does === 'student' ? { status: 'studying', kind: null } : { status: 'working', kind: WORK_KINDS.includes(a.does) ? a.does : null }) : null)
      : k === 'qualification' ? a.qualification || null : null;
  return v ? { value: v, confidence: 1, source: 'stated' } : null;
}

/** Their marriage-and-kids answer against another's: yes never meets no; "don't want kids" never meets someone who has them. */
function familyClash(x, y) {
  const fx = FAMILY[x.family], fy = FAMILY[y.family];
  if (!fx || !fy) return false;
  const opp = (a, b) => (a === 'yes' && b === 'no') || (a === 'no' && b === 'yes');
  return opp(fx.marriage, fy.marriage) || opp(fx.kids, fy.kids) || (fx.kids === 'no' && y.hasKids === true);
}
// A Must rules out a clash with their own answer: kids and marriage as above; religion a different one (unless they'd
// rather not say); drinking two steps apart; a non-smoker against any smoking.
const DEALBREAK = {
  family: familyClash,
  religion: (x, y) => x.religion !== 'prefer_not_to_say' && x.religion !== y.religion,
  drinking: (x, y) => Math.abs(DRINKING.indexOf(x.drinking) - DRINKING.indexOf(y.drinking)) >= 2,
  smoking: (x, y) => (x.smoking === 'no' && y.smoking !== 'no') || Math.abs(SMOKING.indexOf(x.smoking) - SMOKING.indexOf(y.smoking)) >= 2,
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

// How strong an interest is (16 Dec 2026, asked by Jared: "highlight or accent the strong interest vs. the normal
// interest… more nuance in the matching algo"), counted by code with fixed cut-offs, never judged by the model, as activity
// and travel are. The read gives each interest `posts` (how many of their own posts, stories and highlight items show it)
// and `years` (in how many of the last 3 years it shows). Strong: STRONG.posts or more over STRONG.years years or more, or
// STRONG.many posts. 17 Dec 2026 (asked by Jared: "just strong interests and general interests; 2 types. If the saves /
// likes / follows are a lot, it can be classified as a strong interest too"): `others` (how many of what they save, like
// and the pages they follow are about it) of STRONG.others or more is strong too; every other interest is general (no
// mark). An interest without counts (an older read) has no mark. Only the mark is kept, never the counts.
const STRENGTHS_INTEREST = ['strong'];
const STRONG = { posts: 6, years: 2, many: 10, others: 12 };
function strengthOf(x) {
  const n = Number.isInteger(x.posts) && x.posts >= 0 ? x.posts : null, y = Number.isInteger(x.years) && x.years >= 0 ? Math.min(x.years, 3) : 0;
  const o = Number.isInteger(x.others) && x.others >= 0 ? x.others : 0;
  if (n === null) return null;      // a mark is only ever worked out here, from counts
  return n >= STRONG.many || (n >= STRONG.posts && y >= STRONG.years) || o >= STRONG.others ? 'strong' : null;
}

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
    const strength = at === 'interests' ? strengthOf(x) : null;
    out.push(strength ? { word, item, strength } : { word, item });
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
    // Strong ones first, each group in the read's own order.
    const rank = t => (t.strength === 'strong' ? 0 : 1);
    const v = checkWords(read.interests.value, problems, 'interests').slice(0, INTERESTS_MAX).map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
    if (v.length >= INTERESTS_MIN) p.read.interests = cell(v, read.interests.confidence, srcOf(read.interests));
  }
  if (read.care) {
    const v = [...new Set((Array.isArray(read.care.value) ? read.care.value : []).filter(c => CARE.includes(c)))].slice(0, 2);
    if (v.length) p.read.care = cell(v, read.care.confidence, srcOf(read.care));
  }
  if (read.traits) {
    const v = [...new Set((Array.isArray(read.traits.value) ? read.traits.value : []).filter(t => TRAITS.includes(t)))].slice(0, TRAITS_MAX);
    if (v.length) p.read.traits = cell(v, read.traits.confidence, srcOf(read.traits));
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
    const named = PROMPT_WAS[f.prompt] || f.prompt;
    const prompt = PROMPTS.includes(named) && !p.facts.some(x => x.prompt === named) ? named : null;
    p.facts.push({ prompt, fact: text, kind, tags, source: f.source === 'stated' ? 'stated' : 'read' });
  }

  const line = clean(input && input.line);
  if (line) {
    const n = line.split(/\s+/).length;
    if (line.length > LINE_MAX || n < LINE_WORDS[0] || n > LINE_WORDS[1]) problems.push('the line must be ' + LINE_WORDS.join(' to ') + ' words, ' + LINE_MAX + ' characters at most');
    else if (IDENT.test(line) || FACT_NEVER.some(rx => rx.test(line)) || /["\u201c\u201d]|\b(he|she|his|her)\b/i.test(line)) problems.push('the line was left out: "' + line + '"');
    else p.line = line;
  }
  const bio = clean(input && input.bio);
  if (bio) {
    const n = sentences(bio);
    if (bio.length > BIO_MAX || n < BIO_SENTENCES[0] || n > BIO_SENTENCES[1]) problems.push('About me must be ' + BIO_SENTENCES.join(' to ') + ' sentences, ' + BIO_MAX + ' characters at most');
    else if (IDENT.test(bio) || FACT_NEVER.some(rx => rx.test(bio)) || /["\u201c\u201d]|\b(he|she|his|her|him)\b/i.test(bio)) problems.push('About me was left out: it named someone or something kept off a profile');
    else p.bio = bio;
  }
  const present = new Set([...Object.keys(p.read), ...Object.keys(p.stated), ...(p.facts.length ? ['facts'] : []), ...(p.line ? ['line'] : []), ...(p.bio ? ['bio'] : [])]);
  for (const k of SHAREABLE) if (present.has(k)) p.share[k] = SHARE.includes(share[k]) ? share[k] : VISIBILITY[k] || 'match';
  for (const k of HIDDEN) if (p.share[k] === 'show') p.share[k] = 'match';
  return { profile: p, problems };
}

// ---------- what another person may see ----------

/**
 * What one person's profile shows another, by stage: 'drop' (fields set to Show, top 3 motivations only), 'picked'
 * (the same, plus Things about me if shown). Match only and private values never appear; the explainer sees only this.
 */
function visible(profile, stage = 'drop') {
  const out = {};
  const shown = k => !HIDDEN.includes(k) && profile.share && profile.share[k] === 'show';
  for (const k of READ_FIELDS) {
    const c = profile.read[k];
    if (!c || !shown(k)) continue;
    out[k] = k === 'motivations' ? c.value.slice(0, PUBLIC_MOTIVATIONS) : k === 'mbti' ? mbtiShown(c.value) : c.value;
    if (k === 'motivations') out.motivationLow = c.value[c.value.length - 1];
  }
  for (const k of STATED_FIELDS) { const c = statedOf(profile, k); if (c && shown(k)) out[k] = k === 'pets' ? c.value.have : c.value; }
  if (stage === 'picked' && shown('facts') && profile.facts.length) out.facts = profile.facts.map(f => (f.prompt ? { prompt: f.prompt, fact: f.fact } : f.fact));
  if (stage === 'picked' && shown('line') && profile.line) out.line = profile.line;      // after a pick, as Things about me
  if (stage === 'picked' && shown('bio') && profile.bio) out.bio = profile.bio;          // the same
  return out;
}

/** ENTP: every letter as read (16 Dec 2026, asked by Jared: "show the actual letters"). A slight one still never counts in
 * scoring (lib/pairscore.js): it means balanced between the two. */
const mbtiShown = v => Object.keys(MBTI_PAIRS).map(k => v[k].letter).join('');

module.exports = {
  TRAITS, TRAITS_READ, TRAITS_MAX, HIDDEN, MOTIVATION_WORDS, MOTIVATION_LINES, MARITAL, DOES_OTHER_MAX, PROMPT_WAS, MOTIVATIONS, PUBLIC_MOTIVATIONS, INTEREST_GROUPS, INTEREST_ITEMS, FACT_KINDS, CARE, MBTI_PAIRS, STRENGTHS,
  PETS, WORK_STATUS, WORK_KINDS, QUALIFICATIONS, READ_FIELDS, STATED_FIELDS, SHAREABLE, FACTS_MAX, FACT_MAX, LINE_MAX, BIO_MAX, BIO_SENTENCES, PROMPTS,
  activityFrom, travelFrom, validatePairProfile, topLanguages, LANGUAGES_TOP, strengthOf, STRONG, STRENGTHS_INTEREST, agesDefault, AGE_TOP, validateBasics, validatePrefs, ageOf, DEALBREAK, familyClash, FAMILY, DRINKING, SMOKING, DOES, INTENTS_PAIR, DISTANCES, POLITICS_ANSWERS, MUSTS, VISIBILITY, ABOUT_KEYS, HEIGHT_RULES, HEIGHT_MIN, HEIGHT_MAX, ABOUT_REQUIRED, ABOUT_OPTIONAL, PREFS_REQUIRED, PET_ANSWERS, petsCell, ABOUT_SHARE, ITEM_KEY, LANGUAGES, LANGUAGES_MAX, PARTNER_VALUES, PARTNER_VALUES_MAX, NOTE_MAX, NOTES_MAX, MUST_INTO_MAX, INTERESTS_MAX, SUGGESTIBLE, visible, statedOf, mbtiShown, IDENT, FACT_NEVER, POLITICS, MOTIVATORS,
};
