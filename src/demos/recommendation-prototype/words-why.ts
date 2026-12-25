import type { Answer, Fate } from './engine/why-not';
import type { Context, Product } from './engine/types';
import { reasonText } from './words';

export interface WhyText {
  headline: string;
  lines: string[];
}

function fateText(ctx: Context, fate: Fate, product: Product): string {
  const name = (id: string) => ctx.byId.get(id)!.name;
  if (fate.kind === 'stopped') return reasonText(ctx, fate.reason, product);
  if (fate.kind === 'empty') return 'I left this lane empty to avoid repeating a pick.';
  if (fate.kind === 'refreshed') return `After the refresh, I’m showing ${name(fate.shownId)}.`;
  if (fate.kind === 'family') return `It passed every rule. The lane shows one version of each product: ${name(fate.shownId)}.`;
  return `It passed every rule, and ${name(fate.winnerId)} ranks higher.`;
}

export function whyText(ctx: Context, answer: Answer, product: Product): WhyText {
  const who = ctx.shopper.name;
  switch (answer.kind) {
    case 'in-cart':
      return { headline: 'It’s already in the cart.', lines: [] };
    case 'shown':
      return { headline: `It’s on the board, in ${answer.lane}.`, lines: [] };
    case 'unseen':
      return {
        headline: 'No lane looks at it for this sale.',
        lines: [`${who} hasn’t bought it in two years, it has no sale price, and nothing in the cart leads to it.`],
      };
    case 'stopped':
    case 'ranked': {
      const others = answer.fates.filter((fate) => fate !== answer.fate);
      return {
        headline: `${answer.fate.lane}: ${fateText(ctx, answer.fate, product)}`,
        lines: others.map((fate) => `${fate.lane}: ${fateText(ctx, fate, product)}`),
      };
    }
  }
}
