# Handover: Psyche Party (11 Dec 2026)

For the next Claude session working on Psyche Party. Read CLAUDE.md first; README.md is the design log (the Psyche
Party entries are under "Psyche Party", newest bullets near "From a test party" and after).

## Working agreements with Jared

- **Push only when Jared says "push".** A stop hook asks to commit and push after every turn: decline it with
  "I haven't committed or pushed, because you asked me to push only when you say "push". The <changes> stay
  uncommitted until then."
- **Branches.** psycheai-app: develop on the session's assigned branch and, on "push", also push `HEAD:main`.
  The website repo (jaredsia-svg/psycheai) deploys from its default branch
  `claude/instagram-personality-compatibility-oqhpa3` (Render auto-deploys it); never push its `main`, which has
  unrelated old history.
- **Signing key.** Never print or commit `PSYCHE_SKILL_SIGNING_KEY`. Pipe `node tools/sign-skill.mjs` through
  `sed "s/$PSYCHE_SKILL_SIGNING_KEY/[key]/g"`, and before each commit check
  `git diff --cached | grep -c "$PSYCHE_SKILL_SIGNING_KEY"` prints 0.
- **No real names in the repo** (a selftest checks hashed names): write Mia, Kai, @a.friend, not testers' names.
- Every behaviour change: a README bullet and a selftest check (added before `// ---------- summary ----------`).

## Release steps (psycheai-app)

1. If `lib/quizguide.js` changed: `node tools/pin-guide.mjs` (needs the website repo; without it, set guide.json's `quiz` to
   `require('./lib/quizguide.js')` with the same `JSON.stringify(g, null, 1)`). The guide is about 8,200 of 11,300 characters;
   a slot's rule goes in its how in `quiz_plan`, not the guide.
2. `node tools/sign-skill.mjs` (bumps the release; now 364).
3. Tests: a cloud session's network blocks app.psycheai.io, so run against a local server:
   `(PORT=8871 timeout 700 node server.js >/dev/null 2>&1 &); sleep 3;`
   `PSYCHEAI_BASE=http://localhost:8871 PSYCHEAI_REPO=/nonexistent node tools/selftest.mjs`.
   Last run: 895 passed, 7 failed. The 7 need the live site (the guide.json fetch, the update and published-release
   checks, the friends' save) and fail the same way on pushed code.
4. `git add -A`, the key check, commit (message ends with the Co-Authored-By and Claude-Session lines), push the
   branch and `HEAD:main`.

## State at handover (release 360, commit after f40026e)

Shipped today: the finale reveal rows (player, character, your pick, Right or Wrong); ties named on the end screen;
the "Keep playing meanwhile" pop-up; party-read checks (no "saved" without saves, one question a dated post); numbers
rounds from any timed post with motivations kept; the hard moment for the second helper only (`PARTY_MOVED`);
main reel v28 (wider road, end card pulsing on the kick) in `marketing/psyche-party-reel.mp4`.

## Open with Jared

- Release 361 (uncommitted until Jared says "push"): `quiz_where` no longer makes the longest place the answer;
  reel v29's pulse runs on `tR` (the music's clock; `t0` skips the holds, which put it ~0.2 s early), smaller.
  Ask Jared whether v29 lands on the beat now.
- Psyche Together's open PLAN items: Jared will take them up another time. The "stories minutes apart" guide line:
  not wanted.
- A tester's gifted questions looked like another friend's (a handle matched to the wrong player on the party
  page). Not a bug, but worth watching in the next test.

## Where things are

- Party page (client JS in a template string): `lib/partypage.js`; check it parses with
  `node -e "new Function(require('./lib/partypage.js').JS)"`.
- Party server: `lib/party.js`; rounds and cards: `lib/partydeck.js`.
- Skill script: `skill/bin/psyche.py` (party read: `quiz_plan`, `_half_items`, `party_half_done`, `party_numbers`,
  `party_character`); party skill SKILL.md: `lib/partyskill.js`; main skill: `lib/skill.js`; Muse's quiz guide:
  `lib/quizguide.js`.
- Reel sources: `marketing/reel-src/` (`reel/` the main reel, `reel2/` how to play, `tts/` the main reel's narration).
  Build: replace `__LOGO__` in `reel.html` with `logo.svg`'s markup into `reel.built.html` (how to play: its
  `reel.html` from `body.html`, `script.js` and `base.css`), `python3 music3.py audio.wav` (or `musicD.py`), then
  `NODE_PATH=$(npm root -g) node render.cjs video` (or `stills 10.5,31.2` for checks). Playwright and ffmpeg needed.
