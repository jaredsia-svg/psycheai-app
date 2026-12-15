'use strict';
// Psyche Party's wild cards (README "Psyche Party"): dealt between questions on the party page. {who} is a player the
// server picks at random. The everyday deck is fun with nothing sexual, dangerous, or about anyone's health, religion,
// body or looks; the spicy deck (the host's opt-in) is flirtier and more daring, still never explicit or unsafe.
// Points, not drinks (release 293, asked by Jared). Truth or dare gave way to tasks on their own Instagram, and those
// to 🔄 Round the room, everyone at once with no points (10 Dec 2026, asked by Jared: "quite cliche and not unique",
// then "since its one person, let's remove it").

// Every list is in order, best first (asked by Jared: "only the best, most engaging ones sequenced first"). A party
// deals from the top, shuffled within each five (lib/party.js order): the strongest come early, a second party with the
// same friends opens differently, and nothing repeats. Release 293 (asked by Jared: "cut anything that is lame"): no
// drinking mechanics (waterfall, drinking buddy, question master), no never have I ever, no "everyone who has…" rules.
const NORMAL = [
  ['room', 'Everyone, {who} first: open one of your story highlights. The room picks one person to tell the story behind theirs.'],
  ['room', 'Everyone, {who} first: show the one post you\'d keep if the rest of your grid vanished.'],
  ['room', 'Everyone, {who} first: show your very first post. The room picks the best story, and they tell it.'],
  ['room', 'Everyone, {who} first: show the last photo you took. The room picks the best story, and they tell it.'],
  ['room', 'Everyone, {who} first: show the last post you saved. The room picks the most surprising, and they explain.'],
  ['room', 'Everyone, {who} first: show the post you\'re secretly proudest of, and say why in one line.'],
  ['room', 'Everyone, {who} first: open your Explore page. The room says what each one thinks you\'re into.'],
  ['room', 'Everyone, {who} first: show your oldest photo with someone in this room. The room picks one to tell.'],
];

const SPICY = [
  ['room', 'Everyone, {who} first: show your last three searches on Instagram. No deleting.'],
  ['room', 'Everyone, {who} first: show the last post you liked. No skipping.'],
  ['room', 'Everyone, {who} first: show the last profile you looked at on Instagram. The room picks one to explain.'],
  ['room', 'Everyone, {who} first: show the oldest post of yours you\'d delete tonight if you could.'],
  ['room', 'Everyone, {who} first: show your Explore page. The room roasts each one.'],
];

// Group rounds (asked by Jared): after every three hot-seat questions (12 Dec 2026; was two), one question to the whole room, no hot seat. Kinds,
// taken in turn (README "Psyche Party": "Group rounds"):
//   who    "Who here…": everyone taps who fits, themselves included; no points (15 Dec 2026).
//   rather "Would you rather": two choices; which side scores is drawn once the votes are in.
//   crowd  "Think like the room": six choices; picking the most popular scores (release 293).
//   guess  "Closest guess": a number of your own, then the room's average; the closest guess scores (release 293).
// Hot takes were cut (release 293, asked by Jared: "a bit lame").
// Scenarios and real dilemmas, fun and a bit revealing, never about anyone's health, religion, body or looks, and
// nothing sexual or dangerous. Each stands on its own (rounds of a kind are several rounds apart). Best first.
const WHO = [
  'You\'ve been arrested and get one phone call. Who here are you calling?',
  'You\'re planning a heist. Who\'s the mastermind?',
  'If you were single, who would you trust to pick your next partner for you?',
  'In a heist, who here gets everyone caught?',
  'Who is the glue that holds this group together?',
  'Who here would you call at 3am if something went wrong?',
  'Stranded on an island for a year: who keeps everyone sane?',
  'If this group were a startup, who\'s the CEO?',
  'Who\'s secretly the most competitive person here?',
  'If this group were a startup, who blows the whole budget on the launch party?',
  'Lost in a foreign city with no phone and no money. Who do you want next to you?',
  'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?',
  'The power goes out for a week. Who becomes the leader?',
  'Who here would move abroad on a whim and never come back?',
  'Ten years from now, who here is the most famous?',
  'Who here would go viral for the wrong reason?',
  'Who here couldn\'t keep a surprise party secret for one day?',
  'Your phone dies on a night out. Whose number do you know by heart?',
  // 10 Dec 2026 (asked by Jared): the familiar ones, kept as backups at the back of the deck.
  'Zombie outbreak, tonight. You can take one person from this room. Who?',
  'Who here would accidentally start a cult?',
  'Who here talks to strangers the whole way through a long flight?',
  'Who here would be first to get scammed online?',
];

// Short titles for the share card's "voted by the room" lines (10 Dec 2026, asked by Jared), everyday rounds only.
const ROLE = {
  'Zombie outbreak, tonight. You can take one person from this room. Who?': '🧟 Zombie-outbreak pick',
  'You\'ve been arrested and get one phone call. Who here are you calling?': '📞 The one phone call',
  'You\'re planning a heist. Who\'s the mastermind?': '🧠 The mastermind',
  'Who here would accidentally start a cult?': '🕯️ Accidental cult leader',
  'If you were single, who would you trust to pick your next partner for you?': '💘 The matchmaker',
  'In a heist, who here gets everyone caught?': '🚨 Gets everyone caught',
  'Who here talks to strangers the whole way through a long flight?': '🗣️ Talks to strangers',
  'Who is the glue that holds this group together?': '🫶 The glue',
  'Who here would you call at 3am if something went wrong?': '🌙 The 3am call',
  'Stranded on an island for a year: who keeps everyone sane?': '🏝️ Keeps everyone sane',
  'If this group were a startup, who\'s the CEO?': '💼 The CEO',
  'Who\'s secretly the most competitive person here?': '🏆 Most competitive',
  'If this group were a startup, who blows the whole budget on the launch party?': '🎉 Blows the budget',
  'Lost in a foreign city with no phone and no money. Who do you want next to you?': '🧭 Best in a crisis',
  'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?': '🚀 The dream chaser',
  'The power goes out for a week. Who becomes the leader?': '🔦 The leader',
  'Who here would move abroad on a whim and never come back?': '✈️ Off abroad on a whim',
  'Ten years from now, who here is the most famous?': '🌟 Future famous',
  'Who here would be first to get scammed online?': '🎣 First to get scammed',
  'Who here would go viral for the wrong reason?': '📱 Viral for the wrong reason',
  'Who here couldn\'t keep a surprise party secret for one day?': '🤐 Can\'t keep a secret',
  'Your phone dies on a night out. Whose number do you know by heart?': '☎️ Number known by heart',
};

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
  ['Restart life at 10, knowing everything you know now', 'Get $10 million today'],
  ['Everyone sees your search history', 'Everyone sees your camera roll'],
  ['A job you love that pays little', 'A job you hate that makes you rich'],
  ['Everyone forgets you exist tomorrow', 'Everyone remembers every embarrassing thing you\'ve done'],
  ['Say every thought out loud for a day', 'Not speak at all for a week'],
  ['Lose every photo you\'ve ever taken', 'Lose every message you\'ve ever sent'],
  ['Travel the world alone', 'Never leave your country, but with your best friends'],
  ['Be famous for something embarrassing', 'Never be known for anything at all'],
  ['A rewind button for your life', 'A pause button for your life'],
  ['Your mum follows your private account', 'Your boss does'],
  // 10 Dec 2026 (asked by Jared): the familiar ones, kept as backups at the back of the deck.
  ['Read minds, but never switch it off', 'Never know what anyone really thinks of you'],
  ['Know when you\'ll die', 'Know how you\'ll die'],
  ['Be the funniest person in every room', 'Be the smartest person in every room'],
  ['Only reply in voice notes', 'Only reply in emojis'],
  ['Relive one day on repeat forever', 'Never be able to repeat any day'],
];

const RATHER_SPICY = [
  ['Know who has a crush on you', 'Know who talks about you behind your back'],
  ['Your ex reads your diary', 'Your parents read your DMs'],
  ['Fall in love fast and lose it', 'Never fall that hard at all'],
  ['A blind date your friends pick', 'A blind date your mum picks'],
  ['Stuck in a lift with your ex', 'Stuck in a lift with your boss'],
];

// Think like the room (release 293, asked by Jared): six choices, and you score by picking what most of the room picks.
// Tap only (typed answers can't be matched for certain). Written fresh. Best first.
const CROWD = [
  ['The city you\'d move to tomorrow', ['Tokyo', 'New York', 'London', 'Paris', 'Sydney', 'Seoul']],
  ['The app you\'d delete last', ['WhatsApp', 'Instagram', 'Maps', 'Spotify', 'TikTok', 'Banking']],
  ['The job you\'d take for one year, whatever the pay', ['Astronaut', 'Chef', 'Pilot', 'Game tester', 'Zookeeper', 'Rock star']],
  ['The worst habit in a housemate', ['Dirty dishes', 'Loud calls', 'Eating your food', 'Never paying you back', 'Guests every night', 'Hour-long showers']],
  ['The best place to live if money didn\'t matter', ['A beach house', 'A city penthouse', 'A mountain cabin', 'A castle', 'A houseboat', 'A treehouse']],
  ['The best way to spend a free Saturday', ['Brunch that lasts till dinner', 'A road trip with no plan', 'A whole series in bed', 'A spa day', 'A hike to a view', 'A house party']],
  ['The worst text to get from your mum', ['"We need to talk"', '"Call me now"', '"Is this your Instagram?"', '"Who is this?"', '"I saw your story"', '"😊"']],
  ['The worst reply to "I love you"', ['"Thanks"', '"Lol"', '"Same"', '"👍"', '"Noted"', '"Who is this?"']],
  ['The worst thing to say in a wedding speech', ['"Third time\'s the charm"', '"I objected, for the record"', '"Anyway, about the ex…"', '"Not who I would\'ve picked"', '"Give it a year"', '"The bar closes soon"']],
  // 10 Dec 2026 (asked by Jared): the familiar ones, kept as backups at the back of the deck.
  ['The best superpower', ['Reading minds', 'Teleportation', 'Unlimited strength', 'Flying', 'Pausing time', 'Being invisible']],
  ['The worst thing to find in your new flat', ['A cockroach', 'A lizard', 'A ghost', 'A neighbour\'s drum kit', 'No signal', 'Carpet in the bathroom']],
  ['The thing you\'d ban forever', ['Traffic jams', 'Mondays', 'Spam calls', 'Small talk', 'Queues', 'Ads']],
  ['The worst holiday', ['Camping in the rain', 'A cruise with no wifi', 'A theme park in summer', 'A long car trip with family', 'A ski trip with no lessons', 'A silent retreat']],
  ['The best quick way to get rich', ['The lottery', 'Crypto', 'A viral video', 'Inventing an app', 'Finding treasure', 'A rich long-lost aunt']],
];

// Closest guess (release 293, asked by Jared: numbers people know offhand that say something about them): each types
// their own number privately, then guesses the room's average; the closest guess scores, and the reveal names only who
// is highest ({who}, {n}). [question, highest it can be, the reveal's line]. Best first.
// 12 Dec 2026 (asked by Jared): how happy you are and the age you'd retire first, in that order (GUESS_FIXED), then
// the age you feel inside.
const GUESS = [
  ['How happy you are right now, out of 10', 10, '😄 Happiest right now: {who}, {n} out of 10'],
  ['The age you\'d like to retire', 120, '💼 {who} wants to work the longest: retiring at {n}'],
  ['The age you feel inside', 120, '🧓 {who} feels the oldest inside: {n}'],
  ['How many hours a day you\'d work if money didn\'t matter', 24, '🛠️ {who} would still work the most: {n} hours a day'],
  ['How many unread emails you have right now', 9999, '📧 {who} has the most unread emails: {n}'],
  ['Your screen time yesterday, in hours', 24, '📱 {who} had the most screen time yesterday: {n} hours'],
];

// Every group question in one list, the spicy ones last: ['who', text], ['rather', first, second], ['crowd', text,
// [six choices]] or ['guess', text, highest, reveal line].
const pool = (who, rather, crowd = [], guess = []) => who.map(q => ['who', q]).concat(rather.map(r => ['rather', r[0], r[1]]),
  crowd.map(c => ['crowd', c[0], c[1]]), guess.map(g => ['guess', g[0], g[1], g[2]]));
const ROUNDS = pool(WHO, RATHER, CROWD, GUESS);
const ROUNDS_SPICY = pool(WHO_SPICY, RATHER_SPICY);
// The kinds a party deals, in turn. 12 Dec 2026 (asked by Jared: think like the room and would you rather are "lame"):
// only who here and closest guess, who here twice as often (with two playing, closest guess alone). The crowd and
// rather lists stay in the deck, unused, so no index moves.
const KINDS = ['who', 'guess', 'who'];
// 12 Dec 2026 (asked by Jared): at most three of each a game; past that, and with two playing once three closest
// guesses are done, would you rather fills in (FALLBACK).
const KIND_CAP = 3, FALLBACK = 'rather';
const GUESS_FIXED = 3;      // the first three closest guesses always come first, in order (12 Dec 2026, asked by Jared: the age you feel inside third)

// Questions added by hand (release 293, asked by Jared): a player answers a prompt in a few words (40 characters at
// most) on the party page, and the answer becomes a hot-seat question about them, in one of two shapes: "about you"
// ({name}: their first name), with three wrong options from other players' answers to the same prompt or from the bank,
// or "who among us" ({a}: their answer), with players' names as the options. Written fresh. In this order. Release 295
// (asked by Jared): the worst gift, the guilty-pleasure song and the annoying habit out; seven more in, the best of the
// ideas in the "In My Opinion" cards he shared, each turned into a question about the player and worded fresh.
// [key, the prompt, the "about you" question, the "who among us" question, the bank of wrong options]
const PROMPTS = [
  ['fear', 'Your most irrational fear', 'What\'s {name}\'s most irrational fear?', 'Whose most irrational fear is "{a}"?',
    ['Clowns', 'Pigeons', 'Deep water', 'Balloons popping', 'Moths', 'Escalators', 'Dolls', 'Lifts']],
  ['peeve', 'Your biggest pet peeve', 'What\'s {name}\'s biggest pet peeve?', 'Whose biggest pet peeve is "{a}"?',
    ['Loud chewing', 'Slow walkers', 'People being late', 'A reply of just "k"', 'Bad parking', 'Reply-all emails', 'Wet socks', 'Slow wifi']],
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
  ['celeb', 'The celebrity you\'d swap lives with for a day', 'Who would {name} swap lives with for a day?', 'Who would swap lives with "{a}" for a day?',
    ['Taylor Swift', 'Cristiano Ronaldo', 'Beyoncé', 'Zendaya', 'Keanu Reeves', 'Rihanna', 'Lionel Messi', 'Ryan Reynolds']],
  ['wish', 'One wish from a genie', 'What would {name} wish for from a genie?', 'Who would wish for "{a}" from a genie?',
    ['Unlimited money', 'More wishes', 'To fly', 'A private island', 'To be famous', 'Free travel forever', 'To speak every language', 'To never need sleep']],
  ['film', 'A movie you could watch on repeat', 'Which movie could {name} watch on repeat?', 'Who could watch "{a}" on repeat?',
    ['Titanic', 'The Lion King', 'Mean Girls', 'Toy Story', 'Harry Potter', 'Shrek', 'The Notebook', 'Avengers: Endgame']],
  ['record', 'A world record you\'d love to hold', 'Which world record would {name} love to hold?', 'Who would love the world record for "{a}"?',
    ['Longest nap', 'Most countries visited', 'Fastest marathon', 'Longest hug', 'Most push-ups in a minute', 'Biggest pizza', 'Longest dance party', 'Most hot dogs eaten']],
  ['skill', 'A skill you\'d love without practising', 'Which skill would {name} love to have without practising?', 'Who would love to master "{a}" without practising?',
    ['Piano', 'Fluent Japanese', 'Surfing', 'Cooking', 'Dancing', 'Coding', 'Singing', 'Drawing']],
  ['collect', 'Something you collect (or used to)', 'What does {name} collect, or used to?', 'Who collects, or used to collect, "{a}"?',
    ['Stamps', 'Coins', 'Sneakers', 'Pokémon cards', 'Fridge magnets', 'Lego', 'Vinyl records', 'Hotel soaps']],
  ['carry', 'Something you never leave home without', 'What does {name} never leave home without?', 'Who never leaves home without "{a}"?',
    ['Lip balm', 'Headphones', 'Sunglasses', 'Hand cream', 'A power bank', 'A water bottle', 'Gum', 'A tote bag']],
  ['retire', 'What you\'ll do when you retire', 'What will {name} do when they retire?', 'Who plans to "{a}" when they retire?',
    ['Travel the world', 'Open a café', 'Golf every day', 'Move to the beach', 'Write a book', 'Grow vegetables', 'Learn to paint', 'Sail around the world']],
  ['emoji', 'Your most-used emoji', 'What\'s {name}\'s most-used emoji?', 'Whose most-used emoji is "{a}"?',
    ['😂', '🥲', '❤️', '🙏', '😭', '👍', '🔥', '✨']],
  ['app', 'The app you spend most time on', 'Which app does {name} spend most time on?', 'Who spends most time on "{a}"?',
    ['Instagram', 'TikTok', 'YouTube', 'WhatsApp', 'Netflix', 'Spotify', 'X', 'Reddit']],
  ['cafe', 'Your go-to order at a café', 'What\'s {name}\'s go-to café order?', 'Whose go-to café order is "{a}"?',
    ['Iced latte', 'Flat white', 'Matcha latte', 'Cappuccino', 'Americano', 'Hot chocolate', 'Chai latte', 'Mocha']],
];
const HAND_MAX = 40;        // characters in an answer
const HAND_AT = 1000;        // hand questions are numbered from here, so Muse questions arriving later never shift them
const HAND_MOST = 24;       // answers a player can add in one party
// Questions about friends (release 294, asked by Jared): the host's Muse writes two about each Instagram handle they
// add, up to eight friends; a player who picks their handle gets them, numbered from here.
const FRIEND_AT = 2000;
const FRIENDS_MOST = 8;
const FRIEND_QS = 6;      // 12 Dec 2026 (asked by Jared): most liked, lately, where or month, caption, highlight, first year (six at most; was four)

// Ideas that are too close to come up twice in one party (release 295, asked by Jared: "if there are any repeated or
// similar concept questions, do not use them within the same game. but you can use them in separate games"): each
// group of texts (a round's question or first choice, or a wild card) shares one idea, across kinds and wild cards;
// once one is dealt, the rest of its group waits for another party. Each party's order is drawn afresh, so which
// one comes up changes from party to party.
const ALIKE = {
  companion: ['Zombie outbreak, tonight. You can take one person from this room. Who?', 'Stranded on an island for a year: who keeps everyone sane?',
              'Lost in a foreign city with no phone and no money. Who do you want next to you?'],
  heist: ['You\'re planning a heist. Who\'s the mastermind?', 'In a heist, who here gets everyone caught?'],
  call: ['You\'ve been arrested and get one phone call. Who here are you calling?', 'Who here would you call at 3am if something went wrong?',
         'Your phone dies on a night out. Whose number do you know by heart?'],
  leader: ['If this group were a startup, who\'s the CEO?', 'The power goes out for a week. Who becomes the leader?',
           'If this group were a startup, who blows the whole budget on the launch party?'],
  leap: ['Who here would quit their job tomorrow to chase a dream, if nobody stopped them?', 'Who here would move abroad on a whim and never come back?',
         'The city you\'d move to tomorrow', 'The best place to live if money didn\'t matter'],
  matchmaker: ['If you were single, who would you trust to pick your next partner for you?', 'You\'re setting someone here up on a blind date. Who\'s the hardest to match?',
               'A blind date your friends pick'],
  romance: ['Who\'s most likely to fall for their best friend?', 'Who would keep a secret relationship going for months?'],
  dating: ['Who has the most chaotic dating history?', 'Who here is the biggest flirt?', 'Who would win a dating show?'],
  minds: ['Read minds, but never switch it off', 'The best superpower', 'Know who has a crush on you'],
  exposed: ['Everyone sees your search history', 'Your ex reads your diary', 'Everyone, {who} first: show your last three searches on Instagram. No deleting.',
            'Say every thought out loud for a day'],
  photos: ['Everyone, {who} first: show your oldest photo with someone in this room. The room picks one to tell.', 'Everyone, {who} first: show the last photo you took. The room picks the best story, and they tell it.',
           'Lose every photo you\'ve ever taken'],
  explore: ['Everyone, {who} first: open your Explore page. The room says what each one thinks you\'re into.', 'Everyone, {who} first: show your Explore page. The room roasts each one.'],
  rich: ['Restart life at 10, knowing everything you know now', 'A job you love that pays little', 'The best quick way to get rich'],
  redo: ['Relive one day on repeat forever', 'A rewind button for your life'],
  forgotten: ['Everyone forgets you exist tomorrow', 'Be famous for something embarrassing', 'Who here would go viral for the wrong reason?'],
  work: ['The age you\'d like to retire', 'How many hours a day you\'d work if money didn\'t matter', 'The job you\'d take for one year, whatever the pay'],
  home: ['The worst thing to find in your new flat', 'The worst habit in a housemate'],
  annoying: ['The thing you\'d ban forever', 'The worst habit in a housemate'],
  trips: ['Travel the world alone', 'The worst holiday', 'The best way to spend a free Saturday'],
  mum: ['The worst text to get from your mum', 'Your mum follows your private account'],
  phonetime: ['Your screen time yesterday, in hours', 'How many unread emails you have right now'],
  ex: ['Stuck in a lift with your ex', 'Who would text their ex at 2am?'],
};
// Who's playing (10 Dec 2026, asked by Jared: "Family, Friends, Colleagues, Couple" under ⚙️ Options). The host picks
// one; the everyday lists above stay the core of every party, MORE adds rounds and wild cards for the picked group, and
// OFF takes out what doesn't suit it (a dating question with your parents, a phone task at work). Spicy is offered only
// with friends and couples. Kind rounds ('*', from Gas: "who gives the best advice?") play in every party, and their
// reveal is warm, never a ranking of who got fewest votes. Appended after the spicy lists, so no index moves.
const MODES = ['friends', 'family', 'work', 'couple'];
const MODE_SPICY = ['friends', 'couple'];
// [question, the short line the group's finale card uses for whoever got the most votes]
const KIND = [
  ['Who here gives the best advice?', 'Best advice'],
  ['Who here always remembers the little things?', 'Remembers the little things'],
  ['Who would you trust with your biggest secret?', 'Trusted with the biggest secret'],
  ['Who here makes a new person feel welcome straight away?', 'Makes everyone welcome'],
  ['Who lights up the room when they walk in?', 'Lights up the room'],
  ['Who here has grown the most since you met them?', 'Grown the most'],
];
const MORE_WHO = {
  family: ['Who here is most like their parents, and won\'t admit it?', 'Who was the cheekiest kid in this family?',
    'Who\'s the family\'s unofficial tech support?', 'Who would host the best family reunion?',
    'Who gets away with the most at family dinners?', 'Who would win a family bake-off?'],
  work: ['Who here would be the best boss?', 'Who replies to messages at midnight?',
    'Who\'s most likely to start their own company?', 'Who would survive the longest with no coffee?',
    'Who here could talk their way out of any meeting?', 'Who would win the office bake-off?'],
  couple: ['Who here plans the best dates?', 'Who here says sorry first?', 'Who here would forget an anniversary?'],
};
const MORE_RATHER = {
  family: [['Plan every family holiday', 'Never get a say in one'], ['Your family reads your group chat', 'Your family sees your screen time']],
  work: [['A four-day week with longer days', 'Five shorter days'], ['The best boss and a dull job', 'A dream job and a terrible boss'],
    ['Every meeting is an email', 'Every email is a meeting']],
  couple: [['Always pick the restaurant', 'Never pick the restaurant'], ['A surprise trip', 'A surprise party'],
    ['Know everything your partner thinks', 'Your partner knows everything you think']],
};
const MORE_CROWD = {
  family: [['The best family tradition', ['Sunday lunch', 'Movie nights', 'A yearly trip', 'Board games', 'Birthday breakfasts', 'The group chat']]],
  work: [['The worst thing in a meeting', ['"Can you hear me?"', '"Let\'s circle back"', 'Cameras on at 8am', 'Running over time', 'Reply-all', 'No agenda']]],
  couple: [['The best first date', ['Dinner', 'A walk and coffee', 'Cooking together', 'A concert', 'Something sporty', 'A museum']]],
};
// 10 Dec 2026 (asked by Jared): quick tasks removed; a party of a kind keeps only its own Show & tell.
const MORE_CARDS = [
  ['family', ['room', 'Everyone, {who} first: show the oldest family photo on your phone or your Instagram. The room picks one to tell.']],
  ['couple', ['room', 'Everyone, {who} first: show your first photo together on Instagram, then recreate one right now.']],
];
// 💬 Real talk (10 Dec 2026, asked by Jared: "deep, thought provoking and not lame", once a game, in the last quarter):
// round the room, the one it names first, with no right answer and no points. Every party, any group.
// 🔄 Round the room cards are for everyone at once, on their own Instagram; no points either.
const TALK = [
  'Round the room, {who} first: what\'s something you\'ve completely changed your mind about in the last few years?',
  'Round the room, {who} first: what\'s a moment that quietly changed the direction of your life?',
  'Round the room, {who} first: what are you proud of that nobody in this room knows about?',
  'Round the room, {who} first: who shaped you the most, and do they know it?',
  'Round the room, {who} first: what\'s a fear that has held you back, and what would you do tomorrow without it?',
  'Round the room, {who} first: if you could relive one year of your life, which one, and why?',
  'Round the room, {who} first: what\'s the hardest thing you\'ve done that turned out to be worth it?',
  'Round the room, {who} first: what do you hope people say about you when you\'re not in the room?',
  'Round the room, {who} first: what\'s a dream you put down, and would you pick it back up?',
  'Round the room, {who} first: what does someone in this room give you that nobody else does?',
];
// 14 Dec 2026 (asked by Jared): each group gets its own Real talk. Friends keep TALK; family gets gratitude, colleagues
// light ones (never the fear or regret cards), and couples the date-night cards below, in three sets that get closer.
for (const t of TALK) MORE_CARDS.push(['friends', ['talk', t]]);
const FAMILY_TALK = [
  'Round the room, {who} first: what did someone in this family teach you that you still use?',
  'Round the room, {who} first: what\'s your favourite memory of all of us together?',
  'Round the room, {who} first: which family tradition would you never give up, and why?',
  'Round the room, {who} first: what\'s something you\'ve never thanked someone here for?',
  'Round the room, {who} first: what do you hope this family still does in twenty years?',
  'Round the room, {who} first: what\'s a story about our family you want the youngest here to know?',
];
const WORK_TALK = [
  'Round the room, {who} first: what\'s the best career advice you\'ve ever been given?',
  'Round the room, {who} first: what\'s a skill you picked up outside work that helps you at work?',
  'Round the room, {who} first: what was your very first job, and what did it teach you?',
  'Round the room, {who} first: what\'s something you\'d love to learn this year?',
  'Round the room, {who} first: who here has helped you most, and how?',
  'Round the room, {who} first: what\'s a small win from this year you\'re proud of?',
];
// Date night (14 Dec 2026, asked by Jared): after the 36 questions that bring people closer (Arthur Aron's study, in
// three sets that get more personal), in our own words. [set, card]; set 4 is the last card of the night.
const COUPLE_TALK = [
  [1, '{who} first, then swap: what would a perfect day look like for you, from morning to night?'],
  [1, '{who} first, then swap: you can have dinner with anyone, from any time. Who, and what do you ask them?'],
  [1, '{who} first, then swap: what are you most grateful for in your life right now?'],
  [1, '{who} first, then swap: if you could wake up tomorrow with one new ability, what would it be?'],
  [2, '{who} first, then swap: what\'s your most treasured memory?'],
  [2, '{who} first, then swap: what\'s something you\'ve dreamed of doing for a long time? Why haven\'t you done it yet?'],
  [2, '{who} first, then swap: what\'s one thing about how you were raised that you\'d do differently?'],
  [2, '{who} first, then swap: what do you value most in someone you\'re close to?'],
  [3, '{who} first, then swap: make three true "we" statements. "We both…"'],
  [3, '{who} first, then swap: what\'s something you\'d regret never having told the other?'],
  [3, '{who} first, then swap: tell the other what you liked about them when you first met, and what you like now.'],
  [3, '{who} first, then swap: share a moment when you felt really close to each other.'],
  [4, '{who} first, then swap: tell each other one thing you love about them that you\'ve never said out loud.'],
];
for (const t of FAMILY_TALK) MORE_CARDS.push(['family', ['talk', t]]);
for (const t of WORK_TALK) MORE_CARDS.push(['work', ['talk', t]]);
for (const [set_, t] of COUPLE_TALK) MORE_CARDS.push(['couple', ['talk', t, set_]]);
// Talk cards for one stage (14 Dec 2026): [set, card, stages], after every other card so no index moves.
const COUPLE_TALK_STAGE = [
  [2, '{who} first, then swap: what\'s one thing you\'d love us to do together in the next year?', ['dating']],
  [3, '{who} first, then swap: when did you first think this could be something real?', ['dating']],
  [2, '{who} first, then swap: what\'s your favourite small habit of ours at home?', ['living']],
  [3, '{who} first, then swap: what makes a place feel like home with me?', ['living']],
  [2, '{who} first, then swap: what are you most looking forward to about being married?', ['engaged']],
  [3, '{who} first, then swap: what\'s a promise you want to make that isn\'t in the vows?', ['engaged']],
  [2, '{who} first, then swap: what\'s a moment from our wedding day you still think about?', ['married']],
  [3, '{who} first, then swap: how have we changed since we got married, and what do you love about it?', ['married']],
];
const ROUNDS_MORE = KIND.map(q => ['*', ['who', q[0], 'kind', q[1]]]);
for (const m of ['family', 'work', 'couple']) {
  for (const q of MORE_WHO[m]) ROUNDS_MORE.push([m, ['who', q]]);
  for (const r of MORE_RATHER[m]) ROUNDS_MORE.push([m, ['rather', r[0], r[1]]]);
  for (const c of MORE_CROWD[m]) ROUNDS_MORE.push([m, ['crowd', c[0], c[1]]]);
}
const OFF = {
  family: ['If you were single, who would you trust to pick your next partner for you?', 'Who here would accidentally start a cult?',
    'The worst reply to "I love you"', 'Everyone sees your search history'],
  work: ['If you were single, who would you trust to pick your next partner for you?', 'You\'ve been arrested and get one phone call. Who here are you calling?',
    'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?', 'Everyone sees your search history',
    'Your mum follows your private account', 'The worst reply to "I love you"', 'The worst text to get from your mum',
    'Everyone, {who} first: show the last post you saved. The room picks the most surprising, and they explain.', 'Everyone, {who} first: open your Explore page. The room says what each one thinks you\'re into.'],
  couple: [],
  friends: [],
};
/** Every group round and wild card, in the order the server indexes them: everyday, spicy, then the ones by group. */
// 10 Dec 2026 (asked by Jared, README "By the numbers"): group rounds answered from the players' own Instagram counts
// and their ten motivations (Schwartz's), which only their phones can read: the page picks the motivation and the answer.
const NUMS = [['nums', 'owl', '🦉 Who\'s the night owl? Who posts the latest at night?'],
  ['nums', 'motHi', 'Based on Schwartz\'s 10 motivations, who\'s most likely to…'],
  ['nums', 'posts', '📸 Who posts the most posts and stories?']];
// 12 Dec 2026 (asked by Jared: "only 1 motivation question, not 2. cos the full chart will be shown in the 1st instance"):
// one motivation round (motLo is gone).
// 10 Dec 2026 (asked by Jared): Globetrotter is out (whoever tags places would win it, not whoever travels most).
// 💞 Us (14 Dec 2026, asked by Jared: a date night): couples only. Both tap who fits, themselves or the other, and
// match to score: in sync is +1 each. The spicy ones play with the spicy deck on. After NUMS, so no index moves.
// 14 Dec 2026 (asked by Jared: "you do not want to ask 'who said I love you first' for a couple that is still dating"):
// a couples party says where they are (STAGES, picked with 💞 Couples, as in Psyche Together); a round or card with a
// third (rounds) or fourth (cards) element plays only at those stages, and none plays until a stage is picked.
const STAGES = [['dating', 'Dating'], ['living', 'Living together'], ['engaged', 'Engaged'], ['married', 'Married']];
const STAGE_IDS = STAGES.map(x => x[0]);
const US = [['us', 'Who said "I love you" first?', ['living', 'engaged', 'married']], ['us', 'Who fell first?'], ['us', 'Who\'s the better cook?'],
  ['us', 'Who apologises first after an argument?'], ['us', 'Who plans the dates?'], ['us', 'Who takes longer to get ready?'],
  ['us', 'Who would survive longer on a desert island?'], ['us', 'Who\'s more likely to cry at a film?'],
  ['us', 'Who steals the blanket?', ['living', 'engaged', 'married']], ['us', 'Who\'s the better driver?'], ['us', 'Who remembers the important dates?'],
  ['us', 'Who\'d be first to say yes to a spontaneous trip?']];
const US_SPICY = [['us', 'Who made the first move?'], ['us', 'Who\'s the better kisser?'], ['us', 'Who flirts more?'],
  ['us', 'Who\'s more jealous?'], ['us', 'Who\'s more romantic?']];
// Us rounds for one stage (14 Dec 2026), after the spicy ones so no index moves.
const US_STAGE = [
  ['us', 'Who texted first?', ['dating']], ['us', 'Who wanted to make it official first?', ['dating']],
  ['us', 'Who checks their phone more on a date?', ['dating']], ['us', 'Who would meet the other\'s family first?', ['dating']],
  ['us', 'Who does more of the chores?', ['living', 'engaged', 'married']], ['us', 'Who leaves the dishes in the sink?', ['living', 'engaged', 'married']],
  ['us', 'Who wins the fight over the TV remote?', ['living', 'engaged', 'married']],
  ['us', 'Who\'s more excited about the wedding planning?', ['engaged']], ['us', 'Who\'s more likely to cry at the wedding?', ['engaged']],
  ['us', 'Who wanted to get engaged first?', ['engaged']],
  ['us', 'Who remembers the anniversary?', ['married']], ['us', 'Who cried more at the wedding?', ['married']],
  ['us', 'Who would renew the vows first?', ['married']]];
// 15 Dec 2026 (asked by Jared, README "Us rounds from Instagram"): who posts whom, from both players' Instagram (hashed
// in their locked boxes); the phones work out the answer, and the host's page says which of these have one (act 'usf').
const US_FACT = [['usf', 'Who has posted the other more on Instagram?', 'more'], ['usf', 'Who posted the other on Instagram first?', 'first']];
const ALL_ROUNDS = ROUNDS.concat(ROUNDS_SPICY, ROUNDS_MORE.map(x => x[1]), NUMS, US, US_SPICY, US_STAGE, US_FACT);
const NUMS_AT = ROUNDS.length + ROUNDS_SPICY.length + ROUNDS_MORE.length;
const US_AT = NUMS_AT + NUMS.length, US_SPICY_AT = US_AT + US.length, US_STAGE_AT = US_SPICY_AT + US_SPICY.length, US_FACT_AT = US_STAGE_AT + US_STAGE.length;
for (const [set_, t, at] of COUPLE_TALK_STAGE) MORE_CARDS.push(['couple', ['talk', t, set_, at]]);
const ALL_CARDS = NORMAL.concat(SPICY, MORE_CARDS.map(x => x[1]));
const modeOf = m => (MODES.includes(m) ? m : 'friends');
/** Whether a round or wild card (by its index in ALL_ROUNDS or ALL_CARDS) plays in a party of this kind. */
function fits(list, i, mode, spicy, stage) {
  const m = modeOf(mode), base = list === 'g' ? ROUNDS.length : NORMAL.length, sp = list === 'g' ? ROUNDS_SPICY.length : SPICY.length;
  const more = list === 'g' ? ROUNDS_MORE : MORE_CARDS, all = list === 'g' ? ALL_ROUNDS : ALL_CARDS;
  if (i < 0 || i >= all.length) return false;
  const tag = list === 'g' ? (all[i][0] === 'us' ? all[i][2] : null) : (all[i][0] === 'talk' ? all[i][3] : null);      // only Us rounds and talk cards carry stages
  if (Array.isArray(tag) && !tag.includes(stage)) return false;      // a stage's own: only once that stage is picked
  if (i >= base && i < base + sp) return !!spicy && MODE_SPICY.includes(m);
  if (list === 'g' && i >= US_STAGE_AT) return m === 'couple';
  if (list === 'g' && i >= US_SPICY_AT) return m === 'couple' && !!spicy;
  if (list === 'g' && i >= US_AT) return m === 'couple';
  if (i >= base + sp) { const t = (more[i - base - sp] || ['*'])[0]; return t === '*' || t === m; }
  return !OFF[m].includes(all[i][1]);
}

/** The ideas a round or a wild card shares with others (ALIKE), by its text. */
function alike(text) {
  return Object.keys(ALIKE).filter(k => ALIKE[k].includes(text));
}

/** With the spicy deck on, spicy and everyday by turns, spicy first, then the rest of the longer list. */
function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < b.length) out.push(b[i]);
    if (i < a.length) out.push(a[i]);
  }
  return out;
}

module.exports = { US_FACT, US_FACT_AT, STAGES, STAGE_IDS, US_STAGE, US_STAGE_AT, US_SPICY, ROLE, NUMS, NUMS_AT, US, US_AT, US_SPICY_AT, ALIKE, alike, NORMAL, SPICY, ROUNDS, ROUNDS_SPICY, ROUNDS_MORE, MORE_CARDS, ALL_ROUNDS, ALL_CARDS, MODES, MODE_SPICY, OFF, fits, modeOf, KINDS, KIND_CAP, FALLBACK, GUESS_FIXED, PROMPTS, HAND_MAX, HAND_AT, HAND_MOST, FRIEND_AT, FRIENDS_MOST, FRIEND_QS, interleave };
