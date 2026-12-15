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

Drafted 15 December 2026, redesigned the same day with Jared. Agreed: "Matches on website. Nothing should be done on muse except for the analysing of ig profile and doing analysis. Everything else on the website."; "sensitive matching fields like attachment style be 'Match only', not shown publicly."; "Just open straight away, no minimum, can just say be patient for your match. No wildcard for now. Aim is to reduce dating fatigue."; "I would like psyche pair to develop its own data set and analysis, only those relevant for dating. And not rely on psyche card and report as the template. So similar to psyche party, where its own skill is being used."; "I only want to extract data and insights that a typical user will be comfortable sharing with an external site (even if its locked)"; "Think we should include some form of mbti, and top 10 motivations. Can also include interesting facts about someone based on public facing ig post / stories."

A dating flow that starts on psycheai.io, uses its own Pair skill in Muse once to read Instagram, and does everything else on the website. Goals: less dating fatigue, fewer steps, and only data people are comfortable sharing.

**Principles**
- **Muse only reads and analyses (agreed).** No sign-in, questions, review, matches, picks, intros, chat or Instagram swap in Muse. AI runs once per person, in Muse. Matching on the server is arithmetic on schema fields, with no model calls.
- **Its own skill and its own data (agreed).** Psyche Pair doesn't use the Psyche card or report as its template. It has its own skill, as Psyche Party does, and collects only what dating needs.
- **Comfortable to share (agreed).** A field is collected only if it passes all three tests:
  1. it changes who you're matched with, or helps a first conversation
  2. a typical person would put it on a dating profile or say it on a first date
  3. it's reliably visible in their own posts, or the user simply says it.
  Everything that fails is never collected, not just hidden.
- **Only what you've posted yourself.** The Pair skill reads the user's own posts, stories, highlights and bio. Never messages, follow lists, likes on other people's posts, or other people.
- **Nothing readable leaves Muse until the user decides.** The draft is locked in Muse with a key that only the user's link holds (after the `#`, as the quiz and published reports do). The website opens it in their browser. PsycheAI receives readable fields only when they press Share, and only the ones left on.
- **Ask only what changes the match.**

**The flow**
1. **Website:** "Find people who fit you" → one-tap sign-in (Google or Apple, email code as fallback). A short "What happens" box:
   - **Muse reads (inside Muse):** your own posts, stories, highlights and bio.
   - **Never leaves Muse:** posts, captions, photos, comments, messages, other people.
   - **Can come to PsycheAI, only if you choose:** the profile fields below, each shown to you first.
2. **Muse, once:** the page shows the Pair skill's install line in a code box with a one-time join code (10 minutes, stored hashed through `store.hash`). They paste it and tap Allow. The Pair skill reads, writes the fields, locks them, and ends with only "Your profile is ready, back to the website to finish" and the link. No chat content beside the link, and no questions.
3. **Website, one page (the review):** the browser unlocks the draft on their own device.
   - **Their card** as others will see it.
   - **Every read field** with its value and a fixed-template source note ("from your travel posts"), and its choices: **Show and match** / **Match only** / **Don't use**. Private fields offer only Match only / Don't use.
   - **"Not me"** on any field opens its options, and the choice saves as stated. Stated always wins.
   - **The stated questions** as taps (section A below), plus at most 3 adaptive questions.
   - **"See exactly what will be sent"** shows the full list.
   - **"Nothing is shared with PsycheAI until you press Share."**
   - **Share** sends only the fields left on, deletes the locked box and goes live. **Cancel**, or an hour unused, deletes it.
4. **Weekly, on the website only (agreed):** drop, picks, intros, mutual reveal and chat, with the email nudge (`notify.note`). An empty week says "Be patient, your match is coming".

**The Psyche Pair dataset**

*A. Said by the user, on the website (about 2 minutes of taps)*
- **Basics:** first name, age, gender, who they want to meet, age range, city and distance.
- **Intent:** something serious / open to see / casual; timeline: ready now / taking it slow.
- **Dealbreakers, each Must or Nice:** kids (have / want), marriage, religion and how much it matters, drinking, smoking.
- **Optional:** height, politics, drugs, education level, work field (an area such as "healthcare", never an employer).
- **Relationship style, 5 quick choices:**
  - texting a lot / meeting up
  - planner / spontaneous
  - lots of time together / plenty of independence
  - how they show care (pick 2)
  - after an argument: talk it out now / cool off first

*B. Read by the Pair skill, from their own posts, each with a confidence*

| Field | Example | Shown? |
|---|---|---|
| Personality type (MBTI) | ENFP | Their choice. A suggestion they confirm, or "I know mine" (stated wins) |
| Motivations, all 10 ranked (Schwartz, `MOTIVATORS`, in friendly words) | Freedom, Adventure, Caring for others… | Top 3 their choice; the full ranking is Match only |
| Interests (10–20, fixed list) | hiking, cooking, live music | Yes, shared ones highlighted |
| Weekend style | outdoorsy / social / homebody / culture / mix | Yes |
| Activity level | very active … relaxed | Yes |
| Travel | often … rarely | Yes |
| Going out | big nights out … quiet evenings | Yes |
| Food | foodie, home cook | Yes |
| Pets | dog person, has a cat | Yes |
| Social circle | small circle … big group | Yes |
| Life stage | studying / building a career / settled | Yes |
| Vibe words, 3 (fixed, positive only) | adventurous, calm, playful | Yes |
| Things about me, up to 3 | "Ran my first marathon", "Learning pottery", "Lived in Berlin for a year" | Yes, after a pick only |

*Things about me: the rules*
- Up to 6 candidates; the user keeps up to 3 and may edit them.
- At most 60 characters each, about them only, at topic level, written fresh, never quoted.
- Never: other people, a face, a body or looks, a home, workplace, school, gym or anywhere that locates them, exact dates, or health, religion, politics, family events or relationships.
- Server filter as for custom questions (`lib/questions.js`): names, handles, web addresses and calls to action are dropped.
- Shown only after a pick, not in the drop, so a stranger can't search a fact to find them before there is interest.
- Doubles as conversation starters: "Ask me about…".

*C. Learned in the app:* picks, passes, mutual yeses, date happened, would meet again.

*Not collected for Pair:*
- attachment style and Big Five scores (clinical, uncomfortable, weakly readable from posts; "together time vs independence" covers the useful part)
- money style, the Psyche character, patterns and headline
- anything from messages, likes on others' posts or follow lists
- faces, bodies, looks, other people in photos.

**Private by design: Match only, never shown publicly (agreed in principle)**
- Conflict style, together vs independence, texting vs meeting, and the full motivations ranking beyond the top 3.
- They count in scoring but never appear on a card, a match page or anything another user sees, at any stage. The user can't switch them to Show, but can turn them Off.
- A per-field `share` flag (`show` / `match` / `off`); private fields accept only `match` or `off`. The selftest leak scan covers every page another user can see.

**The matching engine**
1. **Candidate index:** group the pool weekly by city × gender × seeking × age band; score only within compatible groups.
2. **Filters both ways:** intent, who they want to meet, age, distance, dealbreakers, **active in the last 2 weeks**, blocks.
3. **Compatibility:**
   - lifestyle fit (weekend, activity, going out, travel, social circle, food, pets)
   - motivations (by distance around Schwartz's circle, as `lib/score.js` does today) and life stage
   - relationship style (planner / spontaneous, together / independent, conflict, care)
   - MBTI as a light signal only (energy and planning axes), until the learned weights say otherwise
   Each comparison counts at the weaker confidence, with the coverage shrink and no weak area (`AREA_FLOOR`), calibrated to a fit % (`lib/calibrate.js`). 80% or above only, no wildcard.
4. **Spark:** shared interests; vibe words matching what each person appreciates.
5. **Reciprocal ranking** by how likely both say yes, with a cap on how many drops one person appears in. The attraction bucket stays behavioural (`lib/attraction.js`), never photos.
6. **Learned weights** from mutual yeses and date check-ins (`log_date`) once there are about 200, shrunk toward the starting weights, re-fitted monthly, logged in README "Calibration".
7. **No model on the server.** The card's "you two both…" stays rule-based.

**The Pair card**
- Its own design, not the Psyche Card.
- **In the drop:** photo, first name, age, city, intent, MBTI and top 3 motivations (if shown), vibe words, shared interests, the fit ring.
- **After a pick:** + Things about me, relationship-style highlights in positive words.
- **After a mutual yes:** + chat and the Instagram swap.

**The Pair skill**
- Its own folder, guide and signed releases, as `together/` and Psyche Party are. PsycheAI's skill neither installs it nor runs it: the user's paste does.
- The read is lighter than a Psyche: own posts, stories, highlights and bio, then the fields above. No report.
- Muse safety check: all new SKILL.md, guide and output wording goes to Jared before release, and no baseline is raised without asking. Every sensitive line states its own condition.

**Existing users**
- Muse Pair users keep the overlapping fields (interests, lifestyle, dealbreakers, MBTI, motivations). Attachment and Big Five data is deleted. They're asked the 5 relationship-style questions once, on the website.
- A Psyche or Party user runs the Pair skill once (one paste); a Psyche read no longer becomes a Pair profile (`join.js` retired for Pair).

**Privacy and safety**
- Every write path goes through `validateProfile`; unknown keys dropped.
- Stated-only and sensitive fields are asked, never inferred. Consent wording for special-category data (religion, orientation through seeking) on the review page.
- 18+ check before matching. Delete-all removes profile, matches and chats.
- Report and block on the web pages (`lib/chat.js` review). Photo verification later.
- The review page carries no third-party scripts; the selftest checks that only ticked fields are posted.
- Check Meta's terms for carrying an Instagram-derived profile to our own website.

**Measures**
- Time from landing to live profile (target under 5 minutes).
- Share of people who press Share, and share of fields turned Off.
- Mutual-yes rate per drop, date rate, "would meet again", before and after learned weights.

**Build order**
- [ ] 1. The Pair dataset in `lib/schema.js` (new fields, `share` flag, private list) and its rules in `lib/score.js`; drop attachment and Big Five from Pair.
- [ ] 2. The Pair skill: the read, the fields, Things about me with its filter, the lock; its own guide and signing.
- [ ] 3. Join code on the website, carried in the install line; the server keeps only the locked box.
- [ ] 4. The review page: unlock in the browser, Show / Match only / Off, Not me, stated questions, See exactly what will be sent, Share / Cancel.
- [ ] 5. Adaptive questions (top 3 by weight × uncertainty × pool split).
- [ ] 6. The Pair card and matches on the website: drop, pick, intro, mutual reveal, chat, report and block, email nudge, "Be patient".
- [ ] 7. Take Psyche Pair out of Muse: the connector's Pair tools, the Pair parts of `lib/instructions.js` and the menus point to the website. Existing users moved over. Safety-check counts checked on every changed file.
- [ ] 8. Active-in-2-weeks filter, candidate index, reciprocal ranking with an exposure cap.
- [ ] 9. Learned weights, once there is enough data.
- [ ] 10. Party → Pair hand-off.
- [ ] 11. README design-log entries and selftest checks for each step.

**Decided**
- Matches on the website only; Muse only reads and analyses (Jared, 15 Dec 2026).
- Sensitive matching fields are Match only, never shown publicly (Jared, 15 Dec 2026).
- Open straight away, no minimum; an empty week says "Be patient, your match is coming" (Jared, 15 Dec 2026).
- No wildcard below the threshold for now (Jared, 15 Dec 2026).
- Its own skill and dataset, only what dating needs and people are comfortable sharing (Jared, 15 Dec 2026).
- MBTI and all 10 motivations included; Things about me from their own public posts and stories (Jared, 15 Dec 2026).

**For Jared to confirm**
- Dropping attachment style and Big Five scores from Pair, so the private list becomes conflict style, together vs independence, texting vs meeting, and the motivations beyond the top 3.
- Things about me is short free text written from posts. CLAUDE.md's "No raw content, ever" rule needs a written exception for it (topic level, never quoted, filtered, user-approved, after a pick only), as the photo descriptions have.
