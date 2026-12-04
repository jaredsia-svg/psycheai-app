'use strict';
// Psyche Party's wild cards (README "Psyche Party"): dealt between questions on the party page. {who} is a player the
// server picks at random. The everyday deck is fun with nothing sexual, dangerous, or about anyone's health, religion,
// body or looks; the spicy deck (the host's opt-in) is flirtier and more daring, still never explicit or unsafe. Every
// drink can be a sip, or water.

// Every list is in order, best first (asked by Jared: "only the best, most engaging ones sequenced first"). A party
// deals from the top, shuffled within each five (lib/party.js order): the strongest come early, a second party with the
// same friends opens differently, and nothing repeats.
const NORMAL = [
  ['truth', '{who}: what is something you have never told anyone in this room, but would tonight?'],
  ['dare', '{who}: show the group the third photo in your camera roll.'],
  ['rule', 'Phones face up on the table. The next one to light up: its owner reads the message out or drinks twice.'],
  ['truth', '{who}: what was your first impression of the person on your right? Be honest.'],
  ['dare', '{who}: send a voice note to the third person in your chats saying "I was just thinking about you".'],
  ['task', '{who}: pick a drinking buddy. Whenever one of you drinks, so does the other, until the next card.'],
  ['truth', '{who}: whose opinion in this room do you secretly care about most?'],
  ['dare', '{who}: show the group your screen time for today.'],
  ['rule', 'Never have I ever: {who} starts. Everyone who has, drinks.'],
  ['truth', '{who}: what is the biggest lie you have ever got away with?'],
  ['dare', '{who}: call someone not in the room, on speaker, and tell them one thing you love about them.'],
  ['task', '{who}: you are the Question Master. Anyone who answers a question you ask drinks, until the next card.'],
  ['truth', '{who}: if you could undo one decision from the last five years, which one?'],
  ['dare', '{who}: describe everyone here in three words each. No skipping anyone.'],
  ['rule', 'Waterfall! Start with {who}: nobody stops until the person before them does.'],
  ['truth', '{who}: who in this room would you swap lives with for a week, and why?'],
  ['dare', '{who}: do your best impression of the person on your left. If the group hates it, you drink.'],
  ['task', '{who}: invent a rule. Anyone who breaks it drinks, until the next card.'],
  ['truth', '{who}: what do people get wrong about you the first time they meet you?'],
  ['rule', 'Everyone who has left someone on read for more than a week drinks.'],
  ['truth', '{who}: what is the one thing you would change about this group?'],
  ['dare', '{who}: give everyone in the room a nickname. They keep it until the game ends.'],
  ['truth', '{who}: read out the last thing you searched on your phone.'],
  ['task', '{who}: speak only in questions until your next turn. Every slip is a sip.'],
  ['rule', 'Everyone who has screenshotted a chat to send to someone else drinks.'],
  ['truth', '{who}: what is a hill you would die on that nobody here agrees with?'],
  ['dare', '{who}: answer three quick questions from the group in one word each. Hesitate and drink.'],
  ['task', '{who}: name a category. Going round, everyone names one thing in it; the first to stall drinks.'],
  ['truth', '{who}: what is the pettiest reason you have ever ended a friendship?'],
  ['truth', '{who}: what is something you pretend to like for someone else?'],
  ['truth', '{who}: what is the most money you have ever wasted on one thing?'],
  ['rule', 'Everyone who has a group chat muted right now drinks.'],
];

const SPICY = [
  ['truth', '{who}: have you ever had a crush on someone in this room? Yes or no, then drink either way.'],
  ['dare', '{who}: read out the last message you sent to your crush, or drink twice.'],
  ['rule', 'Everyone who has texted an ex this year drinks.'],
  ['truth', '{who}: what is a secret you have kept from someone in this room?'],
  ['dare', '{who}: give your best pickup line to the person on your left. They rate it; under 7, you drink.'],
  ['truth', '{who}: who was the last person you looked up online, and how far back did you scroll?'],
  ['rule', 'Everyone who has a screenshot of a message they would never want its sender to see drinks.'],
  ['truth', '{who}: what is the worst date you have ever been on?'],
  ['dare', '{who}: let the group pick someone in your chats, and send them a compliment they will never expect.'],
  ['task', '{who}: pick two people. They stare into each other\'s eyes; the first to laugh drinks.'],
  ['truth', '{who}: what is the boldest thing you have ever done to get someone\'s attention?'],
  ['rule', 'Never have I ever (spicy edition): {who} starts. Everyone who has, drinks twice.'],
  ['truth', '{who}: rate your own flirting from 1 to 10. The group decides if you are lying.'],
  ['dare', '{who}: let the group write your next story caption.'],
  ['truth', '{who}: who was your most embarrassing crush?'],
  ['dare', '{who}: serenade someone in the room with a love song of their choosing.'],
  ['truth', '{who}: what is the most out-of-character thing you have done on a night out?'],
];

// Group rounds (asked by Jared): after every two quiz questions, one question to the whole room, no hot seat. Three
// kinds, taken in turn (README "Psyche Party": "Group rounds"):
//   who    "Who here…": everyone taps the friend who fits; the most votes drinks.
//   rather "Would you rather": two choices; who drinks is drawn once the votes are in.
//   take   a hot take: agree or disagree; who drinks is drawn the same way.
// Scenarios and real dilemmas, fun and a bit revealing, never about anyone's health, religion, body or looks, and
// nothing sexual or dangerous. Each stands on its own (rounds of a kind are several rounds apart). Best first.
const WHO = [
  'Zombie outbreak, tonight. You can take one person from this room. Who?',
  'You\'ve been arrested and get one phone call. Who here are you calling?',
  'You\'re planning a heist. Who\'s the mastermind?',
  'Who would you trust to pick your next partner for you?',
  'Who here has an opinion they\'ve never told the group?',
  'Who here would you call at 3am if something went wrong?',
  'In a heist, who here gets everyone caught?',
  'Who here is the main character?',
  'Who is the glue that holds this group together?',
  'Stranded on an island for a year: who keeps everyone sane?',
  'Who here has changed the most since you first met them?',
  'A stranger hands someone here $10,000 to spend in 24 hours. Who comes back with the best story?',
  'If this group were a startup, who\'s the CEO?',
  'Who\'s secretly the most competitive person here?',
  'If this group were a startup, who blows the whole budget on the launch party?',
  'Lost in a foreign city with no phone and no money. Who do you want next to you?',
  'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?',
  'You\'re on a game show for a million dollars and can phone one friend. Who?',
  'The power goes out for a week. Who becomes the leader?',
  'Who would win a debate on a topic they know nothing about?',
  'Who here would move abroad on a whim and never come back?',
  'Who\'s most likely to be right about something nobody believed?',
  'Who would survive longest on a reality show without being voted off?',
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
  'Who would fall for someone on holiday and change their whole life for it?',
  'Who\'s most likely to slide into a celebrity\'s DMs?',
  'Who would win a dating show?',
];
const RATHER = [
  ['Read minds, but never switch it off', 'Never know what anyone really thinks of you'],
  ['Restart life at 10, knowing everything you know now', 'Get $10 million today'],
  ['Everyone sees your search history', 'Everyone sees your camera roll'],
  ['Know when you\'ll die', 'Know how you\'ll die'],
  ['Be famous for something embarrassing', 'Be unknown for something great'],
  ['A job you love that pays little', 'A job you hate that makes you rich'],
  ['Have one true friend for life', 'A hundred good friends who drift'],
  ['Everyone forgets you exist tomorrow', 'Everyone remembers every embarrassing thing you\'ve done'],
  ['Know the truth about everything', 'Be happy not knowing'],
  ['Say every thought out loud for a day', 'Not speak at all for a week'],
  ['Relive one day on repeat forever', 'Never be able to repeat any day'],
  ['Lose every photo you\'ve ever taken', 'Lose every message you\'ve ever sent'],
  ['See 10 minutes into the future', 'See 10 years into the future, once'],
  ['Travel the world alone', 'Never leave your country, but with your best friends'],
  ['Be the funniest person in every room', 'Be the smartest person in every room'],
  ['Live 100 years in the past', 'Live 100 years in the future'],
  ['Give up social media for a year', 'Give up films and series for a year'],
  ['Have your life narrated out loud', 'Have a soundtrack only you can hear'],
];
const RATHER_SPICY = [
  ['Know who has a crush on you', 'Know who talks about you behind your back'],
  ['Your ex reads your diary', 'Your parents read your DMs'],
  ['Your crush sees your camera roll', 'Your crush sees your screen time'],
  ['Fall in love fast and lose it', 'Never fall that hard at all'],
  ['A blind date your friends pick', 'A blind date your mum picks'],
  ['Stuck in a lift with your ex', 'Stuck in a lift with your boss'],
  ['Date someone always late', 'Date someone always on their phone'],
];
const TAKE = [
  'Most friendships have an expiry date.',
  'Honesty is overrated.',
  'You can\'t really be friends with an ex.',
  'Ghosting is sometimes the kindest option.',
  'Money can buy happiness.',
  'It\'s fine to have a favourite friend in the group.',
  'You can tell everything about someone from their camera roll.',
  'Being late is worse than cancelling.',
  'Social media makes us lonelier.',
  'You should never lend money to friends.',
  'Talent beats hard work.',
  'Everyone should live alone at least once.',
  'Your twenties are for mistakes.',
  'Splitting the bill evenly is fair, even if you ordered less.',
  'Texting back instantly is a red flag.',
  'Voice notes are better than texts.',
  'Pineapple belongs on pizza.',
];
const TAKE_SPICY = [
  'Flirting when you\'re taken is harmless.',
  'Checking your partner\'s phone is fine if you\'re suspicious.',
  'Everyone has a type, and most won\'t admit it.',
  'Dating a friend\'s ex is never OK.',
  'You should know your partner\'s passwords.',
  'The first date should be split.',
];

// Every group question in one list, the spicy ones last: [kind, text] or ['rather', first, second].
const pool = (who, rather, take) => who.map(q => ['who', q]).concat(rather.map(r => ['rather', r[0], r[1]]), take.map(q => ['take', q]));
const ROUNDS = pool(WHO, RATHER, TAKE);
const ROUNDS_SPICY = pool(WHO_SPICY, RATHER_SPICY, TAKE_SPICY);
const KINDS = ['who', 'rather', 'take'];

/** With the spicy deck on, spicy and everyday by turns, spicy first, then the rest of the longer list. */
function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < b.length) out.push(b[i]);
    if (i < a.length) out.push(a[i]);
  }
  return out;
}

module.exports = { NORMAL, SPICY, ROUNDS, ROUNDS_SPICY, KINDS, interleave };
