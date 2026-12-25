export type SlideKind = 'campaign' | 'job' | 'general';
export type SlideLook = 'navy' | 'green' | 'cream';

export interface Example {
  about: string;
  rows: readonly (readonly [string, string])[];
  isTyped?: boolean;
}

export interface Slide {
  id: string;
  kind: SlideKind;
  audience?: 'sells-online';
  replaces?: string;
  name: string;
  headline: string;
  emphasis: string;
  previewTitle: string;
  subline: string;
  button: string;
  question: string;
  example: Example;
  look: SlideLook;
}

export const SLIDES: readonly Slide[] = [
  {
    id: 'holiday-recap',
    emphasis: 'Green Wednesday',
    previewTitle: 'Green Wednesday recap',
    kind: 'campaign',
    name: 'Holiday recap',
    headline: 'How did your Green Wednesday go?',
    subline: 'Compare sales, top brands, discounts and what to reorder next.',
    button: 'See my Green Wednesday recap',
    question: 'How did Green Wednesday go at my store? Compare it with last year.',
    example: {
      about: 'A recap for an invented store.',
      rows: [
        ['Net sales vs. last year', '+8%'],
        ['Top brand', 'Juniper Hollow · 78 units'],
        ['Stock priorities', '5 products'],
      ],
    },
    look: 'green',
  },
  {
    id: 'search-gaps',
    emphasis: 'not find',
    previewTitle: 'Online menu search',
    kind: 'campaign',
    audience: 'sells-online',
    replaces: 'holiday-recap',
    name: 'Empty searches',
    headline: 'What do shoppers search for and not find?',
    subline: 'Winston reads your online menu’s search box: what came up empty, at which store, and why.',
    button: 'See my missed searches',
    question: 'Which searches on my online menu found nothing last month?',
    example: {
      about: 'Searches on an invented online menu that found nothing.',
      rows: [
        ['sugar free gummies', '46 searches'],
        ['cbn', '31 searches'],
        ['5 pack prerolls', '22 searches'],
      ],
      isTyped: true,
    },
    look: 'navy',
  },
  {
    id: 'pricing',
    emphasis: 'the competition',
    previewTitle: 'Competitive pricing',
    kind: 'job',
    name: 'Pricing report',
    headline: 'How do you compare to the competition?',
    subline: 'See where your prices stand and where to look next.',
    button: 'Analyze my Competition',
    question: 'How do my prices compare with the stores near me?',
    example: {
      about: 'An invented store against the stores near it.',
      rows: [
        ['Flower', '+4%'],
        ['Edibles', '−6%'],
        ['Vapes', '+1%'],
      ],
    },
    look: 'navy',
  },
  {
    id: 'vendor',
    emphasis: 'call first',
    previewTitle: 'Vendor opportunities',
    kind: 'job',
    name: 'Vendor to call',
    headline: 'Which vendor should you call first?',
    subline: 'See which brands account for the most discounts. Know where to start.',
    button: 'Find vendor opportunities',
    question: 'Which brands accounted for the most discounts last month? Who should I call first?',
    example: {
      about: 'Share of discounts by brand at an invented store.',
      rows: [
        ['Pellmore Farms', '28%'],
        ['Oxbow Lane Edibles', '19%'],
        ['Juniper Hollow', '14%'],
      ],
    },
    look: 'cream',
  },
  {
    id: 'audit',
    emphasis: 'listings complete',
    previewTitle: 'E-Commerce Catalog Audit',
    kind: 'job',
    name: 'Catalog audit',
    headline: 'Are your product listings complete?',
    subline: 'Find missing photos and descriptions before shoppers do.',
    button: 'Audit my Menu',
    question: 'Check my online menu. Which products are missing something?',
    example: {
      about: 'An audit of an invented online menu.',
      rows: [
        ['Products checked', '69'],
        ['No description', '12'],
        ['No photo', '4'],
      ],
    },
    look: 'cream',
  },
  {
    id: 'hello',
    emphasis: 'Winston',
    previewTitle: 'Example chat',
    kind: 'general',
    name: 'General introduction',
    headline: 'Hello Robin! Meet Winston, your AI teammate.',
    subline: 'Try a question about your store.',
    button: 'Open Winston',
    question: '',
    example: {
      about: 'A question that a store manager might ask.',
      rows: [
        ['You', 'What’s running low before Friday?'],
        ['Winston', 'Four products have less than five days of stock.'],
      ],
    },
    look: 'cream',
  },
];

export const OPENING_CAMPAIGN_SECONDS = 20;
export const SLIDE_SECONDS = 10;
