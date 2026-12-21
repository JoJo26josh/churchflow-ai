import type { BibleVerse } from '../types/app';

// Public-domain King James Version (1769 Oxford Standard text) curated starter database.
// Covers classic church passages and every story/concept index anchor.
// Operators can import full Bible translations (JSON / CSV / TXT) inside Translations.

type SeedRow = [book: string, chapter: number, verse: number, text: string];

const KJV_ROWS: SeedRow[] = [
  // Creation (Genesis 1)
  ['Genesis', 1, 1, 'In the beginning God created the heaven and the earth.'],
  ['Genesis', 1, 2, 'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.'],
  ['Genesis', 1, 3, 'And God said, Let there be light: and there was light.'],
  ['Genesis', 1, 4, 'And God saw the light, that it was good: and God divided the light from the darkness.'],
  ['Genesis', 1, 5, 'And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.'],
  ['Genesis', 1, 27, 'So God created man in his own image, in the image of God created he him; male and female created he them.'],

  // Exodus & Courage
  ['Exodus', 14, 14, 'The LORD shall fight for you, and ye shall hold your peace.'],
  ['Joshua', 1, 9, 'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.'],

  // David and Goliath (1 Samuel 17)
  ['1 Samuel', 17, 45, 'Then said David to the Philistine, Thou comest to me with a sword, and with a spear, and with a shield: but I come to thee in the name of the LORD of hosts, the God of the armies of Israel, whom thou hast defied.'],
  ['1 Samuel', 17, 46, 'This day will the LORD deliver thee into mine hand; and I will smite thee, and take thine head from thee; and I will give the carcases of the host of the Philistines this day unto the fowls of the air, and to the wild beasts of the earth; that all the earth may know that there is a God in Israel.'],
  ['1 Samuel', 17, 47, 'And all this assembly shall know that the LORD saveth not with sword and spear: for the battle is the LORD’s, and he will give you into our hands.'],
  ['1 Samuel', 17, 49, 'And David put his hand in his bag, and took thence a stone, and slang it, and smote the Philistine in his forehead, that the stone sunk into his forehead; and he fell upon his face to the earth.'],
  ['1 Samuel', 17, 50, 'So David prevailed over the Philistine with a sling and with a stone, and smote the Philistine, and slew him; but there was no sword in the hand of David.'],

  // Psalms
  ['Psalms', 23, 1, 'The LORD is my shepherd; I shall not want.'],
  ['Psalms', 23, 2, 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.'],
  ['Psalms', 23, 3, 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.'],
  ['Psalms', 23, 4, 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.'],
  ['Psalms', 23, 5, 'Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.'],
  ['Psalms', 23, 6, 'Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever.'],
  ['Psalms', 46, 1, 'God is our refuge and strength, a very present help in trouble.'],
  ['Psalms', 46, 10, 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.'],
  ['Psalms', 51, 10, 'Create in me a clean heart, O God; and renew a right spirit within me.'],
  ['Psalms', 91, 1, 'He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty.'],
  ['Psalms', 91, 2, 'I will say of the LORD, He is my refuge and my fortress: my God; in him will I trust.'],
  ['Psalms', 121, 1, 'I will lift up mine eyes unto the hills, from whence cometh my help.'],
  ['Psalms', 121, 2, 'My help cometh from the LORD, which made heaven and earth.'],

  // Proverbs & Prophets
  ['Proverbs', 3, 5, 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.'],
  ['Proverbs', 3, 6, 'In all thy ways acknowledge him, and he shall direct thy paths.'],
  ['Isaiah', 40, 31, 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.'],
  ['Isaiah', 41, 10, 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.'],
  ['Isaiah', 53, 5, 'But he was wounded for our transgressions, he was bruised for our iniquities: the chastisement of our peace was upon him; and with his stripes we are healed.'],
  ['Jeremiah', 29, 11, 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.'],

  // Matthew — Baptism of Jesus (3:13-17)
  ['Matthew', 3, 13, 'Then cometh Jesus from Galilee to Jordan unto John, to be baptized of him.'],
  ['Matthew', 3, 14, 'But John forbad him, saying, I have need to be baptized of thee, and comest thou to me?'],
  ['Matthew', 3, 15, 'And Jesus answering said unto him, Suffer it to be so now: for thus it becometh us to fulfil all righteousness. Then he suffered him.'],
  ['Matthew', 3, 16, 'And Jesus, when he was baptized, went up straightway out of the water: and, lo, the heavens were opened unto him, and he saw the Spirit of God descending like a dove, and lighting upon him:'],
  ['Matthew', 3, 17, 'And lo a voice from heaven, saying, This is my beloved Son, in whom I am well pleased.'],

  // Matthew — Beatitudes (5:3-12)
  ['Matthew', 5, 3, 'Blessed are the poor in spirit: for theirs is the kingdom of heaven.'],
  ['Matthew', 5, 4, 'Blessed are they that mourn: for they shall be comforted.'],
  ['Matthew', 5, 5, 'Blessed are the meek: for they shall inherit the earth.'],
  ['Matthew', 5, 6, 'Blessed are they which do hunger and thirst after righteousness: for they shall be filled.'],
  ['Matthew', 5, 7, 'Blessed are the merciful: for they shall obtain mercy.'],
  ['Matthew', 5, 8, 'Blessed are the pure in heart: for they shall see God.'],
  ['Matthew', 5, 9, 'Blessed are the peacemakers: for they shall be called the children of God.'],
  ['Matthew', 5, 10, 'Blessed are they which are persecuted for righteousness’ sake: for theirs is the kingdom of heaven.'],
  ['Matthew', 5, 11, 'Blessed are ye, when men shall revile you, and persecute you, and shall say all manner of evil against you falsely, for my sake.'],
  ['Matthew', 5, 12, 'Rejoice, and be exceeding glad: for great is your reward in heaven: for so persecuted they the prophets which were before you.'],

  // Matthew — Lord's Prayer (6:9-13)
  ['Matthew', 6, 9, 'After this manner therefore pray ye: Our Father which art in heaven, Hallowed be thy name.'],
  ['Matthew', 6, 10, 'Thy kingdom come. Thy will be done in earth, as it is in heaven.'],
  ['Matthew', 6, 11, 'Give us this day our daily bread.'],
  ['Matthew', 6, 12, 'And forgive us our debts, as we forgive our debtors.'],
  ['Matthew', 6, 13, 'And lead us not into temptation, but deliver us from evil: For thine is the kingdom, and the power, and the glory, for ever. Amen.'],

  // Matthew — Jesus Calms the Storm (8:23-27)
  ['Matthew', 8, 23, 'And when he was entered into a ship, his disciples followed him.'],
  ['Matthew', 8, 24, 'And, behold, there arose a great tempest in the sea, insomuch that the ship was covered with the waves: but he was asleep.'],
  ['Matthew', 8, 25, 'And his disciples came to him, and awoke him, saying, Lord, save us: we perish.'],
  ['Matthew', 8, 26, 'And he saith unto them, Why are ye fearful, O ye of little faith? Then he arose, and rebuked the winds and the sea; and there was a great calm.'],
  ['Matthew', 8, 27, 'But the men marvelled, saying, What manner of man is this, that even the winds and the sea obey him!'],

  // Matthew — Rest, Forgiveness, Resurrection, Great Commission
  ['Matthew', 11, 28, 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.'],
  ['Matthew', 11, 29, 'Take my yoke upon you, and learn of me; for I am meek and lowly in heart: and ye shall find rest unto your souls.'],
  ['Matthew', 11, 30, 'For my yoke is easy, and my burden is light.'],
  ['Matthew', 18, 21, 'Then came Peter to him, and said, Lord, how oft shall my brother sin against me, and I forgive him? till seven times?'],
  ['Matthew', 18, 22, 'Jesus saith unto him, I say not unto thee, Until seven times: but, Until seventy times seven.'],
  ['Matthew', 28, 6, 'He is not here: for he is risen, as he said. Come, see the place where the Lord lay.'],
  ['Matthew', 28, 19, 'Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost:'],
  ['Matthew', 28, 20, 'Teaching them to observe all things whatsoever I have commanded you: and, lo, I am with you alway, even unto the end of the world. Amen.'],

  // Mark — Baptism (1:9-11) & Storm (4:35-41)
  ['Mark', 1, 9, 'And it came to pass in those days, that Jesus came from Nazareth of Galilee, and was baptized of John in Jordan.'],
  ['Mark', 1, 10, 'And straightway coming up out of the water, he saw the heavens opened, and the Spirit like a dove descending upon him:'],
  ['Mark', 1, 11, 'And there came a voice from heaven, saying, Thou art my beloved Son, in whom I am well pleased.'],
  ['Mark', 4, 35, 'And the same day, when the even was come, he saith unto them, Let us pass over unto the other side.'],
  ['Mark', 4, 37, 'And there arose a great storm of wind, and the waves beat into the ship, so that it was now full.'],
  ['Mark', 4, 38, 'And he was in the hinder part of the ship, asleep on a pillow: and they awake him, and say unto him, Master, carest thou not that we perish?'],
  ['Mark', 4, 39, 'And he arose, and rebuked the wind, and said unto the sea, Peace, be still. And the wind ceased, and there was a great calm.'],
  ['Mark', 4, 40, 'And he said unto them, Why are ye so fearful? how is it that ye have no faith?'],
  ['Mark', 4, 41, 'And they feared exceedingly, and said one to another, What manner of man is this, that even the wind and the sea obey him?'],

  // Luke — Baptism (3:21-22), Storm (8:22-25), Good Samaritan (10:25-37), Prodigal Son (15)
  ['Luke', 3, 21, 'Now when all the people were baptized, it came to pass, that Jesus also being baptized, and praying, the heaven was opened,'],
  ['Luke', 3, 22, 'And the Holy Ghost descended in a bodily shape like a dove upon him, and a voice came from heaven, which said, Thou art my beloved Son; in thee I am well pleased.'],
  ['Luke', 8, 22, 'Now it came to pass on a certain day, that he went into a ship with his disciples: and he said unto them, Let us go over unto the other side of the lake. And they launched forth.'],
  ['Luke', 8, 24, 'And they came to him, and awoke him, saying, Master, master, we perish. Then he arose, and rebuked the wind and the raging of the water: and they ceased, and there was a calm.'],
  ['Luke', 8, 25, 'And he said unto them, Where is your faith? And they being afraid wondered, saying one to another, What manner of man is this! for he commandeth even the winds and water, and they obey him.'],
  ['Luke', 10, 30, 'And Jesus answering said, A certain man went down from Jerusalem to Jericho, and fell among thieves, which stripped him of his raiment, and wounded him, and departed, leaving him half dead.'],
  ['Luke', 10, 31, 'And by chance there came down a certain priest that way: and when he saw him, he passed by on the other side.'],
  ['Luke', 10, 32, 'And likewise a Levite, when he was at the place, came and looked on him, and passed by on the other side.'],
  ['Luke', 10, 33, 'But a certain Samaritan, as he journeyed, came where he was: and when he saw him, he had compassion on him,'],
  ['Luke', 10, 34, 'And went to him, and bound up his wounds, pouring in oil and wine, and set him on his own beast, and brought him to an inn, and took care of him.'],
  ['Luke', 10, 37, 'And he said, He that shewed mercy on him. Then said Jesus unto him, Go, and do thou likewise.'],
  ['Luke', 15, 20, 'And he arose, and came to his father. But when he was yet a great way off, his father saw him, and had compassion, and ran, and fell on his neck, and kissed him.'],
  ['Luke', 15, 24, 'For this my son was dead, and is alive again; he was lost, and is found. And they began to be merry.'],

  // John
  ['John', 1, 1, 'In the beginning was the Word, and the Word was with God, and the Word was God.'],
  ['John', 1, 14, 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.'],
  ['John', 1, 29, 'The next day John seeth Jesus coming unto him, and saith, Behold the Lamb of God, which taketh away the sin of the world.'],
  ['John', 1, 32, 'And John bare record, saying, I saw the Spirit descending from heaven like a dove, and it abode upon him.'],
  ['John', 1, 33, 'And I knew him not: but he that sent me to baptize with water, the same said unto me, Upon whom thou shalt see the Spirit descending, and remaining on him, the same is he which baptizeth with the Holy Ghost.'],
  ['John', 1, 34, 'And I saw, and bare record that this is the Son of God.'],
  ['John', 3, 16, 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'],
  ['John', 3, 17, 'For God sent not his Son into the world to condemn the world; but that the world through him might be saved.'],
  ['John', 14, 1, 'Let not your heart be troubled: ye believe in God, believe also in me.'],
  ['John', 14, 6, 'Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.'],
  ['John', 14, 27, 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.'],
  ['John', 15, 5, 'I am the vine, ye are the branches: He that abideth in me, and I in him, the same bringeth forth much fruit: for without me ye can do nothing.'],

  // Acts — Pentecost & Repentance
  ['Acts', 1, 8, 'But ye shall receive power, after that the Holy Ghost is come upon you: and ye shall be witnesses unto me both in Jerusalem, and in all Judaea, and in Samaria, and unto the uttermost part of the earth.'],
  ['Acts', 2, 1, 'And when the day of Pentecost was fully come, they were all with one accord in one place.'],
  ['Acts', 2, 4, 'And they were all filled with the Holy Ghost, and began to speak with other tongues, as the Spirit gave them utterance.'],
  ['Acts', 2, 38, 'Then Peter said unto them, Repent, and be baptized every one of you in the name of Jesus Christ for the remission of sins, and ye shall receive the gift of the Holy Ghost.'],

  // Romans
  ['Romans', 3, 23, 'For all have sinned, and come short of the glory of God;'],
  ['Romans', 5, 8, 'But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.'],
  ['Romans', 6, 23, 'For the wages of sin is death; but the gift of God is eternal life through Jesus Christ our Lord.'],
  ['Romans', 8, 1, 'There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit.'],
  ['Romans', 8, 28, 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'],
  ['Romans', 8, 31, 'What shall we then say to these things? If God be for us, who can be against us?'],
  ['Romans', 8, 38, 'For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come,'],
  ['Romans', 8, 39, 'Nor height, nor depth, nor any other creature, shall be able to separate us from the love of God, which is in Christ Jesus our Lord.'],
  ['Romans', 10, 9, 'That if thou shalt confess with thy mouth the Lord Jesus, and shalt believe in thine heart that God hath raised him from the dead, thou shalt be saved.'],
  ['Romans', 12, 2, 'And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.'],

  // 1 & 2 Corinthians — Love & New Creation
  ['1 Corinthians', 13, 4, 'Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,'],
  ['1 Corinthians', 13, 5, 'Doth not behave itself unseemly, seeketh not her own, is not easily provoked, thinketh no evil;'],
  ['1 Corinthians', 13, 6, 'Rejoiceth not in iniquity, but rejoiceth in the truth;'],
  ['1 Corinthians', 13, 7, 'Beareth all things, believeth all things, hopeth all things, endureth all things.'],
  ['1 Corinthians', 13, 8, 'Charity never faileth: but whether there be prophecies, they shall fail; whether there be tongues, they shall cease; whether there be knowledge, it shall vanish away.'],
  ['1 Corinthians', 13, 13, 'And now abideth faith, hope, charity, these three; but the greatest of these is charity.'],
  ['2 Corinthians', 5, 17, 'Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.'],

  // Galatians, Ephesians, Philippians, Colossians
  ['Galatians', 5, 22, 'But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith,'],
  ['Galatians', 5, 23, 'Meekness, temperance: against such there is no law.'],
  ['Ephesians', 2, 8, 'For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:'],
  ['Ephesians', 2, 9, 'Not of works, lest any man should boast.'],
  ['Ephesians', 4, 32, 'And be ye kind one to another, tenderhearted, forgiving one another, even as God for Christ’s sake hath forgiven you.'],
  ['Ephesians', 6, 11, 'Put on the whole armour of God, that ye may be able to stand against the wiles of the devil.'],
  ['Philippians', 4, 6, 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.'],
  ['Philippians', 4, 7, 'And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.'],
  ['Philippians', 4, 13, 'I can do all things through Christ which strengtheneth me.'],
  ['Philippians', 4, 19, 'But my God shall supply all your need according to his riches in glory by Christ Jesus.'],
  ['Colossians', 3, 13, 'Forbearing one another, and forgiving one another, if any man have a quarrel against any: even as Christ forgave you, so also do ye.'],

  // Hebrews, James, 1 John, Revelation
  ['Hebrews', 11, 1, 'Now faith is the substance of things hoped for, the evidence of things not seen.'],
  ['Hebrews', 11, 6, 'But without faith it is impossible to please him: for he that cometh to God must believe that he is, and that he is a rewarder of them that diligently seek him.'],
  ['James', 1, 5, 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.'],
  ['1 John', 1, 9, 'If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all unrighteousness.'],
  ['1 John', 4, 8, 'He that loveth not knoweth not God; for God is love.'],
  ['Revelation', 21, 4, 'And God shall wipe away all tears from their eyes; and there shall be no more death, neither sorrow, nor crying, neither shall there be any more pain: for the former things are passed away.'],
];

export const KJV_VERSES: BibleVerse[] = KJV_ROWS.map(([book, chapter, verse, text]) => ({
  id: `KJV::${book}::${chapter}::${verse}`,
  translation: 'KJV',
  book,
  chapter,
  verse,
  text,
}));

export const KJV_TRANSLATION_META = {
  code: 'KJV',
  name: 'King James Version (Starter Corpus)',
  description: 'Public-domain 1769 Oxford Standard text — curated starter set covering core teachings, stories & references. Import full JSON/CSV/TXT Bibles in Translations.',
  isBuiltin: true,
  verseCount: KJV_VERSES.length,
  createdAt: '2026-01-01T00:00:00.000Z',
};
