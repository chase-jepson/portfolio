import { expect, test, vi } from 'vitest';
import saved from '../../src/components/about/moments.json';
import { openSlots, story } from '../../src/components/about/story';

test.runIf(process.env.LAUNCH === '1')('at launch, every photo, moment, and open line is final', () => {
  expect(openSlots().map(({ path, ask }) => `${path}: ${ask}`)).toEqual([]);
});

test('the launch check finds every slot that is not final, wherever it sits', () => {
  const draft = {
    a: { status: 'final', ask: 'done', text: 'x' },
    b: { status: 'sample', ask: 'sample words', text: 'y' },
    list: [{ status: 'empty', ask: 'a photo', ratio: '4 / 3' }],
    deep: { place: { moment: { status: 'empty', ask: 'a moment', text: '' } } },
  };
  expect(openSlots(draft, 'draft').map(({ path }) => path)).toEqual(['draft.b', 'draft.list[0]', 'draft.deep.place.moment']);
});

test('the last unfinished moment blocks launch until it is filled', () => {
  const moment = { status: 'empty', ask: 'a moment', text: '' };
  const draft = { places: { tigard: { moment } } };
  expect(openSlots(draft).map(({ path }) => path)).toEqual(['story.places.tigard.moment']);
  Object.assign(moment, { status: 'final', text: 'I learned to ride a bike.' });
  expect(openSlots(draft)).toEqual([]);
});

test('a slot that I chose to leave out does not hold the launch back', () => {
  expect(openSlots({ moment: { status: 'left-out', ask: 'a moment', text: '' } })).toEqual([]);
});

test('every place in moments.json is a place on the page, and is filled in or skipped, not both', () => {
  const places = Object.keys(story.places);
  const moments: Record<string, string> = saved.moments;
  expect(Object.keys(saved).toSorted()).toEqual(['moments', 'skipMoment', 'skipPhoto']);
  expect([...Object.keys(moments), ...saved.skipMoment].filter((id) => !places.includes(id))).toEqual([]);
  expect((saved.skipPhoto as string[]).filter((id) => ![...places, 'hello', 'climbing', 'mycology'].includes(id))).toEqual([]);
  expect((saved.skipMoment as string[]).filter((id) => id in moments)).toEqual([]);
  expect(Object.values(moments).every((text) => text.trim() !== '')).toBe(true);
});

test('a filled or skipped place in the data files closes its slots', async () => {
  vi.resetModules();
  vi.doMock('../../src/components/about/moments.json', () => ({
    default: { moments: { taxco: 'Silver everywhere.' }, skipMoment: ['pisa'], skipPhoto: ['pisa', 'hello', 'climbing', 'mycology'] },
  }));
  vi.doMock('../../src/components/about/photos.json', () => ({ default: { taxco: [{ src: 'taxco-1.jpg', alt: 'A hill' }] } }));
  const { openSlots: open, story: filled } = await import('../../src/components/about/story');
  vi.doUnmock('../../src/components/about/moments.json');
  vi.doUnmock('../../src/components/about/photos.json');
  const paths = open().map(({ path }) => path);
  expect(paths.filter((path) => /pisa|taxco|hello|climbing|mycology/.test(path))).toEqual([]);
  expect(paths).toContain('story.places.oaxaca.moment');
  expect(filled.places.taxco.moment).toMatchObject({ status: 'final', text: 'Silver everywhere.' });
  expect(filled.places.pisa.moment.status).toBe('left-out');
});

test('every slot says what belongs in it, and a final slot has its words or its photo', () => {
  const all = (value: unknown): { status: string; ask: string; text?: string; src?: string }[] =>
    value && typeof value === 'object'
      ? 'status' in value
        ? [value as never]
        : Object.values(value).flatMap(all)
      : [];
  const slots = all(story);
  expect(slots.length).toBeGreaterThan(30);
  for (const slot of slots) {
    expect(slot.ask.length, JSON.stringify(slot)).toBeGreaterThan(3);
    if (slot.status === 'final') expect(Boolean(slot.text || slot.src), slot.ask).toBe(true);
  }
});
