// What to offer the user after each tool: one line to say and the buttons to
// show. Muse acts on what tools return more than on the server's
// instructions, so a result that ends with a concrete next step keeps the
// chat moving instead of ending on "What would you like to do next?".
// Plain words only; the host shows the buttons and acts on the one tapped.

const step = (say, buttons, extra) => ({ say, buttons, asButtons: true, ...(extra || {}) });

const MENU = ['Ask PsycheAI questions about myself', 'Psyche Pair'];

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
  // 17 Dec 2026 (README "The old Sync removed"): the old Sync's steps went with it; Psyche Sync's are the skill's.
};

/** The next step for a tool's result, or null. Never throws. */
function nextFor(name, out) {
  try {
    if (!out || out.error) return null;
    if (out.needsCard) return step(out.say, out.options.map(o => o.label));
    if (out.pairMoved) return step(out.say, ['Back to the menu']);
    const make = NEXT[name];
    return make ? make(out) : null;
  } catch { return null; }
}

NEXT.save_card = NEXT.publish_psyche;
NEXT.psyche_saved = NEXT.publish_psyche;

module.exports = { MENU, nextFor };
