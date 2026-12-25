import { html, type Html } from '../../salesforce/html';
import { weeks, type Day, type Entry } from '../model/calendar';
import { fullDay } from '../model/days';
import type { Tool, View } from './window';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const entry = ({ store, short, kind, isOwn }: Entry): Html =>
  html`<li class="is-${kind} ${isOwn ? 'is-own' : ''}" ${isOwn ? html`data-field="own"` : ''} title="${store}"><span aria-hidden="true">${short}</span><span class="sf-only-read">${store}${kind === 'move' ? ' moves its data' : ' goes live'}</span></li>`;

const day = ({ date, entries, isCrowded }: Day): Html => html`<td class="${isCrowded ? 'is-crowded' : ''}">
  <time datetime="${date}" aria-label="${fullDay(date)}">${Number(date.slice(8))}</time>
  ${entries.length > 0 ? html`<ul>${entries.map(entry)}</ul>` : ''}</td>`;

const body = ({ desk: { calendarGoLive } }: View): Html => html`<div class="month">
  <p class="month__head"><b>June 2024</b><span><i class="is-move"></i>Data moves</span><span><i class="is-open"></i>Goes live</span></p>
  <table><thead><tr>${DAYS.map((name) => html`<th scope="col">${name}</th>`)}</tr></thead>
    <tbody>${weeks(calendarGoLive).map((week) => html`<tr>${week.map(day)}</tr>`)}</tbody></table>
</div>`;

export const calendar: Tool = { id: 'calendar', name: 'Calendar', role: () => 'What happens when', body };
