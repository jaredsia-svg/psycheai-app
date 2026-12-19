// A reviewer's account, for Meta's directory review (SUBMISSION.md): a signed-in
// user who has already had a read, so every tool has something to show on an
// otherwise empty server.
//
//   PSYCHE_REVIEWER_EMAIL  the reviewer's sign-in email
//   PSYCHE_REVIEWER_CODE   a fixed 6-digit code that signs that email in, in
//                          place of the emailed one (lib/oauth.js verify), for
//                          a reviewer who can't read the inbox
//
// Both off by default; set them for the review and remove them after. Seeding
// is idempotent.

const crypto = require('node:crypto');
const store = require('./store');

const reviewerEmail = () => String(process.env.PSYCHE_REVIEWER_EMAIL || '').trim().toLowerCase();
const reviewerCode = () => String(process.env.PSYCHE_REVIEWER_CODE || '').trim();
const enabled = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reviewerEmail()) && /^\d{6}$/.test(reviewerCode());

/** True when this email and code are the reviewer's. Constant-time. */
function reviewerSignIn(email, code) {
  if (!enabled() || String(email || '').trim().toLowerCase() !== reviewerEmail()) return false;
  const a = crypto.createHash('sha256').update(String(code || '').trim()).digest();
  const b = crypto.createHash('sha256').update(reviewerCode()).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Create (or refresh) the reviewer and their Psyche Card (pair release 61: the old Psyche Pair's demo matches went with its tools). Returns the reviewer's id, or null when off. */
function seed(now = Date.now()) {
  if (!enabled()) return null;
  const email = reviewerEmail();
  let reviewer = store.userByEmail(email);
  if (!reviewer) reviewer = store.createUser({ email, platform: 'muse' }).user;
  const card = {
    firstName: 'Alex', fullName: 'Alex Reviewer', confidence: 74, character: 'Moana', why: 'Sets out before the map is finished, and brings people along.',
    headline: 'Curious, warm, and always one step ahead of the plan', mbti: 'ENFJ',
    letters: [{ letter: 'E', strength: 'moderate' }, { letter: 'N', strength: 'moderate' }, { letter: 'F', strength: 'clear' }, { letter: 'J', strength: 'slight' }],
    patterns: ['The trip planner', 'Warm in a small circle', 'First to help'], motivators: ['benevolence', 'self-direction', 'stimulation'],
    interests: ['hiking', 'food', 'travel'], values: ['Loyalty to a close circle'], bigFive: { openness: 70, conscientiousness: 65, extraversion: 60, agreeableness: 75, neuroticism: 40 },
    loveGiving: ['Quality time', 'Acts of service'],
  };
  store.kvSet('psyche', reviewer.id, { card, pair: true, expiresAt: now + 365 * 86400000 });
  return reviewer.id;
}

module.exports = { enabled, reviewerSignIn, seed };
