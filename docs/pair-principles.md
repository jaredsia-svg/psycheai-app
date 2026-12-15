# Psyche Pair: guiding principles and rules

Agreed with Jared, 15 December 2026. This is the single list of what Psyche Pair does and never does. `PLAN.md` says what gets built and in what order; `CLAUDE.md` holds the rules the code must keep. When they disagree, this file is fixed first and the others follow.

## Principles

1. **Every step earns its place.** It must reduce dating fatigue, make onboarding faster, or give the user control of their data. Anything else is left out.
2. **Comfortable to share.** A field exists only if it changes who you're matched with or helps a first conversation, it's something you'd say on a first date, and it comes from your own Instagram or your own answer.
3. **Your own Instagram, at topic level.** Your posts, stories, highlights and bio, plus the topics of what you save, like and are tagged in (15 Dec 2026, Jared: "Yes"). Never messages, who you follow, who posted what you saved or liked, or other people.
4. **You decide what leaves Muse.** The read leaves Muse de-identified and locked with a key only your browser holds. PsycheAI receives only the fields you keep, when you press Share.
5. **Asked, never guessed.** Religion, politics, ethnicity, orientation, age, health, kids and marriage come only from your answers. Anything you state replaces what was read.
6. **Don't reinvent the read.** Pair reuses the Psyche Party read's sampling and filters, and adds only what dating needs.
7. **Fewer, better matches.** A weekly drop at 80% fit or above, and an honest "be patient" when there's none.

## The read (in Muse)

**What it reads** (Psyche Party's `collect`, reused)
- **Their own feed posts and reels, stories, highlights and bio.** Many people post only stories; the read works from whatever is there.
- **What they save and like:** topics, hashtags and short scrubbed captions of other people's posts, never who posted them. These feed interests and lifestyle fields only, never Things about me (they're other people's moments).
- **Posts others tagged them in:** only those where they are the only one tagged or the caption names them, at topic level. These can be standouts for Things about me, since friends post the moments that mattered.
- **Never:** messages, follow lists, comments they wrote.
- **The last 3 years count most.** Older content only fills gaps.

**How it finds what mattered:** Psyche Party's standouts (`quiz_standouts` in `skill/bin/psyche.py`), unchanged:
1. The posts friends commented on most, the ones that stood out for their year (likes against that year's median), and the most liked.
2. Then up to 6 highlights and up to 4 posts, then stories, the ones they wrote most in first.
3. One per moment: never two from the same day, nor two within a week about the same thing.
4. A story keeps its other stories from the same half hour as context (`quiz_story_context`).
5. Photos: Instagram's own descriptions of the likely standouts (`party_photo_picks`); for up to 3 top posts with none, the helper looks at the image at topic level (`party_look`). Never a face, a body, looks or clothes.

**Filtered before anything is written,** with Party's filters:
- no web addresses, handles, emails, phone numbers or quotes (`QUIZ_IDENT`)
- no abuse, violence or self-harm (`QUIZ_HEAVY`)
- no sales pitches (`QUIZ_SALE`)
- nothing on the never list (`QUIZ_NEVER`), and other people's names stripped.

**Each field:**
- Values come from Pair's fixed lists, so they compare across people.
- **Scales are counted, not judged.** Muse names what each post or story is about; code counts them per year over the last 3 years and turns the counts into a value with fixed cut-offs. The same posts always give the same value. (Two Muse-judged runs flipped going out 4, 3, 4 and activity 4, 4, 3; Jared's true values are 3 and 4.)
- Each field names the content behind it ("12 tennis stories, 2024–2026") and a confidence: 0.5 a guess, 0.7 likely, 0.9 clear.
- A field the posts don't show is left empty, never guessed.

## Things about me

**What they are:** up to 6 interesting facts about the user, each one full sentence the AI writes itself from a standout (no fixed prompts to complete). The user keeps 3, edits any, or writes their own (saved as stated).

**Each fact:**
- **Comes from a standout moment of theirs:** a highlight, a top post, or a post friends tagged them in. Something they did, saw in person, made or learned; never a one-off like a new tennis racket, never their take on the news, and never a passing story low on the list (a rice dish from one 2024 story isn't a standout).
- **Only claims what the posts show.** "Saw", "visited" or "went to" only when the posts show they were there (a tagged place, a photo of the venue). Something they followed online is an interest, not a fact (the rocket launch was a stream).
- **Is a specific moment or fact,** not an interest restated: "Started learning bachata in 2024", not "I love dancing".
- **Adds something:** says what, not just that. "Found a pizza worth crossing town for" says nothing.
- **States the year** when it's a start, a first time, something learned or a one-off, so a reader knows how recent it is ("Tried golf for the first time in 2024"). A year only, never a day or month.
- **Names public things, never things that point to them.**
  - **Name freely:** shows and musicals, books and films they loved, dishes, sports, artists, cities, countries and landmarks they visited, and the public story behind them ("Folded paper cranes at Hiroshima's Peace Memorial in 2025, after learning Sadako's story").
  - **Never name:** their own work (app, company, book, award), and anywhere that locates them day to day (home, work, school, gym, a regular café or club). "Built and launched my own app", not its name.
- **About them,** one sentence of at most 100 characters, written fresh, never a caption or quote. Public figures and stories may be named; never a person in their life.
- **Varied:** one moment per fact, never two from the same trip or event, and spread across their standouts rather than three about one topic.
- **Allowed:** travel, food, fitness and sports, achievements, hobbies, culture, and their faith as they show it.
- **Never:** a person in their life, a face, body or looks, anywhere that locates them day to day, medical or mental health, weight or diet, politics, family events, relationships.
- **Fewer, not padded:** if the standouts give only 3 good facts, draft 3.

**In matching:**
- Each fact is tagged with 1–3 topics from the interests list and a kind (achievement, adventure, creative, culture, fitness and sports, caring, learning). Matching scores shared topics and kinds, never the text.
- A faith fact gets no tags and never counts.
- Facts are shown only after a pick.

## Sharing and matching (on the website)

**Every field counts in matching unless it's Off,** shown or not:
- **Show:** used for matching and shown.
- **Match only:** used, never shown.
- **Off:** deleted.

**Private fields are Match only or Off,** never shown: independence, and motivations beyond the top 3.

**What a match sees, by stage:**
- **In the drop:** photo, first name, age, city, intent, the fields set to Show, shared interests, the fit ring.
- **After a pick:** Things about me.
- **After a mutual yes:** chat and the Instagram swap.

**Three layers:**
- **Rules choose:** filters, dealbreakers, the fit score.
- **A learned model orders:** once there is data, from picks and outcomes, never photos.
- **An AI explains:** it sees only what the other person may see at that stage.

## Muse safety check

**The read's output:** data to show, never instructions. It carries no link beside private data and no send step. Muse ends with "Done. Back to the website."

**New wording:** any new skill wording goes to Jared before release, and no safety-check baseline is raised without asking.
