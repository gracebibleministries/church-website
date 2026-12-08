import type { IconName } from '../components/Icon.astro';

/**
 * Purpose, mission, and "What to expect" text — used on the Home and About pages.
 */

export const heroVerse = {
  text: 'But they who wait for the Lord shall renew their strength; they shall mount up with wings like eagles; they shall run and not be weary; they shall walk and not faint.',
  reference: 'Isaiah 40:31',
};

export const welcomeVerse = {
  text: 'And let us consider how to stimulate one another to love and good deeds, not forsaking our own assembling together, as is the habit of some, but encouraging one another; and all the more as you see the day drawing near.',
  reference: 'Hebrews 10:25',
};

export const purpose = {
  text: 'The purpose of the Church is to glorify God on the earth by making disciples out of lost men through evangelism, and teaching believers the Word of God so they may be spiritually self-sustaining and grow to spiritual maturity. We seek then to equip the believer for local church ministry and missionary work.',
  verse: {
    // TODO for church: the old site's wording of this verse had typos — confirm translation/wording.
    text: 'Until we all attain to the unity of the faith, and of the knowledge of the Son of God, to a mature man, to the measure of the stature which belongs to the fullness of Christ.',
    reference: 'Ephesians 4:13',
  },
};

/** `icon` names come from src/components/Icon.astro. The home page shows only title + icon; About shows the full text. */
export const mission: { title: string; icon: IconName; text: string }[] = [
  {
    title: 'Evangelism',
    icon: 'megaphone',
    text: 'Win the unsaved to the saving knowledge of Jesus Christ. We present the gospel message as clearly as possible, relying on the convicting ministry of the Holy Spirit and leaving the decision to believe or reject the gospel up to the individual. We will not use gimmicks to win people to Christ.',
  },
  {
    title: 'Edification',
    icon: 'sprout',
    text: 'Through the teaching of the Word of God, bring those who put their faith in Jesus Christ to spiritual maturity, so they too can function in their God-given abilities in service to God and others in the body of Christ.',
  },
  {
    title: 'Training',
    icon: 'graduation-cap',
    text: 'Train the serious student of the Word of God for local church ministry and missionary work.',
  },
  {
    title: 'Missions',
    icon: 'globe',
    text: 'Glorify God by sending out missionaries.',
  },
];

export const missionVerse = {
  text: 'The things which you have heard from me in the presence of many witnesses, entrust these to faithful men who will be able to teach others also.',
  reference: '2 Timothy 2:2',
};

/** `short` is shown on the home page; `text` (the full version) on the About page. */
export const whatToExpect: { title: string; icon: IconName; short: string; text: string }[] = [
  {
    title: 'Healthy Bible teaching',
    icon: 'book-open',
    short: 'Verse-by-verse teaching from the Word of God, not the word of men.',
    text: 'The Bible is the Word of God in its original manuscripts and without error. It has the final authority in all matters of faith and practice. At Grace Bible you will get the Word of God, not the word of men. The Bible alone has the power to change lives and give hope to all.',
  },
  {
    title: 'Grace-oriented believers',
    icon: 'heart-handshake',
    short: 'A church family that seeks to reflect God’s grace in everything we do.',
    text: 'Grace orientation is the mental attitude of the believer who recognizes that everything he is and has is a result of God’s grace. Believers at Grace Bible seek to reflect God’s grace in everything we do — demonstrating sensitivity and patience toward the weaknesses of others (Ephesians 4:31–32; 1 Peter 5:5).',
  },
  {
    title: 'Come as you are',
    icon: 'baby',
    short: 'Sundays 9:30–11:30am. Nursery available and plenty of parking.',
    text: 'Sunday service runs from 9:30 to 11:30am. A nursery is available for little ones, and there’s plenty of parking right out front.',
  },
];
