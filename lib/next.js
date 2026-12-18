// What to offer the user after each tool: one line to say and the buttons to
// show. Muse acts on what tools return more than on the server's
// instructions, so a result that ends with a concrete next step keeps the
// chat moving instead of ending on "What would you like to do next?".
// Plain words only; the host shows the buttons and acts on the one tapped.

const step = (say, buttons, extra) => ({ say, buttons, asButtons: true, ...(extra || {}) });

const waitlist = require('./waitlist');

const MENU = ['Ask PsycheAI questions about myself', 'Find potential romantic matches'];

const NEXT = {
  get_report_guide: () => null,
  publish_psyche: out => (out.ok ? step('What\'s next?',
  // Release 216 (README "A menu of four"): four, then More, which holds your data.
  // Release 225 (README "The quiz"): the quiz first, Psyche Together last before More, and Ask under More. The skill's
  // AFTER_PUBLISH is this, held in step by the selftest.
  // 16 Dec 2026 (asked by Jared, README "What's next: the products first"): Psyche Party and Psyche Together first, Sync
  // under More, and the pop quiz no longer offered.
  // 18 Dec 2026 (asked by Jared, README "Sync first"): Start Psyche Sync with a friend first, then Party, Together and sources.
  ['Start Psyche Sync with a friend', 'Start a Psyche Party', 'Psyche Together with my partner', 'Add more data sources to raise my confidence score', 'More'], { sources: ['WhatsApp, Facebook and Messenger', 'WhatsApp chats', 'Facebook and Messenger'], more: { buttons: ['Ask PsycheAI questions about myself', 'My data and privacy'] } }) : null),
  // An email is how they hear when their city opens, unless they come back first.
  // No email asked for (README "No email, no handles"): they hear here, in Muse, when it opens.
  join_pair_waitlist: out => (out.joined ? step(`You're on the list${out.city ? ' for ' + out.city : ''}. I'll tell you here when Psyche Pair opens there.`, ['Ask PsycheAI questions about myself', 'Back to the menu'])
    : out.open ? step(out.say, ['Find potential romantic matches', 'Not now']) : null),

  // 17 Dec 2026 (README "The old Sync removed"): the old Sync's steps went with it; Psyche Sync's are the skill's.

  // The card comes after their details (the pair guide), so saving says nothing.
  save_profile: () => null,
  pair_form: out => (out.url ? step('A few quick details for your matches, about a minute.', ['Done', 'Answer here instead']) : null),
  get_my_card: out => (out.needsDetails ? step('A few quick details for your matches first, about a minute.', ['Done', 'Answer here instead'])
    : step('This is how your matches will see you. Does this look right?', ['Looks right', 'Change something'])),
  confirm_profile: out => (out.confirmed ? step('You\'re in. Your first matches arrive this week. Anything else for now?', ['Ask PsycheAI questions about myself', 'Add a must-have', 'Back to the menu']) : null),
  set_preferences: out => (out.saved ? step('Saved. Anything else you\'re looking for?', ['Add another', 'That\'s all']) : null),

  get_pending_questions: out => (out.questions && out.questions.length ? null : step('All caught up. What next?', ['See this week\'s matches', 'Ask PsycheAI questions about myself', 'Back to the menu'])),
  get_weekly_matches: out => {
    const cards = out.cards || [];
    if (!cards.length) return step('No one cleared the bar this week. New people join every week.', ['Ask PsycheAI questions about myself', 'Back to the menu']);
    if (out.picksLeft > 0) return step(`Who would you like to meet? ${out.picksLeft} pick${out.picksLeft === 1 ? '' : 's'} left this week.`, [...cards.filter(c => !c.picked).slice(0, 8).map(c => 'Pick ' + c.firstName), 'Not this week']);
    return step('You\'ve used this week\'s picks.', ['See who picked me', 'Back to the menu']);
  },
  pick_match: out => (out.ok ? step('Sent. If they pick you back, it\'s mutual.', ['See my other matches', 'Back to the menu']) : null),
  get_intros: out => {
    const w = (out.waiting || [])[0];
    if (w) return step(`${w.firstName || 'Someone'} picked you.`, ['Yes, I\'d like to meet', 'No thanks']);
    const m = (out.mutual || [])[0];
    if (m) return step(`It's mutual with ${m.firstName || 'your match'}.`, ['Chat privately', 'Swap Instagram']);
    return null;
  },
  respond_to_intro: out => (out.ok && out.status === 'mutual' ? step('It\'s mutual!', ['Chat privately', 'Swap Instagram']) : null),
  share_instagram: () => null,
  log_date: () => step('Thanks. Anything else?', ['See this week\'s matches', 'Back to the menu']),
};

/** The next step for a tool's result, or null. Never throws. */
function nextFor(name, out) {
  try {
    if (!out || out.error) return null;
    if (out.needsCard) return step(out.say, out.options.map(o => o.label));
    if (out.pairClosed) return step(out.say, out.onList ? ['Ask PsycheAI questions about myself', 'Back to the menu'] : [waitlist.JOIN, 'Not now']);
    const make = NEXT[name];
    return make ? make(out) : null;
  } catch { return null; }
}

NEXT.save_card = NEXT.publish_psyche;
NEXT.psyche_saved = NEXT.publish_psyche;

module.exports = { MENU, nextFor };
