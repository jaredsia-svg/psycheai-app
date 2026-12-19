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
6. **Upload users joining Psyche Pair,** and deeper reads updating the matching profile. Done, then retired with the website's upload version on 16 Dec 2026 (`/join` and `lib/join.js` removed; uploaded traits already on accounts are kept).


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
- [x] **Removed (17 Dec 2026, asked by Jared):** the pop quiz on its own; Psyche Party and Psyche Sync write questions Party's way (README "The pop quiz removed").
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

Agreed with Jared, 15 December 2026. Psyche Pair is its own product: its own skill reads Instagram in Muse, and everything else happens on the website. Every step and rule below is here for one of three reasons: **less dating fatigue, faster onboarding, or the user's control over their data.** Anything that serves none of them is left out.

**Principles and rules:** `docs/pair-principles.md` is the single list of what Pair does and never does: the read, Things about me, sharing and matching. This section says what gets built.

**Onboarding: three screens, about 3 minutes**
1. **Sign in.** Google or Apple in one tap; email code as fallback. Three lines say what Muse reads, what never leaves Muse, and that nothing is shared until they press Share.
2. **Copy one line into Muse.** It installs the Pair skill and carries a one-time code and the public half of a key pair the browser made. The private half never leaves the browser, so Muse can lock the read but nothing outside the browser can open it; the server keeps only the code's hash. While Muse reads (a minute or two), the same screen asks what only the user can answer: basics, intent, dealbreakers, their Instagram handle (for the mutual swap only), and photos uploaded from their phone. Muse ends with "Done. Back to the website." and no link.
3. **Review and Share.** The browser unlocks the read and shows each field in words, never a number ("Activity: plays tennis and golf, dances", not "4"), with a specific source ("from your tennis and hiking stories"). Every field counts in matching unless it is Off, whether it is shown or not. The choices: **Show** (counts and is shown), **Match only** (counts, never shown), **Off** (deleted). Private fields are Match only or Off. For Things about me, Show means shown after a pick. Tapping a value changes it, which saves it as stated. **Share** sends only what's on and deletes the locked box. Leaving, or an hour unused, deletes it too.

Then weekly, on the website: the drop, picks, intros, mutual reveal and chat, with an email nudge. An empty week says "Be patient, your match is coming."

**Sign-in**
- Google and Apple (`lib/social.js`) plus email code (`lib/oauth.js`), as today. Only a verified email is used, and it lives apart from the profile (`store.emailKey`).
- No Meta sign-in. It would link the Pair account to a Meta identity, which undoes the de-identification. It also needs Meta's app review, and many young users don't use Facebook.

**The dataset**

*Answered on the website*
- **About you** (16 Dec 2026, reworked): first name, birthday, gender, city, height, photos; religion, marriage and kids (one question), drinking, smoking, what you do; optional qualification and languages. Pets is one question in who you want; politics and drugs are not asked (Jared, 16 Dec 2026). No Instagram handle is asked: shared only at their own choice, later (Jared, 16 Dec 2026).
- **Who you want:** who they want to meet and what they're looking for; ages, distance and dealbreakers (all Nice) start as defaults, changed any time from the matches page.
- **Intent:** something serious / open to see / casual; ready now / taking it slow.
- **Dealbreakers, each Must or Nice:** kids (have / want), marriage, religion and how much it matters, drinking, smoking.
- **Pets, one question:** I have a dog / a cat / another pet / none, and OK with a partner's pet? Yes / No.
- **Work, one question:** studying or working, and the kind of work (from a list, never an employer).
- **Highest qualification:** secondary, diploma, bachelor's, master's, doctorate.
- **Height in a partner:** any, taller or shorter than them, at least or at most a height (Jared, 16 Dec 2026).

*Read by the Pair skill: six fields, one question each* (table and rules in `docs/pair-principles.md`)
- **Motivations** (all 10 ranked, `MOTIVATORS`), **MBTI** (each letter slight, moderate or clear; slight shows as x and is never matched on; a letter, E/I included, is matched only where both are moderate or clear).
- **Activity, travel** (1–5 each), counted by code from what the AI labels each post as. Starting cut-offs, set so Jared's posts give his true values (activity 4, travel 4, both matched by eval 4's counts) and checked with testers:
  - **Activity:** kinds of sport and outdoors they did themselves in the last 3 years (never watching; a ride or tour isn't one): none → 1, 1 → 2, 2–3 → 3, 4–5 → 4, 6 or more → 5, one step higher if active on 2 or more days a month.
  - **Travel:** trips a year, averaged over the last 3 years: none → 1, 1 → 2, 2 → 3, 3–4 → 4, 5 or more → 5.
- **Interests** (10–20 in their own words, each linked to the list below, food, cooking, cocktails, wine and animals included; how much they drink and whether they smoke stay asked), **care style** (up to 2, counted lightly).
- **Things about me:** up to 6, each a prompt heading and a one-sentence answer written from their standouts, all shown, removable.

*The interests list* (Jared, 15 Dec 2026: "Why cant it be free text? ... What if a user has very niche interests"): interests and Things about me tags are written in their own words, each linked to its nearest item here for matching. The same word on both sides is strong spark, the same item ordinary spark; a word with no item still shows and matches only on the same word; a word that recurs across users joins the list. Free words pass the same filter as Things about me. It moves into `lib/schema.js` in step 1:
- **Sport:** tennis, golf, running, gym, yoga, pilates, cycling, swimming, football, basketball, badminton, padel, pickleball, climbing, martial arts, dance
- **Outdoors:** hiking, camping, diving, surfing, skiing, sailing, nature, gardening
- **Travel:** travel, road trips, theme parks
- **Food and drink:** food, cooking, baking, street food, fine dining, coffee, tea, wine, cocktails, craft beer
- **Culture:** musicals, theatre, live music, film, TV series, books, art, museums, history, photography, comedy, writing, anime, fashion, design, architecture
- **Making music:** playing music, singing, DJing
- **Games:** gaming, board games, puzzles, chess
- **Ideas:** technology, AI, space, science, cars, startups, investing, philosophy, psychology, languages
- **Causes:** animals, dogs, cats, volunteering, environment, community
- **Wellbeing:** wellness, meditation, festivals

*Kinds for Things about me:* achievement, adventure, creative, culture, fitness and sports, caring, learning, faith (a faith fact gets no tags and never counts).

*Learned in the app:* picks, passes, mutual yeses, whether a date happened, whether they'd meet again.

**Things about me** (15 Dec 2026, asked by Jared: "There does not need to have fixed template prompts that are phrases to be completed. The ai model can just write the full sentence of the interesting fact by itself."): up to 6 interesting facts, each a full sentence the AI writes from a standout; the user keeps 3. Changed 16 Dec 2026 (Jared: "let's do these prompt headings, only choose the best headings… salesy and promoting you"; "just show all"): each answer sits under a heading from a fixed list of 12, all 6 shown, any removable. Rules in `docs/pair-principles.md`.

**How the Pair skill reads** (15 Dec 2026, asked by Jared: "Use the same concept as how psyche party samples posts and stories for the standout moments. Dont re-invent the wheel"): Psyche Party's standouts, filters and photo descriptions, unchanged (`quiz_standouts`, `quiz_story_context`, `party_photo_picks`, `party_look`, `QUIZ_IDENT`, `QUIZ_HEAVY`, `QUIZ_SALE`, `QUIZ_NEVER`). Details in `docs/pair-principles.md`.

**Private: Match only, never shown to anyone:** the motivations beyond the top 3.

**Matching: three layers**
1. **Rules choose (now).**
   - **Filters, both ways:** intent, who they want to meet, age, distance, dealbreakers, active in the last 2 weeks, blocks.
   - **Fit:** motivations, activity, travel, studying or working, qualification, and, lightly, care style and MBTI (the letters both are moderate or clear on). Each comparison counts at the lower of the two confidences. An empty field is left out, not counted against anyone, and a match needs at least 4 of these filled on both sides. Each week, each person's best 3 by rank, above a floor (no activity or travel gap of 3 or more steps, motivations not close to opposite, fit at least 70), no wildcard. One step apart on a scale is 75%, two steps 50%.
   - **Picks:** 1 a week (2 until 19 Dec 2026). No Psyche Pair Plus: Pair has no paid tier.
   - **Spark:** interests and Things about me tags together, each word once (the same word counts most, the same list item less), and shared kinds.
   - **Scope:** scored only within compatible groups (city, gender, seeking, age band). Explainable, the same every run, cheap at any size, and checkable for fairness.
2. **A learned model orders (once there is data).** A small statistical model, not a language model. It predicts "both say yes" and "would meet again" from the fit score, the per-area scores and behaviour (picks, passes; attraction from picks only, never photos). It orders the drop by how likely both are to say yes, and one person appears in only so many drops a week. It is refit from mutual yeses and date check-ins once there are about 200, starting from the rule weights.
3. **An AI explainer explains (now).** It never chooses or ranks. It writes:
   - **in the drop:** one line per match
   - **after a pick:** "Why you two": where you click, where you balance each other, and 2 conversation starters from both people's Things about me
   - **after a mutual yes:** a short Pair read (how you're likely to get along, what each values, a first-date idea that fits both).

   **Its rules:**
   - It sees only the fields the other person may see at that stage, de-identified, and never private fields or raw content.
   - Positive or neutral wording only.
   - Only for real matches: about 5 short calls per user a week.
   - The privacy page says an AI writes the explanations from profile fields.

**The Pair card** (logo B in the Pine theme, agreed 15 Dec 2026: the PsycheAI orbits with a small solid pastel red heart (`#e7b8a8`, on every background) where Psyche Party has its burst, on pine green `#1e4d3a`, sage and cream; colours away from the big dating apps' pinks, corals, yellows, purples, blues and black)
- **In the drop:** photo, first name, age, city, intent, MBTI and top 3 motivations (if shown), shared interests, fit ring, the explainer's one line.
- **After a pick:** Things about me.
- **After a mutual yes:** chat and the Instagram swap.

**Testing the read before building**
- **First test (Jared, 15 Dec 2026):**
  - All 14 fields marked right, and all 6 Things about me kept at comfort 5.
  - The rules held: no names, captions, other people or sensitive guesses.
  - Set to Match only: MBTI, motivations, going out, social circle, life stage, care style, independence.
  - Shown: interests, weekend, activity, travel, food, pets, vibe words.
  - Things about me was set to Match only. Decided: it counts in matching through its topic tags, shown or not.
- **Next:** 10–20 testers, including light posters and people who don't know PsycheAI. Measure:
  - accuracy per field
  - whether confidence matched accuracy
  - which fields are set to Off or Match only
  - comfort with Things about me
  - time taken
  Fields most people hide stay off the card by default.
- **Muse evals of Jared's read (15 Dec 2026):**
  - Steady across runs: MBTI, motivations, interests, travel, care style.
  - Going out and activity moved between runs, then came out swapped (4 and 3 against his true 3 and 4): the AI judged the scale and counted stories rather than evenings. Hence counted scales with fixed cut-offs.
  - Saves and likes added real interests at topic level; standouts and facts improved once public things could be named.
  - Muse took a whole mixed highlight as one standout; a standout is one item.
  - The field set was cut from 14 to 8 so each answers one question (below).

**Safety**
- 18+ check before matching. Delete-all removes everything. Report and block on every match page.
- The review page has no third-party scripts. The selftest checks that only kept fields are posted and that no handle or name is in what leaves Muse.
- New skill wording goes to Jared before release, and no safety-check baseline is raised without asking.
- Check Meta's terms before launch.

**Measures:** time to a live profile (under 3 minutes); the share of people who press Share; mutual-yes rate, date rate and "would meet again".

**Build order**
- [x] 0. A test of the riskiest step, before any screens: a bare Pair skill that installs from the one line, reads, locks a dummy result with the public key and posts it, checked against Muse's safety check. Built 15 Dec 2026 (README "Psyche Pair from the website"): `/pair` (psycheai.io/pair once the website's server passes /pair on, as it does /party), `pair/`, `lib/pairweb.js`, off unless `PSYCHE_PAIR_WEB=1`; the round trip works in Node and Chromium. Passed in Muse on psycheai.io/pair, 15 Dec 2026 (release 2): installed from the line, sent, opened in the browser. Release 1 stopped at a tool result that named the next command.
- [x] 1. Schema and scoring (15 Dec 2026: `lib/pairschema.js`, `lib/pairscore.js`; the basics and the other dealbreakers come with step 3): the Pair fields, the `share` flag (`show` / `match` / `off`), the private fields, the new comparisons.
- [x] 2. The Pair skill: the read, the fields, Things about me, de-identified and locked with the browser's public key. Built 15 Dec 2026 (release 3, README "Step 2"); run five times in Muse on Jared's account and tuned through pair.py release 10 (16 Dec 2026). Still open from the reads: MBTI wobbles between runs and activity reads thin, both settled by the confirm step on screen 3.
- [x] 3. Onboarding screens 1 and 2: sign-in, the line with code and key, the questions while Muse reads, photos and handle. Built 16 Dec 2026 (`lib/pairapp.js`, README "Steps 3 and 4") and reworked the same day: about you apart from who you want, six short steps with a progress bar, defaults first, no handle asked (Jared, 16 Dec 2026: only at their own choice, later). Set `PSYCHE_PAIR_BASE=https://psycheai.io` on Render for Google and Apple sign-in.
- [x] 4. Screen 3: unlock, review, Share. Built 16 Dec 2026 with steps 3's filters (basics both ways, Must dealbreakers) in `ruledOut`; checked in Chromium from sign-in to Share.
- [x] 5. Matches on the website; "Be patient" (16 Dec 2026, `lib/pairmatches.js`): runWeek each hour, cards from Visible fields, 2 picks a week, mutual (no handle asked or shown: Jared, "too personal"), report and block, email nudges; sample profiles for testers (`lib/pairsamples.js`). Still open: the Pair logo on the page, and chat after a mutual.
- [x] 5b. One pick a week, matches as a list of rows with each profile a tap away, and a sealed chat for a mutual (19 Dec 2026, pair release 27, `lib/pairchat.js`).
- [x] Review of the flow (16 Dec 2026, Jared's items 2 to 8, pair release 15): height in, drugs out; partner values as matchmaker wishes; one Gemini read per note; answers stored once; one visibility map; Copy and continue; /pair/test removed and the skill's lists served with the key.
- [x] Jared's walk-through (16 Dec 2026): Pair's own sender, Copy without moving on, DD / MMM / YYYY, marital status and qualification asked, Other in words, All and Not sure, ages and distance in Dealbreakers, suggested values, the note's example from their read, standalone headings, What I value with lines, activity and travel Private, care Visible, MBTI letters.
- [x] Steps as You, Preferences (marriage and kids first), Photos; top 5 languages by where they live; photos one by one with them as the main person; the profile as one card (16 Dec 2026). Muse picks photos, only after they tap Pick my photos (16 Dec 2026, Jared agreed the privacy rule); 6 to choose from, kept until used, and the same person in every photo, checked on the phone (17 Dec 2026).
- [x] Strong interests (pair release 17): counted from their own posts over the last 3 years, accented on the card, weighted in matching (16 Dec 2026).
- [x] Ages by gender (a man 10 younger to 2 older, a woman 2 younger to 10 older), 18 to 60+, Any age greys the bar and keeps the range; every step reachable again during sign-up and after Share; My profile with all their details (16 Dec 2026). Design later.
- [x] Their own top traits (16 Dec 2026): read from Instagram, Me in three words, scored against what the other wants in a partner.
- [x] Location from the phone and the photo check (16 Dec 2026): Use my location (rounded, our own city list, How far in kilometres); MediaPipe on the phone finds one clear face and one whole body before photos are sent, and Share needs it.
- [x] 6. Switch Pair off in the Muse connector (no migration). Done 19 Dec 2026: no old Pair tool is listed, a stale call answers with app.psycheai.io/pair, and PsycheAI's More has a Psyche Pair link (skill release 468, README "Psyche Pair has its own site"). The old in-chat Pair code was deleted in pair release 61.
- [x] 7. Dropped 19 Dec 2026 (Jared agreed): Why you two and openers for the match of the week cover it; no line in the drop or the Pair read. Was: The AI explainer: the line in the drop, Why you two, the Pair read, with the visible-fields-only input and its selftest. (Why you two and openers for the match of the week landed 18 Dec 2026.)
- [ ] 8. Active filter, compatible groups, ordering by mutual likelihood.
- [ ] 9. The learned ordering model, once there is enough data.
- [ ] 10. README entries and selftest checks for each step.

**Decided (15 Dec 2026)**
- Matches on the website; Muse only reads.
- Its own skill and dataset; comfortable-to-share only.
- MBTI, all 10 motivations, and Things about me written from their standouts (fitness, sports and faith allowed).
- Every field counts in matching unless Off, shown or not; Things about me count through topic tags, never a faith fact (Jared, 15 Dec 2026).
- No relationship-style questions: how they show care comes from the read where the posts show it. Attachment style, Big Five, planner or spontaneous, conflict style and texting vs meeting not collected.
- Private: motivations beyond the top 3.
- De-identified until it reaches the website; Google, Apple and email sign-in, no Meta.
- Open straight away, no minimum; no wildcard.
- Matching in three layers: rules choose, a learned model orders (once there is data), an AI explainer explains.
- Things about me are full sentences the AI writes from standouts, not fixed prompts to complete (Jared, 15 Dec 2026).
- Eight read fields, each answering one question (Jared, 15 Dec 2026: "Can we combine as much fields as possible with no overlap. Every field needs a clear purpose"): going out and social circle dropped, since posts can't count evenings fairly (eval 4 said 2 for Jared, who is 3, as light posting reads as staying in), and MBTI's E/I covers it (Jared: "remove the evening question and just score the E/I"); independence folded into freedom; food into interests; weekend style and vibe words dropped; life stage became work stage, since settling down and parenthood are asked, never read. Cocktails and wine can be interests (Jared, 15 Dec 2026: "Cocktails is an art"); how much they drink and whether they smoke stay asked.
- Activity and travel are counted by code with fixed cut-offs, set from Jared's true values (activity 4, travel 4) and checked with testers. Activity counts only what they did themselves, never watching.
- An MBTI letter that's only slight means balance: shown as x, never matched on; matching uses a letter only where both are moderate or clear (Jared, 15 Dec 2026).
- The read is digest first: `collect` builds the digest in code, code picks standouts and counts, the model makes one pass over the digest.
- Tagged posts with other people count toward scored fields, at topic level and never who; never toward Things about me. Facts come from standouts up to 5 years old, or up to 10 years if the last 5 give none (Jared, 15 Dec 2026).
- Pair also reads the topics of what they save, like and are tagged in, never who posted them; scales are counted by code, not judged; Things about me may name public things (shows, dishes, places, public stories) but never their own work or day-to-day places (Jared, 15 Dec 2026).
- Empty fields are left out of the fit, with at least 4 fit fields filled on both sides; pets compared only through an "OK with pets" dealbreaker; interests in their own words, each linked to a fixed list; 2 picks a week and no Psyche Pair Plus; the read locked with the browser's public key; Muse is available in Singapore (Jared, 15 Dec 2026).
- Pets, studying or working with the kind of work, and highest qualification are asked, not read (changed 16 Dec 2026, Jared: "as much as possible, reduce amount of input": the read may suggest what they do, qualification, languages, city and having a pet, each confirmed by them; politics no longer asked, and a same-interests preference added the same day); care style counts lightly; interests and Things about me tags count once together (Jared, 15 Dec 2026). The read has six fields.
- Logo B (orbits with a pastel red heart `#e7b8a8` at the side) in the Pine theme.
- Everyone starts from scratch; Muse Pair users not migrated.

**Positioning** (from the competitive analysis, 15 Dec 2026)
- **Line:** "The dating app that already knows you." Built in 3 minutes from your own Instagram, a few great matches a week, and you choose what's shared.
- **For:** 22–35, city-based, on Instagram, tired of swiping, wanting something real. Singapore first.
- **Against:**
  - Swipe apps (Tinder, Bumble): depth and less fatigue.
  - Hinge and Coffee Meets Bagel: no profile writing, stricter curation.
  - Questionnaire apps (eHarmony) and AI interview matchmakers (Known, Overtone, Sitch): about 3 minutes instead of a long questionnaire or interview, and what you do rather than what you say.
  - Tinder Chemistry: privacy (de-identified, per-field choice, no messages).
- **Risks to manage:**
  - Muse and Meta dependence: the website stays home; ChatGPT and upload paths later.
  - Incumbents copying: win on trust and depth.
  - Too few people early on: launch through Party groups.
  - Thin profiles for light posters.
  - Email-only nudges: make the website installable with push later.
  - Trust and safety: selfie verification soon.

## Psyche Sync: quiz each other, then see how you two click

Agreed with Jared on 17 December 2026. Psyche Sync becomes the full version of "Sync with a friend": two people each take a 10-question quiz about the other, then see how they sync, in the Sync's own design. For friends and family, never dating and never couples (Psyche Together is for partners, Psyche Party for groups).

**Positioning, one line each, used everywhere:** Party "The party game about you and your friends, played live." Sync "See how well you know each other, and how you two sync. With any friend, anytime." Together "A relationship coach for you and your partner." Menus offer them by situation; on psycheai.io Sync gets its own box beside Party.

**Decisions**
- Both people use Muse: no typed questions and no Muse-free path. Whoever has no Psyche makes one in the same step.
- 10 questions each, written fresh for each Sync; a recent Psyche Party's questions may be reused and topped up to 10. Nothing from an old pop quiz. Light kinds only (interests, favourites, moments, would they rather), never "what drives them": the depth is the Sync read.
- One person at a time, remote, by default. No live mode in version 1.
- No email: Muse users give none. The other person hears from the open page (it updates itself), from a ready line to send them ("Done your quiz 😏 Mine's ready for you"), and from the Muse menu.
- One invite, many friends: each friend who joins gets their own one-to-one Sync with the starter. An invite takes friends for 7 days, at most 20; the starter can close it or remove a friend.
- Each person sees their own score and misses once they finish; the other's guesses and score only when both are done. The starter sees "who knows me best" across friends; a friend sees only their own score.
- The result shows on the page for 24 hours after both finish, with "This page closes in 24 hours" and "It's saved in Muse too: tap My Syncs". The lasting copy is in each person's My Syncs in Muse, openable only by the two.
- The Sync text is written by Muse when both Psyches exist (in the joiner's Muse turn); the quiz part of the result (scores, who knows who better, each miss with its question's own fact) is built in code, so nothing waits on a Muse turn after the quiz.

**Locking (nothing readable on the server, symmetric keys only, as the skill's e2e1 boxes)**
- The starter's Muse makes the invite key I and an owner key O. Friends get `#s.<I>`; the starter's own page link is `#s.<I>.o.<O>`.
- The starter's quiz (first name, card for the Sync, 10 questions) is locked under I. Twenty pair keys are made at once, each locked twice: as a ticket under I, and under O for the starter.
- A friend who joins is handed one ticket by the server, once, and never another, so friends can't open each other's Syncs; the server can't open any of them. Their quiz and the Sync text are locked under their pair key.
- Answers are option numbers only (the right answers are inside the locked quizzes); the server gives each side the other's only when both are done.

**Build stages**
- [x] **1. The Sync page** (17 Dec 2026): `lib/syncroom.js` and `lib/syncpage.js` at `/sync/room` (psycheai.io/sync/room). The starter's list of friends with each one's status and the invite to copy, a friend's join, the quiz one question at a time with each answer's fact, the result filling in as parts arrive (pending score, misses, the Sync text), the 24-hour close, the nudge line, "who knows me best", close and remove. The page checks for changes every few seconds.
  - What stages 2 and 3 must match (the page's keys, `lib/syncpage.js`): every key is sha256("psyche|<purpose>|<key>") (`e2e_key`). From the invite key I: the id (`sync2-invite`), the starter's quiz (`sync2-quiz`, holding `{name, card:{character, headline}, questions}`), the tickets (`sync2-ticket`, each `{k: P}`). From the owner key O: the owner proof (`sync2-owner`, sent as its sha256) and the starter's copies (`sync2-mine`, `{k: P}`). From a pair key P: the friend's quiz (`sync2-pair-quiz`), the Sync text (`sync2-read`, `{report:{summary, align, differ, howToPartner}}`) and the write proof (`sync2-write`, its sha256 in `writes`). The friend's line for Muse is `/sync#s.<I>.f<i>.<P>`. The friend's Muse needs the starter's Sync profile to write the Sync text: stage 2 puts it in the starter's quiz box, as today's Sync link carries it.
- [x] **2. The starter's side in Muse** (17 Dec 2026): `sync-start` opens the page at once. Questions come the way a Psyche Party host's do, from what the workspace already has: their last party's questions when a party played them since their latest Psyche and 9 pass Party's own filter (`party_box`), offered with Party's own choice ("Use my questions from before" or "Get fresh questions"), the character question last; else the quiz writer from their kept report and digest, briefed for 10 of Party's kinds, and quiz-save locks them on the page. Either way they're kept as their questions, so their next party can use them. The button moves over with stage 3 (`SYNC2_ON`).
- [x] **3. The friend's side in Muse** (17 Dec 2026): both make a full Psyche (Jared); the page gives the friend an install line with their place in it; sync-preview names the starter and says what it shares; "Sync with <name>" writes their 10 questions as the starter's are written, then their Sync as any Sync is written, saved onto the page. The character question is Sync's 10th, and the reuse choice is Party's own (Jared: "align with psyche party").
- [x] **4. Muse's copy** (17 Dec 2026): My Syncs keeps each Psyche Sync in the Sync file's design with the quiz section, fetched whenever My Syncs is shown or the morning check runs; the locked copy waits on the server for both Muses (30 days at most), while the page closes at 24 hours.
- [x] **The Sync score** (17 Dec 2026, Jared): one % from both quiz scores and how much the Psyches overlap (worked out in code), named warmly at every level, once both have finished.
- [x] **5. My Syncs as the one place** (17 Dec 2026): "Sync with a friend" opens a Psyche Sync; the menu's news and "My Syncs (N new)" while something is new; My Syncs lists Syncs in progress first, each opening its page (a friend's from their own line, on any device); old Sync links still open as before; psycheai.io's Sync box beside Party.
- [x] **6. The old Sync removed** (17 Dec 2026, asked by Jared): its tools, pages, news and stored rows are gone; old Sync links answer "This Sync has closed"; "Sync with a friend" is offered only with the skill; My Syncs is made in Muse (README "The old Sync removed").
- [x] **7. A Sync link, fast-tracked** (18 Dec 2026): one tap from a pasted link to their Psyche and Sync, one final message with card, report and Sync page.
- [x] **8. The Sync lives on its page** (18 Dec 2026): no 24-hour close (until removed, or a year unopened), a friend can remove theirs, the page lists this phone's Syncs, My Syncs in Muse is a list of links.

## One digest for every product (17 Dec 2026)

Agreed with Jared: the digest is collected and built the same way for every product (Psyche card and report, Psyche Party, Sync, Psyche Pair), unless a product has a good reason to differ, written in README. What each product does with the digest (the read, the quiz, the Sync, the matching fields) is its own.
- [x] Story likes from insights in every digest (`read_story_likes`, the "story likes:" line, `[liked story N]`), and in Party's standouts.
- [x] The card and report's read spec explains `[liked story N]` beside `[most liked N]`.
- [x] Party's photo picks (`party_photo_picks`) and light-read photos run on every read.
- [ ] Prove story likes in a real Party read (Jared's).
- [x] Sync: Psyche Sync's quiz is written by the quiz writer from the digest (`quiz_task`), so it gets the `[liked story N]` note as Party does; its Sync text uses the card's fields (`sync_card`), which the read now writes with story likes in view.
- [x] Pair: its read fields may use story likes (strength of an interest, what lands). Dropped 19 Dec 2026 (Jared agreed): Pair's read already counts what they like and save, and story likes give little more.
- [x] A selftest that pins which steps in `collect` stay Party-only (today one: `party_look_save`, which the Party quiz's second helper uses), so new drift fails.
