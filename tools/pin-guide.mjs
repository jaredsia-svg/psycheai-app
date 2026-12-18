// The guides signed with the skill (skill/guide.json) are kept here, in this repo (README "One server
// for Muse", 16 Dec 2026). They were once copied from psycheai.io's code; that code is being removed,
// so guide.json itself is now the source: edit it here, then node tools/sign-skill.mjs.
//
//   node tools/pin-guide.mjs     # copies lib/quizguide.js into guide.json as `quiz`, the one part kept in JS
//
// read: the read's spec, MBTI rubric and schema; deepSpec: what a Deep Psyche adds; sync: the Sync's
// spec, brief and schema; quiz: lib/quizguide.js; labels: the report's fixed wording.
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const fs = require('node:fs');
const path = require('node:path');

const here = path.dirname(new URL(import.meta.url).pathname);
const file = path.join(here, '..', 'skill', 'guide.json');
const pinned = JSON.parse(fs.readFileSync(file, 'utf8'));
pinned.quiz = require(path.join(here, '..', 'lib', 'quizguide.js'));
// The interest list's items (README "Every interest, for Psyche Sync"): Psyche Pair's own list, one copy (lib/pairschema.js).
pinned.read.interestItems = require(path.join(here, '..', 'lib', 'pairschema.js')).INTEREST_ITEMS;
fs.writeFileSync(file, JSON.stringify(pinned, null, 1) + '\n');
console.log('Pinned the quiz guide into skill/guide.json (' + JSON.stringify(pinned).length + ' characters)');
