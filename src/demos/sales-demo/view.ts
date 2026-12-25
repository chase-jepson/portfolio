import { STORES, STORE_IDS } from './data';
import { day, marks, printed, profile, type Row } from './rows';
import { SCALE, SHOPPERS, shopperOf, type Shopper } from './shoppers';
import { receiptNow, type State } from './state';
import { BLOCKS, money, noteFor, type Note } from './words';

export const REELS = ['hundreds', 'tens', 'ones', 'tenths', 'hundredths'] as const;
const DIGITS = '0123456789'.split('').map((digit) => `<i>${digit}</i>`).join('');

const each = <T>(items: readonly T[], view: (item: T) => string) => items.map(view).join('');

const shopperView = ({ id, name, habit, compactLabel }: Shopper, who: string) => {
  const [first, last] = name.split(' ');
  return `<label class="shopper">
    <input type="radio" name="shopper" autocomplete="off" value="${id}"${id === who ? ' checked' : ''} />
    <span class="who">${first} <span class="last">${last}</span>${compactLabel ? ` <span class="compact">${compactLabel}</span>` : ''}</span><span class="habit">${habit}</span>
  </label>`;
};

const storeView = (id: (typeof STORE_IDS)[number], store: string) => `<label class="store">
    <input type="radio" name="store" autocomplete="off" value="${id}"${id === store ? ' checked' : ''} />
    <span class="where">${STORES[id].name}</span><span class="state">${STORES[id].state}<span class="place">, ${STORES[id].place}</span></span>
  </label>`;

const rowView = ({ key, name, detail, amount, isStruck, isNotCharged }: Row, marked: Set<string>, kind = '') =>
  `<div class="row ${kind}${isStruck ? ' struck' : ''}${isNotCharged ? ' not-charged' : ''}${marked.has(key) ? ' marked' : ''}" data-row="${key}">
    <dt><span class="what">${name}</span>${detail ? ` <small>${detail}</small>` : ''}</dt><dd>${amount}</dd>
  </div>`;

export function bodyView(state: State, previous?: State): string {
  const { items, discounts, blanks, sums } = printed(state);
  const marked = marks(state, previous);
  const { name, time, sale } = shopperOf(state.who);
  const mark = (key: string, text: string) => `<span${marked.has(key) ? ' class="marked"' : ''}>${text}</span>`;
  return `<header>
    <h2>${name}</h2>${mark('profile', profile(state))}
    <p>${mark('day', day(state))}<span>${time}</span><span>${sale.order}</span></p>
  </header>
  <dl>
    ${each(items, (row) => rowView(row, marked))}
    ${each(discounts, (row) => rowView(row, marked, 'discount'))}
    ${'<div class="row blank" aria-hidden="true"></div>'.repeat(blanks)}
  </dl>
  <dl class="sums">${each(sums, (row) => rowView(row, marked))}</dl>`;
}

export function reelDigits(total: string): string[] {
  const digits = total.replace('.', '').padStart(REELS.length, ' ');
  return [...digits];
}

const reelView = (digit: string) => `<span class="reel${digit === ' ' ? ' off' : ''}" style="--n:${Number(digit)}"><span>${DIGITS}</span></span>`;

function totalView(state: State): string {
  const { total } = printed(state);
  const reels = reelDigits(total ?? '0.00').map(reelView);
  return `<div class="total">
    <button class="word" type="button" data-details aria-label="Total details" aria-haspopup="dialog"${total ? '' : ' disabled'}>Total</button>
    <span class="amount" data-amount${total ? '' : ' hidden'}><span class="sr" data-total>$${total ?? ''}</span><span class="reels" aria-hidden="true"><b>$</b>${reels.slice(0, 3).join('')}<b class="point">.</b>${reels.slice(3).join('')}</span></span>
    <span class="stamp" data-stamp${total ? ' hidden' : ''}>${stampOf(state)}</span>
  </div>`;
}

export function stampOf(state: State): string {
  const { block } = receiptNow(state);
  return block ? BLOCKS[block].stamp : '';
}

export const noteView = ({ head, line }: Note) => `<h3>${head}</h3><p>${line}</p>`;

export const inGrams = (grams: number) => `${grams} ${grams === 1 ? 'gram' : 'grams'}`;

export function twistView({ who, isTwisted, grams }: State): string {
  const { twist } = shopperOf(who);
  if (twist) return `<button type="button" data-twist>${isTwisted ? twist.undo : twist.label}</button>`;
  return `<div class="scale"><p><label for="scale">On the scale</label><span data-grams>${grams} g</span></p>
    <input type="range" id="scale" autocomplete="off" data-scale min="${SCALE.min}" max="${SCALE.max}" step="1" value="${grams}" aria-valuetext="${inGrams(grams)}" />
  </div>`;
}

export const receiptView = (state: State) => `<div data-body>${bodyView(state)}</div>
  ${totalView(state)}
  <p class="foot" data-foot>${printed(state).foot}</p>`;

export function detailView(state: State): string {
  const { before, after, total, discounts, tax, block } = receiptNow(state);
  if (block) return '';
  const type = { 'in store': 'In Store', delivery: 'Delivery', pickup: 'Pickup' }[shopperOf(state.who).sale.order];
  const rewards = discounts.filter(({ id }) => id === 'reward').reduce((sum, row) => sum + row.amount, 0);
  const saved = before - after - rewards;
  const line = (name: string, cents: number) =>
    `<div><dt>${name}</dt><dd>${cents < 0 ? '−' : ''}$${money(Math.abs(cents))}</dd></div>`;
  return `<p>Sale Type: ${type}</p><dl>
    ${line('Original Price', before)}
    ${saved ? line('Discount', -saved) : ''}
    ${rewards ? line('Reward Dollars', -rewards) : ''}
    ${line('Subtotal', after)}
    ${line(STORES[state.store].taxIsInPrice ? 'Taxes included' : 'Taxes added', tax)}
    ${line('Total', total)}
  </dl>`;
}

export const demoView = (state: State) => `
  <h1 class="sr">Same cart, two states</h1>
  <fieldset class="shoppers">
    <legend>${SHOPPERS.length} visits, ${SHOPPERS.length} stories. Pick one</legend>
    <div class="list"><span class="count" aria-hidden="true">${SHOPPERS.length} visits,<br />${SHOPPERS.length} stories</span>${each(SHOPPERS, (shopper) => shopperView(shopper, state.who))}</div>
  </fieldset>
  <div class="till">
    <fieldset class="stores">
      <legend class="sr">Ring it up in</legend>
      <p class="bar-top"><span class="ring" aria-hidden="true">Ring it up in</span><span class="invented">Invented states and invented rules</span></p>
      ${each(STORE_IDS, (id) => storeView(id, state.store))}
    </fieldset>
    <div class="path"><section class="receipt" aria-label="Receipt" data-receipt>${receiptView(state)}</section></div>
  </div>
  <div class="side">
    <div class="note" data-note>${noteView(noteFor(state))}</div>
    <div class="twist" data-twist-box>${twistView(state)}</div>
  </div>
  <dialog class="breakdown" aria-labelledby="receipt-title">
    <h2 id="receipt-title">Draft receipt</h2>
    <div data-lines></div>
    <form method="dialog"><button type="submit">Close</button></form>
  </dialog>
  <p class="sr" aria-live="polite" data-announce></p>`;
