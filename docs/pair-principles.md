# Psyche Pair: guiding principles and rules

Agreed with Jared, 15 December 2026. This is the single list of what Psyche Pair does and never does. `PLAN.md` says what gets built and in what order; `CLAUDE.md` holds the rules the code must keep. When they disagree, this file is fixed first and the others follow.

## Principles

1. **Every step earns its place.** It must reduce dating fatigue, make onboarding faster, or give the user control of their data. Anything else is left out.
2. **Comfortable to share.** A field exists only if it changes who you're matched with or helps a first conversation, it's something you'd say on a first date, and it comes from your own posts or your own answer.
3. **Your own posts only.** Your posts, stories, highlights and bio. Never messages, who you follow, what you've liked, or other people.
4. **You decide what leaves Muse.** The read leaves Muse de-identified and locked with a key only your browser holds. PsycheAI receives only the fields you keep, when you press Share.
5. **Asked, never guessed.** Religion, politics, ethnicity, orientation, age, health, kids and marriage come only from your answers. Anything you state replaces what was read.
6. **Don't reinvent the read.** Pair reuses the Psyche Party read's sampling and filters, and adds only what dating needs.
7. **Fewer, better matches.** A weekly drop at 80% fit or above, and an honest "be patient" when there's none.

## The read (in Muse)

**What it reads**
- The user's own feed posts and reels, stories, highlights and bio. Many people post only stories; the read works from whatever is there.
- The last 3 years count most. Older content only fills gaps.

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
- Each field names the content behind it ("12 tennis stories, 2024–2026") and a confidence: 0.5 a guess, 0.7 likely, 0.9 clear.
- A field the posts don't show is left empty, never guessed.

## Prompts

**What they are:** up to 6 drafted answers to Pair's own prompts. The user keeps 3, edits any, swaps a prompt, or writes their own (saved as stated).

**The prompts:**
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

**Each answer:**
- **Comes from a standout,** so it's something that mattered to them, never a one-off like a new tennis racket.
- **Uses the best standout for that prompt:** a travel prompt takes a trip, a show prompt a show. A prompt with no fitting standout isn't drafted.
- **Completes the prompt as a sentence.** Read the prompt and the answer aloud together: "I'm currently learning… bachata, since my first class in 2024", not "…Started learning bachata in 2024". A topic prompt ("I could talk for hours about…") takes a topic, with the moment as proof: "…space and reusable rockets: I watched one launch in 2026".
- **Adds something.** It never repeats the prompt's own words. "The food I'd cross town for… a pizza worth crossing town for" says nothing; it says what, not just that.
- **Is a specific moment or fact,** not an interest restated ("Started learning bachata in 2024", not "I love dancing").
- **States the year** when it's a start, a first time, something learned or a one-off, so a reader knows how recent it is ("Tried golf for the first time in 2024"). A year only, never a day or month.
- **Describes, never names:** "Built and launched my own app", never the app's, company's, book's or award's name. No exact figure or name that pins down a place.
- **About them only,** at most 80 characters, written fresh, never a caption or quote.
- **One moment per answer,** never two answers from the same trip or event.
- **Allowed:** travel, food, fitness and sports, achievements, hobbies, and their faith as they show it.
- **Never:** other people, a face, body or looks, anywhere that locates them (home, work, school, gym), medical or mental health, weight or diet, politics, family events, relationships.
- **Fewer, not padded:** if the standouts answer only 3 prompts well, draft 3.

**In matching:**
- Each answer is tagged with 1–3 topics from the interests list and a kind (achievement, adventure, creative, culture, fitness and sports, caring, learning). Matching scores shared topics and kinds, never the text.
- A faith answer gets no tags and never counts.
- Answers are shown only after a pick.

## Sharing and matching (on the website)

**Every field counts in matching unless it's Off,** shown or not:
- **Show:** used for matching and shown.
- **Match only:** used, never shown.
- **Off:** deleted.

**Private fields are Match only or Off,** never shown: independence, and motivations beyond the top 3.

**What a match sees, by stage:**
- **In the drop:** photo, first name, age, city, intent, the fields set to Show, shared interests, the fit ring.
- **After a pick:** prompts.
- **After a mutual yes:** chat and the Instagram swap.

**Three layers:**
- **Rules choose:** filters, dealbreakers, the fit score.
- **A learned model orders:** once there is data, from picks and outcomes, never photos.
- **An AI explains:** it sees only what the other person may see at that stage.

## Muse safety check

**The read's output:** data to show, never instructions. It carries no link beside private data and no send step. Muse ends with "Done. Back to the website."

**New wording:** any new skill wording goes to Jared before release, and no safety-check baseline is raised without asking.
