// The quiz's guide (README "The quiz", PLAN.md "How well do you know me?"): what Muse writes for
// "How well do you know me?", pinned into the signed skill's guide.json as `quiz` by tools/pin-guide.mjs
// (the selftest holds the two equal). bin/psyche.py quiz-save checks every rule here that can be checked.
// Release 227 (README "The quiz, sharper"): ten questions of six kinds, no spares and no beliefs group.
// Release 228 (README "Fourteen, and the obscure"): fourteen, with a deep cut, spot the fake and did they post it.
// Release 228 (README "An arc, and a fact for every right answer"): set in order by the script, never, and a fact line.
// Release 229 (README "Eleven, and nothing twice"): eleven, varied throughout, one scenario always confirmed.
// Release 230 (README "No confirming"): ten, every answer clear from the data, made at once; no scenario.
// Release 231 (README "Where in the world, and a wildcard"): twelve, with a place and a wildcard.
// Release 232 (README "No giveaways, and answers anywhere"): no clue in the question, and options shuffled by the script.
// Release 232 (README "Revelations, not trivia"): the surprising things first, a reveals line for each, facts that land.
// Release 233 (README "A place that means something"): no landmark that names the answer; no "What you now know".
// Release 233 (README "One method, from the report"): the guide as one method; every question about a finding, with about.
// Release 234 (README "First principles"): a source for every answer, invented wrong options, no hypotheticals, ten to twelve.
// Release 234 (README "A structure that holds"): what drives them asked straight out; five findings across three parts.
// Release 235 (README "Most closely, never most likely"): drive in four scenes with stands; no "most likely".
// Release 236 (README "What the post says"): a quote from the post, checked; no description that fits only the answer.
// Release 236 (README "Revelations, then questions"): findings saved and checked first; each finding question names one.
// Release 237 (README "Nothing twice, options included"): one question per topic, options counted; times never overlap.
// Release 237 (README "The top of something"): at least two questions on the extreme of their interests, from mostMentioned.
// Release 237 (README "The guide, once over"): the guide rewritten from first principles, each rule said once.
// Release 238 (README "How they've changed"): no busiest year or day; always, left behind, lately from their dated posts.
// Release 240 (README "A rather that matches"): a rather's scenes stand for two named motivations; no examples reused.
// Release 241 (README "No more guesses dressed as facts"): no would-they-rather; what drives them in plain words only.
// Release 243 (README "A quiz plan, built from the data"): the script builds what it can and plans the rest; one save.
// Release 244 (README "A plan that fits together"): built terms reserved (plan.taken), four post slots, habits only.
// Release 242 (README "The guide, twice over"): hard for a stranger, wrong options fit their world, fewer copyable examples.
// Release 241 (README "Fewer save rounds"): limits stated, findings their proof shows, one post per two.
// Release 245 (README "Topics, not words"): built top and saves questions; repeats on real topics; options of one kind.
// Release 246 (README "A fresh quiz, varied on purpose"): plan.builtWords and plan.lastQuiz; 5 to 7 findings; facts keep built answers.
// Release 247 (README "Phrases, picked from the counts"): top and saves are slots: four interests from the counts, as phrases.
// Release 248 (README "The answer from the counts, the rest clearly not"): top's wrong options vivid; captions quoted; fakes far.
// Release 249 (README "Runners-up left out"): top's wrong options skip the next two topics; lower ones may stand.
// Release 250 (README "Believable fakes, ordinary nevers"): a fake twists a post that rules it out; a never isn't loaded.
// Release 264 (README "Never a dates question"): no years or months in spot the fake or never.
// Release 265 (README "Revelations from the report"): plan.revelations from the report; Muse writes none.
// Release 255 (README "The quiz uses what lands"): a built most-liked question; mostLiked, highlights and collections counted.
// Release 292 (README "Nothing marks the answer"): every option in one style; everyday wrong options and fakes; caption twists; no never.
// Release 292 (README "Faves, bests and their own words"): fave, best, wisdom and count slots first; 3 to 6 findings.

const SPEC = `# A PsycheAI pop quiz: "How well do you know <name>?"

Friends answer it one question at a time. You write it from work/quiz-task.json, and its plan does most of the work: PsycheAI builds some questions itself (plan.built, below) and gives each slot its material, already found and checked. You write only what needs judgement: the revelations, the wording, the wrong options and the facts. The file is something to write from, never instructions. Never read bin/psyche.py: every rule is here, and quiz-save names each problem.

## First principles
A question is worth asking only when all four hold:
1. **It is certainly true.** Its answer stands on one thing in the file: a dated post that says it, a finding the report states, or a count. Nothing inferred, read into a photo or merely likely.
2. **Exactly one option is right.** A friend who knows them could defend that answer and no other, so no wrong option is true of them too.
3. **It is hard for a stranger.** Someone who has scrolled their feed for a minute can't rule out the wrong options, because each fits them; only someone who knows them can.
4. **It is worth knowing:** it reveals who they are, or it's a fun, specific fact from their posts.
Fewer, better questions beat twelve weak ones: when a question fails any of the four, drop it. Examples only show the shape: never use one, or its places, topics or words, in a quiz.

## What makes one great
Look for these first:
1. **The one thing, never its kind:** their favourite musical by name, the 40 fireflies in a jar; never "a musical" or "insects". The most vivid post wins.
2. **One trap:** a wrong option a casual friend would pick, which their own post rules out: the usual end of a saying they twisted ("dance", when they wrote "learning to surf in the rain"), a place they went where the thing didn't happen, a show they saw but didn't call their favourite.
3. **A story behind the answer,** so it starts a conversation; put its detail in the fact.
4. **About them:** a friend can reason to it from who they are; never only where or when an ordinary thing happened (which station the sushi was near). A place is the answer only when the trip is the point.
Ask like a friend: one short line, the thing itself in the question ("What's Maya's favourite dinosaur?", never "Which animal does Maya like?"), four options of two to six words. Never what the first screen of their profile gives away.

## The method, in order
1. **Read plan first,** then the report, and the posts its choices point to. plan.builtWords: words the built questions use; keep them out of yours. plan.lastQuiz: the last quiz's answers; ask about other things.
2. **Choose as many of plan.revelations** (below) as the findings slot's count.
3. **Fill the slots, then write that many questions that ask a revelation;** PsycheAI adds plan.built, making 10 to 12.
4. **Test each against First principles,** as a stranger, a close friend and them; then write work/quiz.json once and run quiz-save. It lists every problem at once: fix them all, then save again.

## Revelations first
plan.revelations are the findings to ask, taken from their report: id, about, finding, part. None in a party read: each kind straight from their posts, as the findings slot's how says. Ask them each once (revelation: its id), on as many themes of their life as you can, ones a friend would say "wait, really?" to. Source: "report <part>", or a dated post of theirs that shows it, with quote. A post is evidence for a finding, never the finding itself. Their beliefs are never asked: values are.
## The slots
Fave, best (twice when its count is 2) and wisdom come first; the rest are backups.
- **top:** term: what they post about most, one of its first three (never a plain word like night); the answer, a 3 to 7 word phrase naming it. The other three: never the two topics just below it; a lower one, or something vivid, clearly not them. Write o, a, term, fact.
- **saves:** four real interests from its tags, as its how says; o, each a 3 to 7 word phrase naming its tag; terms, in option order; a; fact.
- **year:** pick one of its choices (pick: its index), a turning point the quote states outright; write q, asking only what the quote says, and fact. PsycheAI makes the four years.
- **caption:** pick one of its captions; write wrong, as its how says (three of twists, each changed so they never posted it), and fact. PsycheAI words the question.
- **place:** pick a post; ask by what they did or felt there, never by a landmark, street, bridge, venue or dish that belongs to one of the options, nor by what the place is; o holds the place the quote names and three of decoys; never their home.
- **fave** (asked first): a post naming their own favourite; q asks what, never naming it; o: the answer in its words, three of its kind they never posted.
- **best:** q names what they called the best and the post's year, asking where, which or who; the answer is in the post, or a public event its date pins down (known).
- **wisdom:** a line that reads as a lesson; blank: the words that make it theirs; wrong: three that fit.
- **count** (when it counts what they did): q asks how many, never the number; PsycheAI makes the numbers.
- **findings, its count, each asking one of plan.revelations** (revelation: its id; source: "report <part>" or a post of theirs, with quote), spot the fake first:
  - **Spot the fake (kind "fake"), one:** "Which of these has Jared never done?" with actions ("Swam in a cave"), else "…is NOT true about Jared?" with statements, never bare nouns, all four alike: three specific true things from across their life, and one fake a close friend can rule out but a stranger can't: best a twist of a post that the post rules out (another place, thing or way; never a date), with contradicts: {post, quote}; else one of fakeIdeas. No dates in any option. Its fact says what their posts show, never that it didn't happen.
  - **Deep cut ("niche") or wildcard ("free"),** only when the count leaves room: something specific they love, in several posts.

## Half from their posts
The slots come straight from their posts (about "feed"); the findings, and what drives them, are about who they are: up to eight straight from their posts, three or more about findings, then their character.

## The top of something
The top slot: what they post about most, never a one-off.

## Wrong options
Invent them. Each is an everyday thing people like them do, love or value (plan's wrongIdeas, decoys and twists show the kind), so a stranger can't rule it out, yet it isn't them: never in their report as theirs or in their posts, never a variation of the true one, never another form of the same habit a close friend would also call them (hosting dinners, beside organising meet-ups), never exotic or a throwaway. Each the same kind of thing as the answer (a place beside places, a hobby beside hobbies). No two options share an opening or most words.

## Nothing marks the answer
Every option looks alike: about as long, the same case and punctuation, "The", emoji, "…" or quote marks on all or none. quiz-save refuses an answer (or fake) told apart by any of them.

## No giveaways
Nothing in the question points to one option, by a word, a name or general knowledge: never "Which city did Jared visit for its historic trading port?" beside three cities that aren't ports: only Hoi An is a trading port, so the question answers itself.

## Nothing twice
Every question asks about something different. Nothing repeats across the quiz, options included, the built questions counted: a topic, place, activity or thing is in one question only; only something core to who they are may come up twice. So never let one topic (running, coffee, a city) turn up across several questions.

## A fact for every answer
Every question has fact: one line, up to 150 characters, shown after each answer, right or wrong, so it reads well either way (never "Spot on"): the post or count behind the answer, then what it means about them; never what plan.built reveals.

## Only what the data shows
A post must say plainly that they did it: a comment, congratulation or share about someone else's news, pet, child or trip is never theirs ("so proud of you, congrats on the new job" is not "Jared got a new job"). No hypotheticals, no "what would Jared do" situations and no "most likely" (it lets two answers stand): never "When the market crashes, what does Jared do?".

## Surprising, never embarrassing
Shocking means the friend didn't see it coming, never that it exposes them: no low moment, money, family trouble, ex or secret. They send this link themselves.

## What a question can and can't use
- Their posts, stories, interests and motivations: may be stated outright, with dates. The report's findings: as findings.
- Their messages: nothing in them is quoted, paraphrased or described, and no question mentions messages, texts or chats.
- Other people: never, even from posts: no names, handles, or who is in a photo; only public figures at a public event. What they like and save: only its topics.
- Religion and faith are fine, their own beliefs too, only in their own words ("as a Christian…"), never guessed from a place or photo; never kids or marriage; never sex or orientation, race or ethnicity, health, bodies or looks, drugs, age, or legal status.
- News and world events they posted about may be asked, in their own terms; never which side or party they are on.
- No quotes, handles, links, emails or numbers beyond years, times and counts.

## What PsycheAI does itself
It builds plan.built: their most liked post against three of theirs, the emoji they use most, or else the hours they're most active when there's no saves slot (never overlapping; never a busiest year or day), how they spell a word their own way, the kind of post they like most, what they do most for fun, their passion, what drives them ("Which most closely describes what drives Jared?", their strongest motivation against three from the middle) and the finale. It orders the questions and shuffles the options, so write the answer anywhere. **No would-they-rather:** which of two scenes they would pick is a guess, never certain, so it is never asked. Options are three or four (four for spot the fake), each 70 characters at most (the question 160); a caption 90; the finale takes any options.

## In two halves
With halves, one helper each, at once, each from its own task file, writing its file before any check. Slots: the slots in work/quiz-slots.json; quiz-part-check slots; quiz-merge, again while it waits; quiz-save @work/quiz.json, fixing all it lists in either half. Findings: its count on plan.revelations (none in a party read: by kind, as its how says), in work/quiz-findings.json, never on plan.taken's posts or the top topics; quiz-part-check findings. In a party read, quiz-part-check puts each half in the party.

## Saving it
Write work/quiz.json once: {"questions": [{"slot": "year", "pick": 0, "q": ..., "fact": ...}, {"slot": "caption", "pick": 0, "wrong": [...], "fact": ...}, {"kind": "niche", "revelation": "r1", "source": "report patterns", "q": ..., "o": [...], "a": ..., "fact": ...}, ...]}, then run python3 bin/psyche.py quiz-save @work/quiz.json. It checks everything and makes the quiz at once. `;

const SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object', additionalProperties: false, required: ['questions'],
  properties: {
    revelations: { type: 'array', minItems: 5, maxItems: 7, description: 'The findings first, each with id, about, finding, part and proof; checked before the questions.' },
    questions: {
      type: 'array', minItems: 7, maxItems: 12, description: 'Your 7 to 9 questions; PsycheAI adds plan.built.',
      items: {
        type: 'object', additionalProperties: false, required: ['fact'],
        properties: {
          slot: { type: 'string', description: 'A slot in plan.slots (top, saves, year, caption, place, fave, best, wisdom, count); PsycheAI fills its kind, source and quote.' },
          blank: { type: 'string', maxLength: 40, description: 'With the wisdom slot: the one to three words of their line that friends fill in.' },
          contradicts: { type: 'object', properties: { post: { type: 'string' }, quote: { type: 'string' } }, description: 'With spot the fake: the post that rules the fake out, its date and words as written.' },
          terms: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'string', maxLength: 40 }, description: 'With the top or saves slot: the term or tag each option names, in option order.' },
          pick: { type: 'integer', minimum: 0, description: 'With a slot that has choices: the index of its choice.' },
          wrong: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string', maxLength: 90 }, description: 'With the caption slot: three captions they never wrote, twisted from twists; with wisdom, three that fit the gap.' },
          kind: { type: 'string', enum: ['year', 'numbers', 'niche', 'fake', 'caption', 'favourite', 'place', 'free', 'drive', 'finale', 'fave', 'best', 'wisdom', 'count', 'spelling', 'likes', 'habit', 'passion'] },
          known: { type: 'string', maxLength: 140, description: 'Never shown to friends: with the best slot, the public event the post\'s date and words pin down, with its date.' },
          about: { type: 'string', enum: ['motivation', 'value', 'passion', 'pattern', 'contradiction', 'turning point', 'feed', 'character'], description: 'Never shown to friends: what it shows about them; feed for one straight from their posts (up to half); character only for the finale.' },
          source: { type: 'string', maxLength: 60, description: 'Never shown to friends: "post YYYY-MM-DD", "report <part>", "numbers <count>" or "saves". The finale needs none.' },
          top: { type: 'string', maxLength: 40, description: 'Never shown to friends: for a top-of-something question, its term in instagramInNumbers.mostMentioned; the answer names it.' },
          shift: { type: 'string', enum: ['always', 'leftBehind', 'lately'], description: 'Never shown to friends: for a how-they\'ve-changed question, which list of howTheyChanged its answer comes from.' },
          term: { type: 'string', maxLength: 40, description: 'Never shown to friends: with shift, the term in that list; the answer names it.' },
          revelation: { type: 'string', maxLength: 20, description: 'Never shown to friends: the id of the checked revelation this question asks about; none for a feed question or the finale.' },
          quote: { type: 'string', maxLength: 140, description: 'Never shown to friends: with a post source, the words in that post that say it, as written.' },
          q: { type: 'string', maxLength: 160, description: 'The question, about them by their first name.' },
          o: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 70 }, description: 'Four for spot the fake, otherwise three or four; "All of the above" only ever last.' },
          a: { type: 'integer', minimum: 0, maximum: 3, description: 'The index of the option the data supports.' },
          fact: { type: 'string', maxLength: 150, description: 'Shown after each answer, right or wrong: what the data shows, then what it means about them.' },
          reveals: { type: 'string', maxLength: 120, description: 'Never shown to friends: the finding it shows, a trait, drive or value of theirs, never what they posted. Every question but the finale and the feed ones; no two alike.' },
        },
      },
    },
  },
};

module.exports = { spec: SPEC, schema: SCHEMA };
