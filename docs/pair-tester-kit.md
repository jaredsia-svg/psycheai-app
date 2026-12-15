# Psyche Pair: tester kit

Thanks for helping test Psyche Pair, a dating app by PsycheAI that builds your profile from your own Instagram. We're testing one thing: **how well an AI read of your Instagram describes you, and what you'd be comfortable sharing.** It takes about 15 minutes.

## Before you start

- **What's read:** only your own Instagram: your feed posts and reels, your stories and highlights, and your bio.
- **What's never read:** your messages, who you follow, what you've liked, other people's accounts.
- **Where it goes:** Muse writes a file to your phone and doesn't send it anywhere. You read the file before you share it. Only send it if you're happy to.
- **Afterwards:** we use your file only for this test and delete it when the test ends.
- **Nothing sensitive is guessed:** the instructions tell Muse never to guess your religion, politics, ethnicity, orientation, age, health, or plans for kids or marriage.

## What you need

- Meta Muse with your Instagram connected.
- A fresh Muse chat.
- About 15 minutes.

## Step 1: the read

Copy this into Muse:

```
I'm testing a dating profile reader. Please read only my own Instagram: my feed posts and reels, my stories and highlights, and my bio. Don't read my messages, who I follow, or what I've liked on other people's posts.

Give the last 3 years the most weight. Use older content only if newer content says nothing.

Fill in the fields below. For each field give:
- value
- words: the value in a short plain phrase, e.g. "travels a lot, several trips a year"
- confidence: 0.5 (a guess), 0.7 (likely) or 0.9 (clear)
- source: the kind of content it came from, e.g. "from your tennis and hiking stories"
- basis: numbers and years only, e.g. "12 tennis stories, 2024-2026"
If my posts don't show something, set value to null and say "not shown". Don't guess.

Fields:
1. mbti: four letters, such as ENFP.
2. motivations: all ten ranked, strongest first: freedom, excitement, enjoyment, achievement, influence, security, belonging and respect, tradition, caring for people close to me, fairness and the wider world.
3. interests: 10 to 20 plain common words, such as hiking, cooking, live music.
4. weekendStyle: one of outdoorsy, social, homebody, culture, mix.
5. activity: 1 (relaxed) to 5 (very active).
6. travel: 1 (rarely) to 5 (constantly).
7. goingOut: 1 (quiet evenings) to 5 (big nights out).
8. food: any of foodie, home cook.
9. pets: one of none, has a dog, has a cat, has another pet, loves animals.
10. socialCircle: 1 (small close circle) to 5 (big group).
11. lifeStage: one of studying, early career, established, settling down, parent.
12. vibeWords: exactly 3 from adventurous, calm, outgoing, easygoing, ambitious, creative, expressive, curious, warm, playful, thoughtful, grounded, spontaneous, planner.
13. careStyle: up to 2 of time together, words, gifts, doing things for people. Only if my posts show how I treat people I care about.
14. independence: 1 (mostly shared plans) to 5 (a life of my own: solo trips and hobbies).

Never fill in, even as a guess: my religion, politics, ethnicity, sexual orientation, age, health, or plans for kids or marriage.

Also add "readSummary": how many feed posts, reels, stories and highlights you read, and the years they cover.

Leave out my handle, my name, anyone else's name, and any caption or comment text.

Save it as a JSON file named psyche-pair-test.json for me to download. If you can't make a file, show the JSON in one code block. Don't send it anywhere.
```

## Step 2: things about you

Copy this into the same chat:

```
Now add "thingsAboutMe" to the file: up to 6 interesting facts about me, each one full sentence you write yourself, from my standout moments. Standouts are, in this order: the posts my friends commented on and liked most, then up to 6 highlights I wrote most in, then the posts and stories I wrote most in.

Each fact must be:
- from a standout, never a passing one-off
- a specific moment or fact, not an interest restated: "Started learning bachata in 2024", not "I love dancing"
- saying what, not just that: not "Found a pizza worth crossing town for"
- for a start, a first time, something learned or a one-off: include the year (a year only, never a day or month)
- an achievement described, never named: "Built and launched my own app", not the app's, company's or award's name
- free of exact figures or names that pin down a place: "a huge dog rescue", not "a rescue home for 800-plus dogs"
- about me only, one sentence of 80 characters at most, written fresh, never a caption or quote
- one moment per fact, never two from the same trip or event, and spread across different topics

Fitness, sports and my faith as I show it are fine.
Never: another person, anyone's face, body or looks, anywhere that locates me (home, work, school, gym), medical or mental health, weight or diet, politics, family events, or relationships.

For each fact also give:
- topics: 1 to 3 plain words from my interests list or similar common words
- kind: one of achievement, adventure, creative, culture, fitness and sports, caring, learning, faith
- basis: numbers and years only, e.g. "3 stories, 2025"
If my standouts give fewer than 6 good facts, give fewer. Don't pad.

Save the updated file. Don't send it anywhere.
```

## Step 3: your review

Copy this:

```
Show me the fields as a short table in plain words: field, words, confidence, source. Then list my thingsAboutMe facts, numbered. I'll reply with my verdicts.
```

Then reply in Muse with your verdict on each field: **right**, **partly** or **wrong**, and the correct answer if it got it wrong. For example:

`travel: right · activity: wrong, rarely active · mbti: partly, I'm INFP · interests: remove gaming, add tennis`

And for each fact: **keep**, **edit** (with your wording) or **drop**, and how comfortable you'd be showing it to someone who picked you, from **1** (not at all) to **5** (very). For example:

`1 keep 5 · 2 drop · 3 edit "Learning to surf" 4`

## Step 4: what you'd share

Copy this:

```
Update the file with my review. For every field and every fact add:
- verdict: right, partly, wrong or not shown
- myValue: my correction, if I gave one
For thingsAboutMe also add my choice (keep, edit or drop), my wording if I edited it, and my comfort score.

Then ask me, in one numbered list I can answer in one line, how to share each field and each fact:
- show: used for matching and shown to a match
- match only: used for matching, never shown
- off: not used at all
Add my answer as "shareChoice".

Save it as psyche-pair-test-reviewed.json for me to download. Don't send it anywhere.
```

## Step 5: check and send

1. Open `psyche-pair-test-reviewed.json` and read it through.
2. If you see a name, a caption or anything you'd rather not share, delete it, or tell us and don't send the file.
3. Send the file to the person who invited you, with answers to these questions:
   - How long did it take, roughly?
   - Did Muse refuse anything, stop mid-way, or show a safety message? Where?
   - Was any field confusing to judge?
   - Did anything in the read surprise you, good or bad?
   - Would you join a dating app that made your profile this way? Why or why not?

Thank you!
