import type { DetectionType } from '../types/app';

// Semantic biblical knowledge graph mapping stories, miracles, parables, characters,
// and doctrinal themes directly to verified scripture passages in our database.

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
  {
    id: 'creation',
    title: 'Creation of the World',
    type: 'bible_story',
    keywords: ['creation', 'created', 'beginning', 'heavens', 'earth', 'light', 'darkness', 'void', 'genesis'],
    phrases: ['in the beginning', 'created the heavens', 'created the heaven', 'let there be light', 'god created man', 'made in his image'],
    passages: [
      { book: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 3, note: 'Creation account — heavens, earth, and light' },
      { book: 'Genesis', chapter: 1, verseStart: 27, verseEnd: 27, note: 'Humanity created in the image of God' },
      { book: 'John', chapter: 1, verseStart: 1, verseEnd: 1, note: 'The Word present at creation' },
    ],
  },
  {
    id: 'baptism-of-jesus',
    title: 'Baptism of Jesus',
    type: 'bible_story',
    keywords: ['baptized', 'baptism', 'baptise', 'jordan', 'dove', 'john', 'river', 'heaven', 'opened', 'beloved', 'pleased'],
    phrases: ['jordan river', 'baptized him', 'john baptized', 'descending like a dove', 'beloved son', 'well pleased'],
    passages: [
      { book: 'Matthew', chapter: 3, verseStart: 13, verseEnd: 17, note: 'Gospel of Matthew — Jesus baptized by John at the Jordan' },
      { book: 'Mark', chapter: 1, verseStart: 9, verseEnd: 11, note: 'Gospel of Mark — Baptism of Jesus and voice from heaven' },
      { book: 'Luke', chapter: 3, verseStart: 21, verseEnd: 22, note: 'Gospel of Luke — Spirit descending like a dove' },
      { book: 'John', chapter: 1, verseStart: 29, verseEnd: 34, note: 'Gospel of John — John testifies of the Lamb of God' },
    ],
  },
  {
    id: 'david-and-goliath',
    title: 'David and Goliath',
    type: 'bible_story',
    keywords: ['david', 'goliath', 'shepherd', 'giant', 'philistine', 'sling', 'stone', 'battle', 'trusted', 'armor'],
    phrases: ['shepherd boy', 'defeated a giant', 'sling and a stone', 'david and goliath', 'battle is the lord', 'giant philistine'],
    passages: [
      { book: '1 Samuel', chapter: 17, verseStart: 45, verseEnd: 47, note: 'David confronts Goliath in the name of the LORD' },
      { book: '1 Samuel', chapter: 17, verseStart: 49, verseEnd: 50, note: 'David defeats the giant with a sling and stone' },
    ],
  },
  {
    id: 'calms-the-storm',
    title: 'Jesus Calms the Storm',
    type: 'bible_story',
    keywords: ['storm', 'tempest', 'wind', 'waves', 'sea', 'boat', 'ship', 'disciples', 'frightened', 'afraid', 'asleep', 'calm', 'still'],
    phrases: ['calmed the storm', 'wind and the sea', 'peace be still', 'disciples were frightened', 'great calm', 'winds and the waves', 'obey him'],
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
    keywords: ['samaritan', 'wounded', 'stranger', 'thieves', 'robbed', 'priest', 'compassion', 'jericho', 'neighbor', 'neighbour', 'inn', 'ignored'],
    phrases: ['good samaritan', 'wounded stranger', 'passed by on the other side', 'fell among thieves', 'bound up his wounds', 'helped a wounded'],
    passages: [
      { book: 'Luke', chapter: 10, verseStart: 30, verseEnd: 34, note: 'Good Samaritan — compassion for the wounded traveler' },
      { book: 'Luke', chapter: 10, verseStart: 37, verseEnd: 37, note: '"Go, and do thou likewise"' },
    ],
  },
  {
    id: 'prodigal-son',
    title: 'Parable of the Prodigal Son',
    type: 'bible_story',
    keywords: ['prodigal', 'father', 'ran', 'lost', 'found', 'son', 'compassion', 'returned', 'home', 'embraced', 'kissed'],
    phrases: ['prodigal son', 'was lost and is found', 'ran to his son', 'dead and is alive again', 'came back to his father'],
    passages: [
      { book: 'Luke', chapter: 15, verseStart: 20, verseEnd: 24, note: 'The father welcomes back the lost son' },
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
    keywords: ['father', 'hallowed', 'kingdom', 'bread', 'debtors', 'temptation', 'deliver', 'evil'],
    phrases: ['our father', 'hallowed be thy name', 'daily bread', 'thy kingdom come', 'lead us not into temptation'],
    passages: [
      { book: 'Matthew', chapter: 6, verseStart: 9, verseEnd: 13, note: 'Jesus teaches the disciples how to pray' },
    ],
  },
  {
    id: 'resurrection',
    title: 'The Resurrection & Empty Tomb',
    type: 'bible_story',
    keywords: ['resurrection', 'risen', 'easter', 'tomb', 'empty', 'grave', 'alive', 'third', 'day'],
    phrases: ['he is risen', 'empty tomb', 'rose from the dead', 'not here', 'conquered death'],
    passages: [
      { book: 'Matthew', chapter: 28, verseStart: 6, verseEnd: 6, note: '"He is not here: for he is risen"' },
      { book: 'Romans', chapter: 10, verseStart: 9, verseEnd: 9, note: 'Belief in Christ’s resurrection brings salvation' },
    ],
  },
  {
    id: 'pentecost',
    title: 'Day of Pentecost & Holy Spirit',
    type: 'bible_story',
    keywords: ['pentecost', 'holy', 'spirit', 'ghost', 'tongues', 'upper', 'room', 'filled', 'power', 'witnesses', 'comforter'],
    phrases: ['holy spirit', 'holy ghost', 'day of pentecost', 'filled with the spirit', 'receive power'],
    passages: [
      { book: 'Acts', chapter: 2, verseStart: 1, verseEnd: 4, note: 'Outpouring of the Holy Spirit at Pentecost' },
      { book: 'Acts', chapter: 1, verseStart: 8, verseEnd: 8, note: 'Promise of power through the Holy Spirit' },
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
    keywords: ['faith', 'believe', 'trust', 'confidence', 'unseen', 'hope', 'substance', 'evidence', 'depend'],
    phrases: ['walk by faith', 'without faith', 'trust in the lord', 'lean not on your own'],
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
    keywords: ['salvation', 'saved', 'grace', 'gospel', 'eternal', 'redemption', 'gift', 'condemnation', 'sinner', 'cross', 'died'],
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
    keywords: ['repent', 'repentance', 'turn', 'renew', 'clean', 'heart', 'transform', 'transformed', 'new', 'creature', 'change'],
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
    keywords: ['pray', 'prayer', 'praying', 'anxious', 'anxiety', 'worry', 'supplication', 'thanksgiving', 'ask', 'wisdom', 'peace'],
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
    keywords: ['love', 'charity', 'kind', 'patient', 'envious', 'greatest', 'compassion', 'beloved', 'separate'],
    phrases: ['god is love', 'love is patient', 'greatest of these is love', 'separate us from the love', 'charity never faileth'],
    passages: [
      { book: '1 Corinthians', chapter: 13, verseStart: 4, verseEnd: 8, note: 'Description of enduring biblical love' },
      { book: '1 Corinthians', chapter: 13, verseStart: 13, verseEnd: 13, note: 'Faith, hope, and love — greatest is love' },
      { book: '1 John', chapter: 4, verseStart: 8, verseEnd: 8, note: 'God is love' },
      { book: 'Romans', chapter: 8, verseStart: 38, verseEnd: 39, note: 'Nothing can separate us from God’s love' },
    ],
  },
  {
    id: 'promises-strength',
    title: 'God’s Promises, Comfort & Strength',
    type: 'related_teaching',
    keywords: ['promise', 'promises', 'strength', 'weary', 'rest', 'comfort', 'refuge', 'shepherd', 'fear', 'courage', 'plans', 'hope', 'future', 'help', 'supply', 'needs'],
    phrases: ['renew their strength', 'mount up with wings', 'heavy laden', 'give you rest', 'all things work together', 'do all things through christ', 'thoughts of peace', 'supply all your need', 'fear not', 'if god be for us'],
    passages: [
      { book: 'Isaiah', chapter: 40, verseStart: 31, verseEnd: 31, note: 'Renewed strength waiting on the LORD' },
      { book: 'Romans', chapter: 8, verseStart: 28, verseEnd: 28, note: 'All things work together for good' },
      { book: 'Philippians', chapter: 4, verseStart: 13, verseEnd: 13, note: 'Strength through Christ' },
      { book: 'Jeremiah', chapter: 29, verseStart: 11, verseEnd: 11, note: 'Plans of peace and hope' },
      { book: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30, note: 'Rest for the weary and heavy laden' },
      { book: 'Joshua', chapter: 1, verseStart: 9, verseEnd: 9, note: 'Be strong and courageous' },
    ],
  },
  {
    id: 'spiritual-warfare',
    title: 'Armor of God & Fruit of the Spirit',
    type: 'related_teaching',
    keywords: ['armor', 'armour', 'devil', 'enemy', 'warfare', 'stand', 'fruit', 'joy', 'gentleness', 'goodness', 'meekness', 'temperance', 'self-control', 'obedience'],
    phrases: ['armor of god', 'whole armour', 'fruit of the spirit', 'obey', 'abide in me'],
    passages: [
      { book: 'Ephesians', chapter: 6, verseStart: 11, verseEnd: 11, note: 'Put on the whole armor of God' },
      { book: 'Galatians', chapter: 5, verseStart: 22, verseEnd: 23, note: 'Fruit of the Spirit' },
      { book: 'John', chapter: 15, verseStart: 5, verseEnd: 5, note: 'Abiding in Christ the vine' },
    ],
  },
  {
    id: 'heaven-healing',
    title: 'Healing & Eternal Hope',
    type: 'related_teaching',
    keywords: ['healing', 'healed', 'stripes', 'wounded', 'tears', 'heaven', 'eternity', 'pain', 'sorrow', 'crying'],
    phrases: ['by his stripes', 'wipe away all tears', 'no more death', 'no more pain'],
    passages: [
      { book: 'Revelation', chapter: 21, verseStart: 4, verseEnd: 4, note: 'God wipes away every tear — eternal hope' },
      { book: 'Isaiah', chapter: 53, verseStart: 5, verseEnd: 5, note: 'Wounded for our transgressions; healed by His stripes' },
    ],
  },
];
