export interface Card {
  moment: string;
  motto: string;
}

export const CARDS: readonly Card[] = [
  {
    moment: 'Every team handles onboarding differently. What should we automate first?',
    motto: 'Standardize → Optimize → Automate',
  },
  {
    moment: 'A store manager has one question. The dashboard has twelve charts.',
    motto: 'Simplicity is the ultimate sophistication',
  },
  {
    moment: 'The feature works end to end and passed every test. Do we delay launch for another round of polish?',
    motto: 'Don’t let perfection get in the way of progress',
  },
  {
    moment: 'You wrote the rollout plan. Who’s going to run all those migrations?',
    motto: 'Sometimes there’s wood to chop and water to carry',
  },
];

export const BUILD_QUOTE =
  'When the outcome needs to be reliable and repeatable, I use logic, math and code to verify it.';

export const flipAllLabel = (flipped: readonly boolean[]) => (flipped.every(Boolean) ? 'Flip back' : 'Flip all');
