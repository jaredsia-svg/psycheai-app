'use strict';
// Psyche Party's wild cards (README "Psyche Party"): dealt between questions on the party page. {who} is a player the
// server picks at random. The everyday deck is fun with nothing sexual, dangerous, or about anyone's health, religion,
// body or looks; the spicy deck (the host's opt-in) is flirtier and more daring, still never explicit or unsafe.
// Points, not drinks (release 293, asked by Jared): a truth or dare done is +1, skipped is −1; a rule card scores nothing.

// Every list is in order, best first (asked by Jared: "only the best, most engaging ones sequenced first"). A party
// deals from the top, shuffled within each five (lib/party.js order): the strongest come early, a second party with the
// same friends opens differently, and nothing repeats. Release 293 (asked by Jared: "cut anything that is lame"): no
// drinking mechanics (waterfall, drinking buddy, question master), no never have I ever, no "everyone who has…" rules.
const NORMAL = [
  ['truth', '{who}: what is something you have never told anyone in this room, but would tonight?'],
  ['dare', '{who}: show the group the third photo in your camera roll.'],
  ['truth', '{who}: what was your first impression of the person on your right? Be honest.'],
  ['dare', '{who}: send a voice note to the third person in your chats saying "I was just thinking about you".'],
  ['truth', '{who}: what is the biggest lie you have ever got away with?'],
  ['dare', '{who}: call someone not in the room, on speaker, and tell them one thing you love about them.'],
  ['truth', '{who}: whose opinion in this room do you secretly care about most?'],
  ['dare', '{who}: the person on your left asks you anything. Answer honestly.'],
  ['truth', '{who}: what is the pettiest reason you have ever ended a friendship?'],
  ['dare', '{who}: read out the last thing you searched on your phone.'],
  ['truth', '{who}: who in this room would you swap lives with for a week, and why?'],
  ['dare', '{who}: show the last photo you have with someone in this room, and tell the story behind it.'],
  ['rule', 'Phones face up on the table. The next one to light up: its owner reads the message out loud, or loses a point.'],
  ['dare', '{who}: describe everyone here in three words each. No skipping anyone.'],
  ['truth', '{who}: what is something you pretend to like for someone else?'],
  ['dare', '{who}: do your best impression of the person on your left. The room votes thumbs up or down.'],
  ['truth', '{who}: what is the most money you have ever wasted on one thing?'],
  ['truth', '{who}: what is a hill you would die on that nobody here agrees with?'],
];

const SPICY = [
  ['truth', '{who}: have you ever had a crush on someone in this room? Yes or no.'],
  ['dare', '{who}: read out the last message you sent to your crush.'],
  ['truth', '{who}: what is a secret you have kept from someone in this room?'],
  ['truth', '{who}: who was the last person you looked up online, and how far back did you scroll?'],
  ['truth', '{who}: what is the worst date you have ever been on?'],
  ['dare', '{who}: give your best pickup line to the person on your left. They rate it out of 10.'],
  ['truth', '{who}: what is the boldest thing you have ever done to get someone\'s attention?'],
  ['dare', '{who}: let the group pick someone in your chats, and send them a compliment they will never expect.'],
  ['truth', '{who}: rate your own flirting from 1 to 10. The group decides if you are lying.'],
  ['truth', '{who}: who was your most embarrassing crush?'],
  ['truth', '{who}: what is the most out-of-character thing you have done on a night out?'],
];

// Group rounds (asked by Jared): after every two quiz questions, one question to the whole room, no hot seat. Kinds,
// taken in turn (README "Psyche Party": "Group rounds"):
//   who    "Who here…": everyone taps the friend who fits; the most votes scores a point.
//   rather "Would you rather": two choices; which side scores is drawn once the votes are in.
//   crowd  "Think like the room": six choices; picking the most popular scores (release 293).
//   guess  "Closest guess": a number of your own, then the room's average; the closest guess scores (release 293).
// Hot takes were cut (release 293, asked by Jared: "a bit lame").
// Scenarios and real dilemmas, fun and a bit revealing, never about anyone's health, religion, body or looks, and
// nothing sexual or dangerous. Each stands on its own (rounds of a kind are several rounds apart). Best first.
const WHO = [
  'Zombie outbreak, tonight. You can take one person from this room. Who?',
  'You\'ve been arrested and get one phone call. Who here are you calling?',
  'You\'re planning a heist. Who\'s the mastermind?',
  'Who here would accidentally start a cult?',
  'Who would you trust to pick your next partner for you?',
  'In a heist, who here gets everyone caught?',
  'Who here has an opinion they\'ve never told the group?',
  'Who would win a reality show?',
  'Who here talks to strangers the whole way through a long flight?',
  'Who is the glue that holds this group together?',
  'Same reality show. Who\'s voted out first?',
  'Who here would you call at 3am if something went wrong?',
  'Stranded on an island for a year: who keeps everyone sane?',
  'A stranger hands someone here $10,000 to spend in 24 hours. Who comes back with the best story?',
  'Who here is the main character?',
  'If this group were a startup, who\'s the CEO?',
  'Who\'s secretly the most competitive person here?',
  'If this group were a startup, who blows the whole budget on the launch party?',
  'Lost in a foreign city with no phone and no money. Who do you want next to you?',
  'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?',
  'The power goes out for a week. Who becomes the leader?',
  'Who here would move abroad on a whim and never come back?',
  'Ten years from now, who here is the most famous?',
];

const WHO_SPICY = [
  'Who would text their ex at 2am?',
  'Who\'s most likely to fall for their best friend?',
  'Who here has the most secrets on their phone?',
  'Who has the most chaotic dating history?',
  'Who would keep a secret relationship going for months?',
  'Who here is the biggest flirt?',
  'You\'re setting someone here up on a blind date. Who\'s the hardest to match?',
  'Who would win a dating show?',
];

const RATHER = [
  ['Read minds, but never switch it off', 'Never know what anyone really thinks of you'],
  ['Restart life at 10, knowing everything you know now', 'Get $10 million today'],
  ['Everyone sees your search history', 'Everyone sees your camera roll'],
  ['Know when you\'ll die', 'Know how you\'ll die'],
  ['Have one true friend for life', 'A hundred good friends who drift'],
  ['A job you love that pays little', 'A job you hate that makes you rich'],
  ['Everyone forgets you exist tomorrow', 'Everyone remembers every embarrassing thing you\'ve done'],
  ['Know the truth about everything', 'Be happy not knowing'],
  ['Say every thought out loud for a day', 'Not speak at all for a week'],
  ['Lose every photo you\'ve ever taken', 'Lose every message you\'ve ever sent'],
  ['See 10 minutes into the future', 'See 10 years into the future, once'],
  ['Travel the world alone', 'Never leave your country, but with your best friends'],
  ['Be the funniest person in every room', 'Be the smartest person in every room'],
  ['Relive one day on repeat forever', 'Never be able to repeat any day'],
];

const RATHER_SPICY = [
  ['Know who has a crush on you', 'Know who talks about you behind your back'],
  ['Your ex reads your diary', 'Your parents read your DMs'],
  ['Your crush sees your camera roll', 'Your crush sees your screen time'],
  ['Fall in love fast and lose it', 'Never fall that hard at all'],
  ['A blind date your friends pick', 'A blind date your mum picks'],
  ['Stuck in a lift with your ex', 'Stuck in a lift with your boss'],
];

// Think like the room (release 293, asked by Jared): six choices, and you score by picking what most of the room picks.
// Tap only (typed answers can't be matched for certain). Written fresh. Best first.
const CROWD = [
  ['The best superpower', ['Reading minds', 'Teleportation', 'Unlimited strength', 'Flying', 'Pausing time', 'Being invisible']],
  ['The worst thing to find in your new flat', ['A cockroach', 'A lizard', 'A ghost', 'A neighbour\'s drum kit', 'No signal', 'Carpet in the bathroom']],
  ['The worst thing to hear from your pilot', ['"Oops"', '"Hold my coffee"', '"Has anyone flown before?"', '"Fun fact…"', '"Brace yourselves"', 'Total silence']],
  ['The one thing you\'d grab in a fire (everyone else is safe)', ['Phone', 'Photos', 'Laptop', 'Passport', 'Wallet', 'A childhood toy']],
  ['The city you\'d move to tomorrow', ['Tokyo', 'New York', 'London', 'Paris', 'Sydney', 'Seoul']],
  ['The best decade to be 21 in', ['The 60s', 'The 70s', 'The 80s', 'The 90s', 'The 2000s', 'Right now']],
  ['The worst person to be stuck in a lift with', ['Your boss', 'Your ex', 'A close talker', 'A loud eater', 'Someone who sings', 'Your dentist']],
  ['The app you\'d delete last', ['WhatsApp', 'Instagram', 'Maps', 'Spotify', 'TikTok', 'Banking']],
  ['The era you\'d visit for one day', ['Ancient Egypt', 'The Roman Empire', 'The Renaissance', 'The Wild West', 'The 1920s', 'The year 3000']],
  ['The most overrated food', ['Avocado toast', 'Sushi', 'Truffle anything', 'Kale', 'Oysters', 'Caviar']],
  ['The job you\'d take for one year, whatever the pay', ['Astronaut', 'Chef', 'Pilot', 'Game tester', 'Zookeeper', 'Rock star']],
  ['The worst habit in a housemate', ['Dirty dishes', 'Loud calls', 'Eating your food', 'Never paying you back', 'Guests every night', 'Hour-long showers']],
  ['The best place to live if money didn\'t matter', ['A beach house', 'A city penthouse', 'A mountain cabin', 'A castle', 'A houseboat', 'A treehouse']],
  ['The superpower that would be most annoying in a friend', ['Reading minds', 'Invisibility', 'Super hearing', 'Teleporting in unannounced', 'Shapeshifting', 'Never forgetting']],
  ['The best way to spend a free Saturday', ['Sleeping in', 'A long brunch', 'Outdoors', 'Gaming', 'Shopping', 'Out with friends']],
  ['The animal you\'d be for a day', ['An eagle', 'A dolphin', 'A cat', 'A lion', 'A sloth', 'An octopus']],
  ['The thing you\'d ban forever', ['Traffic jams', 'Mondays', 'Spam calls', 'Small talk', 'Queues', 'Ads']],
  ['The worst gift on a first date', ['Socks', 'A self-help book', 'A cactus', 'A framed photo of yourself', 'Your mum\'s cookbook', 'A timeshare brochure']],
  ['The worst holiday', ['Camping in the rain', 'A cruise with no wifi', 'A theme park in summer', 'A long car trip with family', 'A ski trip with no lessons', 'A silent retreat']],
  ['The most annoying sound', ['Chewing', 'A dripping tap', 'Nails on a board', 'A phone on loud', 'Snoring', 'A car alarm']],
  ['The best quick way to get rich', ['The lottery', 'Crypto', 'A viral video', 'Inventing an app', 'Finding treasure', 'A rich long-lost aunt']],
  ['The best movie for a first date', ['A comedy', 'A horror', 'A romance', 'An action film', 'An animated film', 'A documentary']],
  ['The skill you\'d learn in a week, if you could', ['Cooking', 'A new language', 'Coding', 'Public speaking', 'Investing', 'Drawing']],
  ['The dessert you\'d keep if all the others vanished', ['Ice cream', 'Cheesecake', 'Tiramisu', 'Brownies', 'Mochi', 'Crème brûlée']],
  ['The worst way to be woken up', ['An alarm', 'A phone call', 'A dog licking your face', 'Building work', 'Someone singing', 'Cold water']],
  ['The best way to travel', ['Train', 'Car', 'Cruise', 'Backpacking', 'Private jet', 'Hot-air balloon']],
  ['The cinema snack', ['Popcorn', 'Nachos', 'Chocolate', 'Gummies', 'A hot dog', 'Nothing']],
  ['The most useless school subject', ['Algebra', 'History', 'Geography', 'Chemistry', 'Art', 'Latin']],
  ['The breakfast you\'d eat forever', ['Pancakes', 'Eggs on toast', 'Cereal', 'Dim sum', 'Croissants', 'Nasi lemak']],
  ['The pet you\'d actually want', ['A dog', 'A cat', 'A fish', 'A parrot', 'A tortoise', 'A pig']],
];

// Closest guess (release 293, asked by Jared: numbers people know offhand that say something about them): each types
// their own number privately, then guesses the room's average; the closest guess scores, and the reveal names only who
// is highest ({who}, {n}). [question, highest it can be, the reveal's line]. Best first.
const GUESS = [
  ['The age you feel inside', 120, '🧓 {who} feels the oldest inside: {n}'],
  ['How happy you are right now, out of 10', 10, '😄 Happiest right now: {who}, {n} out of 10'],
  ['The age you\'d like to retire', 120, '💼 {who} wants to work the longest: retiring at {n}'],
  ['How many times you\'ve moved home', 99, '📦 {who} has moved the most: {n} times'],
  ['How many people you could call at 3am, no questions asked', 99, '📞 {who} has the most 3am friends: {n}'],
  ['How many hours a week you\'d work if money didn\'t matter', 100, '🛠️ {who} would still work the most: {n} hours a week'],
];

// Every group question in one list, the spicy ones last: ['who', text], ['rather', first, second], ['crowd', text,
// [six choices]] or ['guess', text, highest, reveal line].
const pool = (who, rather, crowd = [], guess = []) => who.map(q => ['who', q]).concat(rather.map(r => ['rather', r[0], r[1]]),
  crowd.map(c => ['crowd', c[0], c[1]]), guess.map(g => ['guess', g[0], g[1], g[2]]));
const ROUNDS = pool(WHO, RATHER, CROWD, GUESS);
const ROUNDS_SPICY = pool(WHO_SPICY, RATHER_SPICY);
const KINDS = ['who', 'crowd', 'rather', 'guess'];

// Questions added by hand (release 293, asked by Jared): a player answers a prompt in a few words (40 characters at
// most) on the party page, and the answer becomes a hot-seat question about them, in one of two shapes: "about you"
// ({name}: their first name), with three wrong options from other players' answers to the same prompt or from the bank,
// or "who among us" ({a}: their answer), with players' names as the options. Written fresh. In this order.
// [key, the prompt, the "about you" question, the "who among us" question, the bank of wrong options]
const PROMPTS = [
  ['gift', 'The worst gift you\'ve ever got', 'What\'s the worst gift {name} has ever got?', 'Who among us got "{a}" as their worst gift ever?',
    ['Socks', 'A scented candle', 'A self-help book', 'A novelty mug', 'A fruitcake', 'A keyring', 'Bath salts', 'A calendar']],
  ['fear', 'Your most irrational fear', 'What\'s {name}\'s most irrational fear?', 'Whose most irrational fear is "{a}"?',
    ['Clowns', 'Pigeons', 'Deep water', 'Balloons popping', 'Moths', 'Escalators', 'Dolls', 'Lifts']],
  ['peeve', 'Your biggest pet peeve', 'What\'s {name}\'s biggest pet peeve?', 'Whose biggest pet peeve is "{a}"?',
    ['Loud chewing', 'Slow walkers', 'People being late', 'A reply of just "k"', 'Bad parking', 'Reply-all emails', 'Wet socks', 'Slow wifi']],
  ['song', 'Your guilty-pleasure song', 'What\'s {name}\'s guilty-pleasure song?', 'Whose guilty-pleasure song is "{a}"?',
    ['Barbie Girl', 'Macarena', 'Gangnam Style', 'Mambo No. 5', 'Baby Shark', 'Call Me Maybe', 'Who Let the Dogs Out', 'Never Gonna Give You Up']],
  ['food', 'A food you refuse to eat', 'Which food does {name} refuse to eat?', 'Who refuses to eat "{a}"?',
    ['Olives', 'Coriander', 'Durian', 'Mushrooms', 'Blue cheese', 'Liver', 'Raisins', 'Anchovies']],
  ['karaoke', 'Your go-to karaoke song', 'What\'s {name}\'s go-to karaoke song?', 'Whose go-to karaoke song is "{a}"?',
    ['Bohemian Rhapsody', 'Don\'t Stop Believin\'', 'Dancing Queen', 'Sweet Caroline', 'Wonderwall', 'I Will Survive', 'Livin\' on a Prayer', 'Shallow']],
  ['job', 'A job you\'d try for one week', 'Which job would {name} try for a week?', 'Who would try this job for a week: "{a}"?',
    ['Chef', 'Pilot', 'Zookeeper', 'Tattoo artist', 'Lifeguard', 'News anchor', 'Detective', 'Sommelier']],
  ['money', 'The first thing you\'d buy with a surprise $10,000', 'What would {name} buy first with a surprise $10,000?', 'Who would spend a surprise $10,000 on "{a}" first?',
    ['A holiday', 'A new phone', 'Designer shoes', 'A watch', 'Shares', 'A gaming PC', 'A big dinner for friends', 'A new sofa']],
  ['trouble', 'The most trouble you got into as a kid', 'What\'s the most trouble {name} got into as a kid?', 'Who got into trouble as a kid for "{a}"?',
    ['Skipping school', 'Breaking a window', 'Cutting a sibling\'s hair', 'Drawing on the walls', 'Flooding the bathroom', 'Lying about homework', 'Losing the house keys', 'Eating the whole cake']],
  ['belief', 'The weirdest thing you believed as a child', 'What did {name} believe as a child?', 'Whose childhood belief was "{a}"?',
    ['Seeds grow in your tummy', 'The moon followed the car', 'Cartoons were real', 'Toilets lead to the sea', 'Statues move at night', 'Adults are never scared']],
  ['celeb', 'The celebrity you\'d swap lives with for a day', 'Who would {name} swap lives with for a day?', 'Who would swap lives with "{a}" for a day?',
    ['Taylor Swift', 'Cristiano Ronaldo', 'Beyoncé', 'Zendaya', 'Keanu Reeves', 'Rihanna', 'Lionel Messi', 'Ryan Reynolds']],
  ['habit', 'What friends say is your most annoying habit', 'What would friends say is {name}\'s most annoying habit?', 'Whose friends say their most annoying habit is "{a}"?',
    ['Always late', 'Never replying', 'Talking during films', 'Stealing fries', 'Oversharing', 'Phone at dinner', 'Cancelling plans', 'Humming']],
];
const HAND_MAX = 40;        // characters in an answer
const HAND_AT = 1000;        // hand questions are numbered from here, so Muse questions arriving later never shift them
const HAND_MOST = 24;       // answers a player can add in one party
// Questions about friends (release 294, asked by Jared): the host's Muse writes two about each Instagram handle they
// add, up to eight friends; a player who picks their handle gets them, numbered from here.
const FRIEND_AT = 2000;
const FRIENDS_MOST = 8;
const FRIEND_QS = 2;

/** With the spicy deck on, spicy and everyday by turns, spicy first, then the rest of the longer list. */
function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < b.length) out.push(b[i]);
    if (i < a.length) out.push(a[i]);
  }
  return out;
}

module.exports = { NORMAL, SPICY, ROUNDS, ROUNDS_SPICY, KINDS, PROMPTS, HAND_MAX, HAND_AT, HAND_MOST, FRIEND_AT, FRIENDS_MOST, FRIEND_QS, interleave };
