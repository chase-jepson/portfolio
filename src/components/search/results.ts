import { plain, search, spotOf, wordsOf, type Reason, type SearchEntry } from '../../lib/search';

const MAX_QUOTE = 150;
const LABELS = { stack: 'Built with ', topic: 'About ' };
const isTouch = matchMedia('(pointer: coarse)');
const one = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

const { projects, pages } = JSON.parse(one('#search-data').textContent!) as { projects: SearchEntry[]; pages: SearchEntry[] };
const form = one<HTMLFormElement>('.search-box');
const input = one<HTMLInputElement>('.search-box input');
const status = one<HTMLElement>('[data-status]');
const list = one<HTMLElement>('[data-results] .cards');
const others = one<HTMLElement>('[data-others]');
const pause = one<HTMLButtonElement>('.bar .pause');
const tools = [...document.querySelectorAll<HTMLAnchorElement>('[data-tool]')];
const cards = new Map(projects.map(({ id }) => [id, one(`[data-results] a[href="/work/${id}/"]`).closest('li')!]));

function marked(text: string, words: string[]): (Node | string)[] {
  if (plain(text).length !== text.length) return [text];
  const spans = words.flatMap((word) => spotOf(text, word) ?? []).toSorted((a, b) => a.at - b.at);
  const parts: (Node | string)[] = [];
  let end = 0;
  for (const { at, length } of spans) {
    if (at < end) continue;
    const mark = document.createElement('mark');
    mark.textContent = text.slice(at, at + length);
    parts.push(text.slice(end, at), mark);
    end = at + length;
  }
  return [...parts, text.slice(end)];
}

function quote(text: string, words: string[]): string {
  if (text.length <= MAX_QUOTE) return text;
  const spots = words.flatMap((word) => spotOf(text, word)?.at ?? []);
  const at = spots.length > 0 ? Math.min(...spots) : 0;
  const from = at < MAX_QUOTE / 2 ? 0 : text.indexOf(' ', at - MAX_QUOTE / 2) + 1;
  const to = from + MAX_QUOTE >= text.length ? text.length : text.lastIndexOf(' ', from + MAX_QUOTE);
  return `${from > 0 ? '… ' : ''}${text.slice(from, to)}${to < text.length ? ' …' : ''}`;
}

function explain(card: HTMLElement, reason: Reason, words: string[]) {
  if (reason.kind === 'title') return;
  const summary = card.querySelector<HTMLElement>('.summary')!;
  if (reason.kind === 'line' && summary.textContent!.includes(reason.text)) {
    summary.replaceChildren(...marked(summary.textContent!, words));
    return;
  }
  const line = document.createElement('p');
  line.className = 'reason';
  if (reason.kind === 'line') line.append(...marked(quote(reason.text, words), words));
  else {
    const label = document.createElement('span');
    label.textContent = LABELS[reason.kind];
    line.append(label, ...marked(reason.items.join(', '), words));
  }
  summary.after(line);
}

function forgetReasons() {
  list.querySelectorAll('.reason').forEach((line) => line.remove());
  list.querySelectorAll('.summary:has(mark)').forEach((summary) => summary.replaceChildren(summary.textContent!));
}

const count = (number: number) => `${number} ${number === 1 ? 'project' : 'projects'}`;

function show(query: string) {
  const words = wordsOf(query);
  const found = search(projects, query);
  forgetReasons();
  const isSearch = words.length > 0;
  const visible = isSearch ? found.map(({ id }) => id) : projects.map(({ id }) => id);
  for (const [id, card] of cards) card.hidden = !visible.includes(id);
  pause.hidden = visible.length === 0;
  list.append(...visible.map((id) => cards.get(id)!));
  for (const { id, reason } of found) explain(cards.get(id)!, reason, words);

  const more = isSearch ? search(pages, query) : [];
  others.hidden = more.length === 0;
  others.querySelector('ul')!.replaceChildren(
    ...more.map(({ id }) => {
      const link = Object.assign(document.createElement('a'), { href: id, textContent: pages.find((page) => page.id === id)!.title });
      if (/^https:|\.pdf$/.test(id)) {
        const note = Object.assign(document.createElement('span'), { className: 'sr-only', textContent: ' (opens in a new tab)' });
        Object.assign(link, { target: '_blank', rel: 'noopener' }).append(note);
      }
      const item = document.createElement('li');
      item.append(link);
      return item;
    }),
  );

  const name = query.trim();
  status.textContent = !isSearch ? `All ${count(projects.length)}`
    : found.length > 0 ? `${count(found.length)} for “${name}”`
    : more.length > 0 ? `No project for “${name}”, but see these pages:`
    : `No project for “${name}”. Try a button above.`;
  for (const tool of tools) {
    if (plain(tool.dataset.tool!) === plain(name)) tool.setAttribute('aria-current', 'true');
    else tool.removeAttribute('aria-current');
  }
}

function go(query: string) {
  const name = query.trim();
  history.replaceState(history.state, '', name ? `?q=${encodeURIComponent(name)}` : location.pathname);
  show(query);
}

function reveal() {
  const first = [...list.querySelectorAll('.card:not([hidden]) .title'), ...others.querySelectorAll('a')][0];
  const isOut = first && first.getBoundingClientRect().bottom > innerHeight;
  if (isTouch.matches || isOut) status.scrollIntoView({ block: 'start' });
}

input.addEventListener('input', () => go(input.value));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  go(input.value);
  if (isTouch.matches) input.blur();
  reveal();
});
tools.forEach((tool) =>
  tool.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    input.value = tool.hasAttribute('aria-current') ? '' : tool.dataset.tool!;
    go(input.value);
    if (input.value) reveal();
  }),
);
document.querySelectorAll<HTMLButtonElement>('[data-more]').forEach((button) =>
  button.addEventListener('click', () => {
    const isOpen = button.closest('.group')!.classList.toggle('open');
    button.ariaExpanded = String(isOpen);
    button.textContent = isOpen ? 'Less' : 'More';
  }),
);

input.value = new URLSearchParams(location.search).get('q')?.slice(0, input.maxLength) ?? '';
if (input.value) show(input.value);
else if (!isTouch.matches) input.focus({ preventScroll: true });
