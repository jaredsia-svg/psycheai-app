# Plan: PsycheAI plugin with Psyche Pair

Agreed 28–29 October 2026. README.md stays the design log of what is built. This file is what comes next, in order. Tick items off as they land.

## The product

- **One Muse plugin, named PsycheAI, at `app.psycheai.io/mcp`.** Two modes:
  - **Know yourself** (default, free): Muse reads Instagram, writes the PsycheAI card and full report in PsycheAI's own format, and they open on psycheai.io.
  - **Psyche Pair** (opt-in, one tap after the read): the same read becomes the matching profile.
- **Combined but separable.** Dating is its own module (tools, data, instructions), so it can become a separate connector if Meta approves PsycheAI but not dating.
- **Self first.** The user answers no questions until they opt into dating.
- **Muse writes the report.** No Gemini on the Muse path. "Ask PsycheAI" becomes "Ask in Muse" for Muse reads.
- **The upload path stays** (Instagram export, WhatsApp, Google, Facebook), as today:
  - the first card and report per username are free, later ones US$5, and the merged path stays on
  - Gemini Ask stays for uploads and deepened reads
- **Muse users can add WhatsApp and Google later** on psycheai.io: a "deeper read" anchored to the Muse card. The first one counts as that username's free upload read.

## The flow

**Know yourself: three taps and a wait.** Add the plugin, sign in (one tap: Google or Apple, with an email code as the fallback), allow Instagram. Then one message: "Your Psyche is ready", with the card image, the report link, and "Want PsycheAI to introduce you to people who fit you? [Yes] [Not now]".

*Psyche Pair and Weekly below are superseded (15 Dec 2026) by "Psyche Pair from the website": Muse only reads and analyses, and Pair happens on the website.*

**Psyche Pair: one message.** On Yes, one message containing:
- the card plus the photos Muse picked: "Does this look right?"
- who to meet, intent, religion (required), kids and marriage, as buttons
- "Anything you're looking for? (optional)"

The dispute happens here, until the user says it looks right, then `confirm_profile`.

**Weekly: one message.** "3 matches · 2 picks left", then card images with Pick buttons. Pending questions, intros and messages sit above it, and only when there are any.

**Chat defaults to Muse and the Instagram swap.** The web chat page is the email fallback only.

## Cards

- **The match card is the Psyche Card, plus the photo, plus the fit ring.**
  - Same panels and design, with the artwork kept.
  - First name, age and city instead of the full name.
  - The fit ring sits where the confidence ring is.
  - A "you two both…" line and "a natural pair" stand in for "most in sync with".
- **The shareable Psyche Card never shows a photo.**
- **What's revealed by stage:**
  - picked: + where you click, why the character, what they want
  - mutual: + about, chat, Instagram swap
  - The other person's full report is never shown.
- **Only positive or neutral wording.** "Where you click" lists only areas that clear the bar. Differences are worded as balance (PsycheAI Sync tone). No low scores, and never "clash", "incompatible" or "problem".

## Matching changes

- **No weak areas:** every scored area must clear a minimum, not just the overall fit.
- **Appreciates and turn-offs:** two short lists per user, from a fixed vocabulary (calm, outgoing, homebody, adventurous, planner, spontaneous, ambitious, easygoing, expressive, reserved, …).
  - Muse infers them, or the user states them, and they're reviewed in the dating message.
  - A turn-off hit means never matched. An appreciation hit adds points, and the card says it positively ("the calm planner you appreciate").

## Muse Sync

- **Sync with a friend:** "Sync me with @handle". The friend accepts in their own Muse, or gets an Instagram invite.
- **Scoring:** friends-mode weights. Muse writes the Sync in PsycheAI's Sync tone.
- **Result:** a Sync card image in the Psyche Card design.
- **Storage:** card-level profiles are stored with consent at first Sync.
- **Later, maybe:** couples Sync.

## Money

- The read is free on the Muse path.
- **Psyche Pair Plus, US$4.99 a month or US$29 a year:**
  - 5 picks a week instead of 2
  - a drop of 8 instead of 5
  - up to 5 custom must-haves instead of 1
- **Free tier:** 2 picks a week, unlimited answers to people who pick you, chat, the Instagram swap.
- **Payment** goes through Stripe on psycheai.io, tied to the same email account. No prices or upgrade prompts inside Muse.

## Security

1. **Encrypted at rest.** Every Upstash value is sealed under `PSYCHE_STORE_KEY`. Done.
2. **Emails apart from profiles.** Lookup is by HMAC. Done.
3. **Later:** privacy-page wording: "If you join Psyche Pair or use Sync, we keep your card-level profile, encrypted, so we can match you. We never keep your posts, messages or report."
4. **Before launch:**
   - two-factor sign-in on Render, Upstash, GitHub, Resend and Stripe
   - delete profiles inactive for 12 months, after one reminder
   - a one-page breach plan (PDPA notification to the PDPC)

## Build order

1. **PsycheAI repo, on a branch, for review before deploy:**
   - an import endpoint for Muse reads (encrypted, key in the link)
   - a "from Muse" source, free
   - an "Ask in Muse" button
   - "Add more data" giving a deeper read anchored to the Muse card
2. **Plugin.** Done.
   - rename to PsycheAI, with the two modes and self first
   - one-tap Google/Apple sign-in
   - a tool that hands Muse PsycheAI's report rules and structure
   - publishing to psycheai.io
   - mapping the read to the matching profile
   - appreciates and turn-offs, no weak areas, positive-only cards
3. **Design.** Done.
   - PsycheAI's tokens, components and dark mode on every page
   - the match card redrawn from the Psyche Card
   - site pages moved to psycheai.io
4. **Muse Sync.** Done. No score, as on psycheai.io: PsycheAI's Sync is read, not rated.
5. **Psyche Pair Plus** with Stripe. Done.
6. **Upload users joining Psyche Pair,** and deeper reads updating the matching profile. Done (`lib/join.js`, and "Use for Psyche Pair" on psycheai.io).


## Psyche Together

Agreed 8 November 2026 (plan, fifth draft). Standalone skill in together/, off unless PSYCHE_TOGETHER=1. README "Psyche Together".

- [x] Server mailbox (lib/together.js): locked boxes by the code's hash, hidden tools, end and forget.
- [x] Its own skill, served from /together and signed apart (tools/sign-together.mjs).
- [x] The check-in: adults, stage, nine core questions, private safety question, deeper questions from the Psyche, big decisions by stage.
- [x] The couple view, the joint read and each person's For you, with their checks; the page; End.
- [ ] Phase 0: install fresh several times to see whether Muse's safety check passes it; counsellor review of the questions, safety wording and resources.
- [x] Phase 1: payment on the website (built 9 Nov 2026 as app.psycheai.io/together/buy, tied to the PsycheAI account rather than a code in the prompt: lib/togetherpay.js), credited only by a signed webhook, refunded if the partner never joins. Off until `PSYCHE_TOGETHER_PAID=1` and `STRIPE_PRICE_TOGETHER` are set. Not yet: a refund made in Stripe by hand doesn't take a credit back. 18 Nov 2026: US$5 for both in eleven currencies, a buy page that shows what you get, and a sample report at /together/sample (README "The Psyche Together page").
- [x] Offered from PsycheAI's menus ("Psyche Together with my partner"), and a partner's invite kept while they make their Psyche.
- [x] Phase 4: message signals (turning towards, repair, being there when it counts, who plans) and the three-view gaps.
- [ ] The offer in PsycheAI: only when relevant, said to be paid, with price and refund terms before the link; CLAUDE.md's "nothing sold inside the host" narrowed for it.
- [x] The four-week re-check (release 17): the same questions again every four weeks, what moved on top of the page.
- [x] Overall satisfaction and how satisfied each thinks the other is (release 17), for the couple only.
- [ ] The six-month redo.

## How well do you know me? (the quiz)

Agreed 27 November 2026. Built in release 225 (README "The quiz"). A PsycheAI user makes a quiz about themselves in Muse, sends the link to friends, and each friend answers on a web page with no sign-in. Making a quiz needs Muse; taking one doesn't.

**Decisions**
- Muse only for making a quiz. No web quiz for someone without Muse: the turnaround is "make your quiz in Muse".
- 5 to 10 questions, 4 options each. The owner picks every right answer; the read's pick is only a starting point.
- Right or wrong shows straight after each answer (✓ "You know me" / ✗ "Not quite"), and a wrong answer never shows the right one. The end screen keeps the ✓ and ✗.
- A friend sees the answers they missed only once they've made their own quiz.
- Deep, not trivia: hypotheticals, motivations, the report's findings, blind spots, regrets.

**Where questions come from**
- Posts, stories, interests and motivations: may be stated outright ("What did I post about most this year?").
- The report's findings (traits, patterns, the character, blind spots): may be stated as findings.
- Messages: nothing in them is quoted, paraphrased or described, no events and no conversations. A finding they helped shape is used only in words that would hold from posts alone.
- Other people: never, even from posts (no names, handles, or who is in a photo).
- Politics, religion, kids and marriage: never asked (release 226 took out the "Beliefs and future" group, with the spares and swapping: too confusing).
- Ten questions of six kinds (release 226): two year, two numbers (counted from their own Instagram), two would-they-rather, two deep, one hard, and their character last. "All of the above" may end up to two questions.
- Age, gender, orientation, ethnicity, health, height and drugs stay out.
- Every question, including ones the owner writes, goes through the custom questions' keyword filter (`lib/questions.js`).

**A quiz of 10:** 2 warm-ups (posts, interests), 5 deep (findings, motivations, hypotheticals), 2 hard (blind spots, how they come across vs who they are) and the finale, "Which character am I?". The wrong options are plausible: drawn from the owner's own traits, so only a friend who knows them gets it.

**The owner, in Muse**
1. After the Psyche is published, What's next is, in order: "Pop quiz my friends about me", "Sync with a friend", "Add WhatsApp or Facebook and generate a Fresh Psyche", "Psyche Together with my partner", "More". "Ask PsycheAI questions about myself" moves under More. When a friend's Sync link is waiting (release 223) or the Together read is ready (release 224), the quiz goes under More.
2. One widget with the questions: each has Keep / Swap / Edit / Remove, the options, and the answer to confirm; "Add a question" and "Beliefs and future" at the end.
3. "Your quiz is ready": the quiz card image and the quiz link with a one-line invite in a code box to copy, as the Sync invite is (`Take my quiz: how well do you know me? <quiz link>`), and "Save for my Story" (an image for Instagram's link sticker). PsycheAI sends nothing itself: the user copies the line and sends it wherever they like.
4. Results: a line on the next menu tap ("3 friends took your quiz: Ana got 9/10"), the digest when away, and, at 3 answers, "What friends get wrong about you" (counts only).

**The friend, on the quiz page**
1. The owner's Psyche Card and "How well do you know Jared?", and a first name to type.
2. One question at a time, ✓ or ✗ after each.
3. The score card: "8/10, you know Jared better than 70% of his friends", a "Best friend" badge for the top score, their rank (others' first names only for friends who ticked "Show my name"), and "Share my score".
4. "Your turn: make your quiz in Muse": one tap copies `Install https://psycheai.io/skill and make my quiz for Jared: <quiz link>`. Shown only after the score and only on that tap, never beside the friend's answers.

**The friend, back in Muse:** the pasted line installs PsycheAI and makes their Psyche, as a Sync link does. Then What's next is "Make my quiz for <name>" and "More", and their finished quiz shows the link and its invite line in a code box to copy, headed "For <name>", the same as any quiz: nothing is sent through Instagram messages. Making it unlocks the answers they missed on the owner's quiz.

**Privacy and storage**
- The quiz is locked on the owner's device, with its key after the # of the quiz link, so the server never receives the key.
- The server keeps only boxes it can't open: the quiz, and each friend's first name and answers, locked in the friend's browser with the quiz key, so only the owner's device opens them. It keeps a count and a score per answer, for "better than X%" and the news.
- The page is `noindex` and out of the sitemap.
- The browser holds the answers to mark them, so a determined friend can read them in the page: accepted, it's a game.
- The quiz ends when the owner ends it or deletes their data, and with it every answer.

**Muse safety check (flag before shipping)**
- The instruction that writes the questions states the messages limit in the same line: "from posts, stories, interests and the report's findings; nothing from messages is quoted or described".
- The "Beliefs and future" line says in the same sentence that the owner states the answer.
- The invite line and the Story image carry a link: they appear only in a code box or image for the user to copy or save, never sent by Muse, and never beside private data.
- Results come back as counts and scores, never a friend's answers as text beside a link.
- New wording in SKILL.md and results goes to Jared before release; no safety-check baseline is raised without asking.

**Build**
- [x] `bin/psyche.py quiz`: writes the questions from the read under the rules above, the widget, locking, the link; `tap` handles its buttons.
- [x] Menus: "Pop quiz my friends about me" after the Psyche; "Make my quiz for <name>" after a quiz link; quiz news on the menu.
- [x] Server (`lib/quiz.js`): create, get, answer and end, with locked boxes only; counts for "better than X%" and the news; the digest line.
- [x] The quiz page `/quiz/<id>`: one question at a time, ✓/✗, score card, rank, "Show my name", the turnaround.
- [x] Images: the Story image, drawn in the skill (`quiz_story_image`), with no beliefs-and-future content. The page shows their own Psyche Card; a score card image is left for later.
- [x] "What friends get wrong about you", at 3 answers.
- [x] Unlocking a friend's missed answers once their own quiz exists.
- [x] Selftest: no stated-only answer pre-filled; nothing from messages; no other people's names; nothing readable on the server; the sensitive group off the images; safety-check phrase counts.
- [x] README design-log entry; sign a new skill release.

## Psyche Party for everyone (start on the website)

Agreed 8 December 2026 with Jared. A Psyche Party can start from a website link, needs no Psyche to play, and is scored in points. Built in stages, in this order:

- [x] **1. Start on the website, points only** (release 293). `psycheai.io/party`: "Start a party" with a first name (the host is a browser player like any friend), or type a 5-character room code. The lobby shows the party link first, then the QR code, then the room code. Points, not drinks: a right guess +1, the hot seat +1 for each friend they stump, +1 to whoever a group round picks, a truth or dare done +1 and skipped −1. The deck refined: no drinking mechanics, no never have I ever, no "everyone who has…" rules, no hot takes.
- [x] **2. Fillers** (release 293). The game plays with no questions loaded: group rounds and wild cards until someone's questions arrive. Two new group kinds:
  - **Think like the room:** six choices, you score by picking what most of the room picks ("The best superpower", "The worst thing to find in your new flat", about 30 written fresh).
  - **Closest guess:** each types their own number privately, then guesses the room's average; the closest scores, and the reveal names who is highest ("The age you feel inside", "How happy you are right now, out of 10", "The age you'd like to retire", "How many times you've moved home", "People you could call at 3am", "Hours a week you'd work if money didn't matter").
- [x] **3. Questions added by hand.** "✍️ Add questions yourself" under the Muse line opens a pop-up: one prompt at a time, any time in the game, answers of 40 characters at most, locked like everything else. Each answer becomes a hot-seat question ("What's the worst gift Jared ever got?", other players' answers to the same prompt as wrong options, or our own) or a "who among us" round. No free-text questions for now. The host can skip a typed answer. Prompts: worst gift, most irrational fear, biggest pet peeve, guilty-pleasure song, a food you refuse, go-to karaoke song, a job for a week, first buy with a surprise $10,000, most trouble as a kid, weirdest childhood belief, celebrity to swap lives with, most annoying habit.
- [x] **4. A lighter read in Muse for a party.** The pasted line reads only posts, stories, likes and rhythm (no messages, and no question about them), makes the digest and the questions straight from it; findings only when a question needs one. One tap, never a "party-only read" choice. The full card and report are offered after the game, with or without messages (asked by Jared: "After game, it should offer option to include direct messages").
  - [x] Faster (release 296): no photo descriptions, findings by question type with no revelations, two helpers at once, and the first questions in as soon as collect is done.
- [x] **5. Muse-started parties on the same flow** (light read, fillers, points). Everyone joins on the party page; Muse only adds questions, from the line that page gives. A host in Muse gets the open room and its link at once (QR and room code on the page), with their questions added automatically; pop quiz questions are reused when there are any, for host or friend (asked by Jared: "Host get questions automatically if starting party in muse. Reuse the pop quiz questions if available for any user.").
- [x] **6. Questions about friends** (release 294, agreed with Jared: "Limit 8 people for the instagram handle method. But no limit to number of people who can join the party", "build it with 1 and 4", "make the caption rules be same as the one in the pop quiz"). For a party the host started in Muse (release 295: or on the website, once their page's line is pasted into Muse): the host adds up to 8 Instagram handles before the game; Muse reads each one's profile and own posts (private accounts too) and writes 2 questions: what they posted about in a month ("<activity> in <place>", asked by Jared), which caption they really wrote (else finish one of theirs), and the year of their first post when one of those is missing. Each friend picks their handle on the party page ("Which one is you?"; release 295: the pick keeps them, no Keep or Remove); the host sees who picked which, can undo a wrong pick, and never sees the questions. No upper limit on players. Release 295 (asked by Jared): faster (handles looked up first, the latest 30 posts with no paging, every handle at once, the month's wrong options written by the script) and a story highlight's title as the third question type. More question types to come.
- [x] **7. Characters and a finale** (release 298, agreed with Jared on 9 December 2026: "Can we combine this psyche character into part of the muse questions generation?", "Yes ok" to the finale rules). The party read also picks a character and one short line (posts only, never messages, side only from what they state); players are initials on a colour until the end; the game ends with "Who's who?" (up to 5 characters, one at a time) once every question is asked and at least 12 rounds are played, after a 2-round countdown for anyone with no questions, waiting at most 5 minutes for Muse; the host can start the finale or end now.
- [x] **8. Turns and Play again** (agreed with Jared on 9 December 2026): at most 12 turns for up to 4 players, 15 up to 6, 16 up to 8, 18 beyond; "🔁 Play again" keeps the party and carries over what wasn't asked.

## Psyche Pair from the website

Drafted 15 December 2026. Agreed with Jared the same day: "Matches on website. Nothing should be done on muse except for the analysing of ig profile and doing analysis. Everything else on the website." and "sensitive matching fields like attachment style be 'Match only', not shown publicly." Agreed in full the same day: "Yes private list is right. Just open straight away, no minimum, can just say be patient for your match. No wildcard for now. Aim is to reduce dating fatigue." A dating flow that starts on psycheai.io, uses Muse once to read Instagram, and does everything else on the website. The goal: fewer steps, better insight per step, and matching that costs almost nothing to run.

**Principles**
- **Muse only reads and analyses (agreed).** Muse reads Instagram and makes the analysis, and nothing else: no sign-in for Pair, no questions, no review, no matches, picks, intros, chat or Instagram swap. All of that is on the website. AI runs once per person, in Muse. Matching on the server is arithmetic on schema fields (`lib/score.js`), with no model calls, so cost doesn't grow with the square of the pool.
- **Reuse before building.** The install line, the read, `publish_psyche`, `lib/join.js` (a read becomes a Pair draft), `lib/pairform.js` (the stated answers as one web page), scoring, calibration and weekly drops all exist.
- **Skip Muse when we can.** Someone who already has a Psyche never goes back to Muse: their latest read becomes the draft directly (`join.js`).
- **Ask only what changes the match.** Every question has to earn its place: required stated fields, then the few low-confidence fields that weigh most.
- **The user decides what crosses over,** field by field, on the website before anything goes live.

**The flow: four actions at most**
1. **Website:** "Find people who fit you" → one-tap sign-in (Google or Apple, email code as fallback). If they have a Psyche, skip to step 3.
2. **Muse, once:** the page shows the existing install line in a code box with a one-time join code (10 minutes, stored hashed through `store.hash`). They paste it and tap Allow. The skill makes the Psyche as today and posts the card-level summary through `join.js`, tied to the code. No new wording sends anything outside that path. Muse's last message is only "Your Psyche is ready, back to the website to finish" with the link, and no chat content beside it. No questions or Pair steps in Muse.
3. **Website, one page (the review):** `pairform` grown into a single page holding:
   - the match card as others will see it
   - each inferred field in plain words, with a one-line "why we use this" and its choices: **Show and match** / **Match only** / **Don't use** (deleted, not hidden). Private fields (below) offer only **Match only** / **Don't use**: they are never shown to anyone else
   - the stated questions (who to meet, age range, city, intent, religion, kids, marriage) as taps
   - at most 3 adaptive questions (below)
   - one submit → live.
4. **Weekly, on the website only (agreed):** the drop, picks, intros, the mutual reveal and chat are website pages, with the existing email nudge (`notify.note`) to bring people back. Nothing about matches appears in Muse.

**Better insight with fewer questions**
- **Adaptive questions.** Rank every unfilled or low-confidence field by `weight × (1 − confidence) × how much it splits the user's candidate pool`, and ask the top 3 as single taps. A field that wouldn't change who they see isn't asked.
- **Tap to correct.** "Not me" on any inferred line opens its options and saves the choice as stated. Stated always wins, as now.
- **Optional depth, never required:** adding WhatsApp or Google raises confidence (exists on psycheai.io).
- **Canonical vocabularies.** Interests, appreciates and turn-offs come from fixed lists so they overlap across people (`lib/schema.js`). New words map to the nearest list entry or are dropped.

**The field framework (in `lib/schema.js`)**

| Layer | Fields | Source | Exclude? | Role |
|---|---|---|---|---|
| 1. Hard filters | age, gender, seeking, age range, city, intent, **+ distance radius, + availability (weeknights / weekends)** | stated | no | Removes most pairs before scoring |
| 2. Dealbreakers | kids, kids when, marriage, religion (+ importance), smoking, drugs, custom must-haves | stated / stated only | religion no; others yes | Must = filter, nice = points |
| 3. Compatibility | attachment, love languages, closeness, reassurance, conflict, repair, expressiveness, social, pace, ambition, money, family involvement, Big Five, motivations | observed + stated, with confidence | yes (Show / Match only / Off) | Weighted score at the weaker confidence |
| 4. Spark | interests, values, character, patterns, appreciates and turn-offs | observed | yes | Small boost; the "you two both…" line |
| 5. Behaviour | picks, passes, mutual yes, date happened, would meet again | the app | n/a | Tunes weights over time |

- **Private by design (agreed): Match only, never shown publicly.** Attachment style, reassurance need, closeness, conflict style, repair, money, and Big Five scores. They count in scoring but never appear on a card, a match page or anything the other person sees, at any stage, and the user can't switch them to Show. The user may still turn them Off. The list can grow; it never shrinks without Jared. (List confirmed by Jared, 15 Dec 2026.)
- New: a per-field `share` flag (`show` / `match` / `off`) on the cell; private fields accept only `match` or `off`. `match` is never drawn on a card (selftest leak scan extended). `off` deletes the cell.
- Fields that calibration shows don't predict mutual yes or "would meet again" get dropped from the review page, so each version asks less.

**The matching algorithm**
1. **Candidate index, not every pair.** Group the pool by city × gender × seeking × age band each week, and score only within compatible groups. This takes the run from N² to roughly N × group size.
2. **Filters both ways** (exists): seeking, age, intent, musts, turn-offs, blocks, plus the new distance and availability checks.
3. **Score** (exists): seven dimensions, weaker-confidence weighting, coverage shrink, nice-to-haves, appreciates, the behavioural attraction bucket (`lib/attraction.js`, never photos), no weak area (`AREA_FLOOR`), calibrated to a fit % (`lib/calibrate.js`).
4. **Rank reciprocally.** Order a drop by how likely both are to say yes, not by score alone: score × the chance each picks the other, using pick rates from behaviour only. Cap how many drops one person appears in each week, so popular profiles aren't flooded and everyone gets seen.
5. **Learn the weights.** Once there are about 200 mutual yeses with date check-ins (`log_date`), fit the dimension weights to "mutual yes" and "would meet again", shrunk toward today's `WEIGHTS`. Re-fit monthly, and log each weight set with its date in README "Calibration".
6. **No model on the server.** The card's "why" stays rule-based (`highlights`), so there's no per-pair AI cost.

**Launch: open straight away (agreed)**
- No minimum pool and no city gate: anyone can go live as soon as they submit the review page.
- A week with no match above the threshold shows a calm "Be patient, your match is coming" on the matches page (and no email that week), never an empty-looking list or a nudge to lower the bar. Fewer or no matches is the point: less dating fatigue.
- Psyche Party is the main way in: after a game, "Use my Psyche for Pair" goes straight to step 3.

**Privacy and safety**
- Only schema fields cross into Pair, and every write path goes through `validateProfile`. Never report text, posts, captions or other people's names.
- Stated-only and sensitive fields are asked, never inferred (unchanged). Required consent wording for special-category data (religion, orientation through seeking) on the review page.
- 18+ check before matching. Delete-all removes profile, matches and chats.
- Report and block on the web pages, reusing the reported-thread review in `lib/chat.js`.
- Muse safety check: the install line is the existing one plus a code. Any new SKILL.md or result wording goes to Jared before release, and no baseline is raised without asking.
- Check Meta's terms for carrying an Instagram-derived profile to our own website.

**Measures**
- Steps and time from landing to live profile (target: under 5 minutes, 4 actions).
- Share of people who submit the review page, and share of fields set to Off.
- Mutual-yes rate per drop, date rate, "would meet again" rate, before and after learned weights.

**Build order**
- [ ] 1. Join code on psycheai.io, carried in the install line; `join.js` accepts a read tied to the code. Existing Psyche holders skip Muse.
- [ ] 2. The review page: `pairform` plus per-field Show / Match only / Off, "why we use this", tap to correct. Schema `share` flag and the private-by-design list; the selftest's card leak scan extended to `match` and to every private field on every page another user can see.
- [ ] 3. Adaptive questions (top 3 by weight × uncertainty × pool split).
- [ ] 4. Matches on the website: drop, pick, intro, mutual reveal, chat, report and block, email nudge.
- [ ] 4a. Take Psyche Pair out of Muse once the website covers it: the connector's Pair tools, the Pair parts of `lib/instructions.js` and the menus (`lib/next.js`) stop offering matches, picks, intros and questions, and point to the website instead. Existing Muse Pair users keep their profile and matches, now on the website. Check the Muse safety-check phrase counts on every changed file.
- [ ] 5. Distance radius and availability fields, with their filters.
- [ ] 6. Candidate index and reciprocal ranking with an exposure cap.
- [ ] 7. Learned weights from mutual yes and date check-ins, once there is enough data.
- [ ] 8. Party → Pair hand-off; the "Be patient, your match is coming" state for an empty week.
- [ ] 9. README design-log entries and selftest checks for each step.

**Decided**
- Matches on the website only; Muse only reads and analyses (Jared, 15 Dec 2026).
- Sensitive matching fields are Match only, never shown publicly (Jared, 15 Dec 2026).

- Private by design: attachment, reassurance, closeness, conflict, repair, money, Big Five (Jared, 15 Dec 2026).
- Open straight away, no minimum; an empty week says "Be patient, your match is coming" (Jared, 15 Dec 2026).
- No wildcard below the threshold for now: the aim is less dating fatigue (Jared, 15 Dec 2026).
