import { FALLING, FALL_STARTS, STEADY, shortDate, ticketRows } from './data';
import { CHECK_LINE, healthScore, usageOf, type Series } from './model';
import type { State } from './state';

export interface Step {
  title: string;
  text: string;
  go: { label: string; action: string };
}

export const SHORT: Record<Series, string> = { steady: 'Saltmarrow', falling: 'Moonmilk' };
export const PARTS = [
  { id: 'flags', name: 'Red Flags', source: 'Salesforce' },
  { id: 'business', name: 'Business Metrics', source: 'Point of sale' },
  { id: 'adoption', name: 'Usage & Adoption', source: 'Salesforce' },
  { id: 'engagement', name: 'Engagement & Satisfaction', source: 'Survey tool' },
] as const;

const rows = ticketRows();
export const USAGE = { steady: usageOf(rows, 'steady'), falling: usageOf(rows, 'falling') };
export const percent = (change: number) => `${change < 0 ? '−' : '+'}${Math.abs(Math.round(change * 100))}%`;
const whole = (value: number) => value.toLocaleString('en-US');

const isPairShown = ({ tier, isBelowLine }: State): boolean =>
  [STEADY, FALLING].every((account) => (!tier || String(account.tier) === tier) && (!isBelowLine || healthScore(account.parts) < CHECK_LINE));

function usageText({ picked }: State): string {
  if (!picked) return 'A ticket is one sale. Pick an account to compare.';
  const { prior, last, change } = USAGE[picked];
  return `${SHORT[picked]} went from ${whole(prior)} sales to ${whole(last)}. ${change < 0 ? 'Down' : 'Up'} ${Math.abs(Math.round(change * 100))}%.`;
}

function riskText({ samePart }: State): string {
  const part = PARTS.find(({ id }) => id === samePart);
  if (!part) return 'Three of the four parts match. Open the one that doesn’t.';
  return `Same for both: ${STEADY.parts[part.id]} out of 10. Try another row.`;
}

export function stepOf(state: State): Step {
  switch (state.step) {
    case 'dashboard':
      return {
        title: 'Same tier. Why is one at risk?',
        ...(isPairShown(state)
          ? {
              text: 'Two Tier 1 customers. Open a health label to see what’s different.',
              go: { label: 'Compare their value', action: 'value' },
            }
          : { text: 'Your filters hide the two customers to compare.', go: { label: 'Show both Tier 1 customers', action: 'clear' } }),
      };
    case 'value':
      return {
        title: 'Worth about the same',
        text: 'Salesforce subscriptions plus Treez Pay revenue, times 12.',
        go: { label: 'Now compare their risk', action: 'risk' },
      };
    case 'risk':
      return {
        title: 'Which part is different?',
        text: riskText(state),
        go: { label: 'Open the part that differs', action: 'usage' },
      };
    case 'usage':
      return {
        title: 'One of them is selling less',
        text: usageText(state),
        go: { label: 'See the rows behind it', action: 'rows' },
      };
    case 'rows':
      return {
        title: 'The rating is older than the fall',
        text: `Moonmilk fell on ${shortDate(FALL_STARTS)}. Its customer success manager last rated it ${shortDate(FALLING.ratedOn)}.`,
        go: { label: 'Would the score catch it?', action: 'missed' },
      };
    case 'missed':
      return state.isFlagged
        ? {
            title: 'A person’s opinion moved it',
            text: 'Its sales didn’t change. The score needed a person to notice first.',
            go: { label: 'Start over', action: 'restart' },
          }
        : {
            title: 'Who would notice Moonmilk?',
            text: `${CHECK_LINE} was our line when we checked lost customers. Moonmilk scores ${healthScore(FALLING.parts)}.`,
            go: { label: 'Flag it as High Risk', action: 'flag' },
          };
  }
}
