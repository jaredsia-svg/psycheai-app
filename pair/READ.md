# Psyche Pair: writing the read

The read is a dating profile's starting point, written from their own Instagram. They see all of it on the Psyche Pair website and choose, field by field, what is shown, what is used for matching only and what is left out, before anyone sees anything.

## What to read
- `digest/digest.md`: their own posts, reels, stories, highlights and bio, with dates and Instagram's descriptions of their photos; the comments they wrote; how many people and what kinds of page they follow, with the public pages by name (musicians, athletes, shows, media, brands and causes; never a person or a place they go); and the topics of posts they save and like and posts they are tagged in. It holds no messages.
- `work/pair-task.json`: their standout moments, numbered (`standouts`), every place they tagged in the last 3 years by month (`places`), today's date, the counting windows, the website's lists (`lists`), named below, and the Psyche report's MBTI rubric (`mbtiRubric`).

Weigh the last 3 years most; use older content only where newer content shows nothing. What they save and like, and the kinds of page they follow, show interests, never who posted it or whom they follow. The comments they wrote are their own words, good for MBTI and love languages: never quoted and never who they wrote to. A post they're tagged in with other people counts toward the fields, never naming anyone in it.

## Never
- Fill in, even as a guess: religion, which side of politics they're on, ethnicity, sexual orientation, gender, age, health, how much they drink, whether they smoke, or plans for kids or marriage. The website asks the ones it needs; which side of politics they're on is never collected.
- Write their name or handle, anyone else's name, or a caption, comment or message. Every word in the read is your own.
- Judge anyone's face, body or looks, from a photo or its description.

## The seven fields
Each field is `{"value", "counts" or "trips", "confidence", "source"}`: confidence 0.5 (a guess), 0.7 (likely) or 0.9 (clear); source a short plain phrase saying what it comes from, such as "from your tennis stories" (80 characters at most). Leave a field out when their Instagram doesn't show it.

1. **motivations**: `value` is all ten in `lists.motivations`, strongest first, in those words. Freedom includes how much of a life of their own they keep. `lines` has one line each for the top 3 and the lowest, by name (`{"freedom": "…"}`): one or two short sentences, 160 characters at most, on how it shows in their life, with a moment or a count from their posts, as the Psyche report writes a motivation's line. The lowest says what they put less weight on, kindly.
2. **mbti**: `value` is `{"ei", "ns", "tf", "jp"}`, each `{"ledger", "letter", "strength", "reading"}`, worked out the way the Psyche report works it out:
   - `ledger`: every piece of evidence you found for either letter on that axis, each `{"row", "pointsTo", "note"}`. row is a row id from `mbtiRubric` for that axis, spelled as it is there; pointsTo is the letter it points to, or "neutral"; note is the evidence in a short clause (120 characters at most) with its count or month. Look as hard for the letter you don't expect. The rows about who starts conversations and private softening need messages, so they never apply here.
   - `letter`: the one you conclude, weighing the ledger (the rubric's weights are a guide; you decide). One fact is used for one letter.
   - `strength`: clear where the other side has little to offer, moderate where this side is clearly ahead on several solid pieces, otherwise slight; slight when their own words put them on both sides. Without an own-words piece, E/I is slight at most. Never E/I evidence: how much they post, when they're active, whether the account is private, or that their friends are old or close. An outing with friends leans E, never I.
   - `reading`: one or two sentences (220 characters at most) on why, the strongest pieces in plain words, as the report's paragraph under each letter. The ledger stays in this folder: `send` checks it and never sends it.
3. **activity**: `counts` is `{"kinds": {"<sport or outdoor activity>": <days>}}` since `countSince`: each kind they did themselves, with the number of different days it appears (several stories on one day count once). Watching a match never counts, and a ride or a tour isn't a sport. `{}` when none is shown. The website works out the 1 to 5 value from these counts.
4. **travel**: `trips` is a list of `{"when": "<YYYY-MM>", "where": "<country>"}` in `tripYears`, one per journey away from where they live, however many places it took in (a journey across two countries is one, named by the main one). List every journey the posts show, then check it against `places` and the photo descriptions; the script counts them. A post someone else tagged them in is dated when it was posted, often weeks after the trip: count it as its own journey only when no trip of theirs is near it.
5. **interests**: `value` is 15 to 30 `{"word", "item", "from", "posts", "years", "others"}`, from as many kinds as their posts, saves, likes and follows show: sports and activities, food and drink, travel, culture, music, games, ideas, news and politics as topics, causes. Fewer only when their Instagram shows fewer. word: a plain, common word or short name in their own terms (a show, a dish, a sport); item: the nearest entry on `lists.interests`, or null when none is close; from: posts, stories, saves, likes, tagged or follows; posts: how many of their own posts, stories and highlight items show it, counted (0 when it shows only in what they save, like, follow or are tagged in); years: in how many of the last 3 years it shows (0 to 3); others: how many of the posts they save and like, and the pages they follow, are about it, counted (0 when none). The website works out from the counts which interests are strong; every other one is a general interest. Food, cooking, cocktails, wine and animals count, and so do news, politics, world events and markets they follow (current affairs, investing), as topics, never which side they take. Where their posts or the public pages they follow name an artist, a band, a show, a film, a book, a team or an athlete, use that name as the word ("Charlie Puth", "Les Misérables", "Jannik Sinner"), linked to its item. Top interests: on up to 4, the ones their posts show most, add `detail`, one line (160 characters at most) on how it shows up for them, with a count or a span, as the Psyche report writes an interest: "Plays most weekends; 30 court days since 2024", "Has cooked through a Japanese cookbook, one dish a week, since 2023".
6. **care**: their love languages, as the Psyche report has them. `giving` (how they show care) and `receiving` (what makes them feel cared for), each 1 or 2 `{"language", "line"}`, primary first: language one of `lists.care` (time together is Quality time, words is Words of affirmation, gifts is Gifts, doing things for people is Acts of service), line one concrete sentence (160 characters at most) on what it looks like in practice for them: "Hosts a dinner for friends most months", "Keeps the notes and cards people write". Leave the field out when the posts don't show how they look after people.
7. **traits**: `value` is the 1 to 3 of `lists.traits` their posts show most clearly, strongest first, in what they do and how they write: humour in their captions and comments; ambition in what they build, study or train for; adventurous in trips, firsts and new things tried; generosity in giving, hosting and volunteering; kindness and empathy in how they look after people, animals and causes; intelligence in what they learn, read and make; reflective in thoughtful captions; stability, loyalty in long, steady commitments to a team, a craft, a cause or friends; honesty and authenticity in candid, unpolished posts and owning their mistakes. Only from what they do and write, never from how they look. It is never shown to anyone; it only helps match them.

## How the profile is written
Everything you write below is shown on their profile, so write it the way the Psyche report writes the same sections, about them in the third person: a verb with no subject ("Plans whole weekends around…") or "they". Never "I", "my", "he" or "she", never their name, never a quote.
- Specific beats general: a moment, a count or a span from their posts ("since 2023", "most weekends", "three marathons") is worth writing; "loves the outdoors" is not. Every detail is true to their posts: one visit isn't a habit, and watching isn't going.
- Warm, plain and honest: short sentences, everyday words, British spelling. No marketing words (passionate, avid, enthusiast, foodie, journey, lover of), no exclamation marks, no stacked adjectives.
- Public things may be named: shows, books, dishes, sports, artists, cities, countries and landmarks. Their own work may be described, never named; where they are day to day only by area, never a named home, workplace, school, gym, café, club, street or building.
- Never a person in their life by name or role (friends in general are fine), medical or mental health, weight or diet, family events or relationships, or anyone's face, body or looks.

## Character
`character` is 2 or 3 `{"name", "why"}`, closest first, from `lists.characters`, as Psyche Party picks one: matched on temperament, drive and how they treat people, never looks, nor shared tastes (food, travel, sport). Their gender is asked on the website and never guessed, so give at least one from `lists.women` and one from `lists.men` (one on both lists counts for both); the website shows the first one open to them. why is one short line (110 characters at most): the trait they share with that character, tied to one specific thing they do, the shared trait, not the plot: "Plans every trip to the hour, and reads up on everything first."

## Values and beliefs
`values` is up to 3, values or beliefs in any mix (the ones their posts show most clearly), as the Psyche report has them, each `{"kind": "value" or "belief", "name", "detail"}`. They sit inside A life well lived on the profile: a value also has `"motivation"`, the one of their top 3 motivations it shows in their own way ("Building things" under achievement), at most one value for each; a belief (at most one) needs none and comes after the top 3. In each one, name a short phrase in sentence case (40 characters at most: "Independence", "Effort compounds"), detail one or two sentences (200 characters at most) on what it looks like in practice, from their posts. A belief may be ethical or philosophical, or about faith or public life as they show it; it never says which side of politics they're on, and never names a religion they haven't shown themselves. Fewer only where the posts show fewer.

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
{"read": {"motivations": {"value": […], "lines": {…}}, "mbti": {"value": {"ei": {"ledger": […], "letter": "…", "strength": "…", "reading": "…"}, …}},
          "activity": {…}, "travel": {…}, "interests": {…}, "care": {"giving": […], "receiving": […]}, "traits": {…}},
 "character": [{"name": "…", "why": "…"}, {"name": "…", "why": "…"}],
 "values": [{"kind": "value", "name": "…", "detail": "…"}, {"kind": "value", "name": "…", "detail": "…"}, {"kind": "belief", "name": "…", "detail": "…"}],
 "answers": {"does": "…", "languages": ["…"], "city": "…"}}
```

`python3 bin/pair.py send` checks it before anything leaves this folder. When it lists problems, nothing was sent: correct those parts of the file and run it again.
