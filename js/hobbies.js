/* Hobbygachi — Lydia's six featured hobbies, fleshed out.
 * Each one gets its own species (art in species.js), session types,
 * milestone ideas, tiered challenges, personality lines, things it does
 * while the app is closed, and a little journal ("tracker").
 * Edit freely: this file is all words. */

const FEATURED = {
  // ------------------------------------------------------------------
  guitar: {
    label: 'Beginner Guitar', emoji: '🎸', rhythm: 2, species: 'Strumbun',
    palette: ['#ffa25c', '#e07a3a', '#ffe0c2', '#7a4a2c'],
    blurb: 'A guitar-pick fox kit. Grows a fluffy tail and, eventually, a real guitar.',
    tracker: 'guitar',
    sessionTypes: ['Chord changes', 'Strumming', 'Learning a song', 'Fingerpicking', 'Scales / warm-up', 'Just jamming'],
    milestones: ['Learned a new song!', 'Clean chord change!', 'First barre chord (F!)', 'Played a song start to finish',
      'Played for someone', 'New strumming pattern clicked', 'Callouses! 🫡', 'Learned a riff'],
    challenges: {
      easy: ['Play for 10 minutes, any way you like', 'Strum G–C–D slowly, 10 times', 'Tune up by ear, then check it',
        'Practice one chord you find annoying for 5 minutes', 'Play the open strings with a metronome at 60',
        'Pick one song and play just the chorus', 'Do a one-minute changes drill on two chords'],
      medium: ['Beat your one-minute change record on G→C', 'Learn the strumming pattern D–DU–UDU', 'Learn a whole verse of a song',
        'Try Em → Am → D → G at 70 bpm', 'Play a song you know without looking at the chart', 'Learn the intro riff of a song you love',
        'Add a hammer-on to a chord you know', 'Practice with a metronome for 15 minutes'],
      stretch: ['Play a full song start to finish without stopping', 'Attempt the F barre chord (mini F counts!)',
        'Learn a fingerpicking pattern (Travis picking, slow)', 'Play a song for someone ♥', 'Record yourself and listen back kindly',
        'Learn a song in a new key with a capo', 'Hit 30 clean changes in a minute on any pair'],
    },
    lines: {
      thrilled: ['My strings are still humming!', 'Did you hear that chord?! So clean.', '*air guitar*', 'Encore! Encore!'],
      happy: ['G, C, D, G… my favorite story.', 'I practiced my changes (in my head).', 'Let\'s learn a new one soon?', '*taps foot*'],
      missing: ['Your guitar looked lonely in the corner…', 'Just 10 minutes of strumming? ♪', 'Your fingertips miss me!'],
      sad: ['I keep tuning and tuning… for you.', 'Even one song would make my day.', 'The callouses are fading… 🥺'],
    },
    activities: ['🎸 practicing G → C changes', '🎶 humming a chord progression', '🪕 tuning its tiny strings', '🎵 tapping along to a metronome',
      '🦊 polishing its guitar pick', '🎼 writing a very short song'],
    accessoryNames: ['', 'a music-note antenna', 'a tiny ukulele', 'a real guitar of its own', 'a golden guitar'],
  },
  // ------------------------------------------------------------------
  reading: {
    label: 'Reading', emoji: '📚', rhythm: 2, species: 'Bookwyrm',
    palette: ['#b9a3f0', '#8f78d6', '#e9e0ff', '#5b3fa8'],
    blurb: 'A little book dragon. Hoards stories instead of gold. Grows wings and a ribbon bookmark tail.',
    tracker: 'reading',
    sessionTypes: ['Novel', 'Nonfiction', 'Before bed', 'Audiobook', 'Reread', 'Poetry'],
    milestones: ['Finished a book!', 'Started a new book', 'Read 100 pages this week', 'Couldn\'t put it down',
      'Finished a series', 'Book club book done', 'DNF\'d without guilt (growth!)'],
    challenges: {
      easy: ['Read 10 pages', 'Read for 15 minutes before bed', 'Read with tea somewhere cozy', 'Read one chapter',
        'Read for 10 minutes instead of scrolling', 'Read a poem out loud'],
      medium: ['Read 30 minutes with the phone in another room', 'Finish a chapter in one sitting', 'Write down a line you loved',
        'Read somewhere new (park, café, bath)', 'Read 50 pages this session', 'Try a genre you don\'t usually pick'],
      stretch: ['Finish the book you\'re on', 'Read for an hour straight', 'Start a book someone recommended to you',
        'Read 100 pages in one day', 'Tell someone about what you\'re reading', 'Give a finished book a little review'],
    },
    lines: {
      thrilled: ['That chapter!!! I have THOUGHTS.', '*hugs book* ♥', 'One more chapter? Pleeease?', 'My hoard grows!'],
      happy: ['I saved your place for you.', 'What\'s happening in your book?', '*reads over your shoulder*', 'Smells like old pages ♥'],
      missing: ['Your bookmark misses you…', 'Just one chapter? I\'ll make tea.', 'The story is waiting right where you left it.'],
      sad: ['I reread the blurb… again.', 'Even 5 pages would be lovely.', 'My hoard is getting dusty 🥺'],
    },
    activities: ['📖 reading under a blanket', '🔖 rearranging its bookmarks', '🐉 guarding its book hoard', '☕ sipping tea and turning pages',
      '📚 alphabetizing a tiny shelf', '✨ dreaming about the next chapter'],
    accessoryNames: ['', 'little horns', 'wings and a ribbon-bookmark tail', 'reading glasses and a favorite book', 'a whole book hoard'],
  },
  // ------------------------------------------------------------------
  ceramics: {
    label: 'Ceramics', emoji: '🏺', rhythm: 3.5, species: 'Clayling',
    palette: ['#c97b5a', '#a65e42', '#eab79c', '#5a3a2a'],
    blurb: 'A lump of clay that becomes a pinch pot, a bisque mug, a glazed vase, and finally kintsugi gold.',
    tracker: 'ceramics',
    sessionTypes: ['Wheel throwing', 'Hand-building', 'Trimming', 'Glazing', 'Wedging / prep', 'Studio clean-up'],
    milestones: ['Centered on the first try!', 'Pulled a tall cylinder', 'First piece out of the kiln!', 'A glaze came out amazing',
      'Made a mug with a handle', 'Made a matching set', 'Gave a piece as a gift', 'Trimmed a foot ring I love'],
    challenges: {
      easy: ['Wedge clay and center three balls', 'Throw (or pinch) one small bowl', 'Trim one piece', 'Sketch a form you want to try',
        'Practice centering for 15 minutes', 'Clean and reclaim your scraps'],
      medium: ['Pull a cylinder 5 inches tall', 'Throw three bowls that roughly match', 'Attach a handle to a mug', 'Try a new glaze combo on a test tile',
        'Make something with a lid', 'Throw off the hump for a few small pieces'],
      stretch: ['Make a matching set of 4', 'Throw a vase with a narrow neck', 'Try a new technique (slip trailing, sgraffito, carving)',
        'Finish a piece start to glaze', 'Make a gift for someone', 'Throw with 2 lb of clay or more'],
    },
    lines: {
      thrilled: ['I feel so… centered. ✨', 'Fresh from the wheel!', 'Squish squish! I love clay days.', 'I\'m practically glowing (kiln joke).'],
      happy: ['Leather-hard and loving it.', 'Wedge, center, open, pull ♥', '*smooths its rim*', 'I dream in glaze colors.'],
      missing: ['I\'m drying out a little…', 'Wrap me in plastic and come back? ♥', 'The wheel is calling!'],
      sad: ['I\'m getting crumbly… 🥺', 'Even pinching a tiny pot counts.', 'I\'ll wait at the studio for you.'],
    },
    activities: ['🏺 spinning slowly on the wheel', '🧽 sponging its rim smooth', '🔥 telling kiln stories', '🎨 daydreaming about glaze',
      '💧 keeping itself damp', '👐 practicing centering'],
    accessoryNames: ['', 'a pinch-pot shape', 'a bisque-fired mug body with a handle', 'a celadon glaze with drips', 'kintsugi gold seams'],
  },
  // ------------------------------------------------------------------
  watercolor: {
    label: 'Watercolor', emoji: '🎨', rhythm: 3, species: 'Blotto',
    palette: ['#8fc8f0', '#6aa6d6', '#e6f4ff', '#e8789a'],
    blurb: 'A paint droplet. Every stage blooms a new color into its wash, until it\'s a whole rainbow.',
    tracker: 'watercolor',
    sessionTypes: ['Practice / swatches', 'Following a tutorial', 'Painting from life', 'Painting from a photo', 'Loose & playful', 'Finishing a piece'],
    milestones: ['Finished a painting!', 'Nailed a smooth wash', 'A bloom I actually liked', 'Painted from life',
      'Made a color-mixing chart', 'Gave a painting away', 'Filled a sketchbook', 'Framed one!'],
    challenges: {
      easy: ['Make a swatch card of your palette', 'Paint 5 tiny thumbnails', 'Do a flat wash and a graded wash',
        'Paint one leaf, five ways', 'Paint for 15 minutes with no goal', 'Mix three greens from blue and yellow'],
      medium: ['Paint wet-on-wet sky with soft clouds', 'Try lifting out highlights with a damp brush', 'Paint something in only 3 colors',
        'Layer three glazes and let each dry', 'Paint a mug or cup from life', 'Try salt or plastic wrap for texture'],
      stretch: ['Finish a full painting start to end', 'Try negative painting (paint around the shape)', 'Paint en plein air (outside)',
        'Paint the same scene twice: tight, then loose', 'Do a 30-minute timed piece and stop when the timer does', 'Make a painting as a gift'],
    },
    lines: {
      thrilled: ['I bloomed a new color!!', 'Wet-on-wet, baby!', 'Look at that wash. LOOK at it.', '*drip drip* happy drips'],
      happy: ['Let the water do the work ♥', 'Happy accidents only.', 'I\'m drying nicely.', '*swirls pigment*'],
      missing: ['My palette is getting crusty…', 'Just a swatch or two? ♥', 'I miss being wet-on-wet.'],
      sad: ['I\'m fading a little… 🥺', 'Even one tiny painting would help.', 'The brushes are waiting in their jar.'],
    },
    activities: ['🎨 mixing a new color', '💧 rinsing its brushes', '🖌️ painting tiny clouds', '🌈 blending a soft gradient',
      '🍃 painting a leaf from the window', '☀️ drying in the sun'],
    accessoryNames: ['', 'a second color blooming in', 'a little paintbrush', 'a paint palette', 'the whole rainbow'],
  },
  // ------------------------------------------------------------------
  offhand: {
    label: 'Other-hand Writing', emoji: '✍️', rhythm: 1, species: 'Inkling',
    palette: ['#fbf7ea', '#e2d9bf', '#ffffff', '#5b7fc4'],
    blurb: 'A notebook-paper owl learning to write with its other wing. Smudges fade as its handwriting improves.',
    tracker: 'offhand',
    sessionTypes: ['Workbook pages', 'Tracing / drills', 'Alphabet practice', 'Copying a passage', 'Signing my name', 'Free writing'],
    milestones: ['Finished a workbook!', 'Wrote my name and it looked good', 'A whole sentence I\'m proud of', 'Wrote a grocery list off-hand',
      'Lowercase alphabet done', 'Wrote a little note to someone', 'No smudges this time!'],
    challenges: {
      easy: ['Do one workbook page', 'Trace the alphabet once, slowly', 'Write your name 10 times', 'Draw 3 rows of loops and zigzags',
        'Write 5 minutes, any words', 'Copy one short sentence'],
      medium: ['Do two workbook pages', 'Write the whole lowercase alphabet', 'Copy a short poem', 'Write today\'s date and a sentence about your day',
        'Do a page of the letters you find hardest', 'Write a short list (groceries counts!)'],
      stretch: ['Write a whole paragraph', 'Finish a section of the workbook', 'Write a little note to someone ♥', 'Write a full page without stopping',
        'Compare today\'s writing to your first page', 'Write the pangram: The quick brown fox jumps over the lazy dog'],
    },
    lines: {
      thrilled: ['Look how neat that was!!', 'My letters are standing up straight!', 'Gold star for you ⭐', 'Hoo-ray!'],
      happy: ['Slow and steady makes the loops round.', 'I practiced my lowercase g.', 'Hoo hoo ♥', '*sharpens pencil*'],
      missing: ['A page a day keeps the wobbles away!', 'Just one workbook page? ♥', 'My pencil is getting cold.'],
      sad: ['My letters are getting wobbly again… 🥺', 'Even your name, once, would help.', 'I\'ll keep the page open for you.'],
    },
    activities: ['✏️ tracing loops with its other wing', '📓 flipping through its workbook', '⭐ admiring yesterday\'s gold star', '🦉 practicing its lowercase g',
      '✍️ signing its name very carefully', '🧽 erasing a smudge'],
    accessoryNames: ['', 'little ear tufts', 'a pencil for its other wing', 'gold star stickers', 'a fountain pen'],
  },
  // ------------------------------------------------------------------
  spanish: {
    label: 'Spanish', emoji: '🗣️', rhythm: 1, species: 'Chispa',
    palette: ['#f0584a', '#c93c3a', '#ffb0a0', '#3f8fe0'],
    blurb: 'A chatty little macaw. Speaks intermediate Spanish (tap its bubble for English). Grows a big crest.',
    tracker: 'spanish',
    sessionTypes: ['App / course', 'Conversation', 'Podcast / listening', 'Reading', 'TV / film', 'Grammar study', 'Writing'],
    milestones: ['Had a whole conversation!', 'Finished a course unit', 'Understood a podcast without subtitles', 'Read a news article',
      'Finally got the subjunctive', 'Dreamed in Spanish?!', 'Watched an episode with Spanish subtitles', 'Wrote a paragraph'],
    challenges: {
      easy: ['Learn 5 new words', 'Do one lesson in your app', 'Listen to a podcast for 10 minutes', 'Narrate your morning out loud in Spanish',
        'Change your phone to Spanish for an hour', 'Use today\'s palabra del día in a sentence'],
      medium: ['Write 5 sentences with preterite vs imperfect', 'Watch an episode with Spanish subtitles', 'Read a short news article in Spanish',
        'Practice the present subjunctive with "espero que…"', 'Shadow a native speaker for 10 minutes', 'Write a journal entry of 100 words'],
      stretch: ['Have a 15-minute conversation (tutor, friend, or exchange)', 'Write about your week using 3 different tenses',
        'Listen to a podcast episode without English', 'Use "si + imperfect subjunctive" (si tuviera…) five times',
        'Explain a recipe or hobby out loud in Spanish', 'Read a chapter of a book in Spanish'],
    },
    // Spanish lines: 'spanish|english' (tap the bubble to flip)
    lines: {
      thrilled: ['¡Qué maravilla! ¡Lo hiciste genial!|How wonderful! You did great!', '¡Estoy que no quepo de la emoción!|I\'m bursting with excitement!',
        '¡Ojalá practicáramos todos los días!|I wish we practiced every day!', '¡Qué crack eres, {owner}!|You\'re a star, {owner}!'],
      happy: ['¿Qué tal tu día, {owner}?|How\'s your day, {owner}?', 'Me encanta charlar contigo.|I love chatting with you.',
        'Hoy me siento muy a gusto.|I feel really comfortable today.', '¿Sabías que "chispa" significa "spark"?|Did you know "chispa" means "spark"?'],
      missing: ['Te echo de menos un poquito…|I miss you a little…', '¿Practicamos aunque sea cinco minutos?|Shall we practice, even five minutes?',
        'Espero que vuelvas pronto.|I hope you come back soon.'],
      sad: ['Si tuvieras un ratito, me harías feliz.|If you had a little moment, you\'d make me happy.', 'Se me están olvidando las palabras… 🥺|I\'m forgetting my words…',
        'Aquí te espero, sin prisa.|I\'ll wait here, no rush.'],
      sleepy: ['Zzz… subjuntivo… zzz|Zzz… subjunctive… zzz', 'Despiértame cuando quieras.|Wake me whenever you like.'],
      pet: ['¡Jaja, me haces cosquillas!|Haha, that tickles!', '¡Qué rico!|How nice!', '¡Más, por favor!|More, please!'],
      treat: ['¡Qué rico! ¡Gracias!|Yummy! Thank you!', '¡Ñam ñam!|Nom nom!'],
    },
    activities: ['🗣️ practicing rolling its Rs', '🎧 listening to a podcast en español', '📖 reading a cuento corto', '💬 chatting with itself about the weather',
      '🃏 shuffling its flashcards', '🎶 singing along to a canción'],
    accessoryNames: ['', 'a fluffier crest', 'headphones for podcasts', 'a pocket dictionary', 'a golden crest'],
  },
};

// Intermediate "palabra del día" — one shows up each day in Chispa's journal.
const PALABRAS = [
  ['aprovechar', 'to make the most of', 'Hay que aprovechar el buen tiempo.'],
  ['madrugar', 'to get up early', 'Mañana tengo que madrugar.'],
  ['echar de menos', 'to miss (someone)', 'Te echo de menos cuando viajas.'],
  ['ponerse las pilas', 'to get one\'s act together', '¡Me voy a poner las pilas con el español!'],
  ['sobremesa', 'chatting at the table after a meal', 'La sobremesa duró dos horas.'],
  ['estrenar', 'to use/wear for the first time', 'Hoy estreno mis zapatos nuevos.'],
  ['desvelarse', 'to stay up / lose sleep', 'Me desvelé leyendo.'],
  ['antojo', 'craving', 'Tengo antojo de chocolate.'],
  ['darse cuenta', 'to realize', 'Me di cuenta de que era tarde.'],
  ['quedar', 'to arrange to meet', '¿Quedamos el sábado?'],
  ['soler', 'to usually do', 'Suelo leer antes de dormir.'],
  ['agobiado/a', 'overwhelmed', 'Esta semana tengo mucho agobio.'],
  ['merecer la pena', 'to be worth it', 'Merece la pena practicar cada día.'],
  ['a lo mejor', 'maybe', 'A lo mejor vamos a la playa.'],
  ['tener ganas de', 'to feel like', 'Tengo ganas de pintar.'],
  ['acogedor/a', 'cozy', 'Tu casa es muy acogedora.'],
  ['ilusión', 'excitement / hope', '¡Me hace mucha ilusión verte!'],
  ['enterarse', 'to find out', '¿Te enteraste de la noticia?'],
  ['lograr', 'to achieve', 'Logré terminar el libro.'],
  ['por si acaso', 'just in case', 'Lleva paraguas, por si acaso.'],
  ['amanecer', 'dawn / to dawn', 'Salimos al amanecer.'],
  ['charlar', 'to chat', 'Me encanta charlar contigo.'],
  ['hacer falta', 'to be needed', 'No hace falta que vengas.'],
  ['ojalá', 'I hope / if only', 'Ojalá que haga sol mañana.'],
  ['pillar', 'to catch (colloquial)', 'Me pilló la lluvia.'],
  ['rendirse', 'to give up', '¡No te rindas!'],
  ['sin embargo', 'however', 'Es difícil; sin embargo, me gusta.'],
  ['tardar', 'to take (time)', '¿Cuánto tardas en llegar?'],
  ['vale la pena', 'it\'s worth it', 'Vale la pena intentarlo.'],
  ['callejear', 'to wander the streets', 'Nos gusta callejear por el centro.'],
  ['friolero/a', 'someone who gets cold easily', 'Siempre tengo frío; soy de las personas frioleras.'],
  ['ningunear', 'to ignore / belittle', 'No dejes que te ninguneen.'],
  ['empalagoso/a', 'overly sweet', 'Este postre es empalagoso.'],
  ['trasnochar', 'to stay up late', 'Anoche trasnoché viendo una serie.'],
  ['chapuza', 'botched job', 'Ese arreglo fue una chapuza.'],
  ['puente', 'long weekend', 'Este puente vamos a la montaña.'],
  ['quedarse en blanco', 'to go blank', 'Me quedé en blanco en el examen.'],
  ['estar en las nubes', 'to daydream', 'Hoy estoy en las nubes.'],
  ['costar trabajo', 'to be hard (for someone)', 'Me cuesta trabajo el subjuntivo.'],
  ['echar una mano', 'to lend a hand', '¿Me echas una mano?'],
];

const SPANISH_GRAMMAR = ['Preterite vs. imperfect', 'Ser vs. estar (tricky cases)', 'Por vs. para', 'Direct + indirect object pronouns (se lo)',
  'Reflexive & pronominal verbs', 'Present subjunctive (wishes, doubts)', 'Subjunctive after "cuando / para que"', 'Commands (tú / usted)',
  'Future & conditional', 'Present perfect & pluperfect', 'Imperfect subjunctive', 'Si clauses (si tuviera…)', 'Relative pronouns (lo que, cuyo)',
  'Passive & impersonal se'];

const WATERCOLOR_TECHNIQUES = ['Flat wash', 'Graded wash', 'Wet-on-wet', 'Wet-on-dry', 'Glazing / layering', 'Lifting out', 'Dry brush',
  'Salt texture', 'Splatter', 'Negative painting', 'Color-mixing chart', 'Masking fluid', 'Blooms on purpose', 'Painting from life'];

const GUITAR_CHORDS = ['E minor', 'A minor', 'C', 'G', 'D', 'E', 'A', 'D minor', 'A7', 'D7', 'E7', 'G7', 'C7', 'B7', 'F (mini)', 'F (barre)',
  'Cadd9', 'Dsus2', 'Asus2', 'Power chords'];

const CERAMICS_STAGES = ['Thrown / built', 'Trimmed', 'Bisque fired', 'Glazed', 'Done! ✨'];

// ---------- Merge into the game ----------
// Featured hobbies come first in the hatch screen; the rest live under "More".
(function mergeFeatured() {
  const rest = {};
  Object.keys(HOBBIES).forEach(k => { if (!FEATURED[k]) rest[k] = HOBBIES[k]; });
  Object.keys(HOBBIES).forEach(k => delete HOBBIES[k]);
  Object.entries(FEATURED).forEach(([k, f]) => {
    HOBBIES[k] = { label: f.label, emoji: f.emoji, rhythm: f.rhythm, palette: f.palette, featured: true };
    CHALLENGES[k] = [...f.challenges.easy, ...f.challenges.medium, ...f.challenges.stretch];
    if (f.accessoryNames) ACCESSORY_NAMES[k] = f.accessoryNames[3];
  });
  Object.assign(HOBBIES, rest);
})();

// Challenge tiers: what each pays out.
const CHALLENGE_TIERS = {
  easy:    { label: 'Easy',    xp: 20, icon: '🌱' },
  medium:  { label: 'Medium',  xp: 30, icon: '🌷' },
  stretch: { label: 'Stretch', xp: 45, icon: '🌟' },
};

// Generic things any creature might be doing while the app is closed.
const IDLE_ACTIVITIES = ['🍪 having a snack', '🚶 wandering around the room', '🪟 watching clouds out the window', '😌 resting on the rug', '🧹 tidying up'];
