const SPECIAL: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text: string) => text.replace(/[&<>"']/g, (sign) => SPECIAL[sign]!);

export const act = (name: string, value = '') => `data-act="${name}"${value === '' ? '' : ` data-value="${esc(value)}"`}`;

export const each = <T>(items: readonly T[], view: (item: T, index: number) => string) => items.map(view).join('');

export type Choice = readonly [value: string, label: string];
export const options = (choices: readonly Choice[], chosen: string) =>
  each(choices, ([value, label]) => `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`);

export const select = (id: string, label: string, choices: readonly Choice[], chosen: string, extra = '') =>
  `<div class="wn-field"><label for="${id}">${label}</label><select id="${id}" data-change="${id}"${extra}>${options(choices, chosen)}</select></div>`;
