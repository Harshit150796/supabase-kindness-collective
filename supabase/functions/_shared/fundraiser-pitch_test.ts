// Title ideas and share messages built from the person's own answers (founder request, Dec 19, 2026:
// "Help this person as this person needs help" sounds rubbish; suggestions must fit the scenario and convince).
import { assert, assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { OLD_SUGGESTED_TITLES, readStory, storyLead, suggestTitles } from './fundraiser-pitch.ts';
import { liveShareMessage, pageShareText, shareMessages } from './share-message.ts';

const dec = new Date('2026-12-19T12:00:00Z');
const july = new Date('2026-07-10T12:00:00Z');
const mom = "I'm a single mom of three. My hours at work were cut in October and after rent there is very little left for groceries.";

Deno.test('titles come from the story: who, what a gift buys and why now', () => {
  const ideas = suggestTitles({ needs: ['food'], beneficiary: 'yourself', story: mom, city: 'Syracuse', firstName: 'Maria Lopez', stores: ['Walmart', 'Kroger'], now: dec });
  assertEquals(ideas[0], 'Groceries for my 3 kids after my hours were cut');
  assert(ideas.includes('Help a Syracuse single mom of 3 put food on the table'));
  assert(ideas.includes("Help Maria's family put food on the table this winter"));
  assert(ideas.includes('Walmart and Kroger groceries for my 3 kids'));
  for (const idea of ideas) assert(!/help this person|needs help|in need/i.test(idea), idea);
});

Deno.test('every idea is short, different and never invents a fact', () => {
  const plain = suggestTitles({ needs: ['food'], beneficiary: 'yourself', story: 'Things have been hard lately and I am behind.', now: july });
  assert(plain.length >= 2 && plain.length <= 6);
  for (const idea of plain) {
    assert(idea.length <= 80, idea);
    assert(!/kids|family|winter|Christmas|'s /.test(idea), `nothing the person didn't say: ${idea}`);
  }
  assertEquals(new Set(plain.map((t) => t.toLowerCase())).size, plain.length);
  const stories = [mom, 'I have been living in my jeep since I lost my apartment.', 'A house fire took everything we owned.', 'I had back surgery and cannot work.', 'My husband was laid off two weeks before our baby was born. We have two kids.'];
  for (const story of stories) for (const needs of [['food'], ['healthcare', 'food'], ['childcare'], ['emergency', 'clothing'], ['utilities']]) {
    for (const beneficiary of ['yourself', 'family', 'organization']) {
      const ideas = suggestTitles({ needs, beneficiary, story, city: 'Austin', firstName: 'Sam', stores: ['Target', 'Walmart'], now: dec });
      assert(ideas.length > 0);
      for (const idea of ideas) {
        assert(idea.length <= 80 && idea.length >= 15, idea);
        assert(!/\s{2}|undefined|null/.test(idea), idea);
        if (beneficiary === 'organization') assert(!/\bmy\b|\bme\b/i.test(idea), idea);
      }
    }
  }
});

Deno.test('names read in the third person, places take the right article, groups speak as a group', () => {
  const surgery = suggestTitles({ needs: ['healthcare'], beneficiary: 'yourself', story: 'I had back surgery last month and cannot work.', city: 'Austin', firstName: 'Gary', now: dec });
  assert(surgery.includes('Help Gary cover medicine and basics while recovering from surgery'));
  assert(surgery.some((t) => t.startsWith('Help an Austin ')));
  const utica = suggestTitles({ needs: ['food'], beneficiary: 'yourself', story: 'I have been living in my jeep.', city: 'Utica', now: dec });
  assertEquals(utica[0], 'Groceries while living in my jeep');
  assert(utica.some((t) => t.startsWith('Help a Utica ')));
  const group = suggestTitles({ needs: ['food'], beneficiary: 'organization', story: 'Our pantry serves 120 families.', city: 'Syracuse', stores: ['Aldi'], now: dec });
  assert(group.includes('Give Syracuse families groceries this winter') && group.includes('Aldi groceries for families we serve'));
});

Deno.test('the story is read carefully', () => {
  assertEquals(readStory(mom).kids, 3);
  assertEquals(readStory(mom).singleParent, 'mom');
  assertEquals(readStory(mom).situation, 'hoursCut');
  assertEquals(readStory('We have 2 kids').kids, 2);
  assertEquals(readStory('Our children are hungry').hasKids, true);
  assertEquals(readStory('I lost my husband in May').lost, 'my husband');
  assertEquals(readStory('Sleeping in my car every night').vehicle, 'car');
  assertEquals(readStory('I love my job').situation, null);
  assertEquals(readStory('').kids, null);
});

Deno.test('a saved draft with an old fixed title gets a fresh idea', () => {
  assert(OLD_SUGGESTED_TITLES.includes('Help Feed My Family This Month'));
});

Deno.test('share messages open with the person\'s own words, say what a gift becomes and ask one thing', () => {
  assertEquals(storyLead('Hello everyone. I lost my husband in September and I am raising our 4 children alone now.'), 'I lost my husband in September and I am raising our 4 children alone now.');
  assertEquals(storyLead('Call me at 315-555-1234 for more about my situation please.'), null, 'no phone numbers in a message');
  assertEquals(storyLead('Short.'), null);
  const url = 'https://share.coupondonation.com/f/x';
  const why = storyLead(mom);
  const [friend, group, post] = shareMessages({ title: 'Groceries for my 3 kids after my hours were cut', stores: ['Walmart', 'Kroger'], beneficiary: 'yourself', why }, url);
  assertEquals(friend.text, liveShareMessage({ title: 'Groceries for my 3 kids after my hours were cut', stores: ['Walmart', 'Kroger'], beneficiary: 'yourself', why }, url).chat);
  assertStringIncludes(friend.text, `Hi, I wanted you to hear this from me. ${why} I started a fundraiser on CouponDonation`);
  assertStringIncludes(group.text, "if you can't give, sharing it with one person helps just as much");
  assertStringIncludes(post.text, 'On CouponDonation, every gift becomes a gift card for a store I need, like Walmart or Kroger');
  for (const m of [friend, group, post]) {
    assert(m.text.endsWith(`\n${url}`));
    assertStringIncludes(m.text, 'Gifts start at $10');
    assert(!/tax|charity|nonprofit|verified|100%/i.test(m.text), m.text);
  }
  assertStringIncludes(pageShareText('Warm meals'), '“Warm meals” on CouponDonation: every gift becomes a store gift card');
});
