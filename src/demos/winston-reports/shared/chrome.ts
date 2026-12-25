import { YOU } from '../market/menus';
import { act, each, esc } from './html';
import { ICONS, LOGO } from './icons';

export type Link = readonly [section: string, label: string];

export const bar = (title: string, links: readonly Link[], menuLabel = 'Menu') => `<nav class="wn-bar" aria-label="${title}"><div class="wn-bar__in">
  ${LOGO}
  <div class="wn-bar__name">${title} · <b>${YOU.name}</b></div>
  <button class="wn-bar__menu" type="button" ${act('menu')} aria-label="${menuLabel}" aria-expanded="false" aria-controls="wn-links">${ICONS.menu}</button>
  <div class="wn-bar__links" id="wn-links">${each(links, ([section, label]) => `<a href="#${section}">${label}</a>`)}</div>
</div></nav>`;

export const sectionHead = (eyebrow: string, title: string, lede = '') =>
  `<div class="wn-eyebrow">${eyebrow}</div><h2>${title}</h2>${lede && `<p class="wn-lede">${lede}</p>`}`;

export type Term = readonly [title: string, ...paragraphs: string[]];
export const folds = (terms: readonly Term[]) =>
  each(terms, ([title, ...paragraphs]) => `<details class="wn-fold"><summary>${esc(title)}</summary>${each(paragraphs, (text) => `<p>${esc(text)}</p>`)}</details>`);

export type Definition = readonly [title: string, terms: readonly (readonly [term: string, meaning: string])[]];
export const definitions = (groups: readonly Definition[]) =>
  each(groups, ([title, terms]) => `<details class="wn-fold wn-fold--terms"><summary>${esc(title)}</summary>${each(terms, ([term, meaning]) => `<div><b>${esc(term)}</b><span>${esc(meaning)}</span></div>`)}</details>`);
export const fold = (title: string, html: string) => `<details class="wn-fold"><summary>${title}</summary>${html}</details>`;

export const pager = (name: string, label: string, isFirst: boolean, isLast: boolean) => `<div class="wn-pager"><span>${label}</span><span class="wn-pager__steps">
  <button class="wn-button wn-button--step" type="button" ${act(`${name}-page`, '-1')}${isFirst ? ' disabled' : ''}>← Prev</button>
  <button class="wn-button wn-button--step" type="button" ${act(`${name}-page`, '1')}${isLast ? ' disabled' : ''}>Next →</button></span></div>`;

export const shown = (page: number, size: number, total: number, noun = '') =>
  total === 0 ? 'No results' : `Showing ${page * size + 1}–${Math.min(total, (page + 1) * size)} of ${total}${noun && ` ${noun}`}`;
export const pagesOf = (total: number, size: number) => Math.max(1, Math.ceil(total / size));
