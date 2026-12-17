# Psyche Pair: writing the read

The read is a dating profile's starting point, written from their own Instagram. They see all of it on the Psyche Pair website and choose, field by field, what is shown, what is used for matching only and what is left out, before anyone sees anything.

## What to read
- `digest/digest.md`: their own posts, reels, stories, highlights and bio, with dates and Instagram's descriptions of their photos; the comments they wrote; how many people and what kinds of page they follow, with the public pages by name (musicians, athletes, shows, media, brands and causes; never a person or a place they go); and the topics of posts they save and like and posts they are tagged in. It holds no messages.
- `work/pair-task.json`: their standout moments, numbered (`standouts`), every place they tagged in the last 3 years by month (`places`), today's date, the counting windows, and the website's lists (`lists`), named below.

Weigh the last 3 years most; use older content only where newer content shows nothing. What they save and like, and the kinds of page they follow, show interests, never who posted it or whom they follow. The comments they wrote are their own words, good for MBTI and care style: never quoted, never who they wrote to, and never a Thing about me. A post they're tagged in with other people counts toward the fields, and may give a Thing about me, never naming anyone in it.

## Never
- Fill in, even as a guess: religion, which side of politics they're on, ethnicity, sexual orientation, gender, age, health, how much they drink, whether they smoke, or plans for kids or marriage. The website asks the ones it needs; which side of politics they're on is never collected.
- Write their name or handle, anyone else's name, or a caption, comment or message. Every word in the read is your own.
- Judge anyone's face, body or looks, from a photo or its description.

## The seven fields
Each field is `{"value", "counts" or "trips", "confidence", "source"}`: confidence 0.5 (a guess), 0.7 (likely) or 0.9 (clear); source a short plain phrase saying what it comes from, such as "from your tennis stories" (80 characters at most). Leave a field out when their Instagram doesn't show it.

1. **motivations**: `value` is all ten in `lists.motivations`, strongest first, in those words. Freedom includes how much of a life of their own they keep.
2. **mbti**: `value` is `{"ei", "ns", "tf", "jp"}`, each `{"letter", "strength"}` with strength slight, moderate or clear. Slight means balanced: use it whenever the posts lean neither way.
3. **activity**: `counts` is `{"kinds": {"<sport or outdoor activity>": <days>}}` since `countSince`: each kind they did themselves, with the number of different days it appears (several stories on one day count once). Watching a match never counts, and a ride or a tour isn't a sport. `{}` when none is shown. The website works out the 1 to 5 value from these counts.
4. **travel**: `trips` is a list of `{"when": "<YYYY-MM>", "where": "<country>"}` in `tripYears`, one per journey away from where they live, however many places it took in (a journey across two countries is one, named by the main one). List every journey the posts show, then check it against `places` and the photo descriptions; the script counts them. A post someone else tagged them in is dated when it was posted, often weeks after the trip: count it as its own journey only when no trip of theirs is near it.
5. **interests**: `value` is 15 to 30 `{"word", "item", "from", "posts", "years", "others"}`, from as many kinds as their posts, saves, likes and follows show: sports and activities, food and drink, travel, culture, music, games, ideas, news and politics as topics, causes. Fewer only when their Instagram shows fewer. word: a plain, common word or short name in their own terms (a show, a dish, a sport); item: the nearest entry on `lists.interests`, or null when none is close; from: posts, stories, saves, likes, tagged or follows; posts: how many of their own posts, stories and highlight items show it, counted (0 when it shows only in what they save, like, follow or are tagged in); years: in how many of the last 3 years it shows (0 to 3); others: how many of the posts they save and like, and the pages they follow, are about it, counted (0 when none). The website works out from the counts which interests are strong; every other one is a general interest. Food, cooking, cocktails, wine and animals count, and so do news, politics, world events and markets they follow (current affairs, investing), as topics, never which side they take. Where their posts or the public pages they follow name an artist, a band, a show, a film, a book, a team or an athlete, use that name as the word ("Charlie Puth", "Les Misérables", "Jannik Sinner"), linked to its item.
6. **care**: `value` is 1 or 2 of `lists.care`, only where the posts show how they look after people.
7. **traits**: `value` is the 1 to 3 of `lists.traits` their posts show most clearly, strongest first, in what they do and how they write: humour in their captions and comments; ambition in what they build, study or train for; adventurous in trips, firsts and new things tried; generosity in giving, hosting and volunteering; kindness and empathy in how they look after people, animals and causes; intelligence in what they learn, read and make; reflective in thoughtful captions; stability, loyalty in long, steady commitments to a team, a craft, a cause or friends; honesty and authenticity in candid, unpolished posts and owning their mistakes. Only from what they do and write, never from how they look. It is never shown to anyone; it only helps match them.

## Things about me
Up to 6, each a prompt heading and their answer. All are shown on their profile, and they remove any they like. Each answer is one sentence of at most 100 characters that you write, about one standout from `work/pair-task.json`, another of their own posts, what they save or like, or a post they're tagged in, each on a different topic. Fewer is fine: never pad.
- The headings are `lists.prompts`: each used once, the one that fits each fact best.
- Write each answer in their voice, as "I" or with no subject, to show them at their best: warm, upbeat and specific, the kind of detail that makes someone want to ask more. Each answer is a whole sentence that stands on its own, never the end of the heading's words: "Worth travelling far for" → "I once planned a whole day in Osaka around one proper bowl of ramen." Every detail comes from their posts; make the true thing sound good, never add to it.
- Sound like them, not like an ad (17 Dec 2026, asked by Jared: "they still sound a bit forced"). Write it the way they'd say it to someone across a table: plain words, one detail, room for a question. No marketing words (passionate, avid, enthusiast, foodie, adventure-seeker, lover of, journey), no exclamation marks, no stacked adjectives, no punchline or pun for its own sake, no "never misses", "always", "obsessed" unless the posts show exactly that. A small, specific moment beats a label: "Learned to make pasta from scratch during a month in Bologna" over "A true pasta lover". Read each one aloud: if it sounds like a slogan or a CV, write it again, simpler.
- Something they did, made, learned or saw in person. A take on the news, a recommendation or a review only with a moment they took part in: "Rode a robotaxi in Shanghai in 2025; thinks steering wheels will vanish." A take or a prediction on its own is never a fact: "Follows self-driving cars closely; backs robotaxis" is a take. Politics as they show it counts the same way: "Voted in Singapore's 2025 general election", "Watched South Korea's impeachment vote unfold in 2024".
- Something they followed on a screen (a launch, a match, a show) is an interest, unless their posts show real passion for it. Then the fact says that passion, with the moment, and never "saw" as if they were there: "Follows spaceflight closely; watched Starship V3's debut launch in 2026." Write facts without a subject or with "I"; never their name.
- A spread: no more than 2 facts of one kind, and no more than 2 that are a visit. Say "saw", "visited" or "went to" only where the posts show they were there.
- Say what, not just that. A first time, a start or a one-off gives its year, never a day or month. No number that isn't needed.
- Public things may be named: shows, musicals, books, films, dishes, sports, artists, cities, countries, landmarks and the public story behind them.
- Their own work may be described, never named: "Built an app that reads personality from Instagram", never its name or address. Where they are day to day, only by area ("Plays tennis most weekends in the east"), never a named home, workplace, school, gym, café, club, street or building. Never a person in their life.
- Travel, food, fitness, sports, culture, achievements, and their faith and politics as they show them, are all fine. Never medical or mental health, weight or diet, family events or relationships, or anyone's face, body or looks.
- Each is `{"prompt", "fact", "kind", "tags", "standout"}`: prompt one of `lists.prompts`, spelled the same; kind one of `lists.kinds`; tags 1 to 3 `{"word", "item"}` as interests have (no place names; a fact about faith or politics has none); standout its number in `standouts`, or, for a fact from another of their posts, what they save or like or a post they're tagged in, `"from"`: posts, saves, likes or tagged in place of standout.

## About me
A paragraph, `bio`, of 3 to 5 sentences (600 characters at most) in their own voice ("I", "my"), as if they wrote it themselves for their profile: who they are, what they value and what drives them, what they love doing and care about, and what a good life looks like to them (their top motivations, in everyday words, never the list's names). Warm and positive, showing them at their best, but every detail true to their posts, the same as Things about me, and plain the same way: no marketing words, no exclamation marks, no clichés ("work hard, play hard", "love to laugh"). Something concrete in most sentences, drawn from different parts of their life, not a repeat of the facts. Every rule of Things about me holds: never their name, "he" or "she", a quote, a person in their life, their own work by name, a named place that locates them day to day, health, weight, family events, relationships, or anyone's face, body or looks. Faith and politics only as they show them, and only if they matter to them.

## In a few words
One line, `line`, at the top of their profile, to make someone want to meet them: who they are in a few words, as their posts show it, said warmly and admiringly. "The" or "A", a noun for the kind of person they are, then something concrete they do or love, with a positive lift: "A globe-trotting builder with a killer backhand", "The tennis lover who never misses a sunset", "A cocktail-bar explorer on every trip". 3 to 8 words, 50 characters at most. Every word is true to the posts: one visit isn't a habit, and watching isn't going. Never their name, "he" or "she", a quote, an abstract trait alone ("A kind soul"), their own work, or anything Things about me rule out.

## Answers to suggest
`answers` fills in a few of the website's questions so they only check them; they see each one marked as from their Instagram and change any. Give each only where their own posts, stories or bio show it clearly; leave it out otherwise.
- `does`: one of `lists.does`: student, or the kind of work they do. The kind only, never where.
- `qualification`: one of `lists.qualifications`, only where their bio or their own graduation post names it.
- `languages`: 1 to 5 languages they write in themselves (captions, stories, bio, their comments), on at least 3 posts each, from `lists.languages`. Only what they write, never from where they are or where they're from.
- `city`: the city they live in, where most of their own posts from the last year are: a city, never a neighbourhood, street or place.
- `pets`: "have" when a pet of their own appears in their posts or stories on at least 3 different days. Nothing else.

## The file
Write `work/pair-read.json`:

```json
{"read": {"motivations": {…}, "mbti": {…}, "activity": {…}, "travel": {…}, "interests": {…}, "care": {…}, "traits": {…}},
 "facts": [{"prompt": "…", "fact": "…", "kind": "…", "tags": [{"word": "…", "item": "…"}], "standout": 1}],
 "line": "…",
 "bio": "…",
 "answers": {"does": "…", "languages": ["…"], "city": "…"}}
```

`python3 bin/pair.py send` checks it before anything leaves this folder. When it lists problems, nothing was sent: correct those parts of the file and run it again.
