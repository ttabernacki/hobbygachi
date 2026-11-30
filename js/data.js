/* Hobbygachi — game content & tuning.
 * Everything you might want to tweak (hobbies, challenges, prices,
 * surprise notes) lives in this file. */

// ---------- Hobby presets ----------
// rhythm = how many days the creature is happy to wait between sessions.
// palette = [body, shade, highlight, accent]
const HOBBIES = {
  guitar:    { label: 'Guitar',      emoji: '🎸', rhythm: 2.5, palette: ['#ffb37a', '#e98a55', '#ffd9b8', '#7a4a2c'] },
  piano:     { label: 'Piano',       emoji: '🎹', rhythm: 2.5, palette: ['#c9d3ff', '#98a6e8', '#eef1ff', '#3b3f6b'] },
  singing:   { label: 'Singing',     emoji: '🎤', rhythm: 3,   palette: ['#ffc2e0', '#ee93be', '#ffe6f2', '#9c3b6b'] },
  reading:   { label: 'Reading',     emoji: '📚', rhythm: 2,   palette: ['#c9b6ff', '#a08ae6', '#ece4ff', '#5b3fa8'] },
  writing:   { label: 'Writing',     emoji: '✍️', rhythm: 3,   palette: ['#e6dcc8', '#c4b597', '#fbf6ec', '#5a4a33'] },
  drawing:   { label: 'Drawing',     emoji: '🎨', rhythm: 3,   palette: ['#ffa8b8', '#ee7c93', '#ffd6de', '#3f7fd1'] },
  knitting:  { label: 'Knitting',    emoji: '🧶', rhythm: 3,   palette: ['#f7a7a0', '#dc7f79', '#ffd2cd', '#6f8f4a'] },
  baking:    { label: 'Baking',      emoji: '🧁', rhythm: 5,   palette: ['#ffe2a8', '#efc274', '#fff3d6', '#d1567a'] },
  cooking:   { label: 'Cooking',     emoji: '🍳', rhythm: 3,   palette: ['#ffe680', '#eac64a', '#fff6c4', '#c2552d'] },
  gardening: { label: 'Gardening',   emoji: '🌱', rhythm: 2,   palette: ['#a9e6a0', '#7cc472', '#dcf7d7', '#8a5a33'] },
  running:   { label: 'Running',     emoji: '👟', rhythm: 2.5, palette: ['#9ee6d2', '#6cc7ae', '#d6f7ee', '#e0556e'] },
  climbing:  { label: 'Climbing',    emoji: '🧗', rhythm: 3,   palette: ['#d7c2a6', '#b39b7b', '#f2e8da', '#d94f3b'] },
  yoga:      { label: 'Yoga',        emoji: '🧘', rhythm: 2,   palette: ['#a8d8ff', '#78b5e6', '#dcefff', '#7b5bb5'] },
  dance:     { label: 'Dance',       emoji: '💃', rhythm: 3,   palette: ['#ff9fc7', '#e6739f', '#ffd5e8', '#5a2d82'] },
  photo:     { label: 'Photography', emoji: '📷', rhythm: 5,   palette: ['#b8c4cc', '#8e9ca6', '#e3e9ed', '#e0a33a'] },
  custom:    { label: 'Something else', emoji: '✨', rhythm: 3, palette: ['#ffd3a8', '#e8ad78', '#fff0de', '#7a5ab8'] },
};

const RHYTHMS = [
  { days: 1,   label: 'Every day' },
  { days: 2,   label: 'Every couple days' },
  { days: 2.5, label: 'About 3× a week' },
  { days: 3.5, label: 'Twice a week' },
  { days: 7,   label: 'Weekly' },
  { days: 14,  label: 'Every couple weeks' },
];

const NAME_IDEAS = ['Pip', 'Mochi', 'Bean', 'Tofu', 'Pebble', 'Biscuit', 'Fig', 'Noodle',
  'Clover', 'Dumpling', 'Button', 'Sprout', 'Maple', 'Juniper', 'Pudding', 'Waffles', 'Plum', 'Toast'];

// ---------- Growth ----------
const STAGES = [
  { name: 'Hatchling', xp: 0 },
  { name: 'Sprout',    xp: 80 },
  { name: 'Teen',      xp: 250 },
  { name: 'Grown-up',  xp: 600 },
  { name: 'Legend',    xp: 1200 },
];

const QUALITIES = [
  { id: 1, label: 'Just showed up', icon: '🌱', mult: 0.8 },
  { id: 2, label: 'Good session',   icon: '🌷', mult: 1.0 },
  { id: 3, label: 'Great one!',     icon: '🌟', mult: 1.3 },
];

const XP = {
  base: 10,
  perMinutes: 3,       // +1 XP per this many minutes
  lengthCap: 40,       // max XP from length
  milestone: 50,
  challenge: 30,
  coinRate: 0.5,       // sparkles per XP
};

// ---------- Challenges (the creature asks for these) ----------
const CHALLENGES = {
  guitar: ['Learn a brand new song', 'Practice a chord change for 10 minutes', 'Try a new strumming pattern',
    'Play a song start to finish without stopping', 'Learn a riff from a song you love', 'Play something for someone'],
  piano: ['Learn a new piece (or 8 bars of one)', 'Practice scales for 10 minutes', 'Play hands-together slowly',
    'Sight-read something new', 'Play a song you loved as a kid'],
  singing: ['Learn the lyrics to a new song', 'Do a full vocal warm-up', 'Record yourself singing', 'Try a harmony line'],
  reading: ['Finish a chapter in one sitting', 'Start a new book', 'Read somewhere cozy and new', 'Read for 30 minutes without your phone',
    'Write down a favorite quote'],
  writing: ['Write 300 words', 'Try a 10-minute freewrite', 'Write a tiny poem', 'Revise one old page'],
  drawing: ['Draw something outside', 'Fill a sketchbook page', 'Try a new medium', 'Draw a creature friend!',
    'Do five 1-minute gesture sketches'],
  knitting: ['Finish a row you\'ve been avoiding', 'Try a new stitch', 'Cast on something new', 'Knit for a whole episode of a show'],
  baking: ['Bake a recipe you\'ve never tried', 'Bake something to share', 'Make bread from scratch', 'Decorate something fancy'],
  cooking: ['Cook a brand new recipe', 'Make something from a different cuisine', 'Cook without a recipe', 'Make a cozy soup'],
  gardening: ['Plant something new', 'Repot a plant that needs it', 'Do a slow garden walk-around', 'Start seeds'],
  running: ['Go for an easy, happy run', 'Try a new route', 'Run a little farther than last time', 'Do a run with strides'],
  climbing: ['Send a new problem', 'Try a climb you think is too hard', 'Work on footwork for a session', 'Climb with a friend'],
  yoga: ['Do a 20-minute flow', 'Hold a balance pose for 30 seconds', 'Try a new class or video', 'Do a gentle evening stretch'],
  dance: ['Learn a new 8-count', 'Freestyle to a full song', 'Try a new style', 'Film yourself and watch it back'],
  photo: ['Take a photo walk', 'Shoot only one color today', 'Try golden hour', 'Edit an old favorite'],
  generic: ['Try something new in this hobby', 'Do a session a little longer than usual', 'Show a friend what you made',
    'Do a gentle 10-minute session', 'Learn one small new thing'],
};

// ---------- What creatures say ----------
const LINES = {
  thrilled: ['I feel AMAZING ♥', 'That was so fun!!', 'You\'re the best, {owner}!', 'More {hobby} soon? hehe', '*happy wiggle*'],
  happy: ['Hi {owner}! ♥', 'I like it here.', 'Thinking about {hobby}...', 'Today feels nice.', '*hums softly*'],
  missing: ['Maybe some {hobby} soon? ♥', 'I miss you a little!', 'Even 10 minutes would be lovely.', 'No pressure, just saying hi!'],
  sad: ['I saved a spot for you...', 'Whenever you\'re ready ♥', 'A tiny session would make my day.', 'I believe in you!'],
  sleepy: ['zzz...', '*snore*... {hobby}...', 'zz... wake me up whenever ♥'],
  busy: ['Busy week? We\'ll nap. ♥', 'zzz... take care of you...', 'We\'re fine! Rest up.'],
  egg: ['*wobble*', '*tap tap*', '...!'],
  welcomeBack: ['YOU\'RE BACK!! ♥', 'I knew you\'d come back!', 'I missed you so much!'],
};

// ---------- Shop ----------
const HATS = [
  { id: 'beanie',  name: 'Cozy Beanie',   price: 30 },
  { id: 'bow',     name: 'Big Bow',       price: 30 },
  { id: 'party',   name: 'Party Hat',     price: 40 },
  { id: 'flowers', name: 'Flower Crown',  price: 60 },
  { id: 'frog',    name: 'Froggy Hat',    price: 80 },
  { id: 'tophat',  name: 'Tiny Top Hat',  price: 80 },
  { id: 'wizard',  name: 'Wizard Hat',    price: 110 },
  { id: 'crown',   name: 'Golden Crown',  price: null }, // gift only
];

const DECOR = [
  { id: 'window',  name: 'Window',        price: 0 },   // owned from the start
  { id: 'rug',     name: 'Round Rug',     price: 25 },
  { id: 'plant',   name: 'Leafy Plant',   price: 35 },
  { id: 'lights',  name: 'String Lights', price: 50 },
  { id: 'lamp',    name: 'Floor Lamp',    price: 50 },
  { id: 'shelf',   name: 'Bookshelf',     price: 70 },
  { id: 'frame',   name: 'Little Painting', price: 45 },
  { id: 'cushion', name: 'Floor Cushion', price: 40 },
];

// ---------- Surprises ----------
// Little notes that pop up when Lydia hits a moment. Write your own!
// when.type: 'hatch' | 'sessions' | 'milestone' | 'stage' | 'stars' | 'hobbies'
// gift (optional): { coins: n } or { hat: 'crown' }
const OWNER_NAME = 'Lydia';
const SURPRISES = [
  { id: 'first-hatch', when: { type: 'hatch', count: 1 }, title: 'A note for you 💌',
    message: 'Your very first hobby friend! I made this little world for you because I love watching you do the things you love. ♥',
    gift: { coins: 30 } },
  { id: 'first-session', when: { type: 'sessions', count: 1 }, title: 'First star! ⭐',
    message: 'Look at you go. Every star in your logbook is a little bit of time you gave to yourself.' },
  { id: 'first-milestone', when: { type: 'milestone', count: 1 }, title: 'A milestone!! 🏆',
    message: 'You did a big thing! I\'m so proud of you. (Seriously, show me later.)', gift: { coins: 50 } },
  { id: 'sessions-10', when: { type: 'sessions', count: 10 }, title: '10 sessions 💛',
    message: 'Ten whole sessions! Here\'s a little treat for the room.', gift: { coins: 60 } },
  { id: 'first-teen', when: { type: 'stage', stage: 2 }, title: 'Growing up so fast 🥹',
    message: 'One of your friends is a teen now. That\'s what showing up looks like!' },
  { id: 'two-hobbies', when: { type: 'hobbies', count: 2 }, title: 'A growing family 🐣',
    message: 'Two friends now! They\'re going to get along great.' },
  { id: 'stars-50', when: { type: 'stars', count: 50 }, title: '50 gold stars ✨',
    message: 'Fifty stars! This calls for a crown.', gift: { hat: 'crown' } },
  { id: 'first-legend', when: { type: 'stage', stage: 4 }, title: 'A LEGEND 👑',
    message: 'A real legend. All those little sessions added up to something huge. I love you!', gift: { coins: 150 } },
];

// ---------- Special dates ----------
// 'MM-DD' strings. Set these so the room throws a party and a note appears!
const BIRTHDAY = null;     // e.g. '04-23'  ← Lydia's birthday
const ANNIVERSARY = null;  // e.g. '09-02'  ← your anniversary

// Notes that appear once per year on a date. Write your own!
const DATE_SURPRISES = [
  { id: 'birthday', date: () => BIRTHDAY, title: 'Happy birthday!! 🎂',
    message: 'Everyone in the room got dressed up for you. Happy birthday, Lydia. ♥', gift: { coins: 100 } },
  { id: 'anniversary', date: () => ANNIVERSARY, title: 'Happy anniversary 💕',
    message: 'Another year of you. Lucky me.', gift: { coins: 50 } },
  { id: 'valentines', date: () => '02-14', title: 'Be mine? 💘',
    message: 'The creatures asked me to tell you they love you. So do I.' },
  { id: 'christmas', date: () => '12-25', title: 'Merry Christmas 🎄',
    message: 'Cozy day, cozy room, cozy you. Merry Christmas!', gift: { coins: 50 } },
  { id: 'newyear', date: () => '01-01', title: 'Happy New Year ✨',
    message: 'Here\'s to another year of doing the things that make you happy.' },
];

// Signed at the bottom of each monthly recap (one is picked at random).
const RECAP_SIGNOFFS = [
  'So proud of you ♥',
  'Look at everything you made time for!',
  'Another month of being wonderful.',
];

// ---------- Treats (affection only, one per creature per day) ----------
const TREATS = [
  { id: 'cookie',   name: 'Cookie',      emoji: '🍪' },
  { id: 'berry',    name: 'Strawberry',  emoji: '🍓' },
  { id: 'onigiri',  name: 'Rice ball',   emoji: '🍙' },
  { id: 'dumpling', name: 'Dumpling',    emoji: '🥟' },
  { id: 'pudding',  name: 'Pudding',     emoji: '🍮' },
  { id: 'tea',      name: 'Warm tea',    emoji: '🍵' },
];

// What each creature gets when it grows up (shown in the evolution message).
const ACCESSORY_NAMES = {
  guitar: 'their very own guitar', piano: 'a tiny keyboard', singing: 'a microphone', reading: 'reading glasses and a book',
  writing: 'a trusty pencil', drawing: 'a beret and paintbrush', knitting: 'a ball of yarn', baking: 'a cupcake',
  cooking: 'a wooden spoon', gardening: 'a watering can', running: 'a sweatband and sneakers', climbing: 'a chalk bag',
  yoga: 'a yoga mat', dance: 'a tutu', photo: 'a camera', custom: 'a magic star wand',
};

// Extra surprises for newer features (merged into SURPRISES).
SURPRISES.push(
  { id: 'first-friends', when: { type: 'friends', count: 1 }, title: 'Best friends 💞',
    message: 'Two of your hobby friends are besties now. Balance looks good on you.' },
  { id: 'first-photo', when: { type: 'photos', count: 1 }, title: 'A memory! 📸',
    message: 'Your first photo memory. I love seeing what you make.' },
  { id: 'pets-50', when: { type: 'pets', count: 50 }, title: 'So many pets 🥰',
    message: 'Fifty pets! They are VERY spoiled. Like someone else I know.' },
  { id: 'first-grownup', when: { type: 'stage', stage: 3 }, title: 'All grown up 🌟',
    message: 'Someone got their own hobby gear! You did that, one session at a time.', gift: { coins: 80 } },
);

Object.assign(LINES, {
  pet: ['hehe that tickles!', '*purrs*', 'More pets pls', '♥♥♥', '*happy squish*'],
  treat: ['Yum!! Thank you!', 'nom nom nom', 'So tasty ♥', '*happy munching*'],
  favorite: ['MY FAVORITE!!!', 'How did you know?! ♥♥', 'Best. Day. Ever.'],
  fullTummy: ['I\'m so full! Tomorrow? ♥', 'One treat a day keeps me round enough!'],
  friendHello: ['Hi {friend}!! ♥', '{friend}! Wanna hang?', 'Look, it\'s {friend}!', 'I missed you, {friend}!'],
  friendReply: ['Hiii {friend}!', 'Always, {friend} ♥', 'Best buds!', '*happy wiggle*'],
});
