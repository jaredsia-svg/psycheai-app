// The pop quiz ("How well do you know me?") ended on 17 Dec 2026 (asked by Jared; README "The pop quiz removed"):
// questions are written only for Psyche Party and Psyche Sync now. What is left here is the clean-up: every quiz the
// server kept (locked boxes it could never open) and every friend's answers are deleted, by the sweep and on account
// deletion.

const store = require('./store');

const QUIZZES = 'quiz';        // id → { owner, box, n, at, answers }, as it was kept
const OF = 'quizof';           // userId → ids of their quizzes

function forget(userId) {
  const got = store.kvGet(OF, userId);
  for (const id of Array.isArray(got) ? got : got ? [got] : []) store.kvDel(QUIZZES, id);
  store.kvDel(OF, userId);
}

/** Deletes every quiz and answer still kept. */
function sweep() {
  for (const [id] of store.kvAll(QUIZZES)) store.kvDel(QUIZZES, id);
  for (const [userId] of store.kvAll(OF)) store.kvDel(OF, userId);
}

module.exports = { forget, sweep };
