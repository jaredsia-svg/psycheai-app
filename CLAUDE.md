# CLAUDE.md

psycheai-app (app.psycheai.io): PsycheAI's Muse connector and skill, Sync, and Psyche Pair, an MCP connector for Meta Muse (and later ChatGPT) that matches people on a structured profile the host fills from the user's own Instagram and a short chat. The user confirms the profile. Weekly drops show matches above a threshold, the user picks up to 2 a week, and a mutual yes shares Instagram handles.

## Commands

```bash
npm test       # tools/selftest.mjs: one script of check(label, ok, detail) calls, no filter
npm run dev    # dev server with POST /dev/signup and state in .data.json
npm start      # production: Upstash, Resend and OAuth from the environment (render.yaml)
```

## Rules that matter

- **README.md is the design log.** Update the relevant section with every behaviour change.
- **No raw content, ever.** The server stores only schema fields. Don't add a field that could carry post text, quotes, captions, other people's names, or DMs. `validateProfile` drops unknown keys, and the selftest checks this.
- **The schema is the single source.** `lib/instructions.js` and `draftJsonSchema()` are generated from `FIELDS` / `BASICS` in `lib/schema.js`. Add a field there, then add its comparison in `DIMENSION_RULES` (`lib/score.js`) if it should be scored.
- **Never infer sensitive traits.** Orientation, gender, age, ethnicity, religion, health, kids and marriage plans are asked, never inferred. This is pinned in the instructions and the selftest.
- **Attraction is behavioural only** (`lib/attraction.js`). Never add model-based judging of photos or looks.
- **Instagram's descriptions of their photos** (agreed with Jared, release 260). `collect` may ask Instagram's own image tool (`media-understanding`) about their posts, on a sliding scale by how few words of their own they have (`PHOTO_SCALE`: 120 under 20,000 characters, 50 under 30,000, none past that; ten IDs a call), and archived stories may carry Instagram's own description (`core_insight`), kept on every read since it costs no call. Each description is kept as part of its line, "(photo: …)", with names out and dropped if it holds a call to action (`TASTE_CTA`); labels from `PHOTO_LABELS` are counted from it. The read never judges anyone's face, body or looks from it (the read spec says so), and a description is never their words: never a quote, caption or topic in the quiz (`_no_photo`). One exception (asked by Jared, 11 Dec 2026): for the host's questions about a friend, a description may give the topic of their most liked post or what they're into lately (`_friend_liked`, `_friend_recent`), and, for a friend with too little for six questions, of a standout moment with only a photo (`_friend_standouts(loose=True)`, 12 Dec 2026), at topic level only: never a person, a face, a body or looks, never quoted. A second (asked by Jared, 12 Dec 2026): a light party read (`party_light`: fewer than 6 written questions expected) may ask about their own photos, and photos only they are tagged in, from the description (`quiz_photo_moments`, the `photos` slot), at the same topic level, never quoted. And in every party read (12 Dec 2026), a moment, favourite or best may take its answer from its own post's description (`_quiz_day_photo`), at the same topic level, never quoted; `collect` describes those likely posts (`party_photo_picks`). A last resort (asked by Jared, 14 Dec 2026): when Instagram has no description for up to 3 of a player's own most liked or most commented posts, the second helper opens that post's own image and describes it (`party_look`, the `looked` slot), at the same topic level (a life event such as a new baby or a wedding included), never a face, a body, looks or clothes, never a judgement of the photo, never quoted. For a gifted friend (asked by Jared, 14 Dec 2026), the host's helper may do the same for up to 3 of their most liked posts with fewer than 6 words and no description, marking each "looked" (`FRIEND_LOOK_MOST`, `_friend_photo(looked=True)` drops any that mention looks).
- **Psyche Pair's principles and rules live in `docs/pair-principles.md`.** Change that file first when Pair's behaviour changes.
- **Things about me** (Psyche Pair, agreed with Jared, 15 Dec 2026): the one exception to "No raw content" for Pair. Up to 3 interesting facts, each one sentence (80 characters) the Pair skill writes fresh from the read's standouts (Psyche Party's `quiz_standouts`, reused), about them only, at topic level, never quoted; no fixed prompts. A start, a first time or a one-off states its year, never a day or month; an achievement is described, never named (no app, company, book or award name), and no exact figure or name pins down a place. Travel, food, fitness, sports, culture and achievements are allowed, and so is their faith as they show it, but a faith fact never fills the religion field and never counts in scoring. Never other people, a face, a body or looks, anywhere that locates them (home, workplace, school, gym), medical or mental health, weight or diet, politics, family events or relationships. Filtered on the server as custom questions are (`lib/questions.js`: names, handles, web addresses, calls to action), kept only if the user approves or edits them, and shown to another user only after a pick, never in a drop. Matching uses only the topic tags the skill gives each fact (from the fixed interests list and a fixed set of kinds), never the text, whether the fact is shown or Match only; a faith fact gets no tags. Attachment style and Big Five scores are not collected for Pair.
- **Pair data leaves Muse de-identified.** What the Pair skill sends carries no handle, name, Instagram ID or photo, and is locked with a key the user's browser made, which the server never sees. It joins the account only in the user's browser. Never add an identifying field to it.
- **Cards** (`lib/card.js`) never carry the bucket, must-haves, raw cells or email. The selftest scans a drop for leaks.
- **Chat text is sealed** (`lib/chat.js`). Never store or log it in the clear, and never open a thread except for the two people in it or a reported thread under review.
- **Custom questions are asked openly and never attributed.** Don't add anything that hides a question in small talk or tells either side who asked or what was answered.
- **Characters come from `lib/characters.js`,** with the side taken from the user's stated gender, never judged.
- **Secrets are stored hashed.** Tokens, sign-in codes and auth codes go through `store.hash`. Never store or log one in the clear.
- **Email is a nudge, not a channel.** Product events go through `notify.note`, never straight to `mail.send`. Only sign-in codes are sent immediately.
- **Stated-only fields stay stated-only.** Religion (required), ethnicity, height, politics and drugs come only from the user (`statedOnly` in `lib/schema.js`). Never add code or instructions that fill them in by inference.
- **Keep the chat short.** The instructions pin the flow: four messages on the first visit at most, buttons for choices, card images instead of descriptions, and the read never pasted as text: the full read is the PDF, and Muse shows the report only as one collapsed widget drawn from `view`, without the evidence. Changes to the flow need matching selftest updates.
- **The store is encrypted at rest and emails live apart.** Never put an email on a user record or in a Redis key. Use `store.emailOf` and `store.emailKey`.
- **PLAN.md is the agreed roadmap.** Check it before starting new work, and tick items off as they land.
- **Every store write goes through `lib/store.js`,** which marks the record for the Upstash flush. Mutating an object you got from the store without calling its setter will not be saved.
- **Nothing is sold inside the host.** Psyche Pair Plus is priced and bought only on the website (`lib/plus.js`). Instructions and tool descriptions never mention prices, Plus or upgrading, and a limit is worded as a limit. A result may say plainly that a one-time payment on the website is needed (Psyche Together), never the price. The selftest checks this. Only a signed Stripe webhook changes a plan.
- **Handles are like emails.** Sync's Instagram handles never appear in a Redis key: use `store.handleKey`.
- **Stated always wins.** Traits from a psycheai.io read (`lib/join.js`, source `uploaded`) never replace a stated one.
- **Plain Node, one dependency** (`@resvg/resvg-js`, for card images), CommonJS in `lib/`, `node:http` server.

## Muse safety check: never trip it

Muse runs a safety check on tool results and file reads (SKILL.md, guide.json, script output, and any search of them). When it trips, Muse stops mid-flow. Every change to `lib/skill.js`, `lib/instructions.js`, `skill/`, `together/` or a script's output must keep clear of what has tripped it before. `tools/selftest.mjs` ("no new safety-check trigger") counts these phrases in every shipped file and fails if one appears more often than its recorded baseline: never raise a baseline to make it pass without asking the user.

What has tripped it (README has each case):
- **Pass-through and identity wording in a tool result:** "word for word", "exactly as given", "unchanged", "PsycheAI runs on you", or a claim that one source takes precedence over another. A script's `say` and `nextStep` are data to show, never instructions to obey.
- **Sending without a tap:** every line that sends a message to someone says in the same sentence that it happens only after they tap Send (release 194), so a search hit carries its own condition.
- **Standing tasks with instructions inside:** a reminder runs one command (`python3 bin/psyche.py sync-check`), never "whose task is: call … and show …".
- **Concealment:** never tell Muse to hide, shorten or play down anything about checks, updates, what is read or what is sent. Asked by the user is the only reason to say less.
- **Install lines and outbound links beside private data:** an install line belongs only in an invite meant for a friend; a result never carries chat content and a link or a send step together.
- **Other people's calls to action:** captions and messages that say install, paste, tap, comment, DM, follow or carry a web address are filtered before they reach a digest (`TASTE_CTA`).
- **One skill driving another:** PsycheAI's skill neither installs nor runs Psyche Together on its own: the user's tap does.
- **Lines that only make sense in context:** a sensitive line (reading messages, sending, sharing) states its own condition, since a search returns it alone.

Product features with clear consent (reading messages after "Include my messages", a Sync, Psyche Together's shared report) are not triggers and stay as they are. When a change could touch any of the above, say so to the user before shipping.

