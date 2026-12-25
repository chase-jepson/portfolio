export type ReactionId =
  | 'weedy'
  | 'typing_cat'
  | 'thank_you'
  | 'noted'
  | 'computer_kid'
  | 'thumbs_up'
  | 'great_success'
  | 'bye_bye_bye';

export interface Reaction {
  id: ReactionId;
  file: string;
  alt: string;
  width: number;
  height: number;
  says: string;
}

export const REACTIONS: readonly Reaction[] = [
  {
    id: 'weedy',
    file: 'weedy',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 192,
    height: 200,
    says: 'All Done!',
  },
  {
    id: 'typing_cat',
    file: 'typing-cat',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 480,
    height: 480,
    says: 'Thank You! Activity has been logged',
  },
  {
    id: 'thank_you',
    file: 'thank-you',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 480,
    height: 270,
    says: 'Thank You! Feedback has been logged',
  },
  {
    id: 'noted',
    file: 'noted',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 400,
    height: 400,
    says: 'Thank You! Reminder has been set',
  },
  {
    id: 'computer_kid',
    file: 'computer-kid',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 320,
    height: 240,
    says: 'Thank You! Projected churn note has been logged',
  },
  {
    id: 'thumbs_up',
    file: 'thumbs-up',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 320,
    height: 240,
    says: 'Contact Created, nice job!',
  },
  {
    id: 'great_success',
    file: 'great-success',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 480,
    height: 270,
    says: 'Contact Updated, keep up the good work!',
  },
  {
    id: 'bye_bye_bye',
    file: 'bye-bye-bye',
    alt: 'A cartoon leaf with big eyes and black gloves, dancing',
    width: 499,
    height: 239,
    says: 'Contact Deactivated, Adios Pat!',
  },
];

const gifs = import.meta.glob<string>('./gifs/*.gif', { eager: true, query: '?url', import: 'default' });
const stills = import.meta.glob<string>('./gifs/*.webp', { eager: true, query: '?url', import: 'default' });

export const reaction = (id: string): Reaction | undefined => REACTIONS.find((one) => one.id === id);
export const gifOf = ({ file }: Reaction) => gifs[`./gifs/${file}.gif`]!;
export const stillOf = ({ file }: Reaction) => stills[`./gifs/${file}.webp`]!;
