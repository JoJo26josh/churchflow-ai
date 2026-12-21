import type { DetectionType } from '../types/app';

// Comprehensive semantic biblical knowledge graph covering Old & New Testament stories,
// miracles, parables, characters, locations, prophecies, and teachings.
// Every passage anchor points to real verses verified against the local Bible database.

export interface ConceptEntry {
  id: string;
  title: string;
  type: DetectionType;
  keywords: string[];
  phrases: string[];
  passages: Array<{
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
    note: string;
  }>;
}

export const BIBLICAL_CONCEPTS: ConceptEntry[] = [
  // ============== OLD TESTAMENT EVENTS & STORIES ==============
  {
    id: 'creation',
    title: 'Creation of the World',
    type: 'bible_story',
    keywords: ['creation', 'created', 'beginning', 'heavens', 'earth', 'light', 'darkness', 'void', 'adam', 'eve', 'eden', 'genesis'],
    phrases: ['in the beginning', 'created the heavens', 'created the heaven', 'let there be light', 'god created man', 'made in his image', 'garden of eden'],
    passages: [
      { book: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 3, note: 'Creation — heavens, earth, and light' },
      { book: 'Genesis', chapter: 1, verseStart: 27, verseEnd: 27, note: 'Humanity created in the image of God' },
      { book: 'John', chapter: 1, verseStart: 1, verseEnd: 1, note: 'The Word present at creation' },
    ],
  },
  {
    id: 'tower-of-babel',
    title: 'Tower of Babel',
    type: 'bible_story',
    keywords: ['babel', 'tower', 'shinar', 'languages', 'confused', 'scattered', 'bricks'],
    phrases: ['tower of babel', 'confounded their language', 'scattered them abroad'],
    passages: [
      { book: 'Genesis', chapter: 11, verseStart: 4, verseEnd: 9, note: 'God confuses language at Babel and scatters the nations' },
    ],
  },
  {
    id: 'joseph-brothers',
    title: 'Joseph and His Brothers',
    type: 'bible_story',
    keywords: ['joseph', 'brothers', 'coat', 'many', 'colours', 'colors', 'pit', 'egypt', 'potiphar', 'pharaoh', 'dream', 'dreams', 'famine', 'sold', 'ishmaelites'],
    phrases: ['joseph and his brothers', 'coat of many colours', 'coat of many colors', 'sold joseph', 'meant it for evil', 'god meant it unto good', 'meant unto good'],
    passages: [
      { book: 'Genesis', chapter: 37, verseStart: 3, verseEnd: 4, note: 'Jacob gives Joseph a coat of many colours' },
      { book: 'Genesis', chapter: 37, verseStart: 23, verseEnd: 28, note: 'Joseph cast into the pit and sold into Egypt' },
      { book: 'Genesis', chapter: 45, verseStart: 4, verseEnd: 8, note: 'Joseph reveals himself to his brothers' },
      { book: 'Genesis', chapter: 50, verseStart: 20, verseEnd: 20, note: 'You meant evil, God meant it unto good' },
    ],
  },
  {
    id: 'burning-bush',
    title: 'Moses and the Burning Bush',
    type: 'bible_story',
    keywords: ['bush', 'burning', 'horeb', 'shoes', 'holy', 'ground', 'moses', 'deliver'],
    phrases: ['burning bush', 'i am that i am', 'take off thy shoes', 'holy ground'],
    passages: [
      { book: 'Exodus', chapter: 3, verseStart: 2, verseEnd: 5, note: 'God calls Moses from the burning bush' },
      { book: 'Exodus', chapter: 3, verseStart: 14, verseEnd: 14, note: 'God reveals His name: I AM THAT I AM' },
    ],
  },
  {
    id: 'passover',
    title: 'The Passover & Plagues of Egypt',
    type: 'bible_story',
    keywords: ['passover', 'lamb', 'blood', 'doorpost', 'lintel', 'plagues', 'egypt', 'firstborn', 'exodus'],
    phrases: ['when i see the blood', 'pass over you', 'plagues of egypt', 'passover lamb'],
    passages: [
      { book: 'Exodus', chapter: 12, verseStart: 12, verseEnd: 13, note: 'When I see the blood, I will pass over you' },
    ],
  },
  {
    id: 'golden-calf',
    title: 'The Golden Calf',
    type: 'bible_story',
    keywords: ['golden', 'calf', 'aaron', 'idol', 'molten', 'sinai', 'tablets', 'broke'],
    phrases: ['golden calf', 'molten calf', 'who is on the lords side'],
    passages: [
      { book: 'Exodus', chapter: 32, verseStart: 4, verseEnd: 4, note: 'Israel fashions a golden calf' },
      { book: 'Exodus', chapter: 32, verseStart: 19, verseEnd: 20, note: 'Moses breaks the tablets at Sinai' },
    ],
  },
  {
    id: 'gideon',
    title: 'Gideon and the 300 Warriors',
    type: 'bible_story',
    keywords: ['gideon', 'midianites', 'fleece', 'three', 'hundred', 'pitchers', 'lamps', 'trumpet', 'trumpets'],
    phrases: ['gideon and the three hundred', 'fleece of wool', 'sword of the lord and of gideon'],
    passages: [
      { book: 'Judges', chapter: 6, verseStart: 12, verseEnd: 14, note: 'Angel calls Gideon "mighty man of valour"' },
      { book: 'Judges', chapter: 7, verseStart: 7, verseEnd: 7, note: 'God narrows Gideon’s army to 300 men' },
    ],
  },
  {
    id: 'samson',
    title: 'Samson and Delilah',
    type: 'bible_story',
    keywords: ['samson', 'delilah', 'hair', 'razor', 'nazarite', 'pillars', 'philistines', 'strength'],
    phrases: ['samson and delilah', 'samson lost his strength', 'pushed down the pillars'],
    passages: [
      { book: 'Judges', chapter: 16, verseStart: 17, verseEnd: 20, note: 'Samson reveals the secret of his strength' },
      { book: 'Judges', chapter: 16, verseStart: 28, verseEnd: 30, note: 'Samson prays one last time in the temple' },
    ],
  },
  {
    id: 'ruth-boaz',
    title: 'Ruth, Naomi, and Boaz',
    type: 'bible_story',
    keywords: ['ruth', 'naomi', 'boaz', 'moab', 'glean', 'kinsman', 'redeemer', 'bethlehem'],
    phrases: ['whither thou goest', 'your people shall be my people', 'thy people shall be my people', 'ruth and boaz'],
    passages: [
      { book: 'Ruth', chapter: 1, verseStart: 16, verseEnd: 16, note: 'Ruth’s loyalty pledge to Naomi' },
      { book: 'Ruth', chapter: 2, verseStart: 12, verseEnd: 12, note: 'Boaz blesses Ruth under the LORD’s wings' },
    ],
  },
  {
    id: 'solomon-wisdom',
    title: 'Solomon Asks God for Wisdom',
    type: 'bible_story',
    keywords: ['solomon', 'wisdom', 'understanding', 'gibeon', 'dream', 'temple', 'riches'],
    phrases: ['solomon asked for wisdom', 'understanding heart', 'wisdom of solomon'],
    passages: [
      { book: '1 Kings', chapter: 3, verseStart: 9, verseEnd: 12, note: 'Solomon asks for an understanding heart to judge' },
    ],
  },
  {
    id: 'esther',
    title: 'Queen Esther (For Such a Time as This)',
    type: 'bible_story',
    keywords: ['esther', 'mordecai', 'haman', 'ahasuerus', 'sceptre', 'fast', 'perish', 'queen'],
    phrases: ['such a time as this', 'if i perish i perish', 'queen esther'],
    passages: [
      { book: 'Esther', chapter: 4, verseStart: 14, verseEnd: 16, note: '"For such a time as this" — Esther resolves to approach the king' },
    ],
  },
  {
    id: 'job-trials',
    title: 'Job’s Suffering and Restoration',
    type: 'bible_story',
    keywords: ['job', 'satan', 'afflicted', 'patience', 'ashes', 'restored', 'twice', 'redeemer', 'liveth'],
    phrases: ['my redeemer liveth', 'lord gave and the lord hath taken away', 'patience of job', 'twice as much'],
    passages: [
      { book: 'Job', chapter: 1, verseStart: 21, verseEnd: 21, note: 'The LORD gave, and the LORD hath taken away' },
      { book: 'Job', chapter: 19, verseStart: 25, verseEnd: 25, note: 'I know that my redeemer liveth' },
      { book: 'Job', chapter: 42, verseStart: 10, verseEnd: 12, note: 'The LORD restores Job twofold' },
    ],
  },
  {
    id: 'ezekiel-dry-bones',
    title: 'Valley of Dry Bones (Ezekiel 37)',
    type: 'bible_story',
    keywords: ['ezekiel', 'bones', 'dry', 'valley', 'sinews', 'breath', 'prophesy', 'army'],
    phrases: ['valley of dry bones', 'can these bones live', 'dry bones live'],
    passages: [
      { book: 'Ezekiel', chapter: 37, verseStart: 1, verseEnd: 5, note: 'Can these bones live? Prophesy to the dry bones' },
    ],
  },
  {
    id: 'nehemiah-wall',
    title: 'Nehemiah Rebuilds Jerusalem’s Wall',
    type: 'bible_story',
    keywords: ['nehemiah', 'wall', 'jerusalem', 'rebuild', 'sanballat', 'tobias', 'cupbearer', 'fifty', 'gates'],
    phrases: ['rebuild the wall', 'joy of the lord is your strength', 'doing a great work'],
    passages: [
      { book: 'Nehemiah', chapter: 6, verseStart: 3, verseEnd: 3, note: 'I am doing a great work, so that I cannot come down' },
      { book: 'Nehemiah', chapter: 8, verseStart: 10, verseEnd: 10, note: 'The joy of the LORD is your strength' },
    ],
  },
  {
    id: 'birth-of-jesus',
    title: 'The Birth of Jesus (Nativity)',
    type: 'bible_story',
    keywords: ['birth', 'born', 'manger', 'bethlehem', 'christmas', 'mary', 'shepherds', 'angels', 'star', 'magi', 'wise', 'emmanuel', 'immanuel', 'virgin'],
    phrases: ['birth of jesus', 'wrapped in swaddling clothes', 'lying in a manger', 'wise men', 'untous a child is born', 'unto us a child is born', 'virgin shall conceive', 'glory to god in the highest'],
    passages: [
      { book: 'Luke', chapter: 2, verseStart: 7, verseEnd: 14, note: 'Jesus laid in a manger; angels announce peace' },
      { book: 'Matthew', chapter: 1, verseStart: 21, verseEnd: 23, note: 'Emmanuel — God with us' },
      { book: 'Matthew', chapter: 2, verseStart: 1, verseEnd: 2, note: 'Wise men follow the star to Bethlehem' },
      { book: 'Isaiah', chapter: 9, verseStart: 6, verseEnd: 6, note: 'Prophecy: Unto us a child is born' },
    ],
  },
  {
    id: 'nicodemus',
    title: 'Jesus and Nicodemus (Born Again)',
    type: 'bible_story',
    keywords: ['nicodemus', 'pharisee', 'night', 'born', 'again', 'water', 'spirit', 'wind', 'serpent'],
    phrases: ['born again', 'came to jesus by night', 'nicodemus'],
    passages: [
      { book: 'John', chapter: 3, verseStart: 3, verseEnd: 7, note: 'Except a man be born again, he cannot see the kingdom of God' },
      { book: 'John', chapter: 3, verseStart: 16, verseEnd: 17, note: 'For God so loved the world' },
    ],
  },
  {
    id: 'woman-at-well',
    title: 'Woman at the Well (Living Water)',
    type: 'bible_story',
    keywords: ['samaritan', 'woman', 'well', 'sychar', 'living', 'water', 'thirst', 'jacob', 'five', 'husbands'],
    phrases: ['woman at the well', 'living water', 'never thirst', 'spirit and in truth'],
    passages: [
      { book: 'John', chapter: 4, verseStart: 10, verseEnd: 14, note: 'Jesus offers living water springing up to everlasting life' },
      { book: 'John', chapter: 4, verseStart: 24, verseEnd: 24, note: 'Worship God in spirit and in truth' },
    ],
  },
  {
    id: 'zacchaeus',
    title: 'Zacchaeus in the Sycamore Tree',
    type: 'bible_story',
    keywords: ['zacchaeus', 'sycamore', 'sycomore', 'tree', 'publican', 'tax', 'collector', 'short', 'jericho', 'stature'],
    phrases: ['zacchaeus', 'sycamore tree', 'sycomore tree', 'salvation come to this house'],
    passages: [
      { book: 'Luke', chapter: 19, verseStart: 4, verseEnd: 9, note: 'Jesus calls Zacchaeus down from the sycomore tree' },
    ],
  },
  {
    id: 'lazarus-raised',
    title: 'Raising of Lazarus from the Dead',
    type: 'bible_story',
    keywords: ['lazarus', 'bethany', 'martha', 'mary', 'four', 'days', 'wept', 'graveclothes', 'come', 'forth'],
    phrases: ['lazarus come forth', 'jesus wept', 'resurrection and the life', 'raising of lazarus'],
    passages: [
      { book: 'John', chapter: 11, verseStart: 25, verseEnd: 26, note: 'I am the resurrection, and the life' },
      { book: 'John', chapter: 11, verseStart: 35, verseEnd: 35, note: 'Jesus wept' },
      { book: 'John', chapter: 11, verseStart: 43, verseEnd: 44, note: 'Lazarus, come forth!' },
    ],
  },
  {
    id: 'blind-bartimaeus',
    title: 'Healing of Blind Bartimaeus',
    type: 'bible_story',
    keywords: ['bartimaeus', 'blind', 'jericho', 'begging', 'mercy', 'thy', 'faith', 'sight', 'garment'],
    phrases: ['blind bartimaeus', 'son of david have mercy on me', 'thy faith hath made thee whole'],
    passages: [
      { book: 'Mark', chapter: 10, verseStart: 46, verseEnd: 52, note: 'Jesus restores blind Bartimaeus’ sight' },
    ],
  },
  {
    id: 'transfiguration',
    title: 'The Transfiguration',
    type: 'bible_story',
    keywords: ['transfigured', 'transfiguration', 'moses', 'elijah', 'elias', 'shining', 'tabernacles', 'cloud', 'high', 'mountain'],
    phrases: ['transfiguration', 'mount of transfiguration', 'raiment became shining', 'hear him'],
    passages: [
      { book: 'Matthew', chapter: 17, verseStart: 1, verseEnd: 5, note: 'Jesus transfigured before Peter, James, and John' },
      { book: 'Mark', chapter: 9, verseStart: 2, verseEnd: 7, note: 'Moses and Elijah appear with Jesus' },
    ],
  },
  {
    id: 'last-supper',
    title: 'The Last Supper & Communion',
    type: 'bible_story',
    keywords: ['supper', 'communion', 'bread', 'cup', 'body', 'blood', 'remembrance', 'new', 'testament', 'passover', 'judas'],
    phrases: ['last supper', 'in remembrance of me', 'this is my body', 'new covenant in my blood'],
    passages: [
      { book: 'Luke', chapter: 22, verseStart: 19, verseEnd: 20, note: 'Jesus institutes the Lord’s Supper' },
      { book: '1 Corinthians', chapter: 11, verseStart: 23, verseEnd: 26, note: 'Paul recounts the communion ordinance' },
    ],
  },
  {
    id: 'crucifixion',
    title: 'The Crucifixion of Jesus',
    type: 'bible_story',
    keywords: ['crucified', 'crucifixion', 'calvary', 'golgotha', 'cross', 'nails', 'finished', 'thieves', 'forsaken', 'veil', 'rent', 'centurion'],
    phrases: ['it is finished', 'father forgive them', 'my god my god why hast thou forsaken me', 'crucifixion of jesus', 'veil of the temple was rent'],
    passages: [
      { book: 'Luke', chapter: 23, verseStart: 33, verseEnd: 34, note: 'Calvary — "Father, forgive them"' },
      { book: 'John', chapter: 19, verseStart: 28, verseEnd: 30, note: '"It is finished"' },
      { book: 'Matthew', chapter: 27, verseStart: 46, verseEnd: 51, note: 'Jesus gives up the ghost; temple veil torn' },
    ],
  },
  {
    id: 'paul-silas-prison',
    title: 'Paul & Silas Singing in Prison',
    type: 'bible_story',
    keywords: ['paul', 'silas', 'philippi', 'prison', 'jailer', 'midnight', 'sang', 'praises', 'earthquake', 'stocks', 'chains'],
    phrases: ['paul and silas', 'at midnight paul and silas', 'what must i do to be saved', 'philippian jailer'],
    passages: [
      { book: 'Acts', chapter: 16, verseStart: 25, verseEnd: 31, note: 'Paul & Silas sing at midnight; jailer saved' },
    ],
  },
  {
    id: 'fruit-of-spirit',
    title: 'Fruit of the Spirit',
    type: 'related_teaching',
    keywords: ['fruit', 'spirit', 'joy', 'peace', 'longsuffering', 'gentleness', 'goodness', 'meekness', 'temperance', 'self-control'],
    phrases: ['fruit of the spirit', 'love joy peace', 'walk in the spirit'],
    passages: [
      { book: 'Galatians', chapter: 5, verseStart: 22, verseEnd: 23, note: 'Love, joy, peace, longsuffering, gentleness, goodness, faith, meekness, temperance' },
    ],
  },
  {
    id: 'faith-hall-of-fame',
    title: 'Hall of Faith (Hebrews 11)',
    type: 'related_teaching',
    keywords: ['hebrews', 'elders', 'evidence', 'unseen', 'abel', 'enoch', 'abraham', 'sarah', 'rahab', 'cloud', 'witnesses'],
    phrases: ['hall of faith', 'great cloud of witnesses', 'without faith it is impossible'],
    passages: [
      { book: 'Hebrews', chapter: 11, verseStart: 1, verseEnd: 6, note: 'Definition of faith and heroes of faith' },
      { book: 'Hebrews', chapter: 12, verseStart: 1, verseEnd: 2, note: 'Looking unto Jesus, the author and finisher of our faith' },
    ],
  },
  {
    id: 'new-heaven-earth',
    title: 'New Heaven & New Earth (Revelation 21)',
    type: 'bible_story',
    keywords: ['revelation', 'new', 'heaven', 'earth', 'jerusalem', 'tears', 'wipe', 'alpha', 'omega', 'throne', 'lamb', 'glass', 'gold'],
    phrases: ['new heaven and a new earth', 'wipe away all tears', 'alpha and omega', 'no more death', 'streets of gold', 'book of life'],
    passages: [
      { book: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 5, note: 'God makes all things new and wipes away every tear' },
      { book: 'Revelation', chapter: 22, verseStart: 12, verseEnd: 13, note: 'I am Alpha and Omega, the beginning and the end' },
    ],
  },
  {
    id: 'noah-ark',
    title: 'Noah and the Ark',
    type: 'bible_story',
    keywords: ['noah', 'ark', 'flood', 'rain', 'gopher', 'rainbow', 'covenant', 'dove', 'olive', 'animals', 'pairs', 'forty', 'deluge'],
    phrases: ['noah building the ark', 'noah built the ark', 'noah and the ark', 'build an ark', 'great flood', 'two by two', 'bow in the cloud', 'forty days and forty nights'],
    passages: [
      { book: 'Genesis', chapter: 6, verseStart: 13, verseEnd: 14, note: 'God commands Noah to build the ark of gopher wood' },
      { book: 'Genesis', chapter: 6, verseStart: 22, verseEnd: 22, note: 'Noah obeys all that God commanded' },
      { book: 'Genesis', chapter: 7, verseStart: 11, verseEnd: 12, note: 'The fountains of the great deep and rain forty days' },
      { book: 'Genesis', chapter: 9, verseStart: 13, verseEnd: 16, note: 'God’s covenant rainbow after the flood' },
    ],
  },
  {
    id: 'abraham-lot-separation',
    title: 'Abram and Lot Separate (Genesis 13)',
    type: 'bible_story',
    keywords: ['abram', 'abraham', 'lot', 'mamre', 'hebron', 'bethel', 'herdsmen', 'sodom', 'plain', 'jordan'],
    phrases: ['abram and lot', 'plain of mamre', 'built there an altar', 'herdmen of abram', 'lift up now thine eyes'],
    passages: [
      { book: 'Genesis', chapter: 13, verseStart: 1, verseEnd: 4, note: 'Abram returns from Egypt to Bethel' },
      { book: 'Genesis', chapter: 13, verseStart: 14, verseEnd: 18, note: 'God’s promise to Abram and the altar at Mamre' },
    ],
  },
  {
    id: 'abraham-isaac',
    title: 'Abraham & Isaac on Mount Moriah',
    type: 'bible_story',
    keywords: ['abraham', 'isaac', 'moriah', 'sacrifice', 'altar', 'ram', 'thicket', 'jehovah', 'jireh', 'burnt', 'offering'],
    phrases: ['god will provide', 'ram caught in a thicket', 'jehovah jireh', 'binding of isaac', 'mount moriah'],
    passages: [
      { book: 'Genesis', chapter: 22, verseStart: 7, verseEnd: 8, note: 'God Himself will provide a lamb' },
      { book: 'Genesis', chapter: 22, verseStart: 12, verseEnd: 14, note: 'The LORD provides a ram — Jehovah-jireh' },
    ],
  },
  {
    id: 'moses-red-sea',
    title: 'Moses Parting the Red Sea',
    type: 'bible_story',
    keywords: ['moses', 'red', 'sea', 'parted', 'parting', 'divided', 'pharaoh', 'egypt', 'egyptians', 'chariots', 'dry', 'ground', 'israel', 'israelites', 'rod', 'staff'],
    phrases: ['parting the red sea', 'parted the red sea', 'moses parted', 'stand still and see', 'salvation of the lord', 'walked on dry ground', 'cross the red sea', 'red sea'],
    passages: [
      { book: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 14, note: 'Fear ye not, stand still, and see the salvation of the LORD' },
      { book: 'Exodus', chapter: 14, verseStart: 21, verseEnd: 22, note: 'Moses stretches out his hand and the waters divide' },
      { book: 'Exodus', chapter: 14, verseStart: 27, verseEnd: 28, note: 'The sea returns over Pharaoh’s army' },
    ],
  },
  {
    id: 'ten-commandments',
    title: 'The Ten Commandments (Mount Sinai)',
    type: 'bible_story',
    keywords: ['commandments', 'sinai', 'tablets', 'moses', 'idols', 'sabbath', 'honor', 'honour', 'steal', 'covet', 'adultery'],
    phrases: ['ten commandments', 'mount sinai', 'no other gods', 'honour thy father and thy mother'],
    passages: [
      { book: 'Exodus', chapter: 20, verseStart: 1, verseEnd: 3, note: 'God speaks the Ten Commandments on Sinai' },
      { book: 'Exodus', chapter: 20, verseStart: 12, verseEnd: 17, note: 'Commands concerning family and neighbors' },
    ],
  },
  {
    id: 'joshua-jericho',
    title: 'Walls of Jericho Fall',
    type: 'bible_story',
    keywords: ['joshua', 'jericho', 'walls', 'trumpet', 'trumpets', 'shout', 'marched', 'seven', 'fell', 'ram', 'horns'],
    phrases: ['walls of jericho', 'march around jericho', 'shout for the lord', 'wall fell down flat'],
    passages: [
      { book: 'Joshua', chapter: 6, verseStart: 15, verseEnd: 16, note: 'On the seventh day, the people shout' },
      { book: 'Joshua', chapter: 6, verseStart: 20, verseEnd: 20, note: 'The wall fell down flat' },
    ],
  },
  {
    id: 'david-and-goliath',
    title: 'David and Goliath',
    type: 'bible_story',
    keywords: ['david', 'goliath', 'shepherd', 'giant', 'philistine', 'philistines', 'sling', 'stone', 'stones', 'battle', 'trusted', 'armor', 'armour', 'elah', 'defeating', 'defeated'],
    phrases: ['david and goliath', 'david defeating goliath', 'david defeated goliath', 'shepherd boy', 'defeated a giant', 'sling and a stone', 'battle is the lord', 'giant philistine', 'five smooth stones'],
    passages: [
      { book: '1 Samuel', chapter: 17, verseStart: 45, verseEnd: 47, note: 'David confronts Goliath in the name of the LORD' },
      { book: '1 Samuel', chapter: 17, verseStart: 49, verseEnd: 50, note: 'David defeats the giant with a sling and stone' },
      { book: '1 Samuel', chapter: 17, verseStart: 40, verseEnd: 40, note: 'David chooses five smooth stones and his sling' },
    ],
  },
  {
    id: 'elijah-baal',
    title: 'Elijah and the Prophets of Baal (Mount Carmel)',
    type: 'bible_story',
    keywords: ['elijah', 'baal', 'carmel', 'prophets', 'altar', 'fire', 'trench', 'water', 'bullock', 'consumed', 'ahab'],
    phrases: ['prophets of baal', 'mount carmel', 'elijah and the prophets', 'god that answereth by fire', 'halt ye between two opinions', 'fire of the lord fell'],
    passages: [
      { book: '1 Kings', chapter: 18, verseStart: 21, verseEnd: 21, note: 'Elijah challenges Israel: choose the LORD or Baal' },
      { book: '1 Kings', chapter: 18, verseStart: 24, verseEnd: 24, note: '"The God that answereth by fire, let him be God"' },
      { book: '1 Kings', chapter: 18, verseStart: 36, verseEnd: 39, note: 'Elijah prays and fire falls from heaven' },
    ],
  },
  {
    id: 'fiery-furnace',
    title: 'Shadrach, Meshach & Abednego (Fiery Furnace)',
    type: 'bible_story',
    keywords: ['shadrach', 'meshach', 'abednego', 'furnace', 'fiery', 'nebuchadnezzar', 'bow', 'statue', 'flames', 'fourth', 'man'],
    phrases: ['fiery furnace', 'burning fiery furnace', 'fourth man in the fire', 'three hebrew boys', 'will not bow'],
    passages: [
      { book: 'Daniel', chapter: 3, verseStart: 17, verseEnd: 18, note: 'Our God is able to deliver us — but if not' },
      { book: 'Daniel', chapter: 3, verseStart: 24, verseEnd: 25, note: 'Four men walking loose in the fire' },
    ],
  },
  {
    id: 'daniel-lions-den',
    title: 'Daniel in the Lions’ Den',
    type: 'bible_story',
    keywords: ['daniel', 'lion', 'lions', 'den', 'darius', 'angel', 'shut', 'mouths', 'prayed', 'window', 'jerusalem', 'sealed', 'decree'],
    phrases: ['lions den', "lion's den", "lions' den", 'daniel in the lions', 'den of lions', 'shut the lions mouths', 'god sent his angel'],
    passages: [
      { book: 'Daniel', chapter: 6, verseStart: 16, verseEnd: 16, note: 'Daniel cast into the den of lions' },
      { book: 'Daniel', chapter: 6, verseStart: 20, verseEnd: 23, note: 'God sent His angel and shut the lions’ mouths' },
      { book: 'Daniel', chapter: 6, verseStart: 10, verseEnd: 10, note: 'Daniel continues praying three times a day' },
    ],
  },
  {
    id: 'jonah-fish',
    title: 'Jonah and the Great Fish',
    type: 'bible_story',
    keywords: ['jonah', 'whale', 'fish', 'nineveh', 'tarshish', 'belly', 'storm', 'overboard', 'swallowed', 'fled'],
    phrases: ['jonah and the whale', 'great fish', 'belly of the fish', 'flee to tarshish', 'three days and three nights'],
    passages: [
      { book: 'Jonah', chapter: 1, verseStart: 17, verseEnd: 17, note: 'The LORD prepared a great fish to swallow Jonah' },
      { book: 'Jonah', chapter: 2, verseStart: 1, verseEnd: 2, note: 'Jonah prays from inside the fish' },
      { book: 'Jonah', chapter: 2, verseStart: 10, verseEnd: 10, note: 'The fish vomits Jonah onto dry land' },
    ],
  },
  {
    id: 'suffering-servant',
    title: 'Prophecy of the Suffering Servant (Isaiah 53)',
    type: 'related_teaching',
    keywords: ['isaiah', 'stripes', 'healed', 'transgressions', 'iniquities', 'bruised', 'wounded', 'lamb', 'slaughter', 'sheep', 'gone', 'astray'],
    phrases: ['by his stripes we are healed', 'wounded for our transgressions', 'all we like sheep have gone astray', 'suffering servant', 'man of sorrows'],
    passages: [
      { book: 'Isaiah', chapter: 53, verseStart: 4, verseEnd: 6, note: 'He was wounded for our transgressions; by His stripes we are healed' },
    ],
  },

  // ============== NEW TESTAMENT STORIES, MIRACLES & PARABLES ==============
  {
    id: 'baptism-of-jesus',
    title: 'Baptism of Jesus',
    type: 'bible_story',
    keywords: ['baptized', 'baptism', 'baptise', 'baptist', 'jordan', 'dove', 'river', 'heaven', 'opened', 'beloved', 'pleased', 'spirit', 'descending'],
    phrases: ['baptism of jesus', 'jesus was baptized', 'jesus baptized', 'jordan river', 'baptized him', 'john baptized', 'descending like a dove', 'beloved son', 'well pleased'],
    passages: [
      { book: 'Matthew', chapter: 3, verseStart: 13, verseEnd: 17, note: 'Matthew — Jesus baptized by John at the Jordan' },
      { book: 'Mark', chapter: 1, verseStart: 9, verseEnd: 11, note: 'Mark — Baptism of Jesus and voice from heaven' },
      { book: 'Luke', chapter: 3, verseStart: 21, verseEnd: 22, note: 'Luke — Holy Ghost descends in bodily shape like a dove' },
    ],
  },
  {
    id: 'feeding-5000',
    title: 'Jesus Feeding the Five Thousand',
    type: 'bible_story',
    keywords: ['five', 'thousand', 'loaves', 'fishes', 'fish', 'bread', 'baskets', 'boy', 'lad', 'barley', 'multitude', 'fed', 'feeding', 'twelve', 'fragments', 'hungry'],
    phrases: ['feeding the five thousand', 'feeding five thousand', 'fed five thousand', 'five loaves and two fish', 'five loaves and two fishes', 'twelve baskets', 'five thousand men', 'little boy lunch'],
    passages: [
      { book: 'Matthew', chapter: 14, verseStart: 13, verseEnd: 21, note: 'Matthew — Jesus multiplies five loaves and two fishes' },
      { book: 'Mark', chapter: 6, verseStart: 30, verseEnd: 44, note: 'Mark — Multitude eats and fills twelve baskets' },
      { book: 'Luke', chapter: 9, verseStart: 10, verseEnd: 17, note: 'Luke — Feeding of the five thousand at Bethsaida' },
      { book: 'John', chapter: 6, verseStart: 1, verseEnd: 14, note: 'John — Lad with five barley loaves and two small fishes' },
    ],
  },
  {
    id: 'walks-on-water',
    title: 'Jesus Walks on Water',
    type: 'bible_story',
    keywords: ['peter', 'water', 'walked', 'walking', 'waves', 'sinking', 'sink', 'galilee', 'fourth', 'watch', 'boat', 'ship'],
    phrases: ['walked on water', 'walking on the water', 'walks on water', 'peter walked on', 'lord save me', 'little faith'],
    passages: [
      { book: 'Matthew', chapter: 14, verseStart: 22, verseEnd: 33, note: 'Jesus walks on the sea and saves sinking Peter' },
    ],
  },
  {
    id: 'calms-the-storm',
    title: 'Jesus Calms the Storm',
    type: 'bible_story',
    keywords: ['storm', 'tempest', 'wind', 'waves', 'sea', 'boat', 'ship', 'disciples', 'frightened', 'afraid', 'asleep', 'calm', 'still', 'rebuked'],
    phrases: ['calmed the storm', 'calms the storm', 'wind and the sea', 'peace be still', 'disciples were frightened', 'great calm', 'winds and the waves', 'obey him', 'commanded the wind'],
    passages: [
      { book: 'Matthew', chapter: 8, verseStart: 23, verseEnd: 27, note: 'Matthew — Jesus rebukes the winds and the sea' },
      { book: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41, note: 'Mark — "Peace, be still" during the storm' },
      { book: 'Luke', chapter: 8, verseStart: 22, verseEnd: 25, note: 'Luke — Jesus calms the raging water' },
    ],
  },
  {
    id: 'good-samaritan',
    title: 'Parable of the Good Samaritan',
    type: 'bible_story',
    keywords: ['samaritan', 'wounded', 'stranger', 'thieves', 'robbed', 'priest', 'levite', 'compassion', 'jericho', 'neighbor', 'neighbour', 'inn', 'ignored'],
    phrases: ['good samaritan', 'wounded stranger', 'passed by on the other side', 'fell among thieves', 'bound up his wounds', 'helped a wounded', 'who is my neighbor'],
    passages: [
      { book: 'Luke', chapter: 10, verseStart: 30, verseEnd: 34, note: 'Good Samaritan — compassion for the wounded traveler' },
      { book: 'Luke', chapter: 10, verseStart: 37, verseEnd: 37, note: '"Go, and do thou likewise"' },
    ],
  },
  {
    id: 'prodigal-son',
    title: 'Parable of the Prodigal Son',
    type: 'bible_story',
    keywords: ['prodigal', 'father', 'ran', 'lost', 'found', 'son', 'compassion', 'returned', 'home', 'embraced', 'kissed', 'ring', 'robe', 'calf', 'swine', 'inheritance', 'younger'],
    phrases: ['prodigal son', 'was lost and is found', 'ran to his son', 'dead and is alive again', 'came back to his father', 'fatted calf', 'far country'],
    passages: [
      { book: 'Luke', chapter: 15, verseStart: 11, verseEnd: 32, note: 'Complete parable of the Prodigal Son and forgiving father' },
    ],
  },
  {
    id: 'lost-sheep',
    title: 'Parable of the Lost Sheep',
    type: 'bible_story',
    keywords: ['ninety', 'nine', 'hundred', 'sheep', 'wilderness', 'lost', 'rejoice', 'shoulders', 'shepherd'],
    phrases: ['lost sheep', 'leave the ninety-nine', 'ninety and nine', 'found my sheep'],
    passages: [
      { book: 'Luke', chapter: 15, verseStart: 4, verseEnd: 7, note: 'Joy in heaven over one sinner that repenteth' },
    ],
  },
  {
    id: 'resurrection',
    title: 'The Resurrection of Jesus',
    type: 'bible_story',
    keywords: ['resurrection', 'risen', 'easter', 'tomb', 'empty', 'grave', 'alive', 'third', 'day', 'sepulchre', 'stone', 'rolled', 'mary', 'magdalene'],
    phrases: ['resurrection of jesus', 'he is risen', 'empty tomb', 'rose from the dead', 'not here', 'conquered death', 'rolled away the stone', 'third day he rose'],
    passages: [
      { book: 'Matthew', chapter: 28, verseStart: 1, verseEnd: 10, note: 'Matthew — Angel announces "He is risen"' },
      { book: 'Mark', chapter: 16, verseStart: 1, verseEnd: 8, note: 'Mark — Women find the empty tomb' },
      { book: 'Luke', chapter: 24, verseStart: 1, verseEnd: 12, note: 'Luke — "Why seek ye the living among the dead?"' },
      { book: 'John', chapter: 20, verseStart: 1, verseEnd: 18, note: 'John — Mary Magdalene sees the risen Lord' },
    ],
  },
  {
    id: 'pentecost',
    title: 'Day of Pentecost & Holy Spirit',
    type: 'bible_story',
    keywords: ['pentecost', 'holy', 'spirit', 'ghost', 'tongues', 'upper', 'room', 'filled', 'power', 'witnesses', 'comforter', 'rushing', 'mighty'],
    phrases: ['holy spirit', 'holy ghost', 'day of pentecost', 'filled with the spirit', 'receive power', 'cloven tongues', 'mighty wind'],
    passages: [
      { book: 'Acts', chapter: 2, verseStart: 1, verseEnd: 4, note: 'Outpouring of the Holy Spirit at Pentecost' },
      { book: 'Acts', chapter: 1, verseStart: 8, verseEnd: 8, note: 'Promise of power through the Holy Spirit' },
    ],
  },
  {
    id: 'damascus-road',
    title: 'Conversion of Saul / Paul on the Road to Damascus',
    type: 'bible_story',
    keywords: ['saul', 'damascus', 'persecutest', 'blind', 'light', 'ananias', 'scales', 'conversion'],
    phrases: ['road to damascus', 'saul saul why persecutest', 'scales fell from his eyes'],
    passages: [
      { book: 'Acts', chapter: 9, verseStart: 3, verseEnd: 6, note: 'A light from heaven shines around Saul near Damascus' },
      { book: 'Acts', chapter: 9, verseStart: 17, verseEnd: 18, note: 'Ananias lays hands on Saul and he receives sight' },
    ],
  },
  {
    id: 'armor-of-god',
    title: 'The Armor of God',
    type: 'related_teaching',
    keywords: ['armor', 'armour', 'shield', 'sword', 'helmet', 'breastplate', 'belt', 'righteousness', 'principalities', 'ephesians', 'wrestle'],
    phrases: ['armor of god', 'armour of god', 'shield of faith', 'sword of the spirit', 'helmet of salvation', 'breastplate of righteousness', 'whole armour'],
    passages: [
      { book: 'Ephesians', chapter: 6, verseStart: 10, verseEnd: 18, note: 'Put on the whole armour of God' },
    ],
  },
  {
    id: 'beatitudes',
    title: 'The Beatitudes (Sermon on the Mount)',
    type: 'related_teaching',
    keywords: ['beatitudes', 'blessed', 'poor', 'spirit', 'mourn', 'meek', 'merciful', 'peacemakers', 'pure', 'heart', 'persecuted'],
    phrases: ['sermon on the mount', 'poor in spirit', 'pure in heart', 'blessed are the', 'inherit the earth'],
    passages: [
      { book: 'Matthew', chapter: 5, verseStart: 3, verseEnd: 12, note: 'Beatitudes taught by Jesus on the mount' },
    ],
  },
  {
    id: 'lords-prayer',
    title: 'The Lord’s Prayer',
    type: 'related_teaching',
    keywords: ['hallowed', 'kingdom', 'bread', 'debtors', 'temptation', 'deliver', 'trespasses'],
    phrases: ['our father', 'hallowed be thy name', 'daily bread', 'thy kingdom come', 'lead us not into temptation'],
    passages: [
      { book: 'Matthew', chapter: 6, verseStart: 9, verseEnd: 13, note: 'Jesus teaches the disciples how to pray' },
    ],
  },
  {
    id: 'forgiveness',
    title: 'Forgiveness & Confession',
    type: 'related_teaching',
    keywords: ['forgive', 'forgiveness', 'forgiving', 'pardon', 'confess', 'mercy', 'sins', 'cleanse', 'seventy', 'reconcile'],
    phrases: ['forgive one another', 'seventy times seven', 'confess our sins', 'forgive us'],
    passages: [
      { book: 'Ephesians', chapter: 4, verseStart: 32, verseEnd: 32, note: 'Forgiving one another as God forgave us' },
      { book: '1 John', chapter: 1, verseStart: 9, verseEnd: 9, note: 'Faithful and just to forgive confessed sin' },
      { book: 'Matthew', chapter: 18, verseStart: 21, verseEnd: 22, note: 'Forgiving seventy times seven' },
      { book: 'Colossians', chapter: 3, verseStart: 13, verseEnd: 13, note: 'Forbearing and forgiving one another' },
    ],
  },
  {
    id: 'faith',
    title: 'Faith & Trust in God',
    type: 'related_teaching',
    keywords: ['faith', 'believe', 'trust', 'confidence', 'unseen', 'substance', 'evidence', 'depend'],
    phrases: ['walk by faith', 'without faith', 'trust in the lord', 'lean not on your own', 'substance of things hoped for'],
    passages: [
      { book: 'Hebrews', chapter: 11, verseStart: 1, verseEnd: 1, note: 'Definition of biblical faith' },
      { book: 'Hebrews', chapter: 11, verseStart: 6, verseEnd: 6, note: 'Impossible to please God without faith' },
      { book: 'Proverbs', chapter: 3, verseStart: 5, verseEnd: 6, note: 'Trust in the LORD with all thine heart' },
    ],
  },
  {
    id: 'salvation-grace',
    title: 'Salvation & Grace',
    type: 'related_teaching',
    keywords: ['salvation', 'saved', 'grace', 'gospel', 'eternal', 'redemption', 'gift', 'condemnation', 'sinner', 'cross'],
    phrases: ['saved by grace', 'gift of god', 'eternal life', 'no condemnation', 'born again', 'died for us', 'wages of sin'],
    passages: [
      { book: 'Ephesians', chapter: 2, verseStart: 8, verseEnd: 9, note: 'Saved by grace through faith, the gift of God' },
      { book: 'John', chapter: 3, verseStart: 16, verseEnd: 17, note: 'God sent His Son so the world might be saved' },
      { book: 'Romans', chapter: 6, verseStart: 23, verseEnd: 23, note: 'Gift of God is eternal life' },
      { book: 'Romans', chapter: 5, verseStart: 8, verseEnd: 8, note: 'While we were yet sinners, Christ died for us' },
    ],
  },
  {
    id: 'repentance',
    title: 'Repentance & Renewal',
    type: 'related_teaching',
    keywords: ['repent', 'repentance', 'renew', 'clean', 'heart', 'transform', 'transformed', 'creature'],
    phrases: ['clean heart', 'new creation', 'new creature', 'renewing of your mind', 'turn from sin'],
    passages: [
      { book: 'Acts', chapter: 2, verseStart: 38, verseEnd: 38, note: 'Call to repent and receive the Holy Spirit' },
      { book: 'Psalms', chapter: 51, verseStart: 10, verseEnd: 10, note: 'Prayer for a clean heart and renewed spirit' },
      { book: '2 Corinthians', chapter: 5, verseStart: 17, verseEnd: 17, note: 'In Christ, a new creation' },
      { book: 'Romans', chapter: 12, verseStart: 2, verseEnd: 2, note: 'Transformed by the renewing of the mind' },
    ],
  },
  {
    id: 'prayer',
    title: 'Prayer & Anxiety',
    type: 'related_teaching',
    keywords: ['pray', 'prayer', 'praying', 'anxious', 'anxiety', 'worry', 'supplication', 'thanksgiving', 'wisdom'],
    phrases: ['be anxious for nothing', 'peace of god', 'lack wisdom', 'let him ask of god', 'bring it to god'],
    passages: [
      { book: 'Philippians', chapter: 4, verseStart: 6, verseEnd: 7, note: 'Prayer with thanksgiving and the peace of God' },
      { book: 'James', chapter: 1, verseStart: 5, verseEnd: 5, note: 'Ask God for wisdom liberally' },
    ],
  },
  {
    id: 'love',
    title: 'God’s Love & Charity',
    type: 'related_teaching',
    keywords: ['love', 'charity', 'kind', 'patient', 'envious', 'greatest', 'compassion', 'separate'],
    phrases: ['god is love', 'love is patient', 'greatest of these is love', 'separate us from the love', 'charity never faileth'],
    passages: [
      { book: '1 Corinthians', chapter: 13, verseStart: 4, verseEnd: 8, note: 'Description of enduring biblical love' },
      { book: '1 Corinthians', chapter: 13, verseStart: 13, verseEnd: 13, note: 'Faith, hope, and love — greatest is love' },
      { book: '1 John', chapter: 4, verseStart: 8, verseEnd: 8, note: 'God is love' },
      { book: 'Romans', chapter: 8, verseStart: 38, verseEnd: 39, note: 'Nothing can separate us from God’s love' },
    ],
  },
  {
    id: 'obedience',
    title: 'Obedience to God’s Word',
    type: 'related_teaching',
    keywords: ['obey', 'obedience', 'doers', 'hearers', 'commandments', 'keep', 'hearken', 'submission'],
    phrases: ['doers of the word', 'if ye love me', 'keep my commandments', 'obedience is better than sacrifice'],
    passages: [
      { book: 'James', chapter: 1, verseStart: 22, verseEnd: 22, note: 'Be doers of the word, not hearers only' },
      { book: 'John', chapter: 14, verseStart: 15, verseEnd: 15, note: 'If ye love me, keep my commandments' },
      { book: '1 Samuel', chapter: 15, verseStart: 22, verseEnd: 22, note: 'To obey is better than sacrifice' },
    ],
  },
  {
    id: 'promises-strength',
    title: 'God’s Promises, Comfort & Strength',
    type: 'related_teaching',
    keywords: ['promise', 'promises', 'strength', 'weary', 'rest', 'comfort', 'refuge', 'shepherd', 'courage', 'plans', 'future', 'supply'],
    phrases: ['renew their strength', 'mount up with wings', 'heavy laden', 'give you rest', 'all things work together', 'do all things through christ', 'thoughts of peace', 'supply all your need', 'fear not', 'if god be for us', 'lord is my shepherd'],
    passages: [
      { book: 'Isaiah', chapter: 40, verseStart: 31, verseEnd: 31, note: 'Renewed strength waiting on the LORD' },
      { book: 'Romans', chapter: 8, verseStart: 28, verseEnd: 28, note: 'All things work together for good' },
      { book: 'Philippians', chapter: 4, verseStart: 13, verseEnd: 13, note: 'Strength through Christ' },
      { book: 'Jeremiah', chapter: 29, verseStart: 11, verseEnd: 11, note: 'Plans of peace and hope' },
      { book: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30, note: 'Rest for the weary and heavy laden' },
      { book: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6, note: 'The LORD is my shepherd' },
    ],
  },
];
