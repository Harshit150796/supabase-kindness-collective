// Title ideas and the opening line of share messages, built from what the person told us in the apply form
// (founder request, Dec 19, 2026: "Help this person as this person needs help" sounds rubbish and childish;
// suggestions must fit each person's situation and make a reader want to give).
//
// Rules: every word must be true of what the person wrote or picked. Nothing is invented: a situation, a number
// of kids, a season or a name appears only when the story, the form or the date says so. Titles say what a gift
// buys, for whom and why now, in plain words, under 80 characters. No imports: the site bundles this file.

export type Beneficiary = 'yourself' | 'family' | 'organization' | string | null | undefined;

type Situation =
  | 'car' | 'fire' | 'flood' | 'storm' | 'eviction' | 'homeless' | 'cancer' | 'surgery' | 'injury'
  | 'loss' | 'jobLoss' | 'hoursCut' | 'illness' | 'caregiving';

export interface StoryFacts {
  /** How many children the story says (2-8), when it says a number. */
  kids: number | null;
  hasKids: boolean;
  /** One child named by relation: "my son", "my daughter". */
  child: 'son' | 'daughter' | null;
  singleParent: 'mom' | 'dad' | 'parent' | null;
  baby: boolean;
  /** The main hardship, the most specific one found. */
  situation: Situation | null;
  /** "car", "jeep", "truck", "van", "SUV" when someone is living in one. */
  vehicle: string | null;
  /** "my husband" etc. after "lost"/"passed away", copied from the story. */
  lost: string | null;
  /** "my mom" etc. after "caring for", copied from the story. */
  caringFor: string | null;
  myHours: boolean;
  fixedIncome: boolean;
  senior: boolean;
  veteran: boolean;
  student: boolean;
  winter: boolean;
  christmas: boolean;
}

const NUMBERS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const RELATIONS = 'husband|wife|partner|mom|mother|dad|father|son|daughter|brother|sister|grandma|grandmother|grandpa|grandfather|baby';

/** What the story says, in a form titles can use. Reads the person's own words only. */
export function readStory(story: string | null | undefined): StoryFacts {
  const s = ` ${(story ?? '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ')} `;
  const has = (re: RegExp) => re.test(s);
  const kidWord = '(?:kids|children|boys|girls|little ones|grandkids|grandchildren)';
  const counted = s.match(new RegExp(`\\b(\\d|two|three|four|five|six|seven|eight)\\s+(?:young |little |small |beautiful |amazing |wonderful )?${kidWord}\\b`));
  let kids: number | null = null;
  if (counted) { const n = /\d/.test(counted[1]) ? Number(counted[1]) : NUMBERS[counted[1]]; if (n >= 2 && n <= 8) kids = n; }
  const motherOf = s.match(/\b(?:mom|mother|dad|father|parent) of (\d|two|three|four|five|six|seven|eight)\b/);
  if (!kids && motherOf) { const n = /\d/.test(motherOf[1]) ? Number(motherOf[1]) : NUMBERS[motherOf[1]]; if (n >= 2 && n <= 8) kids = n; }
  const hasKids = kids !== null || has(new RegExp(`\\bmy ${kidWord}\\b|\\bour ${kidWord}\\b`));
  const child = !hasKids && has(/\bmy (?:\d+[- ]year[- ]old )?son\b/) ? 'son' : !hasKids && has(/\bmy (?:\d+[- ]year[- ]old )?daughter\b/) ? 'daughter' : null;
  const single = s.match(/\bsingle (mom|mother|dad|father|parent)\b/);
  const singleParent = single ? (single[1] === 'mother' ? 'mom' : single[1] === 'father' ? 'dad' : single[1]) as StoryFacts['singleParent'] : null;
  const vehicleMatch = s.match(/\b(?:living|sleeping|staying|live|sleep|stay) (?:in|out of) (?:my|our|a|the|this) (?:cold |old |small )?(car|jeep|truck|van|suv|minivan)\b/);
  const lostMatch = s.match(new RegExp(`\\b(?:lost|losing) (my|our) (${RELATIONS})\\b|\\b(my|our) (${RELATIONS}) (?:passed away|died)\\b`));
  const caringMatch = s.match(/\b(?:caring for|care of|caregiver for|taking care of) (my|our) (mom|mother|dad|father|husband|wife|partner|grandma|grandmother|grandpa|grandfather|son|daughter|brother|sister)\b/);
  const myHours = has(/\bmy hours\b|\bcut my hours\b/);
  const fixedIncome = has(/\bfixed income\b|\bsocial security\b|\bdisability check\b|\bssi\b|\bretired\b/);

  const situations: [Situation, boolean][] = [
    ['car', !!vehicleMatch],
    ['fire', has(/\b(?:house|apartment|home|kitchen) fire\b|\bfire (?:destroyed|took|burned)\b|\blost everything in a fire\b|\bafter the fire\b/)],
    ['flood', has(/\bflood(?:ed|ing)?\b/)],
    ['storm', has(/\bhurricane\b|\btornado\b|\bstorm (?:destroyed|damaged|took)\b/)],
    ['eviction', has(/\bevict/)],
    ['homeless', has(/\bhomeless\b|\bshelter\b|\blost (?:my|our) (?:home|house|apartment)\b/)],
    ['cancer', has(/\bcancer\b|\bchemo(?:therapy)?\b|\bradiation\b/)],
    ['surgery', has(/\bsurgery\b|\boperation\b/)],
    ['injury', has(/\baccident\b|\binjur(?:y|ed|ies)\b|\bbroke my\b|\bbroken (?:leg|arm|back|ankle|hip|wrist)\b/)],
    ['loss', !!lostMatch || has(/\bfuneral\b/)],
    ['jobLoss', has(/\blaid off\b|\blay ?off\b|\blost (?:my|his|her|our) job\b|\bfired\b|\blet go\b|\bunemploy|\bout of work\b|\bjob loss\b/)],
    ['hoursCut', has(/\bhours (?:at work |at my job |at the job )?(?:were |got |have been |was )?(?:cut|reduced)\b|\bcut (?:my|our|his|her) hours\b|\breduced hours\b|\bfewer hours\b/)],
    ['illness', has(/\bhospital\b|\billness\b|\bdiagnos|\bdialysis\b|\bstroke\b|\bheart attack\b|\bchronic\b|\bvery sick\b/)],
    ['caregiving', !!caringMatch],
  ];
  const situation = situations.find(([, found]) => found)?.[0] ?? null;
  const vehicle = vehicleMatch ? (vehicleMatch[1] === 'suv' ? 'SUV' : vehicleMatch[1]) : null;
  const lost = lostMatch ? `${lostMatch[1] ?? lostMatch[3]} ${lostMatch[2] ?? lostMatch[4]}` : null;
  return {
    kids, hasKids, child, singleParent,
    baby: has(/\bnewborn\b|\bnew baby\b|\bmy baby\b|\bour baby\b|\binfant\b|\bpregnan|\bexpecting\b|\bformula\b|\bdiapers\b/),
    situation, vehicle, lost,
    caringFor: caringMatch ? `${caringMatch[1]} ${caringMatch[2]}` : null,
    myHours, fixedIncome,
    senior: has(/\b(?:i am|i'm) (?:6[5-9]|[7-9]\d)\b|\bretired\b|\bsenior\b|\bgrand(?:ma|mother|pa|father) of\b/),
    veteran: has(/\bveteran\b|\bserved in the (?:army|navy|marines|marine corps|air force|coast guard)\b/),
    student: has(/\bcollege\b|\buniversity\b|\bstudent\b|\bsemester\b/),
    winter: has(/\bwinter\b|\bcold\b|\bfreezing\b|\bsnow\b/),
    christmas: has(/\bchristmas\b/),
  };
}

/** Why the person needs help, in their words: the first real sentence of their story, for share messages. */
export function storyLead(story: string | null | undefined): string | null {
  const text = (story ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const sentences = text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
  const usable = sentences.filter((x) => !/^(hi|hello|hey|dear|greetings|thank you|thanks|my name is|i am writing|i'm writing)\b/i.test(x));
  let lead = usable[0] ?? '';
  if (lead && lead.length < 60 && usable[1] && lead.length + usable[1].length + 1 <= 200) lead = `${lead} ${usable[1]}`;
  if (lead.length < 25 || lead.length > 200) return null;
  if (/https?:|www\.|@|\d{3}[\s.-]?\d{3}[\s.-]?\d{4}/i.test(lead)) return null; // no links, emails or phone numbers in a message
  if (!/[.!?]$/.test(lead)) lead += '.';
  return lead.charAt(0).toUpperCase() + lead.slice(1);
}

interface NeedWords {
  /** What a gift buys, as a title starts: "Groceries". */
  noun: (f: StoryFacts, winter: boolean) => string;
  /** Short, for two needs together: "groceries". */
  short: string;
  /** After "Help me / Help my family / Help a … family": "put food on the table". */
  verb: (f: StoryFacts, winter: boolean) => string;
  /** Store names that read well before the noun: "Walmart groceries". */
  storeNoun?: (store: string) => string;
}

const NEEDS: Record<string, NeedWords> = {
  food: { noun: () => 'Groceries', short: 'groceries', verb: () => 'put food on the table', storeNoun: (s) => `${s} groceries` },
  meals: { noun: () => 'Hot meals', short: 'hot meals', verb: () => 'get hot meals', storeNoun: (s) => `Hot meals from ${s}` },
  healthcare: { noun: () => 'Medicine and pharmacy basics', short: 'medicine', verb: () => 'cover medicine and basics', storeNoun: (s) => `${s} pharmacy basics` },
  childcare: {
    noun: (f) => (f.baby ? 'Diapers and formula' : "Diapers, formula and kids' basics"),
    short: 'diapers',
    verb: (f) => (f.baby ? 'cover diapers and formula' : "cover kids' everyday basics"),
    storeNoun: (s) => `Diapers and kids' basics from ${s}`,
  },
  clothing: {
    noun: (_f, w) => (w ? 'Warm clothes and shoes' : 'Clothes and shoes'),
    short: 'warm clothes',
    verb: (_f, w) => (w ? 'get warm clothes and shoes' : 'get clothes and shoes'),
    storeNoun: (s) => `Clothes and shoes from ${s}`,
  },
  education: { noun: () => 'School supplies', short: 'school supplies', verb: () => 'get school supplies', storeNoun: (s) => `School supplies from ${s}` },
  transportation: { noun: () => 'Rides to work and appointments', short: 'rides to work', verb: () => 'get to work and appointments' },
  utilities: { noun: () => 'Household basics', short: 'household basics', verb: () => 'keep up with the bills' },
  essentials: { noun: () => 'Everyday essentials', short: 'everyday essentials', verb: () => 'cover everyday essentials' },
  emergency: { noun: () => 'Food, clothes and basics', short: 'the basics', verb: () => 'start over' },
};
const DEFAULT_NEED = NEEDS.essentials;

/**
 * The hardship as it reads after the thing needed: "Groceries for my 3 kids after my hours were cut".
 * `third` words it for a title with the person's name in it ("Help Gary … while recovering from surgery").
 */
function situationPhrase(f: StoryFacts, who: Beneficiary, third = false): string | null {
  const our = third ? 'a' : who === 'family' ? 'our' : 'my';
  if (third) who = 'family';
  switch (f.situation) {
    case 'car': return `while living in ${third ? 'a' : 'my'} ${f.vehicle ?? 'car'}`;
    case 'fire': return 'after a house fire';
    case 'flood': return 'after a flood';
    case 'storm': return 'after the storm';
    case 'eviction': return 'while facing eviction';
    case 'homeless': return `after losing ${our} home`;
    case 'cancer': return 'during cancer treatment';
    case 'surgery': return who === 'yourself' ? 'while I recover from surgery' : 'while recovering from surgery';
    case 'injury': return who === 'yourself' ? 'while I recover from an injury' : 'while recovering from an injury';
    case 'loss': return f.lost && !third ? `after losing ${f.lost}` : 'after a loss in the family';
    case 'jobLoss': return 'after a job loss';
    case 'hoursCut': return f.myHours && !third ? 'after my hours were cut' : 'after work hours were cut';
    case 'illness': return 'through a health crisis';
    case 'caregiving': return f.caringFor && !third ? `while caring for ${f.caringFor}` : 'while caring for family';
    default: return f.fixedIncome ? 'on a fixed income' : null;
  }
}

/** The people a gift helps, as the organizer would say it. */
function forWhom(f: StoryFacts, who: Beneficiary, city: string | null): string | null {
  if (who === 'organization') return city ? `families in ${city}` : 'families we serve';
  if (f.kids) return `my ${f.kids} kids`;
  if (f.child) return `my ${f.child}`;
  if (f.hasKids) return 'my kids';
  if (who === 'family') return 'my family';
  return null;
}

/** "a Syracuse family", "an Austin family". */
const article = (word: string) => (/^u[^aeiou\s][aeiou]|^eu|^one/i.test(word) ? 'a' : /^[aeiou]/i.test(word) ? 'an' : 'a');
/** "Groceries and medicine", "Diapers, formula and groceries". */
const both = (noun: string, more: string) => (noun.includes(' and ') ? `${noun.replace(' and ', ', ')} and ${more}` : `${noun} and ${more}`);

const sentence = (text: string) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export interface TitleInput {
  needs: string[];
  beneficiary: Beneficiary;
  story?: string | null;
  /** City from the ZIP code, e.g. "Syracuse". */
  city?: string | null;
  /** The organizer's first name, when they gave one. */
  firstName?: string | null;
  /** Store names they asked for, e.g. ["Walmart", "Kroger"]. */
  stores?: string[];
  /** For the season; tests pass a fixed date. */
  now?: Date;
}

/** Up to 6 titles, the most specific first, each under 80 characters. The first one fills the title field. */
export function suggestTitles(input: TitleInput): string[] {
  const f = readStory(input.story);
  const who = input.beneficiary;
  const city = input.city?.trim() || null;
  const name = input.firstName?.trim().split(/\s+/)[0] || null;
  const month = (input.now ?? new Date()).getMonth();
  const winter = f.winter || month === 11 || month <= 1;
  const when = f.christmas && month >= 10 ? 'this Christmas' : winter ? 'this winter' : 'this month';
  const primary = NEEDS[input.needs[0] ?? ''] ?? DEFAULT_NEED;
  const second = input.needs[1] ? NEEDS[input.needs[1]] : undefined;
  const noun = primary.noun(f, winter);
  const verb = primary.verb(f, winter);
  const situation = situationPhrase(f, who);
  const people = forWhom(f, who, city);
  const stores = (input.stores ?? []).filter(Boolean);
  const storePair = stores.length >= 2 ? `${stores[0]} and ${stores[1]}` : stores[0];
  const ideas: (string | null | false | undefined | 0)[] = [];

  if (who === 'organization') {
    ideas.push(
      `${noun} for ${people} ${when}`,
      city && `Help us ${verb} for families in ${city}`,
      city && primary === NEEDS.food && `Give ${city} families groceries ${when}`,
      storePair && primary.storeNoun && `${primary.storeNoun(storePair)} for families we serve`,
      second && `${both(noun, second.short)} for ${people}`,
      `Help our neighbors ${verb} ${when}`,
    );
  } else {
    const me = who === 'family' ? 'my family' : 'me';
    const plainVerb = verb.replace("kids' everyday basics", "my kids' everyday basics");
    const strong = situation && f.situation; // a real event, not only "on a fixed income"
    const kidsNote = f.kids ? ` of ${f.kids}` : '';
    const neighbor = f.singleParent ? `single ${f.singleParent}${kidsNote}` : f.veteran ? 'veteran' : (f.hasKids || f.child || who === 'family') ? 'family' : f.senior ? 'senior' : f.student ? 'student' : 'neighbor';
    const withSecond = second && !noun.toLowerCase().includes(second.short.split(' ').pop()!) ? both(noun, second.short) : noun;
    ideas.push(
      people && situation && `${withSecond} for ${people} ${situation}`,
      !people && strong && `${withSecond} ${situation}`,
      situation && `Help ${me} ${plainVerb} ${situation}`,
      f.singleParent && `Help ${city ? `${article(city)} ${city}` : 'a'} single ${f.singleParent}${kidsNote} ${verb}`,
      primary === NEEDS.food && people && `Stock the fridge for ${people} ${when}`,
      primary === NEEDS.childcare && f.baby && `Keep ${f.kids || f.hasKids ? 'my kids' : 'my baby'} in diapers and formula ${when}`,
      primary === NEEDS.clothing && winter && `Keep ${people ?? me} warm ${when}`,
      name && (people || who === 'family' ? `Help ${name}'s family ${verb} ${when}` : `Help ${name} ${verb} ${situationPhrase(f, who, true) ?? when}`),
      city && !f.singleParent && `Help ${article(city)} ${city} ${neighbor} ${verb} ${when}`,
      storePair && primary.storeNoun && (people ? `${primary.storeNoun(storePair)} for ${people}` : `${primary.storeNoun(storePair)} to get ${me} through ${when}`),
      people && `${noun} for ${people} ${when}`,
      !situation && `Help ${me} ${plainVerb} while ${who === 'family' ? 'we get back on our feet' : 'I get back on my feet'}`,
      `Help ${me} ${plainVerb} ${when}`,
      `${withSecond} to get ${me} through ${when}`,
    );
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const idea of ideas) {
    if (!idea) continue;
    const t = sentence(idea);
    if (t.length > 80 || t.length < 15 || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length === 6) break;
  }
  return out;
}

/** Titles the form used to fill in for everyone (before Dec 19, 2026): replaced when a saved draft still has one. */
export const OLD_SUGGESTED_TITLES = [
  'Help Feed My Family This Month', 'Groceries for Those in Need', 'Supporting Families with Food Coupons',
  'Warm Meals for My Family', 'Help Us Through a Hard Month', 'Meals While We Get Back on Our Feet',
  'Diapers and Formula for My Baby', "Help With My Kids' Everyday Needs", 'Support for a Growing Family',
  'Help Us Recover After an Emergency', 'Starting Over After a Crisis', 'Urgent Help With the Basics',
  'Help Cover My Medical Expenses', 'Healthcare Support Needed', 'Medical Assistance Request',
  'School Supplies for My Children', 'Education Support Needed', 'Help with Learning Materials',
  'Help with Clothing Essentials', 'Clothing Support for My Family', 'Everyday Clothing Assistance',
  'Help Me Get to Work and School', 'Transportation Support Request', 'Assistance with Travel Essentials',
  'Help with Essential Home Needs', 'Utilities Support Request', "Assistance for My Family's Home",
  'Help My Family with Essential Needs', 'Support for Daily Necessities', 'Coupon Assistance Request',
];
