// The organizer's ready-made messages, shared by the emails (account-emails.ts, organizer-emails.ts), the
// "Text it to 5 people now" screen after someone submits a fundraiser (src/components/apply/ShareScreen.tsx)
// and the organizer's share menu, so they always say the same thing. No imports: the site's bundle uses it too.
//
// Rewritten Dec 19, 2026 (founder request: suggestions must convince a reader to give, not read like "help this
// person"). What works in a personal ask: it comes from the person, says in their own words why (the first line
// of their story, storyLead in fundraiser-pitch.ts, when the caller has it), says exactly what a gift becomes,
// makes the smallest step easy ($10, or passing it on) and asks one clear question. Every line stays true of
// every fundraiser: gifts become gift cards for the stores asked for, and the smallest gift is $10.

/** Who a fundraiser is for (apply flow): it decides how the organizer's ready-made message reads. */
export type Beneficiary = 'yourself' | 'family' | 'organization' | string | null | undefined;

export interface MessageInput {
  title: string;
  stores?: string[];
  beneficiary?: Beneficiary;
  /** Why they need help, in their own words (storyLead of their story). Left out when unknown. */
  why?: string | null;
}

function becomesLine(o: MessageInput) {
  const shops = (o.stores ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 2).join(' or ');
  return o.beneficiary === 'organization'
    ? `Every gift becomes a store gift card${shops ? ` (like ${shops})` : ''} for the people our group helps`
    : `Every gift becomes a gift card for ${o.beneficiary === 'family' ? 'a store my family needs' : 'a store I need'}${shops ? `, like ${shops}` : ''}`;
}

const why = (o: MessageInput) => (o.why?.trim() ? `${o.why.trim()} ` : '');

/**
 * The message an organizer texts one person at a time (and the emails' "Message to copy"): personal, their reason,
 * what a gift becomes, $10, one question, then the share link (which shows the fundraiser's photo and title).
 */
export function liveShareMessage(o: MessageInput, shareUrl: string) {
  const becomes = becomesLine(o);
  return {
    becomes,
    chat: `Hi, I wanted you to hear this from me. ${why(o)}I started a fundraiser on CouponDonation: “${o.title}”. ${becomes}, so you can see where it goes. Gifts start at $10. Would you take a look, and pass it on to anyone who might help?\n${shareUrl}`,
  };
}

export interface ShareMessage { id: 'friend' | 'group' | 'post'; label: string; text: string }

/** The three ready-made messages: one person, a group chat or church group, and a public post. */
export function shareMessages(o: MessageInput, shareUrl: string): ShareMessage[] {
  const becomes = becomesLine(o);
  const lower = becomes.charAt(0).toLowerCase() + becomes.slice(1);
  return [
    { id: 'friend', label: 'Text a friend', text: liveShareMessage(o, shareUrl).chat },
    {
      id: 'group',
      label: 'Group chat or church',
      text: `Hi everyone. ${why(o)}I started a fundraiser on CouponDonation: “${o.title}”. ${becomes}, so you can see where it goes. Gifts start at $10, and if you can't give, sharing it with one person helps just as much. Thank you for reading.\n${shareUrl}`,
    },
    {
      id: 'post',
      label: 'Social media post',
      text: `${why(o)}I started a fundraiser: “${o.title}”. On CouponDonation, ${lower}, so you can see where it goes. Gifts start at $10. Please share this post. Every share reaches someone who might help.\n${shareUrl}`,
    },
  ];
}

/** What anyone sharing a fundraiser page sends (the page's share menu): about the fundraiser, not from the organizer. */
export function pageShareText(title: string) {
  return `“${title}” on CouponDonation: every gift becomes a store gift card for what's needed, so you can see where it goes. Gifts start at $10.`;
}
