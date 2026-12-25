import { expect, test } from 'vitest';
import { courses } from '../../../src/demos/landrace/academy/content';
import { splitFirstClause } from '../../../src/demos/landrace/academy/steps/first-clause';

test.each([
  ['Read the date. Products change. Ask twice.', 'Read the date.', 'Products change. Ask twice.'],
  ['Helpers: put them near the door, not behind it.', 'Helpers:', 'put them near the door, not behind it.'],
  ['Weigh every jar; a light one goes back.', 'Weigh every jar;', 'a light one goes back.'],
  ['Who reads this line? If nobody does, cut it.', 'Who reads this line?', 'If nobody does, cut it.'],
  ['Pay 0.5 more at 9:30 for each one. Then stop.', 'Pay 0.5 more at 9:30 for each one.', 'Then stop.'],
  ['One clause and nothing after it.', 'One clause and nothing after it.', ''],
  ['No mark at the end', 'No mark at the end', ''],
])('%j', (point, lead, rest) => {
  expect(splitFirstClause(point)).toEqual([lead, rest]);
});

test('no point of a lesson loses a word', () => {
  for (const point of courses.flatMap(({ lesson }) => lesson.takeaways)) {
    const [lead, rest] = splitFirstClause(point);
    expect([lead, rest].filter(Boolean).join(' ')).toBe(point);
  }
});
