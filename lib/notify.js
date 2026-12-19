// Notifications, kept tight: everything happens in the host first, and email
// is only the nudge for someone who has not been back.
//
// Events (someone picked you, it's mutual, a new message) wait in a list per
// person. Any visit to the host clears the list, since the host shows the same
// things there (lib/instructions.js "Every later visit"). Once an hour,
// digest() emails one summary to each person who has events waiting, has not
// visited for AWAY_MS, and has not had a digest for AWAY_MS: at most one email
// a day, never while they are using the app, each event at most once.

const store = require('./store');
const mail = require('./mail');

const AWAY_MS = 24 * 3600000;
const TABLE = 'notes';

/** Queue an event. A second message from the same match folds into the first. */
function note(userId, kind, data, now = Date.now()) {
  const list = store.kvGet(TABLE, userId) || [];
  // A second message from the same match, or a second friend taking their quiz, folds into the first.
  const same = list.find(n => n.kind === kind && ((n.data.introId && n.data.introId === data.introId) || kind === 'quiz' || kind === 'pairQuestions'));
  if (same) { same.count = (same.count || 1) + 1; same.at = now; }
  else list.push({ kind, data, at: now, count: 1 });
  store.kvSet(TABLE, userId, list);
}

/** The user is here: remember when, and drop what the host will now show them. */
function seen(userId, now = Date.now()) {
  if (!store.getUser(userId)) return;
  store.updateUser(userId, { lastSeenAt: now });
  store.kvDel(TABLE, userId);
}

/** They opened the Pair matches page: its own nudges (pairDrop, pairMutual) are shown there, so they go. */
function seenPair(userId, now = Date.now()) {
  if (!store.getUser(userId)) return;
  store.updateUser(userId, { lastSeenAt: now });
  const list = (store.kvGet(TABLE, userId) || []).filter(n => !/^pair[A-Z]/.test(n.kind));
  if (list.length) store.kvSet(TABLE, userId, list); else store.kvDel(TABLE, userId);
}

const pending = userId => store.kvGet(TABLE, userId) || [];

const pairPage = () => (process.env.PSYCHE_PAIR_BASE || require('./config').BASE_URL).replace(/\/$/, '') + '/pair';

function line(n) {
  const d = n.data;
  if (n.kind === 'picked') return `${d.name} picked you this week. Yes: ${d.yes}  ·  No thanks: ${d.no}`;
  if (n.kind === 'mutual') return `It's mutual with ${d.name}.` + (d.chat ? ` Chat privately: ${d.chat}` : '');
  if (n.kind === 'message') return `${d.name} sent you ${n.count === 1 ? 'a message' : n.count + ' messages'}.` + (d.chat ? ` Read and reply: ${d.chat}` : '');
  if (n.kind === 'syncAsk') return `${d.name} wants to see how you two sync. Say yes in Muse: "Sync with them".`;
  if (n.kind === 'together') return 'Your partner joined your Psyche Together. Ask Muse to "continue Psyche Together".';
  if (n.kind === 'synced') return `${d.name || 'A friend'} synced with you: your Sync is ready. Ask Muse to "show my Syncs".`;
  if (n.kind === 'readClosing') return 'Your Psyche link closes tomorrow. Open it from your Muse chat to keep them: once opened, they stay in your browser.';
  if (n.kind === 'pairOpen') return `Psyche Pair is open${d.city ? ' in ' + d.city : ''} now, and you were on the list. Open PsycheAI in Muse and say "Find potential romantic matches".`;
  if (n.kind === 'quiz') return `${n.count === 1 ? 'A friend' : n.count + ' friends'} took your quiz. Ask Muse to "show my quiz results".`;
  // Psyche Pair from the website (16 Dec 2026): the matches page at /pair.
  if (n.kind === 'pairDrop') return `Your Psyche Pair matches for this week are ready: ${pairPage()}`;
  // The match of the week (18 Dec 2026): it's here, one day left to say hi, and they said hi (who, never what).
  if (n.kind === 'pairMotw') return `We've picked your match for this week on Psyche Pair. You have 3 days to say hi: ${pairPage()}`;
  if (n.kind === 'pairLastDay') return `One day left to say hi to your match of the week on Psyche Pair: ${pairPage()}`;
  if (n.kind === 'pairHello') return `${d.name} said hi on Psyche Pair. Reply to start chatting: ${pairPage()}`;
  if (n.kind === 'pairMutual') return `It's mutual with ${d.name} on Psyche Pair: ${pairPage()}`;
  // Questions waiting (pair release 48): a nudge, never what they are.
  if (n.kind === 'pairQuestions') return `A few quick questions are waiting for you on Psyche Pair. They help find your match: ${pairPage()}`;
  if (n.kind === 'pairMessage') return `${d.name} sent you ${n.count === 1 ? 'a message' : n.count + ' messages'} on Psyche Pair: ${pairPage()}`;
  if (n.kind === 'drop') return 'Your matches for this week are ready. Ask Muse to "show my Psyche Pair matches".';
  return null;
}

function subjectFor(list) {
  const first = list[0];
  const head = first.kind === 'picked' ? `${first.data.name} picked you`
    : first.kind === 'mutual' ? `It's mutual with ${first.data.name}`
      : first.kind === 'message' ? `${first.data.name} sent you a message`
        : first.kind === 'syncAsk' ? `${first.data.name} wants to sync with you`
          : first.kind === 'synced' ? (first.data.name ? `Your Sync with ${first.data.name} is ready` : 'A friend synced with you')
            : first.kind === 'readClosing' ? 'Open your Psyche before the link closes'
            : first.kind === 'pairMutual' ? `It's mutual with ${first.data.name}`
            : first.kind === 'pairMessage' ? `${first.data.name} sent you a message`
            : first.kind === 'pairDrop' ? 'Your Psyche Pair matches are ready'
            : first.kind === 'pairMotw' ? 'Your match of the week is here'
            : first.kind === 'pairLastDay' ? 'One day left to say hi'
            : first.kind === 'pairHello' ? `${first.data.name} said hi`
            : first.kind === 'pairQuestions' ? 'A few quick questions for your match'
            : first.kind === 'pairOpen' ? `Psyche Pair is open${first.data.city ? ' in ' + first.data.city : ''}`
            : 'Your matches for this week are ready';
  return 'PsycheAI: ' + head + (list.length > 1 ? `, and ${list.length - 1} more` : '');
}

/**
 * Send what is due. `hasNewDrop(userId)` says whether this week's matches are
 * waiting unseen (lib/weekly.js), so the digest can say so without making the
 * drop itself.
 */
function digest(now = Date.now(), { hasNewDrop = () => false } = {}) {
  let sent = 0;
  for (const user of store.allUsers()) {
    if (user.lastSeenAt && now - user.lastSeenAt < AWAY_MS) continue;
    if (user.lastDigestAt && now - user.lastDigestAt < AWAY_MS) continue;
    const list = [...pending(user.id)];
    if (user.reviewedAt && !list.some(n => n.kind === 'drop') && hasNewDrop(user.id, now)) list.push({ kind: 'drop', data: {}, at: now, count: 1 });
    const email = store.emailOf(user.id);
    if (!list.length || !email) continue;
    const order = { readClosing: -1, pairMutual: 0, pairHello: 0, pairMotw: 1, pairLastDay: 1, picked: 0, mutual: 1, pairDrop: 6, message: 2, pairMessage: 2, synced: 3, syncAsk: 4, pairOpen: 5, pairQuestions: 5, drop: 6 };
    list.sort((a, b) => order[a.kind] - order[b.kind]);
    mail.send({
      to: email,
      subject: subjectFor(list),
      text: list.map(line).filter(Boolean).map(l => '• ' + l).join('\n\n') +
        '\n\nOr just open PsycheAI in Muse.\n\n' +
        'You get at most one email a day, and only when you haven\'t been on for a day.',
    });
    store.updateUser(user.id, { lastDigestAt: now });
    store.kvDel(TABLE, user.id);
    sent++;
  }
  return sent;
}

module.exports = { seenPair, AWAY_MS, note, seen, pending, digest, line };
