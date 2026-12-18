// Sample profiles for testing Psyche Pair's matching with a real account (16 Dec 2026, asked by Jared: "are you able
// to create a number of sample profiles for me to test out and go through the matching algo with my account?").
//
// Only a tester can make them (PSYCHE_PAIR_TESTERS, a list of emails, or anyone on a dev server), and they are made
// around that tester: their city, the people they want to meet, their ages. Each belongs to its tester alone
// (pairWeb.sample.owner): it is only ever in its tester's pool, never in anyone else's, and never gets a drop of its own.
// Most are built to pass the rules, at different strengths of fit; one for each rule is built to fail it, so the
// tester's "How matching saw them" panel shows every rule at work. Some say yes back when picked, so a mutual yes can be
// tried. Their photos are drawn, never of a real person, and marked Sample. Nothing here is
// read from anyone: names, answers and the lines about them are made up from fixed lists.

const store = require('./store');
const P = require('./pairschema');
const characters = require('./characters');

const NAMES = {
  woman: ['Maya', 'Chloe', 'Aisha', 'Sofia', 'Lena', 'Priya', 'Hana', 'Zoe', 'Nadia', 'Clara', 'Mei', 'Ines', 'Freya', 'Lucia', 'Anya', 'Rosa', 'Elif', 'Tara'],
  man: ['Ethan', 'Ravi', 'Marcus', 'Daniel', 'Kenji', 'Omar', 'Lucas', 'Aaron', 'Theo', 'Leo', 'Jun', 'Mateo', 'Felix', 'Arjun', 'Hugo', 'Ben', 'Idris', 'Noah'],
  nonbinary: ['Rowan', 'Sky', 'Kai', 'Jules', 'Remy', 'Ari', 'Sage', 'Quinn', 'Eden', 'Noor', 'Rio', 'Wren', 'Ash', 'Bay', 'Lux', 'Max', 'Nico', 'Robin'],
};
// Made-up lines, written as the read writes them (17 Dec 2026): third person, never anyone real.
const CHAR_WHYS = ['Plans every weekend to the hour and still makes room for one more idea.', 'Quietly steady: the one who turns up early and stays to help.',
  'Always first to try the new thing, and brings everyone along.', 'Curious about how everything works, and happy to explain it.'];
// Signature patterns, two each (18 Dec 2026), in the report's naming, written for a match to read.
const PATTERNS = [['The weekend planner', 'Turns a free Saturday into a plan, and always leaves room for friends to join.'],
  ['The quiet finisher', 'Starts fewer things than most and sees nearly all of them through.'],
  ['The open door', 'Hosts often and makes new people feel like regulars by the second visit.'],
  ['The curious tinkerer', 'Takes things apart to see how they work, then teaches whoever is around.'],
  ['The steady anchor', 'Keeps the same routines for years, and is the one friends call first.']];
const DETAILS = [item => `Comes back to ${item} most weeks, and has for a few years now.`, item => `Has put real hours into ${item} since 2023.`,
  item => `Plans trips and weekends around ${item}.`];
// A top interest's heading, its theme broader than the word, as a read gives it (19 Dec 2026).
const HEADS = { ramen: 'Japanese food', 'les mis': 'Musical theatre', 'formula 1': 'Motorsport', tennis: 'Racket sports', padel: 'Racket sports', badminton: 'Racket sports' };
const GROUP_HEADS = { sport: 'Sport and training', outdoors: 'The outdoors', travel: 'Travel', 'food and drink': 'Food and eating out', culture: 'Arts and culture',
  'making music': 'Making music', games: 'Games and puzzles', ideas: 'Ideas and tech', causes: 'Causes they care about', wellbeing: 'Wellbeing' };
const headOf = t => HEADS[t.word.toLowerCase()] || GROUP_HEADS[Object.keys(P.INTEREST_GROUPS).find(g => P.INTEREST_GROUPS[g].includes(t.item))] || t.word.charAt(0).toUpperCase() + t.word.slice(1);
const COLOURS = ['#1e4d3a', '#e7b8a8', '#c9d6c4', '#4f6f5f', '#b9a48a', '#8fa9a0'];

// Each plan says what the sample is for. "fails" is the rule it is built to break, as ruledOut names it.
const PLANS = [
  { plan: 'close', likesBack: true }, { plan: 'close', likesBack: false }, { plan: 'close', likesBack: true },
  { plan: 'good', likesBack: true }, { plan: 'good', likesBack: false }, { plan: 'good', likesBack: true }, { plan: 'good', likesBack: false },
  { plan: 'fair', likesBack: false }, { plan: 'fair', likesBack: true }, { plan: 'fair', likesBack: false },
  { plan: 'opposite', likesBack: false },
  { plan: 'fails', fails: 'age' }, { plan: 'fails', fails: 'city' }, { plan: 'fails', fails: 'seeking' }, { plan: 'fails', fails: 'intent' },
  { plan: 'fails', fails: 'smoking' }, { plan: 'fails', fails: 'distance' },
];
const COUNT = PLANS.length;

/** A seeded random number generator, so the same tester always gets the same samples. */
function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
function shuffle(r, list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const pairOf = u => (u && u.pairWeb) || {};

/** Whether this signed-in person may make samples and see how matching scored them. */
function isTester(user) {
  if (!user) return false;
  if (process.env.PSYCHE_DEV) return true;
  const list = String(process.env.PSYCHE_PAIR_TESTERS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  const email = (store.emailOf(user.id) || '').toLowerCase();
  return !!email && list.includes(email);
}

const isSample = u => !!pairOf(u).sample;
const samplesOf = ownerId => store.allUsers().filter(u => pairOf(u).sample && pairOf(u).sample.owner === ownerId);

/** Born on 1 June of the year that makes them this age now. */
const bornFor = (age, now) => `${new Date(now).getUTCFullYear() - age - (new Date(now).getUTCMonth() < 5 ? 1 : 0)}-06-01`;

/** A height that meets the tester's own height rule, if they set one. */
function heightFor(r, gender, rule, mine) {
  const base = gender === 'man' ? 170 + Math.floor(r() * 18) : 155 + Math.floor(r() * 18), k = Math.floor(r() * 10);
  if (!rule || rule.rule === 'any') return base;
  if (rule.rule === 'taller' && mine) return Math.min(P.HEIGHT_MAX, mine + 3 + k);
  if (rule.rule === 'shorter' && mine) return Math.max(P.HEIGHT_MIN, mine - 3 - k);
  if (rule.rule === 'min') return Math.min(P.HEIGHT_MAX, rule.cm + k);
  if (rule.rule === 'max') return Math.max(P.HEIGHT_MIN, rule.cm - k);
  return base;
}

/** One sample's answers, read and wants, built around the tester's own profile. */
function build(tester, spec, i, now) {
  const r = rng(tester.id + ':' + i);
  const mine = pairOf(tester).profile, a = P.aboutOf(mine).about, w = mine.prefs || {};
  const seeking = (w.seeking && w.seeking.length ? w.seeking : ['woman', 'man']);
  const myAge = P.ageOf(a.born, now) || 30, ages = w.ages || [Math.max(18, myAge - 5), myAge + 5];
  let gender = seeking[i % seeking.length];
  const top = Math.max(ages[0], Math.min(ages[1], P.AGE_TOP));   // 60+ on the bar
  let age = ages[0] + Math.floor(r() * (Math.max(1, top - ages[0]) + 1));
  let city = a.city, place = a.place ? [Math.round((a.place[0] + (r() - 0.5) * 0.08) * 100) / 100, Math.round((a.place[1] + (r() - 0.5) * 0.08) * 100) / 100] : undefined;
  const myWords = (mine.read.interests && mine.read.interests.value) || [];
  const myItems = new Set(myWords.map(t => t.item).filter(Boolean));
  const myMot = (mine.read.motivations && mine.read.motivations.value) || P.MOTIVATIONS;

  // How close the read is to theirs: the same values in nearly the same order, then further apart.
  const shared = { close: 4, good: 3, fair: 1, opposite: 0, fails: 2 }[spec.plan];
  let motivations;
  if (spec.plan === 'opposite') motivations = myMot.slice().reverse();
  else {
    const swaps = { close: 1, good: 2, fair: 4, fails: 2 }[spec.plan];
    motivations = myMot.slice();
    for (let s = 0; s < swaps; s++) { const k = Math.floor(r() * 8); [motivations[k], motivations[k + 2]] = [motivations[k + 2], motivations[k]]; }
  }
  const words = [].concat(shuffle(r, myWords.filter((t, j, all) => all.findIndex(u => u.word.toLowerCase() === t.word.toLowerCase()) === j)).slice(0, shared)
    .map(t => ({ word: t.word, item: t.item || null }))).filter((t, j, all) => all.findIndex(u => u.word.toLowerCase() === t.word.toLowerCase()) === j);
  for (const item of shuffle(r, P.INTEREST_ITEMS)) {
    if (words.length >= 15) break;
    if (!words.some(t => t.item === item || t.word.toLowerCase() === item.toLowerCase())) words.push({ word: item, item });
  }
  // How strong each is, as counts the read would give (P.strengthOf): close and good samples share the tester's strong ones
  // as strong; the rest a mix of strong and general.
  const myStrong = new Set(myWords.filter(t => t.strength === 'strong').map(t => t.word.toLowerCase()));
  const COUNTS = { strong: { posts: 12, years: 3 }, plain: { posts: 3, years: 2 }, liked: { posts: 0, years: 1, others: 4 } };
  for (const t of words) {
    const x = r(), k = myStrong.has(t.word.toLowerCase()) && (spec.plan === 'close' || spec.plan === 'good') ? 'strong' : x < 0.25 ? 'strong' : x < 0.75 ? 'plain' : 'liked';
    Object.assign(t, COUNTS[k]);
  }
  const sameLevel = v => Math.max(1, Math.min(5, v + (spec.plan === 'opposite' ? (v > 2 ? -3 : 3) : spec.plan === 'fair' ? (r() < 0.5 ? -1 : 1) : 0)));
  const myAct = mine.read.activity ? mine.read.activity.value : 3, myTrv = mine.read.travel ? mine.read.travel.value : 3;
  const kinds = shuffle(r, [...P.INTEREST_GROUPS.sport]).slice(0, [0, 0, 1, 2, 4, 6][sameLevel(myAct)]);
  const tripsAYear = [0, 0, 1, 2, 3, 5][sameLevel(myTrv)];
  const wantsOf = (w.partnerValues || []).filter(v => P.TRAITS.includes(v));
  const traits = shuffle(r, spec.plan === 'close' || spec.plan === 'good' ? [...wantsOf, ...shuffle(r, P.TRAITS)] : shuffle(r, P.TRAITS))
    .filter((t, j, all) => all.indexOf(t) === j).slice(0, 3);
  const letters = Object.fromEntries(Object.entries(P.MBTI_PAIRS).map(([k, l]) => [k, { letter: pick(r, l), strength: pick(r, P.STRENGTHS) }]));
  const heads = new Set();
  words.slice(0, 3).forEach((t, j) => { t.detail = DETAILS[j % DETAILS.length](t.word); let h = headOf(t); if (heads.has(h)) h = t.word.charAt(0).toUpperCase() + t.word.slice(1); heads.add(h); t.heading = h; });
  const names = gender === 'man' ? characters.allowedFor('man') : gender === 'woman' ? characters.allowedFor('woman') : characters.NAMES;
  const character = shuffle(r, names).slice(0, 2).map((name, j) => ({ name, why: CHAR_WHYS[(i + j) % CHAR_WHYS.length] }));

  // About them and what they want: in step with the tester, so only the planned rule fails.
  const about = {
    name: (NAMES[gender] || NAMES.woman)[Math.floor(i / seeking.length) % 18], born: bornFor(age, now), gender, city, height: heightFor(r, gender, w.height, a.height),
    marital: r() < 0.8 ? 'never_married' : 'divorced', religion: a.religion, marriage: a.marriage, kids: a.kids, drinking: a.drinking, smoking: a.smoking,
    does: pick(r, P.DOES.filter(d => d !== 'other')), qualification: pick(r, P.QUALIFICATIONS.slice(1)), languages: a.languages || ['English'],
    ...(place ? { place } : {}),
  };
  const prefs = { seeking: [a.gender], intent: w.intent || 'serious', ages: [Math.max(18, myAge - 8), myAge + 8], distance: 50,
    must: { family: false, religion: false, drinking: false, smoking: false }, pets: w.pets === 'no' ? 'no' : 'open', partnerValues: shuffle(r, P.TRAITS).slice(0, 2) };
  // The age rule from their side: they want someone older than the tester (younger, near the bar's 60+ top), so it fails whatever ages the tester set.
  if (spec.fails === 'age') prefs.ages = myAge + 4 < P.AGE_TOP ? [myAge + 4, Math.min(99, myAge + 14)] : [18, myAge - 4];
  if (spec.fails === 'city') { about.city = city && city.toLowerCase() === 'london' ? 'Paris' : 'London'; delete about.place; }
  if (spec.fails === 'distance') { about.city = 'Nearby town'; about.place = a.place ? [Math.round((a.place[0] + 1.2) * 100) / 100, a.place[1]] : [51.5, -0.12]; }
  if (spec.fails === 'seeking') prefs.seeking = require('./schema').GENDERS.filter(g => g !== a.gender).slice(0, 1);
  if (spec.fails === 'intent') prefs.intent = w.intent === 'casual' ? 'serious' : 'casual';
  if (spec.fails === 'smoking') { about.smoking = a.smoking === 'no' ? 'yes' : 'no'; prefs.must.smoking = true; }

  const read = {
    motivations: { value: motivations, confidence: 0.8, source: 'sample' },
    mbti: { value: letters, confidence: 0.6, source: 'sample' },
    activity: { counts: { kinds: Object.fromEntries(kinds.map(k => [k, 8 + Math.floor(r() * 20)])), months: 36 }, confidence: 0.8, source: 'sample' },
    travel: { counts: { trips: { 2024: tripsAYear, 2025: tripsAYear, 2026: tripsAYear } }, confidence: 0.8, source: 'sample' },
    interests: { value: words, confidence: 0.8, source: 'sample' },
    care: { giving: (([a, b]) => [{ language: a, line: 'Makes time for people, week in, week out.' }, { language: b, line: 'Turns up with something small for friends after a trip.' }])(shuffle(r, P.CARE)), confidence: 0.5, source: 'sample' },
    traits: { value: traits, confidence: 0.7, source: 'sample' },
  };
  const patterns = [0, 2].map(j => PATTERNS[(i + j) % PATTERNS.length]).map(([name, line]) => ({ name, line }));
  const share = { motivations: 'show', mbti: 'show', activity: 'match', travel: 'match', interests: 'show', care: 'show', traits: 'match', character: 'show', patterns: 'show', work: 'show', qualification: 'show', pets: 'match' };
  const { profile } = P.validatePairProfile({ read, character, patterns, share });
  profile.about = about;
  profile.aboutShare = { ...P.ABOUT_SHARE };
  Object.assign(profile.share, { work: 'show', qualification: 'show', pets: 'match' });
  profile.prefs = P.validatePrefs(prefs, P.ageOf(about.born, now), { gender: about.gender }).prefs;
  return { profile, about, prefs: profile.prefs, colour: COLOURS[i % COLOURS.length] };
}

/** Make this tester's samples, replacing any they had. */
function make(tester, now = Date.now()) {
  if (!pairOf(tester).profile) return { error: 'Share your own profile first: the samples are built around it.' };
  clear(tester.id);
  const made = [];
  PLANS.forEach((spec, i) => {
    const { profile, about, prefs, colour } = build(tester, spec, i, now);
    const { user } = store.createUser({});
    store.updateUser(user.id, {
      photos: { count: 3, at: now, checked: { face: 0, full: 1 } },
      pairWeb: { sample: { owner: tester.id, plan: spec.plan, fails: spec.fails || null, likesBack: !!spec.likesBack, colour },
        basics: about, prefs, profile, sharedAt: now },
    });
    made.push(user.id);
  });
  return { ok: true, made: made.length };
}

/** Remove this tester's samples, and any trace of them in the tester's own drop and picks. */
function clear(ownerId) {
  const ids = new Set(samplesOf(ownerId).map(u => u.id));
  for (const id of ids) store.deleteUser(id);
  const t = store.getUser(ownerId);
  if (t && ids.size) {
    const pw = pairOf(t), drop = pw.drop ? { ...pw.drop, ids: (pw.drop.ids || []).filter(x => !ids.has(x)) } : pw.drop;
    const yes = Object.fromEntries(Object.entries(pw.yes || {}).filter(([k]) => !ids.has(k)));
    store.updateUser(ownerId, { pairWeb: { ...pw, drop, yes, seen: (pw.seen || []).filter(x => !ids.has(x)) } });
  }
  return ids.size;
}

/** A sample's drawn photo: its colour, its initial and "Sample", never a person. */
function photo(user, n) {
  const s = pairOf(user).sample, name = (pairOf(user).basics || {}).name || '?';
  const bg = s.colour || COLOURS[0], fg = bg === '#e7b8a8' || bg === '#c9d6c4' ? '#1e4d3a' : '#f6f1e7';
  const label = ['Sample', 'Sample · full length', 'Sample · one more'][n] || 'Sample';
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="900" viewBox="0 0 720 900"><rect width="720" height="900" fill="${bg}"/>` +
    `<circle cx="360" cy="380" r="150" fill="${fg}" opacity="0.18"/><text x="360" y="430" font-family="system-ui,sans-serif" font-size="150" font-weight="700" fill="${fg}" text-anchor="middle">${name[0]}</text>` +
    `<text x="360" y="760" font-family="system-ui,sans-serif" font-size="40" fill="${fg}" text-anchor="middle">${label}</text></svg>`);
}

module.exports = { PLANS, COUNT, isTester, isSample, samplesOf, make, clear, photo, build };
