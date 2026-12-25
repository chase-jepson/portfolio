import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  canSave, COLLECTIONS, EMPTY_DRAFT, saveDraft, searchCollections,
} from '../../src/demos/help-inside-the-app/logic/collections';
import { MENUS, MODULE_ORDER, nextVideo, videosOf } from '../../src/demos/help-inside-the-app/logic/menus';
import { ARROW, placeTip } from '../../src/demos/help-inside-the-app/logic/place';
import { FRIDAY, isMoveNight, nextWeekday, toIso, TUESDAY, writeEmail } from '../../src/demos/help-inside-the-app/logic/schedule';
import { boldParts, nextStep, TOUR, type AppEvent } from '../../src/demos/help-inside-the-app/logic/tour';

describe('the help menus', () => {
  test.each([['catalog', 8, 6], ['discounts', 8, 8], ['organization', 10, 9]] as const)('%s has %i tasks and %i videos', (module, tasks, videos) => {
    expect(MENUS[module].tasks).toHaveLength(tasks);
    expect(videosOf(module)).toHaveLength(videos);
  });

  test('the Catalog menu has the real names, with their uneven capitals, in the real order', () => {
    expect(MENUS.catalog.tasks.map(({ name }) => name)).toEqual([
      'Catalog Overview', 'Add a Product', 'Edit a Product', 'Deactivate a product', 'Activate a product',
      'Edit Catalog Pricing', 'Add an Automated Collection', 'Add a Manual Collection',
    ]);
  });

  test('the picker lists the modules in the real order', () => {
    expect(MODULE_ORDER.map((id) => MENUS[id].name)).toEqual(['Organization Settings', 'Catalog', 'Discounts']);
  });

  test('Next in the video panel skips a shared video and starts over after the last one', () => {
    expect(nextVideo('catalog', 'Catalog Overview')).toBe('Create and Edit a Product');
    expect(nextVideo('catalog', 'Create and Edit a Product')).toBe('Activate and Deactivate Products');
    expect(nextVideo('catalog', 'Create a Manual Collection')).toBe('Catalog Overview');
  });
});

describe('the tour', () => {
  const EVENTS: AppEvent[] = ['proceed', 'add-collection', 'create', 'details', 'rule', 'save'];

  test('has six steps, and each one waits for its own thing', () => {
    expect(TOUR.map(({ waitsFor }) => waitsFor)).toEqual(EVENTS);
  });

  test('the last step names only what its bright part holds', () => {
    expect(TOUR.at(-1)).toMatchObject({ target: 'save', text: 'When you’re done, click **Save** to save your collection.' });
  });

  test('moves only when the thing it waits for happens', () => {
    for (const [step, { waitsFor }] of TOUR.entries()) {
      for (const event of EVENTS) expect(nextStep(step, event)).toBe(event === waitsFor ? step + 1 : step);
    }
  });

  test('a finished tour hears nothing', () => {
    expect(nextStep(TOUR.length, 'save')).toBe(TOUR.length);
  });

  test('every second part of a text is bold', () => {
    expect(boldParts('Click **Save** now')).toEqual(['Click ', 'Save', ' now']);
    for (const { text } of TOUR) expect(boldParts(text).length % 2, text).toBe(1);
  });
});

describe('the dates', () => {
  const JAN_14 = new Date(2026, 0, 14, 21, 30);
  test.each([
    ['2026-01-20', true, 'a Tuesday, 6 days away'],
    ['2026-01-14', true, 'a Wednesday, today, also late in the evening'],
    ['2026-01-28', true, 'a Wednesday, exactly 14 days away'],
    ['2026-01-16', false, 'a Friday'],
    ['2026-02-02', false, 'a Monday, but 19 days away'],
    ['2026-01-13', false, 'in the past'],
    ['2026-01-19', true, 'a Monday'],
    ['2026-01-22', false, 'a Thursday'],
    ['', false, 'nothing picked'],
    ['0026-01-20', false, 'a year that is half typed'],
  ])('%s: %s, because it is %s', (iso, isAllowed) => {
    expect(isMoveNight(iso, JAN_14)).toBe(isAllowed);
  });

  afterEach(() => vi.unstubAllEnvs());

  test('a day still counts as 14 days away when the clocks change in between', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    const before = new Date(2026, 1, 23, 12);
    expect(isMoveNight('2026-03-09', before)).toBe(true);
    expect(isMoveNight('2026-03-10', before)).toBe(false);
  });

  test('the two helper buttons always find a day inside the two weeks', () => {
    for (let day = 0; day < 7; day += 1) {
      const now = new Date(2026, 11, 21 + day, 23, 59);
      expect(new Date(`${nextWeekday(now, FRIDAY)}T12:00`).getDay()).toBe(FRIDAY);
      expect(isMoveNight(nextWeekday(now, FRIDAY), now)).toBe(false);
      expect(isMoveNight(nextWeekday(now, TUESDAY), now)).toBe(true);
      expect(nextWeekday(now, TUESDAY)).not.toBe(toIso(now));
    }
  });

  test('the email has the real words, an invented name, and the date the US way', () => {
    const { subject, body } = writeEmail('2026-01-20');
    expect(subject).toBe('Wickerby - Schedule Catalog Migration');
    expect(body).toBe(
      "Hi Robin,\n\nOur Catalog is staged and we're ready to schedule our migration to the new Catalog.\n\nRequested migration date (after hours): 01/20/2026\n\nThanks,",
    );
  });
});

describe('where the tour puts its card', () => {
  const CARD = { width: 380, height: 108 };
  const SCREEN = { width: 1456, height: 811 };

  test('matches the real screen: left of "Add Collection", with the arrow at its middle', () => {
    const spot = placeTip({ left: 1288, top: 80, width: 136, height: 35 }, CARD, SCREEN, ['left', 'bottom']);
    expect(spot).toEqual({ side: 'left', left: 1288 - ARROW - 380, top: 79.5, arrow: 18 });
  });

  test('goes under the button on a phone, and stays inside the screen', () => {
    const target = { left: 200, top: 80, width: 136, height: 44 };
    const spot = placeTip(target, { width: 334, height: 128 }, { width: 350, height: 560 }, ['left', 'bottom']);
    expect(spot).toEqual({ side: 'bottom', left: 8, top: 134, arrow: 260 });
  });

  test('takes the roomiest side when none has enough', () => {
    const spot = placeTip({ left: 0, top: 200, width: 350, height: 250 }, CARD, { width: 400, height: 500 }, ['bottom', 'top']);
    expect(spot.side).toBe('top');
    expect(spot.top).toBeGreaterThanOrEqual(8);
  });

  test('the arrow never leaves the card', () => {
    const spot = placeTip({ left: 0, top: 0, width: 10, height: 10 }, CARD, SCREEN, ['bottom']);
    expect(spot).toMatchObject({ left: 8, arrow: 18 });
  });
});

describe('the collections', () => {
  test('there are 65, as on the real page, and every id is its own', () => {
    expect(COLLECTIONS).toHaveLength(65);
    expect(new Set(COLLECTIONS.map(({ id }) => id)).size).toBe(65);
  });

  test('search looks inside the name, in any case', () => {
    expect(searchCollections(COLLECTIONS, ' little comet ')).toHaveLength(8);
    expect(searchCollections(COLLECTIONS, 'nothing like this')).toEqual([]);
  });

  test('Save needs a name and one full rule', () => {
    const include = [{ filter: 'Brand', values: ['Night Market'] }];
    const draft = { ...EMPTY_DRAFT, isDirty: true, name: 'Drinks' };
    expect(canSave(draft)).toBe(false);
    expect(canSave({ ...draft, name: '  ', include })).toBe(false);
    expect(canSave({ ...draft, include: [{ filter: 'Brand', values: [] }] })).toBe(false);
    expect(canSave({ ...draft, include })).toBe(true);
  });

  test('a new collection comes first, and an edited one is not doubled', () => {
    const now = new Date(2026, 11, 21);
    const added = saveDraft(COLLECTIONS, { ...EMPTY_DRAFT, name: ' Drinks ' }, now);
    expect(added).toHaveLength(66);
    expect(added[0]).toMatchObject({ name: 'Drinks', updated: 'Dec 21, 2026', type: 'Automated' });
    const edited = saveDraft(added, { ...EMPTY_DRAFT, id: COLLECTIONS[4]!.id, name: 'Renamed' }, now);
    expect(edited).toHaveLength(66);
    expect(edited[0]!.name).toBe('Renamed');
  });
});
