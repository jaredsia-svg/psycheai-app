// Psyche Pair: questions the matchmaker asks to learn what no profile shows (16 Dec 2026, asked by Jared: "if a user asks
// for something that can never be matched against… how can we use gemini to structure questions to the candidates to
// filter better?").
//
// When someone's note asks for something no profile holds ("open to a divorcee with kids"), Gemini words one yes / maybe /
// no question about the answerer's own openness or habits ("Would you be open to dating someone who's divorced and has
// kids?"), reusing a question already in the bank when one means the same, and says which answer fits what the note wants
// ("Do you go to church every week?" fits no for someone who wants a partner who doesn't go regularly). It is asked openly, on their matches page,
// to the people the matchmaker is weighing for that note, as one of Psyche Pair's questions: never who wrote the note,
// never that anyone did, and never anyone's answer. An answer moves matches up or down (lib/pairdrop.js) and is never
// shown; for a line marked Must-have, the answer that doesn't fit leaves that person out of the asker's list only.
//
// Pair's own banned topics: sexual topics, money, race and ethnicity, health, bodies and looks, and legal status. Unlike
// the Muse connector's questions (lib/questions.js), openness about kids, marriage, divorce and faith may be asked: Pair's
// fields hold what someone wants, never whether they'd be open to someone else's situation. Political views may be asked
// too (pair release 46, Jared: "political views are similar to religious views and are important for matching"), only
// when someone's note asks for them, and only as a question each person answers for themselves: never read from
// anything else.

const store = require('./store');
const { BANNED } = require('./questions');

const TEXT_MAX = 140;
// Skip (pair release 48, named so in 49) counts as not answered: never a penalty, never a fit.
const ANSWERS = ['yes', 'maybe', 'no', 'skip'];
// Never one question alone (pair release 48, Jared: "try to mix with other questions, at least two questions should
// appear in one go. The 2nd question can be a made up dummy question"): a light question from this list goes beside a
// lone matchmaker question, so nobody can tell which one a note prompted. Its answer is kept and never used.
const FILLERS = {
  f_new_food: 'Do you enjoy trying a new restaurant over a favourite one?', f_morning: 'Are you a morning person?',
  f_trip: 'Would you say yes to a spontaneous weekend trip?', f_games: 'Do you enjoy board games or card games?',
  f_beach: 'Do you prefer the beach to the mountains?', f_cook: 'Do you enjoy cooking at home?',
  f_concert: 'Would you go to a concert on your own?', f_plans: 'Do you like your weekends planned ahead?',
  f_pets: 'Would you dog-sit for a friend?', f_reading: 'Do you read before bed?',
};
const isFiller = key => Object.prototype.hasOwnProperty.call(FILLERS, key);
const PER_WEEK = 3;            // answered a week at most, so the matches page never turns into a form
const QUEUE_MAX = 12;
const ALLOWED_HERE = new Set(['religion (it has its own field)', 'kids and marriage (they have their own fields)']);
const LEGAL = 'legal status and politics';
const PAIR_BANNED = [...BANNED.filter(([, topic]) => !ALLOWED_HERE.has(topic) && topic !== LEGAL),
  [/\b(criminal\w*|arrest\w*|prison\w*|jail\w*|visas?|immigra\w*|citizen\w*|passports?)\b/i, 'legal status']];

const keyOf = s => 'q_' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60);

/** Why a question can't be asked, or null. A yes / maybe / no question about the answerer, on an allowed topic. */
function check(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return 'text is required';
  if (t.length > TEXT_MAX) return 'over ' + TEXT_MAX + ' characters';
  if (!t.endsWith('?')) return 'must be a question';
  if (!/^(would you|are you|do you|could you|can you|have you|will you)\b/i.test(t)) return 'must ask about the answerer ("Would you…", "Do you…")';
  if (/@|https?:|www\.|\b(someone asked|a match asked|they asked|your match)\b/i.test(t)) return 'must not point at anyone';
  for (const [re, topic] of PAIR_BANNED) if (re.test(t)) return 'cannot be about ' + topic;
  return null;
}

const bank = () => Object.fromEntries(store.kvAll('pairQ'));
const get = key => (isFiller(key) ? { text: FILLERS[key] } : store.kvGet('pairQ', key));

/** A new question into the bank (or the one already there with the same key); null when it can't be asked. */
function add(text, now = Date.now()) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (check(t)) return null;
  const key = keyOf(t);
  if (!get(key)) store.kvSet('pairQ', key, { text: t, at: now });
  return key;
}

/** The bank as [{ key, text }], for Gemini to reuse a question that means the same. */
function list() {
  return Object.entries(bank()).map(([key, q]) => ({ key, text: q.text }));
}

const askOf = pw => pw.ask || { queue: [], answers: {}, answered: {} };

/** Queue a question for someone, unless they answered it or it's queued already. Returns their new ask state. */
function enqueue(pw, key) {
  const a = askOf(pw);
  if (!get(key) || a.answers[key] || a.queue.includes(key) || a.queue.length >= QUEUE_MAX) return a;
  const queue = [...a.queue, key];
  // A lone matchmaker question gets a light one beside it.
  if (!isFiller(key) && !queue.some(isFiller) && queue.filter(k => !a.answers[k]).length === 1) {
    const f = Object.keys(FILLERS).find(k => !a.answers[k]);
    if (f) queue.push(f);
  }
  return { ...a, queue };
}

/** What to show them this week: unanswered questions, PER_WEEK answered a week at most. */
function pending(pw, week) {
  const a = askOf(pw), done = (a.answered || {})[week] || 0;
  const l = a.queue.filter(k => !a.answers[k] && get(k)).slice(0, Math.max(0, PER_WEEK - done));
  // A light question shows only beside a matchmaker one.
  return (l.some(k => !isFiller(k)) ? l : []).map(k => ({ key: k, text: get(k).text }));
}

/** Their answer in; their new ask state out, or null when the question isn't theirs to answer this week. */
function answer(pw, key, value, week) {
  const a = askOf(pw);
  // A light question shown beside a matchmaker one stays answerable once that one is answered (pair release 50: the
  // popout asks them one after the other).
  const open = pending(pw, week).some(q => q.key === key) || (isFiller(key) && a.queue.includes(key) && !a.answers[key]);
  if (!ANSWERS.includes(value)) return null;
  // One they answered before can be changed any time (pair release 55, Jared: "Can change answer anytime"), not counted again.
  if (a.answers[key] && get(key)) return { ...a, answers: { ...a.answers, [key]: value } };
  if (!open) return null;
  return { queue: a.queue.filter(k => k !== key), answers: { ...a.answers, [key]: value }, answered: { [week]: ((a.answered || {})[week] || 0) + 1 } };
}

/** Every question they answered, newest bank wording, with their answer: theirs to change on About you. */
function answered(pw) {
  const a = askOf(pw);
  return Object.entries(a.answers || {}).filter(([k]) => get(k)).map(([key, value]) => ({ key, text: get(key).text, value }));
}

module.exports = { answered, check, add, list, get, enqueue, pending, answer, keyOf, isFiller, ANSWERS, FILLERS, PER_WEEK, TEXT_MAX, PAIR_BANNED };
