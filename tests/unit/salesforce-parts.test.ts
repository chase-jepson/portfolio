import { describe, expect, test } from 'vitest';
import { addMonths, boxDate, daysAgo, isIsoDate, monthGrid, parseDate, shortDate } from '../../src/demos/salesforce/dates';
import { html } from '../../src/demos/salesforce/html';
import { field, statusPath } from '../../src/demos/salesforce/parts';

describe('dates', () => {
  test('a page and a box show the same day in two ways', () => {
    expect(shortDate('2030-04-06')).toBe('4/6/2030');
    expect(boxDate('2030-04-06')).toBe('Apr 6, 2030');
  });

  test.each(['Apr 6, 2030', 'april 6 2030', '4/6/2030', '04/06/30', '2030-04-06', ' 4/6/2030 ', 'Apr. 6, 2030'])('reads "%s"', (typed) => {
    expect(parseDate(typed)).toBe('2030-04-06');
  });

  test.each(['', 'soon', '2/30/2030', '13/1/2030', 'Foo 6, 2030', '4/6', 'Aprilish 6, 2030', 'Apri 6, 2030', 'Mayhem 29, 2024'])('does not take "%s" for a date', (typed) => {
    expect(parseDate(typed)).toBeNull();
  });

  test('reads every month by its full name and its short one', () => {
    const names = Array.from({ length: 12 }, (_, month) => new Date(Date.UTC(2030, month, 6)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }));
    for (const [at, name] of names.entries()) {
      const iso = `2030-${String(at + 1).padStart(2, '0')}-06`;
      expect([parseDate(`${name} 6, 2030`), parseDate(`${name.slice(0, 3)} 6, 2030`)]).toEqual([iso, iso]);
    }
    expect(parseDate('Sept 6, 2030')).toBe('2030-09-06');
  });

  test('counts days across months, and knows a real day', () => {
    expect(daysAgo('2030-04-29', '2030-05-02')).toBe(3);
    expect(daysAgo('2030-05-03', '2030-05-02')).toBe(-1);
    expect([isIsoDate('2030-02-29'), isIsoDate('2028-02-29'), isIsoDate('00012041')]).toEqual([false, true, false]);
  });

  test('a month starts on Sunday, and moving a month keeps the day when it can', () => {
    const weeks = monthGrid('2030-04-26');
    expect([weeks[0]![0], weeks.at(-1)![6]]).toEqual(['2030-03-31', '2030-05-04']);
    expect(addMonths('2030-01-31', 1)).toBe('2030-02-28');
    expect(addMonths('2030-01-15', -1)).toBe('2029-12-15');
  });
});

describe('markup', () => {
  test('typed text can never become a tag or leave an attribute', () => {
    const typed = '<img src=x onerror="alert(1)">';
    expect(html`<p title="${typed}">${typed}</p>`.markup).toBe(
      '<p title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>',
    );
    expect(html`<ul>${[html`<li>${'a&b'}</li>`, html`<li>2</li>`]}</ul>`.markup).toBe('<ul><li>a&amp;b</li><li>2</li></ul>');
  });

  test('only an editable field has a pencil', () => {
    const one = { name: 'kickoff_date', label: 'Kickoff Date', value: '2030-04-25' };
    expect(field(one).markup).not.toContain('<button');
    expect(field({ ...one, isEditable: true }).markup).toContain('aria-label="Edit Kickoff Date"');
  });

  test('the path marks what is done, what is now, and a finished case', () => {
    const steps = ['New', 'Kickoff', 'Closed'];
    const looks = (current: string) => [...statusPath(steps, current, null, 'Go').markup.matchAll(/<li class="([^"]*)"/g)].map(([, name]) => name!.trim());
    expect(looks('Kickoff')).toEqual(['is-done', 'is-current', '']);
    expect(looks('Closed')).toEqual(['is-done', 'is-done', 'is-won']);
    expect(looks('On Hold')).toEqual(['', '', '']);
  });
});
