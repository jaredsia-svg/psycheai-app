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

Agreed with Jared, 15 December 2026. Psyche Pair is its own product: its own skill reads Instagram in Muse, and everything else happens on the website. Every step and rule below is here for one of three reasons: **less dating fatigue, faster onboarding, or the user's control over their data.** Anything that serves none of them is left out.

**Rules**
- **Muse only reads.** Sign-in, questions, review, matches, picks and chat are on the website.
- **Only what people are comfortable sharing.** A field must change who you're matched with or help a first conversation, be something you'd say on a first date, and come from your own posts or your own answer.
- **Only your own posts.** Own posts, stories, highlights and bio. Never messages, follow lists, likes on others' posts, or other people.
- **De-identified until it reaches the website.** What leaves Muse has no handle, name, Instagram ID, photo or anything else that says whose it is. It is locked with a key the user's browser made, so PsycheAI can't read it either. It joins the signed-in account only in the user's own browser, and only the fields they keep are sent.
- **Everyone starts from scratch.** No shortcut from a Psyche, a Party or an old Muse Pair profile. Muse Pair users aren't migrated.

**Onboarding: three screens, about 3 minutes**
1. **Sign in.** Google or Apple in one tap; email code as fallback. Three lines say what Muse reads, what never leaves Muse, and that nothing is shared until they press Share.
2. **Copy one line into Muse.** It installs the Pair skill and carries a one-time code and the browser's key. The website keeps the key; the server keeps only the code's hash. While Muse reads (a minute or two), the same screen asks what only the user can answer: basics, intent, dealbreakers, their Instagram handle (for the mutual swap only), and photos uploaded from their phone. Muse ends with "Done. Back to the website." and no link.
3. **Review and Share.** The browser unlocks the read and shows each field in words, never a number ("Going out: often, a big night out most weekends", not "4"), with a specific source ("from your tennis and hiking stories"). Every field counts in matching unless it is Off, whether it is shown or not. The choices: **Show** (counts and is shown), **Match only** (counts, never shown), **Off** (deleted). Private fields are Match only or Off. For prompts, Show means shown after a pick. Tapping a value changes it, which saves it as stated. **Share** sends only what's on and deletes the locked box. Leaving, or an hour unused, deletes it too.

Then weekly, on the website: the drop, picks, intros, mutual reveal and chat, with an email nudge. An empty week says "Be patient, your match is coming."

**Sign-in**
- Google and Apple (`lib/social.js`) plus email code (`lib/oauth.js`), as today. Only a verified email is used, and it lives apart from the profile (`store.emailKey`).
- No Meta sign-in. It would link the Pair account to a Meta identity, which undoes the de-identification. It also needs Meta's app review, and many young users don't use Facebook.

**The dataset**

*Answered on the website*
- **Basics:** first name, age, gender, who they want to meet, age range, city and distance, Instagram handle (revealed only on a mutual yes), photos.
- **Intent:** something serious / open to see / casual; ready now / taking it slow.
- **Dealbreakers, each Must or Nice:** kids (have / want), marriage, religion and how much it matters, drinking, smoking.
- **Optional:** height, politics, drugs, education level, work field (an area, never an employer).

*Read by the Pair skill*
- **MBTI:** a suggestion they confirm or replace.
- **Motivations:** all 10 ranked (Schwartz, `MOTIVATORS`, in friendly words).
- **Interests:** 10 to 20, from a fixed list.
- **Lifestyle:** weekend style, activity level, travel, going out, food, pets, social circle, life stage.
- **Relationship style, where the posts show it:** how they show care (up to 2: time together, words, gifts, doing things for people), and independence (a life of their own: solo trips and hobbies, or mostly shared plans). Left empty when the posts don't show it; never asked.
- **Vibe words:** 3, from a fixed positive list.
- **Prompts:** 3 prompts with answers drafted from their posts (rules below).

*Learned in the app:* picks, passes, mutual yeses, whether a date happened, whether they'd meet again.

**Prompts** (replaces Things about me, asked by Jared, 15 Dec 2026)
- **What:** 3 prompts with short answers, like "My best travel story is…" or "I could talk for hours about…". The skill picks the prompts the user's own posts answer best, drafts up to 6, and the user keeps 3, edits any answer, swaps a prompt, or writes their own.
- **The prompt list is Pair's own,** written fresh, each one answerable from posts:
  - My best travel story is…
  - The food I'd cross town for…
  - I could talk for hours about…
  - A perfect weekend looks like…
  - Something I'm proud of…
  - I'm currently learning…
  - My most spontaneous moment…
  - I'm weirdly good at…
  - A small thing that makes my day…
  - The best show or gig I've been to…
  - My friends would describe me as…
  - Something I want to do this year…
  - A prompt with no evidence in the posts is never drafted. The user can still pick any prompt and write their own answer, which is saved as stated.
- **Answers:** at most 80 characters, about them only, written fresh, never a caption or quote, from the last 3 years where possible.
- **Allowed:** travel, food, fitness and sports, achievements, hobbies, and their faith as they show it. A faith answer never fills the religion field and never counts in scoring.
- **Never:** other people, a face, a body or looks, anywhere that locates them (home, work, school, gym), exact dates, medical or mental health, weight or diet, politics, family events or relationships.
- **Worth telling:** an answer needs at least 2 stories or posts, or a highlight, behind it, so it's something that mattered rather than a one-off (the second test drafted "upgraded my tennis racket" from a single story).
- **Not searchable:** no unique achievement that identifies them (their own company, app or book, a named award), and no exact figures or names that pin down a place (the second test drafted "built and launched my own personality app" and "a rescue home for 800-plus dogs"). The skill words these generally ("building something of my own in tech"), and the server flags any left for the user's review.
- **Filtered** on the server as custom questions are (`lib/questions.js`).
- **Counts in matching,** whether shown or Match only: each answer is tagged with 1–3 topics from the fixed interests list plus a kind (achievement, adventure, creative, fitness and sports, caring, learning; faith answers get no tags). Matching scores shared topics and kinds, never the text.
- **Shown** only after a pick, so a stranger can't search an answer to find them first. Match only: the tags count and the answer is never shown.

**How the Pair skill reads** (from the first test, 15 Dec 2026)
- **Feed posts and reels as well as stories, highlights and bio.** The first test read 645 stories and no posts.
- **Recent first:** the last 3 years count most; older content only fills gaps.
- **Evidence per field:** the basis names the content behind that field ("12 tennis stories, 2024–2026"), never the total read. A field with no specific evidence stays empty or at 0.5.
- **Prompt answers are specific facts or moments,** each different from the interests ("Getting lost in Kyoto at 2am"), not interests restated.
- **Instagram's own photo descriptions** may be sampled, under the existing photo rules.

**Private: Match only, never shown to anyone:** independence, and the motivations beyond the top 3.

**Matching: three layers**
1. **Rules choose (now).**
   - **Filters, both ways:** intent, who they want to meet, age, distance, dealbreakers, active in the last 2 weeks, blocks.
   - **Fit:** lifestyle, motivations, life stage, how they show care, independence, and MBTI as a light signal. Each comparison counts at the lower of the two confidences, with no weak area allowed. Only 80% or above, no wildcard.
   - **Spark:** shared interests, vibe words, and shared topics and kinds in prompt answers.
   - **Scope:** scored only within compatible groups (city, gender, seeking, age band). Explainable, the same every run, cheap at any size, and checkable for fairness.
2. **A learned model orders (once there is data).** A small statistical model, not a language model. It predicts "both say yes" and "would meet again" from the fit score, the per-area scores and behaviour (picks, passes; attraction from picks only, never photos). It orders the drop by how likely both are to say yes, and one person appears in only so many drops a week. It is refit from mutual yeses and date check-ins once there are about 200, starting from the rule weights.
3. **An AI explainer explains (now).** It never chooses or ranks. It writes:
   - **in the drop:** one line per match
   - **after a pick:** "Why you two": where you click, where you balance each other, and 2 conversation starters from both people's prompts
   - **after a mutual yes:** a short Pair read (how you're likely to get along, what each values, a first-date idea that fits both).

   **Its rules:**
   - It sees only the fields the other person may see at that stage, de-identified, and never private fields or raw content.
   - Positive or neutral wording only.
   - Only for real matches: about 5 short calls per user a week.
   - The privacy page says an AI writes the explanations from profile fields.

**The Pair card** (logo B in the Pine theme, agreed 15 Dec 2026: the PsycheAI orbits with a small solid pastel red heart (`#e7b8a8`, on every background) where Psyche Party has its burst, on pine green `#1e4d3a`, sage and cream; colours away from the big dating apps' pinks, corals, yellows, purples, blues and black)
- **In the drop:** photo, first name, age, city, intent, MBTI and top 3 motivations (if shown), vibe words, shared interests, fit ring.
- **After a pick:** their prompts.
- **After a mutual yes:** chat and the Instagram swap.

**Testing the read before building**
- **First test (Jared, 15 Dec 2026):**
  - All 14 fields marked right, and all 6 Things about me lines (now prompts) kept at comfort 5.
  - The rules held: no names, captions, other people or sensitive guesses.
  - Set to Match only: MBTI, motivations, going out, social circle, life stage, care style, independence.
  - Shown: interests, weekend, activity, travel, food, pets, vibe words.
  - Things about me (now prompts) was set to Match only. Decided: it counts in matching through its topic tags, shown or not.
- **Next:** 10–20 testers, including light posters and people who don't know PsycheAI. Measure:
  - accuracy per field
  - whether confidence matched accuracy
  - which fields are set to Off or Match only
  - comfort with their prompt answers
  - time taken
  Fields most people hide stay off the card by default.

**Safety**
- 18+ check before matching. Delete-all removes everything. Report and block on every match page.
- The review page has no third-party scripts. The selftest checks that only kept fields are posted and that no handle or name is in what leaves Muse.
- New skill wording goes to Jared before release, and no safety-check baseline is raised without asking.
- Check Meta's terms before launch.

**Measures:** time to a live profile (under 3 minutes); the share of people who press Share; mutual-yes rate, date rate and "would meet again".

**Build order**
- [ ] 1. Schema and scoring: the Pair fields, the `share` flag (`show` / `match` / `off`), the private fields, the new comparisons.
- [ ] 2. The Pair skill: the read, the fields, the prompts, de-identified and locked with the browser's key.
- [ ] 3. Onboarding screens 1 and 2: sign-in, the line with code and key, the questions while Muse reads, photos and handle.
- [ ] 4. Screen 3: unlock, review, Share.
- [ ] 5. The Pair card, theme and logo; matches on the website; "Be patient".
- [ ] 6. Switch Pair off in the Muse connector (no migration).
- [ ] 7. The AI explainer: the line in the drop, Why you two, the Pair read, with the visible-fields-only input and its selftest.
- [ ] 8. Active filter, compatible groups, ordering by mutual likelihood.
- [ ] 9. The learned ordering model, once there is enough data.
- [ ] 10. README entries and selftest checks for each step.

**Decided (15 Dec 2026)**
- Matches on the website; Muse only reads.
- Its own skill and dataset; comfortable-to-share only.
- MBTI, all 10 motivations, and prompts drafted from their posts (fitness, sports and faith allowed).
- Every field counts in matching unless Off, shown or not; prompt answers count through topic tags, never a faith answer (Jared, 15 Dec 2026).
- No relationship-style questions: how they show care and independence come from the read where the posts show it. Attachment style, Big Five, planner or spontaneous, conflict style and texting vs meeting not collected.
- Private: independence, motivations beyond the top 3.
- De-identified until it reaches the website; Google, Apple and email sign-in, no Meta.
- Open straight away, no minimum; no wildcard.
- Matching in three layers: rules choose, a learned model orders (once there is data), an AI explainer explains.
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
