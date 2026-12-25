import type { Press } from '../logic/popups';

interface PartProps {
  onPress: (action: Press) => void;
}

const TOPICS = [
  { title: 'Sales', words: 'Compared to last year', path: 'M4 16V9m6 7V5m6 11V2M2 18h17' },
  { title: 'Brands', words: 'What sold best', path: 'm10 2 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L2.2 7.7l5.4-.8L10 2Z' },
  { title: 'Discounts', words: 'Discount dollars', path: 'M3 3h7l7 7-7 7-7-7V3ZM7 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2' },
  { title: 'Stock', words: 'What to reorder next', path: 'm3 6 7-4 7 4v9l-7 4-7-4V6Zm0 0 7 4 7-4M10 10v9M6.5 4l7 4' },
];

const Line = ({ path }: { path: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);
const ARROW = 'M3 10h13M11 5l5 5-5 5';

export function RecapPopup({ onPress }: PartProps) {
  return (
    <div class="wp-recap">
      <div class="wp-recap__head">
        <span class="wp-logo">Winston</span>
        <button type="button" class="wp-recap__close" aria-label="Close recap" onClick={() => onPress('close')}><Line path="m5 5 10 10M15 5 5 15" /></button>
      </div>
      <h2 id="wp-title-recap"><span>How did your</span> <span><u>Green Wednesday</u> go?</span></h2>
      <p class="wp-recap__summary">Compare sales to last year. See your top brands, discounts and what to reorder next.</p>
      <ul class="wp-topics" aria-label="Your recap covers">
        {TOPICS.map(({ title, words, path }) => (
          <li key={title}><Line path={path} /><div><h3>{title}</h3><p>{words}</p></div></li>
        ))}
      </ul>
      <button type="button" class="wp-recap__main" onClick={() => onPress('recap')}>See my recap <Line path={ARROW} /></button>
      <button type="button" class="wp-recap__signup" onClick={() => onPress('signup')}>New to Winston? Sign up free with your Treez login.</button>
    </div>
  );
}

export function Launcher({ onPress, isOpen }: PartProps & { isOpen: boolean }) {
  return (
    <button type="button" class="wp-launcher" data-launcher aria-label="Open Green Wednesday recap" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => onPress('launcher')}>
      <span class="wp-launcher__top"><span class="wp-logo">Winston</span><small>Example preview</small></span>
      <span class="wp-launcher__title">How did your<br /><u>Green Wednesday</u> go?</span>
      <span class="wp-launcher__report">
        <span>Net sales vs. last year<b>+8%</b></span>
        <span class="wp-launcher__bars"><i>2025</i><i>2026</i></span>
      </span>
      <span class="wp-launcher__topics">Top brands · Discounts · Stock priorities</span>
      <span class="wp-launcher__cta">See my recap <Line path={ARROW} /></span>
    </button>
  );
}
