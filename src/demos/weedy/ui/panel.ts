import { icon } from '../../salesforce/icons';
import { html, Html } from '../../salesforce/html';
import * as controls from '../../salesforce/controls';
import type { Box } from '../../salesforce/controls';
import { isVisible, lookupIn, optionsOf, screenOf, type Flow, type Logic } from '../engine/flow';
import { holds } from '../engine/conditions';
import type { Lists } from '../engine/lists';
import type { Field, Line, Values } from '../engine/types';
import { SCREEN_EMAILS, writeEmail, type Email } from '../implementation/emails';
import { showValue } from '../../salesforce/parts';
import { reaction, stillOf, type Reaction } from '../reactions';
import { plain, rich } from './words';

export interface View {
  flow: Flow;
  logic: Logic;
  lists: Lists;
  words: Values;
}

const SEARCH_HINTS: Record<string, string> = {
  cases: 'Search Cases...',
  accounts: 'Search Accounts...',
  contacts: 'Search Contacts...',
  calls: 'Search Gong Calls...',
};
const NO_ROWS = 'No items to display.';

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
export const boxId = (screen: string, field: string) => `w-${screen}-${field}`.replaceAll('_', '-');

export function picture({ id, alt, width, height }: Reaction, still: string): Html {
  return html`<figure class="w-gif" data-gif="${id}" style="--w:${width}px;--ratio:${width / height};aspect-ratio:${width}/${height}">
    <img src="${still}" alt="${alt}" width="${width}" height="${height}">
    <button type="button" data-action="toggle-gif" aria-label="Play the animation">${icon('play', 12)}</button>
  </figure>`;
}

const BANNER = html`<svg class="w-banner" viewBox="0 0 250 100" role="img" aria-label="Onboarding, with a rocket">
  <g fill="none" stroke="#6fbe45" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M46 14c14 12 18 27 13 45H33c-5-18-1-33 13-45z"/><circle cx="46" cy="38" r="6"/>
    <path d="M32 46 20 58v14l14-7M60 46l12 12v14l-14-7M40 68v8M46 68v16M52 68v8"/>
  </g>
  <text x="92" y="58" font-size="24" font-weight="700" letter-spacing="1" fill="#696a6c">ONBOARD</text>
</svg>`;

const LICENSE = html`<svg class="w-license" viewBox="0 0 96 96" role="img" aria-label="A license with a check mark">
  <g fill="none" stroke="#6fbe45" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M20 12h40l16 16v56H20zM60 12v16h16M32 40h30M32 52h18"/><path d="m46 68 8 8 16-18" stroke-width="6"/></g>
</svg>`;

function drawing(name: string): Html {
  if (name === 'onboarding_banner') return BANNER;
  if (name === 'license_ok') return LICENSE;
  const found = reaction(name);
  return found ? picture(found, stillOf(found)) : html``;
}

export function draftFor({ flow, logic }: View): Email | undefined {
  const kind = SCREEN_EMAILS[flow.screen];
  const record = logic.record(flow, 'case');
  if (!kind || !record) return undefined;
  const answers = flow.answers[flow.screen.replace(/_email$/, '')] ?? {};
  const date = answers.projected_go_live ?? record.projected_go_live;
  return writeEmail({
    kind,
    record: { ...record, store_address: answers.store_address ?? record.store_address ?? null },
    signer: flow.world.user,
    date: text(showValue(date)),
    cc: screenOf(flow, logic).email!.cc,
  });
}

function composer(view: View, box: Box): Html {
  const draft = draftFor(view)!;
  const people = (names: readonly string[]) => names.map((name) => html`<span class="w-person">${name}</span>`);
  return html`<div class="w-mail" data-box="${box.name}" role="group" aria-label="${box.label}">
    <dl>
      <div><dt>From</dt><dd>${view.flow.world.user}</dd></div>
      <div><dt>To</dt><dd>${people([draft.to])}</dd></div>
      <div><dt>Cc</dt><dd>${people(draft.cc)}</dd></div>
      <div><dt>Bcc</dt><dd>${people([draft.bcc])}</dd></div>
    </dl>
    <label class="w-mail__subject"><span>Subject</span><input class="sf-input" data-mail="subject" value="${draft.subject}" autocomplete="off"></label>
    <label class="w-mail__body"><span class="sf-only-read">Message</span><textarea class="sf-input" data-mail="body" rows="11">\n${draft.body}</textarea></label>
    <div class="w-mail__foot"><p role="status" data-mail="status"></p><button type="button" class="sf-btn sf-btn--brand" data-action="send-email">Send</button></div>
  </div>`;
}

function control(view: View, name: string, field: Field): Html {
  const { flow, logic, lists, words } = view;
  const value = flow.answers[flow.screen]?.[name] ?? null;
  const rows = lists[field.source ?? ''] ?? [];
  const choices = optionsOf(field, flow, logic).map(({ id, label }) => ({ id, label: plain(label, words) }));
  const box: Box = {
    id: boxId(flow.screen, name),
    name,
    label: plain(field.label, words),
    isRequired: field.required || field.star,
    isLabelHidden: field.hide_label,
    help: field.help,
    error: flow.errors[name],
  };
  const many = Array.isArray(value) ? (value as readonly string[]) : [];
  switch (field.type) {
    case 'dropdown':
      return controls.listBox(box, field.source ? rows.map(({ id, name: label }) => ({ id, label })) : choices, text(value));
    case 'radio':
      return controls.roundButtons(box, choices, text(value));
    case 'checkbox':
      return controls.tickBox(box, value === true);
    case 'checkbox_list':
      return controls.tickList(box, rows, many, NO_ROWS);
    case 'date':
      return controls.dateBox(box, value);
    case 'long_text':
      return controls.longBox(box, text(value));
    case 'number':
      return controls.textBox(box, text(value), 'number');
    case 'phone':
      return controls.textBox(box, text(value), 'tel');
    case 'text':
      return controls.textBox(box, text(value));
    case 'table_pick_many':
    case 'table_pick_one':
    case 'table_read_only': {
      const pick = field.type === 'table_pick_many' ? 'many' : field.type === 'table_pick_one' ? 'one' : 'none';
      const picked = pick === 'many' ? many : [text(value)];
      return controls.tableBox(box, { columns: field.columns ?? [], rows, pick, picked, empty: NO_ROWS });
    }
    case 'card_pick_one':
      return controls.cardBox(box, field.columns ?? [], rows, text(value), NO_ROWS);
    case 'email_composer':
      return composer(view, box);
    case 'file_upload':
      return html`<div class="sf-box" data-box="${name}"><span class="sf-label" id="${box.id}-label">${box.label}</span>
        <div class="w-files"><button type="button" class="sf-btn" data-action="add-photo" aria-describedby="${box.id}-help">${icon('file', 14)}<span>Upload Files</span></button>
        <ul data-files>${many.map((file) => html`<li>${icon('check', 12)}${file}</li>`)}</ul></div>
        <p class="sf-help" id="${box.id}-help">${field.help}</p></div>`;
    default:
      return controls.searchBox(box, field.source!, rows.find(({ id }) => id === value), SEARCH_HINTS[field.source!]);
  }
}

function line(view: View, one: Line, index: number): Html {
  const { flow, logic, words } = view;
  const { fields } = screenOf(flow, logic);
  if (one.field) {
    const isShown = isVisible(flow, logic, flow.screen, one.field);
    return html`<div data-line="${index}" ${isShown ? '' : html`hidden`}>${control(view, one.field, fields[one.field]!)}</div>`;
  }
  if (one.picture) return html`<div class="w-art">${drawing(one.picture)}</div>`;
  const isShown = holds(one.show_when, lookupIn(flow, logic));
  const isTitle = one.style?.includes('title') || one.style?.startsWith('headline');
  const look = `w-text w-${(one.style ?? 'plain').replaceAll('_', '-')} ${one.align === 'center' ? 'w-center' : ''}`;
  const body = flow.screen === 'lead_exists' && one.text === '{lead_name}'
    ? html`<button type="button" class="sf-link" data-action="open-lead">${plain(one.text, words)}</button>`
    : rich(one.text!, words);
  return isTitle
    ? html`<h3 class="${look}" data-line="${index}" ${isShown ? '' : html`hidden`}>${body}</h3>`
    : html`<p class="${look}" data-line="${index}" ${isShown ? '' : html`hidden`}>${body}</p>`;
}

export function screenBody(view: View): Html {
  const { layout } = screenOf(view.flow, view.logic);
  return html`${layout.map((one, index) => line(view, one, index))}`;
}

export function screenButtons({ flow, logic }: View): Html {
  const { has_back: hasBack, next_label: next } = screenOf(flow, logic);
  return html`${hasBack ? html`<button type="button" class="sf-btn" data-action="previous">Previous</button>` : ''}
    ${next ? html`<button type="button" class="sf-btn sf-btn--brand" data-action="next">${next}</button>` : ''}`;
}

export function hiddenLines({ flow, logic }: View): Map<number, boolean> {
  const { layout } = screenOf(flow, logic);
  const isHidden = (one: Line) =>
    one.field ? !isVisible(flow, logic, flow.screen, one.field) : !holds(one.show_when, lookupIn(flow, logic));
  return new Map(layout.map((one, index) => [index, isHidden(one)]));
}

export interface PanelFrame {
  id: string;
  title: string;
  icon: 'leaf' | 'contact';
  screen: string;
  body: Html;
  buttons: Html;
  isOpen: boolean;
}

export function panelFrame({ id, title, icon: name, screen, body, buttons, isOpen }: PanelFrame): Html {
  return html`<section class="sf-panel" id="${id}" role="dialog" aria-label="${title}" ${isOpen ? '' : html`hidden`}>
    <header class="sf-panel__head">${icon(name, 16)}<h2>${title}</h2>
      <button type="button" data-action="minimize" aria-label="Minimize ${title}" title="Minimize">${icon('minimize', 14)}</button>
      <button type="button" class="sf-panel__pop" data-action="pop-out" aria-label="Pop out ${title}" aria-pressed="false" title="Pop-out">${icon('popout', 14)}</button>
    </header>
    <div class="sf-panel__body" role="group" aria-label="${screen}" tabindex="-1" data-part="body">${body}</div>
    <footer class="sf-panel__foot" data-part="buttons">${buttons}</footer>
  </section>`;
}
