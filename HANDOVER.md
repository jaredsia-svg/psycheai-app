# Handover: Psyche Party (15 Dec 2026)

For the next Claude session working on Psyche Party, possibly from a new account. Read CLAUDE.md first. README.md is
the design log: the Psyche Party entries are under "Psyche Party", and the newest (13 and 14 Dec 2026) are the bullets
just before "**Instagram story image**". PLAN.md is the agreed roadmap.

## Working agreements with Jared

- **Push only when Jared says "push".** A stop hook asks to commit and push after every turn. Decline it with
  "I haven't committed or pushed, because you asked me to push only when you say "push"." and list what stays
  uncommitted.
- **On "push":** `git add -A`, check the key (below), commit, push the session's branch and `HEAD:main`, then confirm
  with `git ls-remote origin <branch> main`. Commit messages end with the Co-Authored-By and Claude-Session lines the
  session gives.
- **Signing key.** Never print or commit `PSYCHE_SKILL_SIGNING_KEY`. Pipe `node tools/sign-skill.mjs` through
  `sed "s/$PSYCHE_SKILL_SIGNING_KEY/[key]/g"`, and before each commit check that
  `git diff --cached | grep -c "$PSYCHE_SKILL_SIGNING_KEY"` prints 0. A new account's environment needs this
  variable set to sign releases; without it, page and server changes still ship, skill changes don't.
- **No real names in the repo or in examples** (a selftest checks hashed names): write Mia, Kai, Maya, Leo, @a.friend.
  Don't assume anyone's pronouns.
- **Every behaviour change:** a README bullet (in the 13/14 Dec block, before "    - **Instagram story image**") and a
  selftest check (before `// ---------- summary ----------` in `tools/selftest.mjs`).
- **Wording:** Jared prefers fewer words everywhere, as long as the message is clear. The party page never says
  "hot seat" in its strings. The quiz guide spec stays under 9,000 characters.
- **Before building something big, show a mockup or the wording first** when Jared asks to "see" it; he often
  refines before saying "build".
- The website repo (jaredsia-svg/psycheai) is reference only here; don't change it.

## Release steps

1. If `lib/quizguide.js` changed: `node tools/pin-guide.mjs`. The reading and Sync guides are edited in
   `skill/guide.json` itself (README "One server for Muse"); the website repo isn't needed.
2. If `skill/bin/psyche.py` or the guide changed: `node tools/sign-skill.mjs` (bumps the release; now **428**).
   Page and server changes (`lib/party*.js`) need no signing.
3. Tests, against a local server (a cloud session can't reach app.psycheai.io):
   `(PORT=9050 timeout 900 node server.js >/dev/null 2>&1 &); sleep 3;`
   `PSYCHEAI_BASE=http://localhost:9050 PSYCHEAI_REPO=/nonexistent node tools/selftest.mjs; git checkout -q skill/.first-run.json`
   Last run: **958 passed, 3 failed**. The 3 need the live site and fail the same way on pushed code:
   "No news to look for (release 208)", "Psyche Party in the skill (release 281)",
   "Psyche Party, a lighter read (release 293)". Restart the server after editing `lib/partypage.js` (require cache).
4. Commit and push as above.

## State at handover (release 428 skill; page changes up to this commit, pushed to the branch and main)

Shipped in the last three days, newest first (each has a README bullet):
- **15 Dec, page only (no skill release):** the PsycheAI logo goes to the Psyche Party start page from every screen
  (`brandHome()` runs at load; in a party it asks first); the room-code box reads CODE and the line above
  ("Joining a friend's party? Type its code here.", `.p-or2`) stays on one line; New party ends the party for
  everyone and takes the host to the start page; one section open at a time (scoreboard, My questions, Host panel);
  smaller host options; the Instagram through Muse button stays in lobby step 2 after Copy; one font weight (700 cap,
  for Windows); confirm pop-ups fixed (a comment had swallowed code: a selftest now scans for that).
- **Gifted questions say when:** moments give month and year; counts say what and as of when, never health; a line to
  finish never blanks a dull ending (`FRIEND_GAP_DULL`) and starts at a sentence.
- **Tidier page:** dark red confirms (Remove, Undo, Leave, Start over); My questions opens down the page (`peekIn`,
  `mqOpen`); the **Host panel** (renamed) is compact, with Start the finale, **New party** (ends the party, the server's `end`,
  then the host goes to the party page) and Leave party as small buttons; gifted handles beside the question count on every phone.
- **Couples stage:** picking 💞 Couples asks "Where are you two?" (Dating, Living together, Engaged, Married:
  `deck.STAGES`). Us rounds (`US_STAGE`) and talk cards (`COUPLE_TALK_STAGE`) can carry stages; `deck.fits(...,stage)`
  checks them (only Us rounds and talk cards; crowd rounds keep options in the same slot). Stage is set by the host in
  the lobby (`act 'stage'`).
- **Host can leave mid-game:** Leave party picks the next host (`room.hostPid`, `hostOf(room)`); the party's starter
  stays `players[0]` so their Muse can still gift questions.
- **Organised page:** lobby as steps, locked-in faces (`lockRow`), purple Swap question and Reveal now (`hostRow`),
  My questions box, Host panel once the game starts, Start over inside Options, one orange button per screen.
- **Release 427:** couples date night (Us rounds, three sets of talk cards, love card, in-sync score); Family,
  Colleagues and Couples filter Instagram questions; saves and likes asked as topics, never racy.
- Earlier on 13 and 14 Dec: away players keep their turns and the game waits for them until the host reveals; the host
  guide on the start page; light reads and photo-described standouts; the last-resort photo look; the comment gist;
  the Instagram story image (`marketing/psyche-party-story.png`); the trailer's privacy lines.

## Open with Jared

- **Check on a phone:** the My questions list opened down the page (not seen with real questions in a test browser),
  Leave party handing over, New party ending the party, the smaller Options and one-section-at-a-time.
- **Re-gift the tester's questions** (the ones Jared flagged on 14 Dec) after deploy to see the release 428 rules (old gifted questions don't change).
- **Muse prompt for tagged people** (couples "Us" questions from posts where they tag each other): Jared was given a
  prompt to check whether Instagram's answer lists who they tagged. Not answered yet; nothing built.
- **WhatsApp link picture:** if a pasted party link still shows no picture after deploy, the likely cause is
  Cloudflare blocking WhatsApp's link reader.
- **Psyche Together's PLAN items:** Jared will take them up another time.

## Where things are

- Party page (client JS in a template string, so never `${`): `lib/partypage.js`. Check it parses with
  `node -e "new Function(require('./lib/partypage.js').JS)"`. CSS goes in the exported `CSS` const, not the page's
  `<style>`. Watch class names: `.p-pick` is the answer buttons, `.p-step` the end-screen podium.
- Party server: `lib/party.js`; rounds and cards: `lib/partydeck.js` (new rounds and cards go at the end, so no index
  a running party holds moves).
- Skill script: `skill/bin/psyche.py` (party read: `quiz_plan`, `party_box`, `quiz_standouts`; gifted friends:
  `party_friends_plan`, `party_friends_save`, the `FRIEND_*_HOW` rules). Party SKILL.md: `lib/partyskill.js`;
  main skill: `lib/skill.js`; Muse's quiz guide: `lib/quizguide.js`.
- Screenshots: `PORT=9040 PSYCHE_DEV=1 node server.js`, then Playwright with two pages (host clicks "Open a party",
  fills a name; the guest joins with the room code, fills the name again, then "Join the party").
- Mockups: `marketing/mockups/`. Reels: `marketing/reel-src/` (`reel/` main, `reel2/` how to play, `story/` the
  Instagram story image). Build steps are in README "Reel".
