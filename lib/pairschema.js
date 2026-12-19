// Psyche Pair from the website: the profile (PLAN.md "Psyche Pair from the website", build step 1).
//
// The single source for Pair's fields, as lib/schema.js is for the Muse connector's Pair, which is switched off in
// build step 6. docs/pair-principles.md says why each field exists; this file says what it holds.
//
// A profile is what the user pressed Share on: the read the Pair skill made in Muse (five fields and the lines written about them),
// what they answered on the website, and their Show / Match only / Off choice per field. A field set to Off never
// reaches here. Every cell is { value, confidence, source }: source 'read' (the Pair skill) or 'stated' (they
// answered or changed it); a stated cell has confidence 1.
//
// Activity and travel were read and scored until pair release 36 (18 Dec 2026, Jared: "let's remove them as criteria"):
// interests already say what someone does, and a count of trips and courts from posts said little about fit. A profile
// that still carries them is accepted and they are dropped.

const { MOTIVATORS, GENDERS, RELIGIONS } = require('./schema');
const characters = require('./characters');

// ---------- the lists ----------

// Schwartz's ten values in their order around his circle (lib/schema.js MOTIVATORS), in the words Pair shows.
const MOTIVATION_WORDS = {
  freedom: 'self-direction', excitement: 'stimulation', enjoyment: 'hedonism', achievement: 'achievement', influence: 'power',
  security: 'security', 'belonging and respect': 'conformity', tradition: 'tradition',
  'caring for people close to me': 'benevolence', 'fairness and the wider world': 'universalism',
};
const MOTIVATIONS = Object.keys(MOTIVATION_WORDS);
// Their names as the Psyche report shows them (Jared, 18 Dec 2026: "Use the standard terminology like Stimulation, Care
// for the wider world. Dont go and rephrase"); the keys stay as stored.
const MOTIVATION_LABELS = {
  freedom: 'Self-direction', excitement: 'Stimulation', enjoyment: 'Enjoyment', achievement: 'Achievement', influence: 'Influence',
  security: 'Security', 'belonging and respect': 'Conformity', tradition: 'Tradition',
  'caring for people close to me': 'Care for your people', 'fairness and the wider world': 'Care for the wider world',
};
// What each motivation means, in a few words, beside its name on the profile (20 Dec 2026, asked by Jared: "a short phrase
// explanation of each motivation beside the main word… even for the two that matters least"), from Schwartz's definitions.
const MOTIVATION_MEANS = {
  freedom: 'thinking and choosing for themselves', excitement: 'novelty, challenge and adventure', enjoyment: 'pleasure and enjoying life',
  achievement: 'success through their own effort', influence: 'status and a say in how things go', security: 'safety, stability and order',
  'belonging and respect': 'fitting in and keeping the peace', tradition: 'respect for custom and heritage',
  'caring for people close to me': 'looking after the people close to them', 'fairness and the wider world': 'fairness for everyone, and nature',
};
const PUBLIC_MOTIVATIONS = 3;     // the top 3 and the lowest one are shown with a line each; the rest count, and are never shown
// A plain line on each motivation (16 Dec 2026, asked by Jared: "1 line elaboration on each top 3 motivation… also add
// the lowest 1 motivations with an explanation"): high when it's in their top 3, low when it's last. Since 17 Dec 2026
// (Jared: "write a 1-2 line explanation… All in 3rd person") Muse writes each from their posts (`lines`); these stand in
// for one they moved into their top 3 themselves, and for profiles shared before then.
const MOTIVATION_LINES = {
  freedom: { high: 'Charts their own course and keeps a life of their own.', low: 'Happy to fit in with plans; doesn\'t need everything their way.' },
  excitement: { high: 'Always up for something new, the bolder the better.', low: 'Not one for thrills: likes what they know works.' },
  enjoyment: { high: 'Makes time for good food, good company and fun.', low: 'Doesn\'t put fun first; finds it in getting things done.' },
  achievement: { high: 'Sets goals and loves seeing them through.', low: 'Not driven by ticking off goals or proving anything.' },
  influence: { high: 'Likes to lead and make things happen.', low: 'No need to be in charge or the centre of attention.' },
  security: { high: 'Builds a steady, safe base for the long run.', low: 'Comfortable with uncertainty; doesn\'t need everything nailed down.' },
  'belonging and respect': { high: 'Does right by the people and places they belong to.', low: 'Not swayed much by what others expect.' },
  tradition: { high: 'Holds on to the customs and roots that made them.', low: 'Open to doing things their own way, whatever the custom.' },
  'caring for people close to me': { high: 'Shows up for the people they love, every time.', low: 'Cares for their people quietly, rather than it driving their choices.' },
  'fairness and the wider world': { high: 'Cares about fairness and the world beyond their own circle.', low: 'Focused on their own world more than causes.' },
};

const INTEREST_GROUPS = {
  sport: ['tennis', 'golf', 'running', 'gym', 'yoga', 'pilates', 'cycling', 'swimming', 'football', 'basketball', 'badminton', 'padel', 'pickleball', 'climbing', 'martial arts', 'dance'],
  outdoors: ['hiking', 'camping', 'diving', 'surfing', 'skiing', 'sailing', 'nature', 'gardening'],
  travel: ['travel', 'road trips', 'theme parks'],
  'food and drink': ['food', 'cooking', 'baking', 'street food', 'fine dining', 'coffee', 'tea', 'wine', 'cocktails', 'craft beer'],
  culture: ['musicals', 'theatre', 'live music', 'film', 'TV series', 'books', 'art', 'museums', 'history', 'photography', 'comedy', 'writing', 'anime', 'fashion', 'design', 'architecture'],
  'making music': ['playing music', 'singing', 'DJing'],
  games: ['gaming', 'board games', 'puzzles', 'chess'],
  ideas: ['technology', 'AI', 'space', 'science', 'cars', 'startups', 'investing', 'current affairs', 'philosophy', 'psychology', 'languages'],
  causes: ['animals', 'dogs', 'cats', 'volunteering', 'environment', 'community'],
  wellbeing: ['wellness', 'meditation', 'festivals'],
};
const INTEREST_ITEMS = Object.values(INTEREST_GROUPS).flat();
const ITEM_KEY = Object.fromEntries(INTEREST_ITEMS.map(i => [i.toLowerCase(), i]));

// The words that name each interest in their own posts and stories (pair release 61, Jared: "ok do this", after Muse's
// own word count in his run of 19 Dec 2026 was swollen by Instagram's photo descriptions). Sent with the lists, so
// pair.py counts by fixed rules (`interest_counts`): a word or phrase, whole, with an s or es after it allowed; a hashtag
// starting with one, run together, counts toward what they save and like.
const INTEREST_WORDS = {
  tennis: ['tennis', 'atp', 'wimbledon', 'us open', 'australian open', 'french open'], golf: ['golf', 'golfing', 'driving range'],
  running: ['running', 'marathon', 'jog', 'jogging', '5k', '10k', 'trail run', 'runner'], gym: ['gym', 'workout', 'deadlift', 'lifting', 'crossfit'],
  yoga: ['yoga'], pilates: ['pilates', 'reformer'], cycling: ['cycling', 'bike ride', 'biking', 'cyclist'], swimming: ['swim', 'swimming', 'swam'],
  football: ['football', 'soccer', 'futsal', 'premier league', 'world cup'], basketball: ['basketball', 'nba'], badminton: ['badminton'],
  padel: ['padel'], pickleball: ['pickleball'], climbing: ['climbing', 'bouldering', 'climb'],
  'martial arts': ['martial art', 'muay thai', 'boxing', 'jiu jitsu', 'bjj', 'karate', 'taekwondo', 'judo', 'kickboxing'],
  dance: ['dance', 'dancing', 'salsa', 'bachata', 'ballet', 'zouk', 'kizomba'],
  hiking: ['hike', 'hiking', 'hiked', 'trek', 'trekking'], camping: ['camping', 'glamping', 'campsite'],
  diving: ['diving', 'dive', 'scuba', 'freediving', 'snorkel', 'snorkelling', 'snorkeling'], surfing: ['surf', 'surfing'],
  skiing: ['ski', 'skiing', 'snowboard', 'snowboarding'], sailing: ['sailing', 'yacht'],
  nature: ['nature', 'sunset', 'sunrise', 'waterfall', 'forest', 'mountain', 'wildlife', 'canyon', 'wadi'], gardening: ['garden', 'gardening'],
  travel: ['trip', 'travel', 'travelling', 'traveling', 'holiday', 'vacation', 'flight', 'itinerary', 'wanderlust'],
  'road trips': ['road trip', 'roadtrip'], 'theme parks': ['theme park', 'universal studios', 'disneyland', 'disney world', 'rollercoaster'],
  food: ['food', 'foodie', 'restaurant', 'dinner', 'lunch', 'brunch', 'delicious', 'yummy', 'tasty', 'burger', 'pizza', 'ramen', 'sushi', 'hotpot', 'dim sum', 'barbecue', 'bbq', 'dessert'],
  cooking: ['cook', 'cooking', 'cooked', 'recipe', 'homemade', 'home cooked'], baking: ['bake', 'baking', 'baked', 'pastry', 'sourdough'],
  'street food': ['street food', 'hawker', 'kopitiam', 'night market', 'food court', 'prata'],
  'fine dining': ['fine dining', 'omakase', 'michelin', 'tasting menu'], coffee: ['coffee', 'latte', 'espresso', 'barista'],
  tea: ['tea', 'matcha', 'oolong'], wine: ['wine', 'vino', 'sommelier', 'vineyard'],
  cocktails: ['cocktail', 'martini', 'negroni', 'mixology', 'gin', 'whisky', 'whiskey', 'speakeasy'], 'craft beer': ['craft beer', 'brewery', 'ipa'],
  musicals: ['musical', 'broadway', 'west end', 'les mis', 'les miserables', 'miss saigon', 'hamilton'], theatre: ['theatre', 'theater', 'stage play'],
  'live music': ['concert', 'gig', 'live music', 'live band'], film: ['film', 'movie', 'cinema', 'oscars'],
  'TV series': ['tv series', 'tv show', 'netflix', 'binge', 'k drama', 'kdrama'], books: ['book', 'novel', 'kindle', 'bookshop', 'bookstore'],
  art: ['art', 'artwork', 'gallery', 'exhibition', 'painting', 'sculpture'], museums: ['museum', 'louvre'],
  history: ['history', 'historic', 'historical', 'heritage', 'ancient', 'memorial', 'dynasty'],
  photography: ['photography', 'photoshoot', 'photo shoot', 'shot on', 'lens'],
  comedy: ['comedy', 'comedian', 'stand up', 'standup', 'joke', 'meme', 'funny', 'pun'], writing: ['writing', 'essay', 'poem', 'poetry'],
  anime: ['anime', 'manga'], fashion: ['fashion', 'outfit', 'ootd'], design: ['design', 'designer', 'interior design'], architecture: ['architecture', 'architect'],
  'playing music': ['guitar', 'piano', 'drums', 'violin', 'ukulele', 'jam session'], singing: ['singing', 'karaoke', 'choir'], DJing: ['dj', 'djing'],
  gaming: ['gaming', 'gamer', 'video game', 'playstation', 'ps5', 'xbox', 'nintendo'],
  'board games': ['board game', 'boardgame', 'catan', 'mahjong', 'card game', 'poker'], puzzles: ['puzzle', 'sudoku', 'crossword', 'jigsaw', 'wordle'], chess: ['chess'],
  technology: ['tech', 'technology', 'gadget', 'software', 'coding', 'robot', 'chip', 'semiconductor', 'app'],
  AI: ['ai', 'artificial intelligence', 'chatgpt', 'gpt', 'llm', 'openai', 'grok', 'machine learning', 'vibe coding', 'vibe coder'],
  space: ['space', 'spacex', 'starship', 'rocket', 'nasa', 'astronaut', 'booster'], science: ['science', 'scientist', 'physics', 'chemistry', 'biology'],
  cars: ['car', 'tesla', 'ev', 'electric car', 'self driving', 'self-driving', 'fsd', 'cybertruck', 'supercar', 'vintage car', 'robotaxi'],
  startups: ['startup', 'founder', 'entrepreneur', 'fundraise', 'soft launch', 'mvp', 'side project'],
  investing: ['invest', 'investing', 'investment', 'stock', 'stock market', 'portfolio', 'nasdaq', 'crypto', 'bitcoin', 'all time high', 'bull market', 'bear market', 'earnings'],
  'current affairs': ['news', 'election', 'vote', 'voting', 'politics', 'political', 'president', 'government', 'policy', 'tariff', 'geopolitics', 'geopolitical', 'democracy', 'minister', 'parliament', 'straitstimes'],
  philosophy: ['philosophy', 'philosophical', 'stoic', 'stoicism', 'existential'], psychology: ['psychology', 'personality', 'mbti', 'introvert', 'extrovert', 'personalitytest'],
  languages: ['duolingo', 'language learning', 'learning mandarin', 'learning japanese', 'learning korean', 'learning spanish', 'learning french'],
  animals: ['animal', 'zoo', 'safari', 'horse', 'adoptdontshop'], dogs: ['dog', 'puppy', 'puppies', 'doggo', 'pup', 'golden retriever', 'goldenretriever', 'dachshund', 'corgi', 'shiba', 'dogsofinstagram'],
  cats: ['cat', 'kitten', 'kitty'], volunteering: ['volunteer', 'volunteering', 'volunteered', 'charity', 'donate', 'donation', 'fundraiser', 'shelter', 'rescue'],
  environment: ['environment', 'environmental', 'climate', 'sustainability', 'sustainable', 'recycling'], community: ['community', 'neighbourhood', 'neighborhood', 'grassroots'],
  wellness: ['wellness', 'wellbeing', 'self care', 'spa', 'sauna', 'massage'], meditation: ['meditation', 'meditate', 'mindfulness', 'breathwork'],
  festivals: ['festival', 'carnival', 'fest'],
};

// Love languages (17 Dec 2026, asked by Jared: "Same for love languages", as the Psyche report has them): four of the
// report's five, by these keys; the page names them Quality time, Words of affirmation, Gifts and Acts of service. How
// they show care (giving), their top two, counts lightly in matching and is shown with a line each (19 Dec 2026: only
// giving).
const CARE = ['time together', 'words', 'gifts', 'doing things for people'];
const CARE_MAX = 2;
const MBTI_PAIRS = { ei: ['E', 'I'], ns: ['N', 'S'], tf: ['T', 'F'], jp: ['J', 'P'] };
const STRENGTHS = ['slight', 'moderate', 'clear'];

const PETS = ['other', 'none'];      // has a pet or not: all the pets question asks
const WORK_STATUS = ['studying', 'working'];
const WORK_KINDS = ['tech', 'finance', 'business and consulting', 'sales and marketing', 'creative and media', 'design', 'engineering',
  'science and research', 'healthcare', 'education', 'law', 'public service', 'hospitality and food', 'trades', 'running my own business', 'other'];
const QUALIFICATIONS = ['secondary', 'diploma', 'bachelor', 'master', 'doctorate'];

const READ_FIELDS = ['motivations', 'mbti', 'interests', 'care', 'traits'];
const STATED_FIELDS = ['pets', 'work', 'qualification'];
// The lines written about them (17 Dec 2026, asked by Jared): their character, shared like a field, never scored. Values
// and beliefs were here from 17 to 18 Dec 2026; Jared then had the motivation lines carry that evidence instead.
// Signature patterns (Jared, 18 Dec 2026): two, named as the Psyche report names one, written for a match to read, never
// scored.
const WRITTEN = ['character', 'patterns'];
const PATTERNS_MAX = 2, PATTERN_NAME_MAX = 40, PATTERN_LINE_MAX = 160;
const SHAREABLE = [...READ_FIELDS, ...STATED_FIELDS, ...WRITTEN];
const SHARE = ['show', 'match'];          // Off is deleted before anything is sent, so it never arrives

// Up to 30 (16 Dec 2026, Jared: "there should be many interests… sports, politics, activities, food").
const INTERESTS_MIN = 1, INTERESTS_MAX = 30, WORD_MAX = 30;
// How the profile is written (17 Dec 2026, asked by Jared: "look at how it's written in the psyche card / report and write
// it more similar… All in 3rd person… Then remove 'things about me'… Remove the main paragraph at the top of profile and
// the one liner. Instead, give each user a character and a one liner to explain why, most similar to how psyche party
// does it"). Every line is about them in the third person, from their posts, never quoted; docs/pair-principles.md "How
// the profile is written".
const CHARACTER_PICKS = [2, 3], CHAR_WHY_MAX = 110;      // Psyche Party's CHAR_WHY_MOST
const DETAIL_MAX = 160, INTEREST_DETAILS = 4, HEADING_MAX = 40;            // Top interests: a line each on up to 4
const LINE_MAX = 160;                                    // a love language's line
// A motivation's line (18 Dec 2026): one or two sentences on what it looks like in their life, with the evidence in it,
// as the report writes a value's detail.
const MOTIVATION_LINE_MAX = 200;
const READING_MAX = 220;                                 // an MBTI letter's reading
const sentences = t => (t.match(/[^.!?]+[.!?]+(\s|$)/g) || []).length;

// ---------- about you, and who you want to meet (build steps 3 and 4, reworked 16 Dec 2026) ----------
//
// Asked by Jared, 16 Dec 2026: "split them into questions about your info vs. your preferences in a partner… reduce any
// input required until it is really critical". Two sets, both their own answers, never read or inferred
// (docs/pair-principles.md "Rules"):
//   About you: who they are. Asked once while Muse reads; on their profile beside the read, each Visible or Private.
//   Who you want: what they look for. Only who and what they're looking for are asked; ages, distance and every
//   dealbreaker start from a default and are changed any time from the matches page. Every dealbreaker starts as Nice:
//   a Must is only ever turned on by them.

// Marriage and kids are two answers since 19 Dec 2026 (Jared: "they should not be combined decisions"), each yes, open or no.
// A combined answer kept from before (`family`) is read as the two it meant.
const PLANS = ['yes', 'open', 'no'];
const FAMILY = { both: { marriage: 'yes', kids: 'yes' }, marriage: { marriage: 'yes', kids: 'no' }, open: { marriage: 'open', kids: 'open' }, neither: { marriage: 'no', kids: 'no' } };
const DRINKING = ['never', 'sometimes', 'often'];
const SMOKING = ['no', 'sometimes', 'yes'];
const DOES = ['student', ...WORK_KINDS.filter(k => k !== 'other'), 'other'];
const POLITICS_ANSWERS = ['left', 'centre', 'right', 'none', 'private'];
const INTENTS_PAIR = ['serious', 'open', 'casual'];
// km; 0 is anywhere in their city. 5 and 10 went in pair release 42 (Jared: "that's too near"); 200 came in, for a city
// and the towns around it. A stored 5 or 10 reads as 25.
const DISTANCES = [25, 50, 100, 200, 0];
const MUSTS = ['family', 'religion', 'drinking', 'smoking'];
const AGE_MIN = 18, AGE_MAX = 99, DISTANCE_DEFAULT = 0;   // Anywhere in my city (pair release 57, Jared)
// The ages bar runs 18 to 60, and its top is "60+" (stored as AGE_MAX). Its default comes from their own age and stated
// gender (16 Dec 2026, Jared): a man's from 10 years younger to 2 years older, a woman's from 2 years younger to 10 years
// older, anyone else's 5 years either way. They drag either end; nothing is inferred.
const AGE_TOP = 60;
const AGE_DEFAULT = { man: [-10, 2], woman: [-2, 10] }, AGE_DEFAULT_ELSE = [-5, 5];
function agesDefault(age, gender) {
  const [lo, hi] = AGE_DEFAULT[gender] || AGE_DEFAULT_ELSE;
  return agesTop([Math.max(AGE_MIN, age + lo), Math.max(AGE_MIN, age + hi)]);
}
const agesTop = ([a, b]) => [Math.min(a, AGE_TOP), b >= AGE_TOP ? AGE_MAX : b];
const NAME = /^[\p{L}][\p{L}' .-]{0,29}$/u;
// Height is asked of everyone (16 Dec 2026, Jared: "Height is important, and should be in partner's preferences"), so a
// partner-height preference always has both heights to compare. Drugs is no longer asked (same day: "Remove drugs").
// Marital status (16 Dec 2026, asked by Jared: "single, divorced, separated. what else?") and the highest qualification
// (same day: "not optional") are asked of everyone.
const ABOUT_REQUIRED = ['name', 'born', 'gender', 'city', 'height', 'marital', 'religion', 'marriage', 'kids', 'drinking', 'smoking', 'does', 'qualification'];
const MARITAL = ['never_married', 'divorced', 'separated', 'widowed'];
// "Other" for what they do opens a few words of their own (16 Dec 2026, asked by Jared): never an employer, no handle or
// address (IDENT), DOES_OTHER_MAX characters.
const DOES_OTHER_MAX = 40;
const HEIGHT_MIN = 120, HEIGHT_MAX = 230;
// Their partner's height: any (the default), taller or shorter than them, or at least / at most a height in cm. A rule,
// like a dealbreaker: lib/pairscore.js ruledOut.
const HEIGHT_RULES = ['any', 'taller', 'shorter', 'min', 'max'];
// Pets, one question in who you want (16 Dec 2026, asked by Jared: "just ask if they are open to pets or not"): "I have
// one" is kept as a third answer so "Rather not" can still leave out someone who has one.
const PET_ANSWERS = ['have', 'open', 'no'];
// Politics is not asked (16 Dec 2026, Jared: "no need to ask about politics… only if it appears in interests then show
// it"): news and politics they follow show only as an interest (current affairs). Pair release 51 (19 Dec 2026, Jared:
// "Which side they're on is never read. Can we expand to allow this? Just as a test for now"): the read may suggest a
// side (left, centre or right), which fills nothing until they tap to confirm or change it, on About you; the question
// shows when there is a suggestion, an answer, or current affairs among their interests. Private to begin with.
const ABOUT_OPTIONAL = ['languages', 'politics'];
// Languages they speak (16 Dec 2026, asked by Jared, from his questionnaire): optional, up to 5, from this list. The Pair
// skill may suggest the ones they write in themselves; they confirm. Shown as they choose, never scored.
const LANGUAGES = ['English', 'Mandarin', 'Cantonese', 'Hokkien', 'Malay', 'Indonesian', 'Tamil', 'Hindi', 'Bengali', 'Urdu', 'Punjabi',
  'Tagalog', 'Thai', 'Vietnamese', 'Burmese', 'Khmer', 'Japanese', 'Korean', 'Arabic', 'Hebrew', 'Persian', 'Turkish', 'Russian',
  'Ukrainian', 'Polish', 'German', 'Dutch', 'French', 'Spanish', 'Portuguese', 'Italian', 'Greek', 'Swedish', 'Norwegian', 'Danish', 'Finnish'];
const LANGUAGES_MAX = 5;
// Languages offered first (16 Dec 2026, Jared: "Languages is too many options now. just put the top 5 most common
// languages based on IG profile / location"): the ones they already have (from their Instagram or picked), then the
// common ones where their city is, then English and the world's most spoken, LANGUAGES_TOP in all. Every other language
// stays one tap away under More, so nobody's is missing.
const LANGUAGES_TOP = 5;
const COUNTRY_LANGUAGES = {
  SG: ['English', 'Mandarin', 'Malay', 'Tamil', 'Hokkien'], MY: ['Malay', 'English', 'Mandarin', 'Cantonese', 'Tamil'], ID: ['Indonesian', 'English', 'Mandarin'],
  PH: ['Tagalog', 'English'], TH: ['Thai', 'English'], VN: ['Vietnamese', 'English'], MM: ['Burmese', 'English'], KH: ['Khmer', 'English'],
  HK: ['Cantonese', 'English', 'Mandarin'], MO: ['Cantonese', 'Portuguese', 'Mandarin'], CN: ['Mandarin', 'Cantonese', 'English'], TW: ['Mandarin', 'Hokkien', 'English'],
  JP: ['Japanese', 'English'], KR: ['Korean', 'English'], IN: ['Hindi', 'English', 'Bengali', 'Tamil', 'Punjabi'], PK: ['Urdu', 'Punjabi', 'English'],
  BD: ['Bengali', 'English'], LK: ['Tamil', 'English'], AE: ['Arabic', 'English', 'Hindi', 'Urdu'], SA: ['Arabic', 'English'], QA: ['Arabic', 'English'],
  EG: ['Arabic', 'English'], IL: ['Hebrew', 'Arabic', 'English', 'Russian'], IR: ['Persian'], TR: ['Turkish', 'English'], RU: ['Russian', 'English'],
  UA: ['Ukrainian', 'Russian', 'English'], PL: ['Polish', 'English'], DE: ['German', 'English', 'Turkish'], AT: ['German', 'English'], CH: ['German', 'French', 'Italian', 'English'],
  NL: ['Dutch', 'English'], BE: ['Dutch', 'French', 'English'], FR: ['French', 'English', 'Arabic'], ES: ['Spanish', 'English'], PT: ['Portuguese', 'English'],
  IT: ['Italian', 'English'], GR: ['Greek', 'English'], SE: ['Swedish', 'English'], NO: ['Norwegian', 'English'], DK: ['Danish', 'English'], FI: ['Finnish', 'Swedish', 'English'],
  GB: ['English', 'Punjabi', 'Urdu', 'Polish'], IE: ['English'], US: ['English', 'Spanish', 'Mandarin', 'Tagalog', 'Vietnamese'], CA: ['English', 'French', 'Mandarin', 'Punjabi'],
  MX: ['Spanish', 'English'], BR: ['Portuguese', 'English', 'Spanish'], AR: ['Spanish', 'English'], AU: ['English', 'Mandarin', 'Arabic', 'Vietnamese', 'Cantonese'], NZ: ['English', 'Mandarin', 'Hindi'],
};
const LANGUAGES_WORLD = ['English', 'Mandarin', 'Spanish', 'Hindi', 'Arabic', 'French'];
function topLanguages(country, have = []) {
  const out = [];
  for (const l of [...have, ...(COUNTRY_LANGUAGES[country] || []), ...LANGUAGES_WORLD]) if (LANGUAGES.includes(l) && !out.includes(l)) out.push(l);
  return out.slice(0, Math.max(LANGUAGES_TOP, have.length));
}
// What they value most in a partner, up to 3 (16 Dec 2026, asked by Jared, from his questionnaire). Optional, never a
// filter or in the score: each is a broad wish for the matchmaker at the weekly drop (lib/pairdrop.js wishesFor). Physical
// attraction is their own stated wish (Jared, 16 Dec 2026: "allow physical attraction as option"); nothing ever judges
// looks to meet it, so it is never a wish for the matchmaker.
// 18 Dec 2026 (Jared): kind, empathetic and generous are one (kindness), honest and genuine one (honesty), since a read
// can't tell them apart; creative, positive and curious are new (Jared). A word kept from before is read as the one it
// joined (TRAIT_WAS).
const PARTNER_VALUES = ['kindness', 'honesty', 'humour', 'loyalty', 'ambition', 'intelligence', 'creative', 'curious', 'positive',
  'adventurous', 'stability', 'reflective', 'physical attraction'];
const PARTNER_VALUES_MAX = 3;
const TRAIT_WAS = { empathy: 'kindness', generosity: 'kindness', authenticity: 'honesty' };
/** A trait or partner value in today's words, each once, in order. */
const traitWords = list => [...new Set((Array.isArray(list) ? list : []).map(t => TRAIT_WAS[t] || t))];
// Their own top traits, read from their Instagram (16 Dec 2026, asked by Jared: "can we also generate based on instagram
// data what the user's top traits are, so we can match them easier?"): up to 3 from the same list as what people value
// in a partner, so a wish and a trait meet by the same word (lib/pairscore.js wanted). Muse reads all of them ("just try
// to read them by Muse. don't exclude specifically"). A hidden field (Jared: "should not appear on profile"): scored,
// never shown to anyone else, so it is Private or Don't use, never Visible (HIDDEN). Since 18 Dec 2026 (Jared) the person
// sees their own under Private and may remove one, never add one (so nobody picks what everyone wants), and Muse keeps a
// trait only where at least TRAIT_EVIDENCE posts show it (pair/bin/pair.py checks; the evidence stays in Muse).
const TRAITS = PARTNER_VALUES.filter(v => v !== 'physical attraction');
const TRAITS_READ = TRAITS;
const TRAITS_MAX = 3;
const TRAIT_EVIDENCE = 3;
// Since pair release 59 (Jared, 19 Dec 2026: "let's just show the 3 Top Traits in the profile. put it above
// "Personality"") no field is hidden: traits are on the profile like any part, and stay remove-only (REMOVE_ONLY).
const HIDDEN = [];
const REMOVE_ONLY = ['traits'];
// Anything else your matchmaker should know (16 Dec 2026, asked by Jared: "this is important for an AI matchmaker app";
// "if they press enter, it goes into a new entry"). Their own words, optional: up to NOTES_MAX short entries of NOTE_MAX
// characters. Never on a card and never shown to anyone; an entry with a handle, web address or call to action is
// refused (IDENT).
const NOTE_MAX = 120, NOTES_MAX = 6;
const MUST_INTO_MAX = 3;
// Answers the Pair skill may suggest from their Instagram (16 Dec 2026, asked by Jared: "as much as possible, reduce amount
// of input required"). Only where the posts show it; the page fills an unanswered question with it and they confirm it.
// Never religion, drinking, smoking, kids or marriage, gender, age or who they want: those stay asked. Politics since pair
// release 51 (Jared, as a test): a side, left, centre or right, only ever filled by their own tap.
const SUGGESTIBLE = ['does', 'qualification', 'languages', 'city', 'pets', 'politics'];
const POLITICS_SUGGEST = ['left', 'centre', 'right'];
const PREFS_REQUIRED = ['seeking', 'intent', 'pets'];
// Where each answer about them starts on their profile: Visible (show) or Private (match). Name, age, gender and city
// are always on it; an optional answer may also be taken off.
// Who sees each part to begin with, in one place (16 Dec 2026, Jared: item 6 of the review): show is Visible, match is
// Private. The page starts from this and the server falls back to it. Name, age, gender and city are always visible.
const VISIBILITY = {
  // How they show care is Visible (16 Dec 2026, asked by Jared).
  character: 'show', patterns: 'show', values: 'show', motivations: 'show', mbti: 'show', interests: 'show', care: 'show', traits: 'show',
  pets: 'show', work: 'show', qualification: 'show',
  height: 'show', marital: 'show', religion: 'show', marriage: 'show', kids: 'show', drinking: 'show', smoking: 'show', languages: 'show', politics: 'match',
};
const ABOUT_KEYS = ['height', 'marital', 'religion', 'marriage', 'kids', 'drinking', 'smoking', 'languages', 'politics'];
const ABOUT_SHARE = Object.fromEntries(ABOUT_KEYS.map(k => [k, VISIBILITY[k]]));

/** The star sign of a birthday (YYYY-MM-DD), or null: shown only for someone who said star signs matter to them. */
const SIGNS = [['Capricorn', 120], ['Aquarius', 219], ['Pisces', 320], ['Aries', 420], ['Taurus', 521], ['Gemini', 621], ['Cancer', 722], ['Leo', 823], ['Virgo', 923], ['Libra', 1023], ['Scorpio', 1122], ['Sagittarius', 1222], ['Capricorn', 1232]];
function starSign(born) {
  const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(String(born || ''));
  if (!m) return null;
  const md = +m[1] * 100 + +m[2];
  return SIGNS.find(x => md < x[1])[0];
}

/** Whole years from a birthday (YYYY-MM-DD) to now, or null. */
function ageOf(born, now = Date.now()) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(born || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  const t = new Date(now);
  let age = t.getUTCFullYear() - d.getUTCFullYear();
  if (t.getUTCMonth() < d.getUTCMonth() || (t.getUTCMonth() === d.getUTCMonth() && t.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

const oneOf = (list, v) => list.includes(v);

/** About you in, the kept answers out; partial is fine (the page saves as they go). A wrong answer is dropped, never guessed. */
function validateBasics(input, now = Date.now()) {
  const b = input || {}, out = {};
  const name = clean(b.name);
  if (name && NAME.test(name) && !IDENT.test(name)) out.name = name;
  const age = ageOf(b.born, now);
  if (age !== null && age >= AGE_MIN && age <= AGE_MAX) out.born = b.born;
  if (oneOf(GENDERS, b.gender)) out.gender = b.gender;
  const city = clean(b.city).slice(0, 40);
  if (city && !IDENT.test(city)) out.city = city;
  // Their phone's position, rounded to about a kilometre (lib/places.js), only with a city and never shown to anyone.
  const place = Array.isArray(b.place) && b.place.length === 2 ? require('./places').round(b.place[0], b.place[1]) : null;
  if (place && out.city) out.place = place;
  if (oneOf(RELIGIONS, b.religion)) out.religion = b.religion;
  const was = FAMILY[b.family] || {};
  for (const k of ['marriage', 'kids']) { const v = oneOf(PLANS, b[k]) ? b[k] : was[k]; if (v) out[k] = v; }
  if (b.hasKids === true) out.hasKids = true;
  if (oneOf(DRINKING, b.drinking)) out.drinking = b.drinking;
  if (oneOf(SMOKING, b.smoking)) out.smoking = b.smoking;
  if (oneOf(DOES, b.does)) out.does = b.does;
  const other = clean(b.doesOther).slice(0, DOES_OTHER_MAX);
  if (out.does === 'other' && other && !IDENT.test(other)) out.doesOther = other;
  if (oneOf(MARITAL, b.marital)) out.marital = b.marital;
  if (oneOf(QUALIFICATIONS, b.qualification)) out.qualification = b.qualification;
  const height = Number(b.height);
  if (Number.isInteger(height) && height >= HEIGHT_MIN && height <= HEIGHT_MAX) out.height = height;
  const langs = [...new Set(Array.isArray(b.languages) ? b.languages.filter(l => LANGUAGES.includes(l)) : [])].slice(0, LANGUAGES_MAX);
  if (langs.length) out.languages = langs;
  if (oneOf(POLITICS_ANSWERS, b.politics)) out.politics = b.politics;
  const missing = ABOUT_REQUIRED.filter(k => out[k] === undefined);
  return { basics: out, missing, tooYoung: age !== null && age < AGE_MIN };
}

/** Who they want in, with every default filled from their age; only who and what they're looking for are needed. */
function validatePrefs(input, age, { fill = true, gender } = {}) {
  const p = input || {}, out = {};
  const seeking = [...new Set(Array.isArray(p.seeking) ? p.seeking.filter(g => GENDERS.includes(g)) : [])];
  if (seeking.length) out.seeking = seeking;
  if (oneOf(INTENTS_PAIR, p.intent)) out.intent = p.intent;
  const ages = Array.isArray(p.ages) ? p.ages.map(Number) : [];
  if (ages.length === 2 && ages.every(n => Number.isInteger(n) && n >= AGE_MIN && n <= AGE_MAX) && ages[0] <= ages[1]) out.ages = agesTop(ages);
  else if (fill && age) out.ages = agesDefault(age, gender);
  if (DISTANCES.includes(Number(p.distance))) out.distance = Number(p.distance);
  else if (Number(p.distance) > 0 && Number(p.distance) < DISTANCES[0]) out.distance = DISTANCES[0];
  else if (fill) out.distance = DISTANCE_DEFAULT;
  out.must = Object.fromEntries(MUSTS.map(k => [k, !!(p.must && p.must[k] === true)]));
  // Marriage and kids always match their own answers (pair release 45, Jared): no question for it in Preferences.
  out.must.family = true;
  if (oneOf(PET_ANSWERS, p.pets)) out.pets = p.pets;
  // An empty list is kept: they cleared the suggested ones (16 Dec 2026: the page suggests three to begin with).
  if (Array.isArray(p.partnerValues)) out.partnerValues = traitWords(p.partnerValues).filter(v => PARTNER_VALUES.includes(v)).slice(0, PARTNER_VALUES_MAX);
  // "I need my partner to be into …" (16 Dec 2026, asked by Jared: "ask it more like a dealbreaker"): up to 3 items
  // from the interests list, each one a match must have (lib/pairscore.js ruledOut).
  const h = p.height || {}, cm = Number(h.cm);
  if (h.rule === 'taller' || h.rule === 'shorter') out.height = { rule: h.rule };
  else if ((h.rule === 'min' || h.rule === 'max') && Number.isInteger(cm) && cm >= HEIGHT_MIN && cm <= HEIGHT_MAX) out.height = { rule: h.rule, cm };
  // Whether star signs matter to them (Jared, 18 Dec 2026): when yes, their sign, from the birthday they gave, shows on
  // their profile. Never scored.
  if (typeof p.stars === 'boolean') out.stars = p.stars;
  // Use photos for my matches (pair release 52): on unless they turn it off; only false is kept.
  if (p.usePhotos === false) out.usePhotos = false;
  let noteProblem = null;
  const notes = [], must = [];
  // Each line Must-have or Prefer (pair release 42, 19 Dec 2026, Jared: "can we allow user to mark it as Must-have or
  // Want / Prefer?"): noteMust holds the numbers (from 0) of the lines that are must-haves, as the note's lines are kept.
  const wasMust = new Set((Array.isArray(p.noteMust) ? p.noteMust : []).map(Number));
  (Array.isArray(p.note) ? p.note : p.note ? [p.note] : []).forEach((x, i) => {
    const n = clean(x).slice(0, NOTE_MAX);
    if (!n || notes.includes(n)) return;
    if (IDENT.test(n)) { noteProblem = 'Leave out handles, web addresses and calls to action.'; return; }
    if (notes.length < NOTES_MAX) { if (wasMust.has(i)) must.push(notes.length); notes.push(n); }
  });
  if (notes.length) out.note = notes;
  if (must.length) out.noteMust = must;
  return { prefs: out, missing: PREFS_REQUIRED.filter(k => out[k] === undefined), noteProblem };
}

/** The pets answer as the stated pets cell scoring uses (lib/pairscore.js ruledOut): "Rather not" never meets "I have one". */
const petsCell = pets => ({ have: pets === 'have' ? 'other' : 'none', ok: pets === 'no' ? 'no' : 'yes' });

/**
 * Pets, work or qualification as a scored cell, from the one place each is kept (16 Dec 2026, review item 5): their own
 * answers (about.does, about.qualification, prefs.pets) on a profile shared from the website, and only while it isn't Don't
 * use; profile.stated only on a profile built without them (the step 1 tests).
 */
function statedOf(p, k) {
  if (!p || !p.about) return (p && p.stated && p.stated[k]) || null;
  if (!p.share || !p.share[k]) return null;
  const a = p.about;
  const v = k === 'pets' ? (p.prefs && p.prefs.pets ? petsCell(p.prefs.pets) : null)
    : k === 'work' ? (a.does ? (a.does === 'student' ? { status: 'studying', kind: null } : { status: 'working', kind: WORK_KINDS.includes(a.does) ? a.does : null }) : null)
      : k === 'qualification' ? a.qualification || null : null;
  return v ? { value: v, confidence: 1, source: 'stated' } : null;
}

/** Their marriage and kids answers against another's: yes never meets no; "don't want kids" never meets someone who has them. */
/** A stored profile's answers about them, with a combined `family` answer from before 19 Dec 2026 read as its two parts. */
function aboutOf(prof) {
  const a = { ...((prof && prof.about) || {}) }, as = { ...((prof && prof.aboutShare) || {}) };
  if (a.family !== undefined) {
    const was = FAMILY[a.family] || {};
    for (const k of ['marriage', 'kids']) { if (a[k] === undefined && was[k]) a[k] = was[k]; if (as[k] === undefined && as.family) as[k] = as.family; }
    delete a.family; delete as.family;
  }
  return { about: a, aboutShare: as };
}
const plansOf = x => ({ marriage: x.marriage || (FAMILY[x.family] || {}).marriage, kids: x.kids || (FAMILY[x.family] || {}).kids });
function familyClash(x, y) {
  const fx = plansOf(x), fy = plansOf(y);
  const opp = (a, b) => (a === 'yes' && b === 'no') || (a === 'no' && b === 'yes');
  return opp(fx.marriage, fy.marriage) || opp(fx.kids, fy.kids) || (fx.kids === 'no' && y.hasKids === true);
}
// A Must rules out a clash with their own answer: kids and marriage as above; religion a different one (unless they'd
// rather not say); drinking two steps apart; a non-smoker against any smoking.
const DEALBREAK = {
  family: familyClash,
  religion: (x, y) => x.religion !== 'prefer_not_to_say' && x.religion !== y.religion,
  drinking: (x, y) => Math.abs(DRINKING.indexOf(x.drinking) - DRINKING.indexOf(y.drinking)) >= 2,
  smoking: (x, y) => (x.smoking === 'no' && y.smoking !== 'no') || Math.abs(SMOKING.indexOf(x.smoking) - SMOKING.indexOf(y.smoking)) >= 2,
};

// ---------- what free words may never carry (interests and the lines about them) ----------

// Names, handles, addresses, numbers and other people's calls to action never leave Muse; the server checks again.
const IDENT = /@[a-z0-9_.]{2,}|https?:\/\/|www\.|\.(com|io|net|org|sg)\b|\b\d{6,}\b|\b(dm|follow|subscribe|link in bio|use code|click|swipe up)\b/i;
// Never in a line about them: people in their life, family events and relationships, health, looks, weight or diet. Their own
// work may be described, never named, and a place only by area (16 Dec 2026, Jared): READ.md says so; names and addresses
// are caught by IDENT. Friends in general may be named as friends ("hosts dinners for friends"), never who.
const POLITICS = /\b(politic\w*|election\w*|vot\w*|protest\w*|impeach\w*|democra\w*|parliament\w*|party member)\b/i;
const FACT_NEVER = [
  /\b(wife|husband|boyfriend|girlfriend|partner|fianc[eé]e?|ex|son|daughter|baby|babies|kids?|children|mum|mom|dad|father|mother|brother|sister|cousin|grand\w*|boss|wedding|engage\w*|divorc\w*|pregnan\w*|funeral|passed away)\b/i,
  /\b(hospital|surgery|cancer|diagnos\w*|therap\w*|depress\w*|anxiety|illness|disab\w*|rehab|medic\w*)\b/i,
  /\b(weight|kg|kilos?|pounds|lbs|diet\w*|fasting|calories|body|abs|looks?(?!\s+(?:after|out|for|forward|into|up|back|like|at))|pretty|handsome|beautiful)\b/i,
];
// Third person (17 Dec 2026): never "I", "my", "he" or "she", and never a quote. An MBTI reading may name the letter I.
const NOT_THIRD = /["\u201c\u201d]|\b(my|me|mine|myself|i'm|i've|i'd|we|our|he|she|his|her|hers|him|himself|herself)\b/i;
const NOT_THIRD_I = /\bI\b/;
/** One line about them, checked: the cleaned line, or null with why in problems. */
function lineOk(text, max, problems, at, { letterI = false } = {}) {
  const t = clean(text);
  if (!t) return null;
  if (t.length > max) { problems.push(at + ' is over ' + max + ' characters'); return null; }
  if (IDENT.test(t) || FACT_NEVER.some(rx => rx.test(t))) { problems.push(at + ' was left out: "' + t + '"'); return null; }
  if (NOT_THIRD.test(t) || (!letterI && NOT_THIRD_I.test(t))) { problems.push(at + ' is about them, without "I", "he" or "she", and with no quote'); return null; }
  return t;
}

const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// ---------- checking a shared profile ----------

const num = (x, lo, hi) => (Number.isFinite(x) && x >= lo && x <= hi ? x : null);
const SHOW_MIN = 0.7;
const confOf = (c, source) => (source === 'stated' ? 1 : num(Number(c), 0.3, 1) || SHOW_MIN);
const cell = (value, c, source) => ({ value, confidence: confOf(c, source), source });

// How strong an interest is (16 Dec 2026, asked by Jared: "highlight or accent the strong interest vs. the normal
// interest… more nuance in the matching algo"), counted by code with fixed cut-offs, never judged by the model, as activity
// and travel are. The read gives each interest `posts` (how many of their own posts, stories and highlight items show it)
// and `years` (in how many of the last 3 years it shows). Strong: STRONG.posts or more over STRONG.years years or more, or
// STRONG.many posts. 17 Dec 2026 (asked by Jared: "just strong interests and general interests; 2 types. If the saves /
// likes / follows are a lot, it can be classified as a strong interest too"): `others` (how many of what they save, like
// and the pages they follow are about it) of STRONG.others or more is strong too; every other interest is general (no
// mark). An interest without counts (an older read) has no mark. Only the mark is kept, never the counts.
const STRENGTHS_INTEREST = ['strong'];
const STRONG = { posts: 6, years: 2, many: 10, others: 12 };
function strengthOf(x) {
  const n = Number.isInteger(x.posts) && x.posts >= 0 ? x.posts : null, y = Number.isInteger(x.years) && x.years >= 0 ? Math.min(x.years, 3) : 0;
  const o = Number.isInteger(x.others) && x.others >= 0 ? x.others : 0;
  if (n === null) return null;      // a mark is only ever worked out here, from counts
  return n >= STRONG.many || (n >= STRONG.posts && y >= STRONG.years) || o >= STRONG.others ? 'strong' : null;
}

function checkWords(list, problems, at, kept = false) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    const word = clean(x && x.word).slice(0, WORD_MAX);
    if (!word) continue;
    if (IDENT.test(word)) { problems.push(at + ': "' + word + '" looks like a handle, address or call to action'); continue; }
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const item = ITEM_KEY[clean(x.item).toLowerCase()] || ITEM_KEY[key] || null;
    // A profile already shared keeps the mark it was given (the counts were never kept).
    const strength = at === 'interests' ? strengthOf(x) || (kept && x.strength === 'strong' ? 'strong' : null) : null;
    const t = { word, item };
    if (strength) t.strength = strength;
    // Top interests (17 Dec 2026): a line on how it shows up for them, on up to INTEREST_DETAILS.
    if (at === 'interests' && x.detail && out.filter(y => y.detail).length < INTEREST_DETAILS) {
      const d = lineOk(x.detail, DETAIL_MAX, problems, 'the line on ' + word);
      if (d) t.detail = d;
      // Its heading: the theme, broader than the word, as the report names an interest (19 Dec 2026, Jared: "Ramen would be
      // too specific a top interest"). An older read has none; the page falls back to the word.
      const h = d && x.heading && lineOk(x.heading, HEADING_MAX, problems, 'the heading on ' + word);
      if (h && !out.some(y => y.heading && y.heading.toLowerCase() === h.toLowerCase())) t.heading = h.charAt(0).toUpperCase() + h.slice(1);
    }
    out.push(t);
  }
  return out;
}

/**
 * A shared profile in, the stored profile and what was dropped out. Unknown keys are dropped, Off fields never
 * arrive, counted scales are worked out here, and free words and the lines about them are checked again.
 */
function validatePairProfile(input, { kept = false } = {}) {
  const problems = [];
  const read = { ...((input && input.read) || {}) }, stated = (input && input.stated) || {}, share = (input && input.share) || {};
  const p = { read: {}, stated: {}, share: {} };
  const srcOf = c => (c && c.source === 'stated' ? 'stated' : 'read');
  // Too little behind it (pair release 55): pair.py counts each field's evidence in Muse and sends only those at SHOW_MIN or
  // more; one under it, from an older read, is dropped here too, so it is neither shown nor matched on.
  for (const k of Object.keys(read)) if (read[k] && srcOf(read[k]) === 'read' && read[k].confidence != null && !(Number(read[k].confidence) >= SHOW_MIN)) delete read[k];

  if (read.motivations) {
    const v = Array.isArray(read.motivations.value) ? read.motivations.value.map(clean) : [];
    if (v.length === MOTIVATIONS.length && new Set(v).size === v.length && v.every(m => MOTIVATIONS.includes(m))) {
      p.read.motivations = cell(v, read.motivations.confidence, srcOf(read.motivations));
      // A line each on the top 3 and the lowest, from their posts (17 Dec 2026); only for those four.
      const ls = read.motivations.lines && typeof read.motivations.lines === 'object' ? read.motivations.lines : {}, lines = {};
      for (const m of [...v.slice(0, PUBLIC_MOTIVATIONS), v[v.length - 1]]) {
        const t = ls[m] && lineOk(ls[m], MOTIVATION_LINE_MAX, problems, 'the line on ' + m);
        if (t) lines[m] = t;
      }
      if (Object.keys(lines).length) p.read.motivations.lines = lines;
    } else problems.push('motivations: all ten, each once, in order');
  }
  if (read.mbti) {
    const v = {}, given = read.mbti.value || {};
    for (const [k, letters] of Object.entries(MBTI_PAIRS)) {
      const g = given[k];
      if (g && letters.includes(g.letter) && STRENGTHS.includes(g.strength)) {
        v[k] = { letter: g.letter, strength: g.strength };
        // Why, in a sentence or two (17 Dec 2026: the report's way); the ledger behind it never leaves Muse.
        const t = g.reading && lineOk(g.reading, READING_MAX, problems, 'the reading on ' + g.letter, { letterI: true });
        if (t) v[k].reading = t;
      }
    }
    if (Object.keys(v).length === 4) p.read.mbti = cell(v, read.mbti.confidence, srcOf(read.mbti));
    else problems.push('mbti: each of the four letters with its strength');
  }
  if (read.interests) {
    // Strong ones first, each group in the read's own order.
    const rank = t => (t.strength === 'strong' ? 0 : 1);
    const v = checkWords(read.interests.value, problems, 'interests', kept).slice(0, INTERESTS_MAX).map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
    if (v.length >= INTERESTS_MIN) p.read.interests = cell(v, read.interests.confidence, srcOf(read.interests));
  }
  if (read.care) {
    // Love languages (17 Dec 2026): giving and receiving, primary first, each { language, line }. value is how they show
    // care, as before, so matching reads it the same way; an older read gives only value.
    const side = (list, at) => {
      const out = [];
      for (const x of Array.isArray(list) ? list : []) {
        const language = typeof x === 'string' ? x : x && x.language;
        if (!CARE.includes(language) || out.some(y => y.language === language) || out.length >= CARE_MAX) continue;
        const line = x && x.line ? lineOk(x.line, LINE_MAX, problems, 'the line on ' + at + ' ' + language) : null;
        out.push(line ? { language, line } : { language });
      }
      return out;
    };
    // Since 19 Dec 2026 (Jared: "keep it simple. just show two top love languages, and explain how the user shows care
    // through it (remove the feels cared for through)") only giving is kept; a receiving sent is dropped.
    const giving = side(read.care.giving || read.care.value, 'giving');
    if (giving.length) {
      p.read.care = cell(giving.map(x => x.language), read.care.confidence, srcOf(read.care));
      if (giving.some(x => x.line)) p.read.care.giving = giving;
    }
  }
  if (read.traits) {
    const v = traitWords(read.traits.value).filter(t => TRAITS.includes(t)).slice(0, TRAITS_MAX);
    if (v.length) p.read.traits = cell(v, read.traits.confidence, srcOf(read.traits));
  }

  if (stated.pets && PETS.includes(stated.pets.have) && ['yes', 'no'].includes(stated.pets.ok)) p.stated.pets = cell({ have: stated.pets.have, ok: stated.pets.ok }, 1, 'stated');
  if (stated.work && WORK_STATUS.includes(stated.work.status)) {
    p.stated.work = cell({ status: stated.work.status, kind: WORK_KINDS.includes(stated.work.kind) ? stated.work.kind : null }, 1, 'stated');
  }
  if (QUALIFICATIONS.includes(stated.qualification)) p.stated.qualification = cell(stated.qualification, 1, 'stated');

  // Their character (17 Dec 2026, as Psyche Party gives one): 2 or 3 closest, closest first, each with one line why. The
  // one shown is the first open to the gender they state (characterFor); nothing about them is guessed.
  const chars = [];
  for (const x of Array.isArray(input && input.character) ? input.character : []) {
    const name = x && characters.NAMES.includes(x.name) ? x.name : null;
    if (!name) { if (x && x.name) problems.push('the character "' + clean(x.name) + '" is not one of the 28'); continue; }
    if (chars.some(y => y.name === name) || chars.length >= CHARACTER_PICKS[1]) continue;
    const why = lineOk(x.why, CHAR_WHY_MAX, problems, 'why ' + name);
    // Whether they changed it themselves (pair release 55), so edit mode can mark it as theirs. A flag, never text.
    if (why) chars.push(x.mine === true ? { name, why, mine: true } : { name, why });
  }
  if (chars.length) p.character = chars;
  // Signature patterns: "The" and a noun, as the report names one, and one line on how it shows up day to day.
  const pats = [];
  for (const x of Array.isArray(input && input.patterns) ? input.patterns : []) {
    if (pats.length >= PATTERNS_MAX) break;
    const name = x && typeof x.name === 'string' ? clean(x.name) : '';
    if (!/^The \S/.test(name) || name.length > PATTERN_NAME_MAX || IDENT.test(name) || FACT_NEVER.some(rx => rx.test(name))) { if (name) problems.push('the pattern "' + name + '" must be "The" and a noun, ' + PATTERN_NAME_MAX + ' characters at most'); continue; }
    if (pats.some(y => y.name.toLowerCase() === name.toLowerCase())) continue;
    const line = lineOk(x.line, PATTERN_LINE_MAX, problems, 'the line on ' + name);
    if (line) pats.push(x.mine === true ? { name, line, mine: true } : { name, line });
  }
  if (pats.length) p.patterns = pats;

  const present = new Set([...Object.keys(p.read), ...Object.keys(p.stated), ...WRITTEN.filter(k => p[k])]);
  for (const k of SHAREABLE) if (present.has(k)) p.share[k] = SHARE.includes(share[k]) ? share[k] : VISIBILITY[k] || 'match';
  for (const k of HIDDEN) if (p.share[k] === 'show') p.share[k] = 'match';
  return { profile: p, problems };
}

// ---------- what another person may see ----------

/** The character shown: the first of Muse's picks open to the gender they state (lib/characters.js OPEN_TO); with any
 * other answer, the closest of all, as Psyche Party does. Never guessed. */
function characterFor(list, gender) {
  const open = gender === 'woman' || gender === 'man' ? characters.allowedFor(gender) : characters.NAMES;
  return (Array.isArray(list) ? list : []).find(x => open.includes(x.name)) || null;
}

/** A motivation's line: Muse's, or the plain one for where it sits. */
const motivationLine = (cell, m, high) => (cell.lines && cell.lines[m]) || (MOTIVATION_LINES[m] || {})[high ? 'high' : 'low'] || '';

/**
 * What one person's profile shows another: their character, the fields set to Show and their lines (top 3 motivations,
 * and the two lowest by name), and their values and beliefs if shown. Match only and private values never appear; the explainer sees
 * only this. Since 17 Dec 2026 nothing waits for a pick: stage is kept for callers.
 */
function visible(profile, stage = 'drop') {
  const out = {};
  const shown = k => !HIDDEN.includes(k) && profile.share && profile.share[k] === 'show';
  for (const k of READ_FIELDS) {
    const c = profile.read[k];
    if (!c || !shown(k)) continue;
    out[k] = k === 'motivations' ? c.value.slice(0, PUBLIC_MOTIVATIONS) : k === 'mbti' ? mbtiShown(c.value) : k === 'traits' ? traitWords(c.value) : c.value;
    if (k === 'motivations') {
      out.motivationLow = c.value[c.value.length - 1];
      // The two that matter least, 9th then 10th, shown side by side without a line (20 Dec 2026, asked by Jared).
      out.motivationsLow = c.value.slice(-2);
      out.motivationLines = Object.fromEntries([...out.motivations.map(m => [m, motivationLine(c, m, true)]), [out.motivationLow, motivationLine(c, out.motivationLow, false)]]);
    }
    if (k === 'mbti') out.mbtiLetters = Object.keys(MBTI_PAIRS).map(x => c.value[x]);
    if (k === 'care' && c.giving) out.loveLanguages = { giving: c.giving };
  }
  for (const k of STATED_FIELDS) { const c = statedOf(profile, k); if (c && shown(k)) out[k] = k === 'pets' ? c.value.have : c.value; }
  const ch = shown('character') && characterFor(profile.character, (profile.about || {}).gender);
  if (ch) out.character = ch;
  if (shown('patterns') && Array.isArray(profile.patterns) && profile.patterns.length) out.patterns = profile.patterns.map(x => ({ name: x.name, line: x.line }));
  return out;
}

/** ENTP: every letter as read (16 Dec 2026, asked by Jared: "show the actual letters"). A slight one still never counts in
 * scoring (lib/pairscore.js): it means balanced between the two. */
const mbtiShown = v => Object.keys(MBTI_PAIRS).map(k => v[k].letter).join('');
// The name of each letter, as the Psyche report writes "I · Introversion (moderate)".
const MBTI_NAMES = { E: 'Extraversion', I: 'Introversion', N: 'Intuition', S: 'Sensing', T: 'Thinking', F: 'Feeling', J: 'Judging', P: 'Perceiving' };

module.exports = { SHOW_MIN, MOTIVATION_MEANS, PATTERNS_MAX, PATTERN_NAME_MAX, PATTERN_LINE_MAX, starSign,
  TRAITS, TRAITS_READ, TRAITS_MAX, INTEREST_WORDS, TRAIT_EVIDENCE, TRAIT_WAS, traitWords, HIDDEN, REMOVE_ONLY, MOTIVATION_WORDS, MOTIVATION_LINES, MARITAL, DOES_OTHER_MAX, MOTIVATIONS, PUBLIC_MOTIVATIONS, INTEREST_GROUPS, INTEREST_ITEMS, CARE, CARE_MAX, MBTI_PAIRS, MBTI_NAMES, STRENGTHS,
  PETS, WORK_STATUS, WORK_KINDS, QUALIFICATIONS, READ_FIELDS, STATED_FIELDS, WRITTEN, SHAREABLE, CHARACTER_PICKS, CHAR_WHY_MAX, DETAIL_MAX, INTEREST_DETAILS, HEADING_MAX, LINE_MAX, MOTIVATION_LINE_MAX, MOTIVATION_LABELS, READING_MAX,
  characterFor, motivationLine, lineOk, sentences,
  validatePairProfile, topLanguages, LANGUAGES_TOP, strengthOf, STRONG, STRENGTHS_INTEREST, agesDefault, AGE_TOP, validateBasics, validatePrefs, ageOf, aboutOf, DEALBREAK, familyClash, FAMILY, PLANS, DRINKING, SMOKING, DOES, INTENTS_PAIR, DISTANCES, POLITICS_ANSWERS, POLITICS_SUGGEST, MUSTS, VISIBILITY, ABOUT_KEYS, HEIGHT_RULES, HEIGHT_MIN, HEIGHT_MAX, ABOUT_REQUIRED, ABOUT_OPTIONAL, PREFS_REQUIRED, PET_ANSWERS, petsCell, ABOUT_SHARE, ITEM_KEY, LANGUAGES, LANGUAGES_MAX, PARTNER_VALUES, PARTNER_VALUES_MAX, NOTE_MAX, NOTES_MAX, MUST_INTO_MAX, INTERESTS_MAX, SUGGESTIBLE, visible, statedOf, mbtiShown, IDENT, FACT_NEVER, POLITICS, MOTIVATORS,
};
