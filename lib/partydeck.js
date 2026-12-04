'use strict';
// Psyche Party's wild cards (README "Psyche Party"): dealt between questions on the party page. {who} is a player the
// server picks at random. The everyday deck is fun with nothing sexual, dangerous, or about anyone's health, religion,
// body or looks; the spicy deck (the host's opt-in) is flirtier and more daring, still never explicit or unsafe. Every
// drink can be a sip, or water.

const NORMAL = [
  // Truths that start a conversation, not ones answered in a word.
  ['truth', '{who}: what is something you have never told anyone in this room, but would tonight?'],
  ['truth', '{who}: what is the biggest lie you have ever got away with?'],
  ['truth', '{who}: what was your first impression of the person on your right? Be honest.'],
  ['truth', '{who}: whose opinion in this room do you secretly care about most?'],
  ['truth', '{who}: if you could undo one decision from the last five years, which one?'],
  ['truth', '{who}: what do people get wrong about you the first time they meet you?'],
  ['truth', '{who}: who in this room would you swap lives with for a week, and why?'],
  ['truth', '{who}: what is a hill you would die on that nobody here agrees with?'],
  ['truth', '{who}: what is the pettiest reason you have ever ended a friendship?'],
  ['truth', '{who}: what is something you pretend to like for someone else?'],
  ['truth', '{who}: what is the most money you have ever wasted on one thing?'],
  ['truth', '{who}: what is the one thing you would change about this group?'],
  ['truth', '{who}: read out the last thing you searched on your phone.'],
  // Dares the room wants to watch.
  ['dare', '{who}: show the group the third photo in your camera roll.'],
  ['dare', '{who}: show the group your screen time for today.'],
  ['dare', '{who}: send a voice note to the third person in your chats saying "I was just thinking about you".'],
  ['dare', '{who}: call someone not in the room, on speaker, and tell them one thing you love about them.'],
  ['dare', '{who}: do your best impression of the person on your left. If the group hates it, you drink.'],
  ['dare', '{who}: describe everyone here in three words each. No skipping anyone.'],
  ['dare', '{who}: give everyone in the room a nickname. They keep it until the game ends.'],
  ['dare', '{who}: answer three quick questions from the group in one word each. Hesitate and drink.'],
  // Tasks that change the next few rounds.
  ['task', '{who}: you are the Question Master. Anyone who answers a question you ask drinks, until the next card.'],
  ['task', '{who}: pick a drinking buddy. Whenever one of you drinks, so does the other, until the next card.'],
  ['task', '{who}: invent a rule. Anyone who breaks it drinks, until the next card.'],
  ['task', '{who}: speak only in questions until your next turn. Every slip is a sip.'],
  ['task', '{who}: name a category. Going round, everyone names one thing in it; the first to stall drinks.'],
  // Rules for the whole room.
  ['rule', 'Phones face up on the table. The next one to light up: its owner reads the message out or drinks twice.'],
  ['rule', 'Waterfall! Start with {who}: nobody stops until the person before them does.'],
  ['rule', 'Never have I ever: {who} starts. Everyone who has, drinks.'],
  ['rule', 'Everyone who has left someone on read for more than a week drinks.'],
  ['rule', 'Everyone who has screenshotted a chat to send to someone else drinks.'],
  ['rule', 'Everyone who has a group chat muted right now drinks.'],
];

const SPICY = [
  ['truth', '{who}: what is the boldest thing you have ever done to get someone\'s attention?'],
  ['truth', '{who}: who was your most embarrassing crush?'],
  ['truth', '{who}: what is the worst date you have ever been on?'],
  ['truth', '{who}: what is a secret you have kept from someone in this room?'],
  ['truth', '{who}: who was the last person you looked up online, and how far back did you scroll?'],
  ['truth', '{who}: have you ever had a crush on someone in this room? Yes or no, then drink either way.'],
  ['truth', '{who}: rate your own flirting from 1 to 10. The group decides if you are lying.'],
  ['truth', '{who}: what is the most out-of-character thing you have done on a night out?'],
  ['dare', '{who}: read out the last message you sent to your crush, or drink twice.'],
  ['dare', '{who}: let the group pick someone in your chats, and send them a compliment they will never expect.'],
  ['dare', '{who}: give your best pickup line to the person on your left. They rate it; under 7, you drink.'],
  ['dare', '{who}: let the group write your next story caption.'],
  ['dare', '{who}: serenade someone in the room with a love song of their choosing.'],
  ['task', '{who}: pick two people. They stare into each other\'s eyes; the first to laugh drinks.'],
  ['rule', 'Everyone who has texted an ex this year drinks.'],
  ['rule', 'Everyone who has a screenshot of a message they would never want its sender to see drinks.'],
  ['rule', 'Never have I ever (spicy edition): {who} starts. Everyone who has, drinks twice.'],
];

// Group rounds (asked by Jared): every third round, one question to the whole room, no hot seat. Three kinds, taken in
// turn (README "Psyche Party": "Group rounds"):
//   who    "Who here…": everyone taps the friend who fits; the most votes drinks.
//   rather "Would you rather": two choices; the smaller side drinks (a tie, everyone; all the same, nobody).
//   take   a hot take: agree or disagree; the smaller side drinks, as above.
// Scenarios and real dilemmas, fun and a bit revealing, never about anyone's health, religion, body or looks, and
// nothing sexual or dangerous. The spicy ones join with the spicy deck.
const WHO = [
  'Zombie outbreak, tonight. You can take one person from this room. Who?',
  'You\'ve been arrested and get one phone call. Who here are you calling?',
  'Stranded on an island for a year: who keeps everyone sane?',
  'You\'re planning a heist. Who\'s the mastermind?',
  'Same heist. Who gets everyone caught?',
  'A stranger hands someone here $10,000 to spend in 24 hours. Who comes back with the best story?',
  'Ten years from now, who here is the most famous?',
  'Who here would quit their job tomorrow to chase a dream, if nobody stopped them?',
  'Lost in a foreign city with no phone and no money. Who do you want next to you?',
  'If this group were a startup, who\'s the CEO?',
  'Same startup. Who blows the whole budget on the launch party?',
  'Who would you want arguing your case in court?',
  'Who here is the main character?',
  'Who is the glue that holds this group together?',
  'Who would win a debate on a topic they know nothing about?',
  'Who\'s secretly the most competitive person here?',
  'Who here has an opinion they\'ve never told the group?',
  'Who would be the first to make friends with an alien?',
  'Who would survive longest on a reality show without being voted off?',
  'Who here would move abroad on a whim and never come back?',
  'Who would you trust to pick your next partner for you?',
  'Who here has changed the most since you first met them?',
  'Who\'s most likely to be right about something nobody believed?',
  'The group gets one wish. Who should make it?',
  'The power goes out for a week. Who becomes the leader?',
  'Who here would you call at 3am if something went wrong?',
  'Who here would build an empire from nothing?',
  'You\'re on a game show for a million dollars and can phone one friend. Who?',
];
const WHO_SPICY = [
  'Who here has the most secrets on their phone?',
  'Who\'s most likely to slide into a celebrity\'s DMs?',
  'Who would text their ex at 2am?',
  'Who has the most chaotic dating history?',
  'Who would fall for someone on holiday and change their whole life for it?',
  'Who here is the biggest flirt?',
  'You\'re setting someone here up on a blind date. Who\'s the hardest to match?',
  'Who would keep a secret relationship going for months?',
  'Who\'s most likely to fall for their best friend?',
  'Who would win a dating show?',
];
const RATHER = [
  ['Know when you\'ll die', 'Know how you\'ll die'],
  ['Relive one day on repeat forever', 'Never be able to repeat any day'],
  ['Restart life at 10, knowing everything you know now', 'Get $10 million today'],
  ['Be famous for something embarrassing', 'Be unknown for something great'],
  ['Know the truth about everything', 'Be happy not knowing'],
  ['Have one true friend for life', 'A hundred good friends who drift'],
  ['Everyone sees your search history', 'Everyone sees your camera roll'],
  ['Lose every photo you\'ve ever taken', 'Lose every message you\'ve ever sent'],
  ['Say every thought out loud for a day', 'Not speak at all for a week'],
  ['Live 100 years in the past', 'Live 100 years in the future'],
  ['See 10 minutes into the future', 'See 10 years into the future, once'],
  ['Travel the world alone', 'Never leave your country, but with your best friends'],
  ['Be the funniest person in every room', 'Be the smartest person in every room'],
  ['Give up social media for a year', 'Give up films and series for a year'],
  ['Everyone forgets you exist tomorrow', 'Everyone remembers every embarrassing thing you\'ve done'],
  ['Have your life narrated out loud', 'Have a soundtrack only you can hear'],
  ['Read minds, but never switch it off', 'Never know what anyone really thinks of you'],
  ['A job you love that pays little', 'A job you hate that makes you rich'],
  ['Always be 10 minutes late', 'Always be 2 hours early'],
  ['Know every language', 'Play every instrument'],
];
const RATHER_SPICY = [
  ['Your ex reads your diary', 'Your parents read your DMs'],
  ['Know who has a crush on you', 'Know who talks about you behind your back'],
  ['A blind date your friends pick', 'A blind date your mum picks'],
  ['Stuck in a lift with your ex', 'Stuck in a lift with your boss'],
  ['Fall in love fast and lose it', 'Never fall that hard at all'],
  ['Your crush sees your camera roll', 'Your crush sees your screen time'],
  ['Date someone always late', 'Date someone always on their phone'],
];
const TAKE = [
  'Being late is worse than cancelling.',
  'Most friendships have an expiry date.',
  'You can\'t really be friends with an ex.',
  'Money can buy happiness.',
  'It\'s fine to have a favourite friend in the group.',
  'Ghosting is sometimes the kindest option.',
  'Everyone should live alone at least once.',
  'Honesty is overrated.',
  'Social media makes us lonelier.',
  'You should never lend money to friends.',
  'Talent beats hard work.',
  'Splitting the bill evenly is fair, even if you ordered less.',
  'Your twenties are for mistakes.',
  'Voice notes are better than texts.',
  'Texting back instantly is a red flag.',
  'Pineapple belongs on pizza.',
  'A group chat with more than eight people is pointless.',
  'You can tell everything about someone from their camera roll.',
];
const TAKE_SPICY = [
  'Checking your partner\'s phone is fine if you\'re suspicious.',
  'Dating a friend\'s ex is never OK.',
  'Everyone has a type, and most won\'t admit it.',
  'Flirting when you\'re taken is harmless.',
  'You should know your partner\'s passwords.',
  'The first date should be split.',
];

// Every group question in one list, the spicy ones last: [kind, text] or ['rather', first, second].
const pool = (who, rather, take) => who.map(q => ['who', q]).concat(rather.map(r => ['rather', r[0], r[1]]), take.map(q => ['take', q]));
const ROUNDS = pool(WHO, RATHER, TAKE);
const ROUNDS_SPICY = pool(WHO_SPICY, RATHER_SPICY, TAKE_SPICY);
const KINDS = ['who', 'rather', 'take'];

module.exports = { NORMAL, SPICY, ROUNDS, ROUNDS_SPICY, KINDS };
