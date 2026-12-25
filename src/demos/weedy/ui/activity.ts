import { html, type Html } from '../../salesforce/html';
import { timeline, type TimelineEntry } from '../../salesforce/parts';
import type { Entry, World } from '../engine/world';

const KINDS: Record<Entry['type'], TimelineEntry['kind']> = {
  Note: 'note',
  Call: 'call',
  Meeting: 'event',
  Email: 'email',
  Task: 'task',
};

const entryId = (index: number, count: number) => String(count - 1 - index);

function lineFor({ type, by, email, subtype }: Entry, user: string): string {
  const who = by === user ? 'You' : (by ?? 'You');
  if (type === 'Task') return `${who} have an upcoming task`;
  if (type === 'Email') return email ? `${who} sent an email to ${email.to}` : `${who} logged an email`;
  const what = (subtype ?? type).toLowerCase();
  return `${who} logged ${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}`;
}

function more({ email, note, files }: Entry): Html | undefined {
  if (email) {
    return html`<dl><div><dt>To</dt><dd>${email.to}</dd></div><div><dt>Cc</dt><dd>${email.cc.join('; ')}</dd></div></dl>
      <p class="sf-letter">${email.body}</p>`;
  }
  if (!note && !files?.length) return undefined;
  return html`${note ? html`<p class="sf-letter">${note}</p>` : ''}${files?.length ? html`<p>Files: ${files.join(', ')}</p>` : ''}`;
}

export function activity(world: World, record: string): Html {
  const entries = world.activity[record] ?? [];
  const rows = entries.map((entry, index) => ({
    isTask: entry.type === 'Task',
    view: {
      id: entryId(index, entries.length),
      kind: KINDS[entry.type],
      title: entry.title,
      date: entry.date,
      line: lineFor(entry, world.user),
      more: more(entry),
    },
  }));
  const upcoming = rows.filter(({ isTask }) => isTask).map(({ view }) => view);
  const past = rows.filter(({ isTask }) => !isTask).map(({ view }) => view);
  return timeline(upcoming.toSorted((a, b) => a.date.localeCompare(b.date)), past);
}
