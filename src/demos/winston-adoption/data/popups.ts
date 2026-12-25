import type { Action, CampaignId, Press, Report } from '../logic/popups';

export interface Campaign {
  id: CampaignId;
  place: string;
  counts: readonly { action: Action; label: string; short: string }[];
  outside: string;
}

export const CAMPAIGNS: Readonly<Record<CampaignId, Campaign>> = {
  recap: {
    id: 'recap',
    place: 'On the home page of the app each store uses at the register.',
    counts: [
      { action: 'launcher', label: 'Corner card clicks', short: 'Corner card' },
      { action: 'recap', label: '“See my recap” clicks, in the popup', short: 'See my recap' },
      { action: 'signup', label: '“Sign up free” clicks', short: 'Sign up free' },
    ],
    outside: 'Sign-ups',
  },
  webinar: {
    id: 'webinar',
    place: 'On the Treez home page.',
    counts: [
      { action: 'register', label: '“Register” clicks', short: 'Register' },
      { action: 'signin', label: '“Sign in” clicks', short: 'Sign in' },
    ],
    outside: 'Registrations',
  },
};

export const LOG_WORDS: Readonly<Record<Action, string>> = {
  shown: 'Popup shown',
  close: 'Closed',
  later: '“Remind me later”: back in a day',
  launcher: 'Corner card clicked',
  recap: '“See my recap” clicked',
  signup: '“Sign up free” clicked',
  register: '“Register” clicked',
  signin: '“Sign in” clicked',
};

export const HOME_CARDS: readonly string[] = ['Invite Your Team', 'Complete TreezPay Application', 'Shop Hardware', 'Manage Your Products', 'Manage Your Discounts', 'Ecommerce'];

export const AFTER: Readonly<Partial<Record<Press, string>>> = {
  close: 'That isn’t a click on either button.',
  later: 'That isn’t a click on either button.',
  recap: 'The real button opened Winston with the recap question typed. Here, nothing opens.',
  signup: 'The real link opened Winston’s sign-up page. Here, nothing opens.',
  register: 'The real button opened the registration page. Here, nobody gets registered.',
  signin: 'The real button opened Winston’s sign-in page. Here, nothing opens.',
};

export const tally = (campaign: Campaign, { count }: Report): string =>
  campaign.counts.map(({ action, short }) => `${short} ${count[action] ?? 0}`).join(' · ');

const times = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function pendoLine({ clicks }: Report): string {
  if (clicks === 0) return 'Pendo’s own report can’t tell the buttons apart. So I recorded which one each person pressed.';
  return `Pendo’s own report would say “${times(clicks, 'click')}.” So I recorded which button each person pressed.`;
}
