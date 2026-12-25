import { html, type Html } from '../../salesforce/html';
import { showValue } from '../../salesforce/parts';
import type { Values } from '../engine/types';

const PART = /\*\*(.+?)\*\*|\{(\w+)(?:\|([a-z ]+))?\}|\n/g;

export function plain(text: string, words: Values): string {
  return text.replace(/\{(\w+)(?:\|[a-z ]+)?\}/g, (_, name: string) => String(showValue(words[name])));
}

export function rich(text: string, words: Values): Html {
  const parts: unknown[] = [];
  let end = 0;
  for (const match of text.matchAll(PART)) {
    const [all, bold, name, look] = match;
    parts.push(text.slice(end, match.index));
    end = match.index + all.length;
    if (bold === 'Weedy') parts.push(html`<b class="w-name">Weedy</b>`);
    else if (bold) parts.push(html`<b>${rich(bold, words)}</b>`);
    else if (name) parts.push(look ? html`<span class="w-${look.replace(' ', ' w-')}">${plain(all, words)}</span>` : rich(plain(all, words), {}));
    else parts.push(html`<br>`);
  }
  return html`${[...parts, text.slice(end)]}`;
}
