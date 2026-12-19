# Handover: PsycheAI (19 Dec 2026)

Paste this as the first message of the new session.

## Repos and what is live

| Repo | Live branch (pushing deploys) | Live now | Notes |
|---|---|---|---|
| jaredsia-svg/psycheai-app (app.psycheai.io) | `main` | `8995f33`, skill release 465 | Checked live: app.psycheai.io serves `RELEASE = 465`. Other sessions push Pair work to `main` often. |
| jaredsia-svg/psycheAI (psycheai.io) | `claude/instagram-personality-compatibility-oqhpa3` (Render) | `8274727` | psycheai.io is not reachable from the cloud session, so check it in a browser. |

- Push to a live branch only when Jared says so.
- **Before pushing to `main`:**
  1. `git fetch origin main`
  2. If `main` moved, merge `origin/main` into your branch.
  3. Run `npm test`, then `git push origin HEAD:main`.
  4. Poll `curl -s https://app.psycheai.io/skill/bin/psyche.py | grep -m1 '^RELEASE'` until the new release shows. This needs app.psycheai.io allowed in the environment's network.
- **Release numbers collide.** Other sessions sign skill releases too. If a merge conflicts in `skill/RELEASES.md`, `PARTY-RELEASES.md`, `SIGNATURE.json` or `PARTY-SIGNATURE.json`, resolve it this way:
  1. Take `main`'s copies (`git checkout --theirs`).
  2. Merge `skill/guide.json` by hand if both sides changed it. It's JSON: three-way merge the `read.spec` text and keep the other keys from each side.
  3. Run `node tools/pin-guide.mjs`, then `node tools/sign-skill.mjs`. The sign tool bumps to the next free release number.

## Signing the skill

- Any change to `skill/` (`lib/skill.js` and `lib/instructions.js` also feed SKILL.md) needs `node tools/sign-skill.mjs` before it goes to `main`.
  - The tool reads `PSYCHE_SKILL_SIGNING_KEY`. Only test whether it's set; never print or log it.
  - It bumps `RELEASE` itself, so never edit `RELEASE` by hand.
- If you change `together/`, run `node tools/sign-together.mjs`.
- Without the key, the selftest fails 3 signature checks.

## Psyche Sync as it is now (release 465)

The design log is psycheai-app `README.md`. The newest sections are "The Sync in Muse", "A plainer invite and a Join button first" and "Try this last, "· you", Back to Psyche Sync and Party's footer". The code is in:
- `skill/bin/psyche.py`, the `sync2_*` functions
- `lib/syncroom.js` (server)
- `lib/syncpage.js` (web page)

**The flow:**
1. **Jared starts it** in Muse ("Start Psyche Sync with a friend"). Muse writes his pop quiz the way Party writes questions, and his Psyche Sync page opens. That page is his main page, with the invite link to copy (Share adds a line) and his Sync list.
2. **Jeff opens the invite** in a browser and sees only "Join Jared's Sync". After he taps Join, two steps appear:
   - Step 1: a line to paste into Muse.
   - Step 2: Jared's quiz, open straight away ("Take it while Muse works").
3. **Jeff pastes the line into Muse and taps once.** If he has no Psyche yet, that one tap makes his Psyche, his own quiz and the Sync (the fast track). His own Psyche Sync page also opens with the same questions. Muse sends one final message: card, report and the quiz link.
4. **Jeff's Muse writes the Sync report** and locks it so only the two Muses can open it:
   - Jared's Muse made an X25519 key pair (`x25519`, pure Python) and keeps the private half as `K`. The public half went up inside the invite's locked card box.
   - Jeff's Muse locks the report with its own fresh key and Jared's public half, sending `deep` and `ek` and keeping `D`.
   - The page's own box only says `{muse: true}`.
   - So neither a forwarded link nor PsycheAI can read the report.
5. **Once both have taken each other's quiz,** the page shows both scores and "Your Sync with … is ready: open it in Muse, under My Syncs". **My Syncs** in Muse sends one file: every finished Sync in full, with Syncs still in progress at the top, each linking to its page for the quiz.

**The report's sections, in order:** You two (Sync score), How you two sync, Side by side, How well you know each other, Try this. The viewer is marked "Name · you".

**What links give access to:** there are no accounts. Anyone with the main page link (`#s.….o.…`) can see that person's list and quizzes. Anyone with a friend's link sees that one Sync's quiz and scores. Since 465, neither shows the report.

**Older Syncs** (started before 465) still show in full on their web page.

**Interests:** the Psyche read writes a hidden list of 15 to 30 interests (`interestList`, Pair's format and item list). It goes only into Syncs, where code finds every shared interest.

## Open items

1. **The website privacy page** (psycheAI `docs/muse-privacy`) still says a finished Sync stays on its page. It should now say:
   - the full Sync is only in the two Muses;
   - the page keeps the quiz and scores;
   - the hidden interest list goes into a Sync, locked.
2. **Two-account test in Muse of the new flow.** Check:
   - Jeff's one tap and his single final message.
   - The quiz open straight away while Muse works.
   - My Syncs showing the file only after both quizzes, and the morning "Your Sync with … is ready".
   - That Muse's safety check doesn't trip on My Syncs, a file with names and scores plus page links.
3. **Suggested, not built:** Jeff's Sync link also opens his own main page (the `.m.` part). We discussed splitting it so his main page comes only from My Syncs, but nobody decided.
4. Older Psyches have no `interestList` until a fresh Psyche is made.

## How to work here

- **Read both CLAUDE.md files.** Key rules:
  - README.md is the design log: record every behaviour change.
  - Privacy claims must stay literally true.
  - "One process across products."
  - Never raise a safety-check phrase baseline without asking.
  - Pair is worked on in other sessions: don't change Pair code. Reading `lib/pairschema.js` is fine.
- **App tests:**
  - `npm test` (about 975 checks). Run `npm ci` first in a fresh container (for `@resvg/resvg-js`).
  - Afterwards, always run `git checkout -- skill/.first-run.json`.
- **Site tests:**
  - `npm test`.
  - The UI suite needs `node_modules/playwright` and `playwright-core` symlinked to `/opt/node-tools/node_modules/…`, then `rm -rf node_modules` afterwards; never `npm ci` there.
  - Run `node tools/seo-pages.mjs` after editing `tools/seo/` or the FAQ.
- **Checking the Sync page by eye:** run a local two-person test: start the server in-process, have Python run the start and the friend, answer both quizzes through the API, and take Playwright screenshots in separate browser contexts.
- **Commits:** end every message with the co-author and session lines the session gives you.
