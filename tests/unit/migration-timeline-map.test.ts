import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { fit, ICONS_FROM, keepInView, levelOf, panBy, panTo, zoomAt } from '../../src/demos/migration-timeline/map/camera';
import {
  clean, errorsIn, FIXES, join, measure, PRODUCT_ROW, sharedType, STOCK_ROW, STOPS, stopAt, stopBox, storeType, trailTo,
} from '../../src/demos/migration-timeline/map/drink';
import { KIND_INFO } from '../../src/demos/migration-timeline/map/kinds';
import { EDGE_ROWS } from '../../src/demos/migration-timeline/map/template';
import { CARDS, EDGES, roundedPath, stepOf, STEPS, wayBetween, WORLD, type Box } from '../../src/demos/migration-timeline/map/world';

const holds = (outer: Box, inner: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the template', () => {
  test('has 185 steps in 25 cards, the two approved counts', () => {
    expect(CARDS).toHaveLength(25);
    expect(STEPS).toHaveLength(185);
    expect(CARDS.reduce((sum, { steps }) => sum + steps.length, 0)).toBe(185);
  });

  test('counts each step once: no two share a place, and each one sits inside its own card', () => {
    expect(new Set(STEPS.map(({ x, y }) => `${x},${y}`)).size).toBe(185);
    expect(STEPS.map(({ index }) => index)).toEqual(STEPS.map((_, at) => at));
    for (const step of STEPS) expect(holds(CARDS[step.card]!, step), step.label).toBe(true);
  });

  test('no card covers another', () => {
    const pairs = CARDS.flatMap((a, at) => CARDS.slice(at + 1).filter((b) => overlaps(a, b)).map((b) => `${a.title} / ${b.title}`));
    expect(pairs).toEqual([]);
  });

  test('every step is wired in, and only files start a line', () => {
    const wired = new Set(EDGES.flatMap(({ from, to }) => [from, to]));
    expect(STEPS.filter(({ index }) => !wired.has(index))).toEqual([]);
    const fed = new Set(EDGES.map(({ to }) => to));
    const starts = STEPS.filter(({ index }) => !fed.has(index));
    expect(new Set(starts.map(({ kind }) => kind))).toEqual(new Set(['Pull from CSV file']));
  });

  test('names no other company, and explains every kind of step', () => {
    const words = JSON.stringify(CARDS);
    expect(words).not.toMatch(/https?:|vendor|retired|\.com/i);
    for (const { kind } of STEPS) expect(KIND_INFO[kind].does, kind).toMatch(/\.$/);
  });

  test('keeps the captured connectors: from which step, to which step, and by which way', () => {
    expect(EDGE_ROWS).toHaveLength(189);
    expect(createHash('sha256').update(JSON.stringify(EDGE_ROWS)).digest('hex')).toBe('796a143afc4c0ef1aab76fb4d2304449896f8ba4d2022d90584987bda0c25201');
  });

  test('a connector with turns keeps round corners and ends at the next step', () => {
    expect(roundedPath([[0, 0], [100, 0], [100, 200], [300, 200]])).toBe('M0 0L70 0Q100 0 100 30L100 170Q100 200 130 200L300 200');
  });
});

describe('the drink', () => {
  const typed = sharedType(clean(join(PRODUCT_ROW, STOCK_ROW)));

  test('the join adds the stock, and the shared rules file the seltzer as an edible', () => {
    expect(join(PRODUCT_ROW, STOCK_ROW)).toMatchObject({ 'Product ID': 'OLD-5512', Units: 24, Package: 'DEMO-0417' });
    expect(typed.Name).toBe('PONDLIGHT PEAR SELTZER 4PK 48 FL OZ (8MG THC)');
    expect(typed.Type).toBe('EDIBLE');
  });

  test('the error log passes the wrong type, so only a person can catch it', () => {
    expect(errorsIn(measure(typed))).toEqual([]);
    expect(errorsIn({ ...measure(typed), Type: 'SELTZER' })).toEqual(['Invalid Product Type']);
    expect(errorsIn({ ...measure(typed), Amount: '' })).toEqual(['Missing Amount']);
  });

  test('the store’s own rule makes it a drink of 8 milligrams', () => {
    expect(measure(storeType(typed))).toMatchObject({ Type: 'BEVERAGE', Unit: 'MILLIGRAMS', Amount: 8 });
  });

  test('exactly one place to fix it is right, and it’s the store’s own card', () => {
    expect(FIXES.filter(({ isRight }) => isRight).map(({ id }) => id)).toEqual(['store']);
    const cardAt = (id: Parameters<typeof stopAt>[0]) => CARDS[STEPS[STOPS[stopAt(id)]!.at]!.card]!;
    expect([cardAt('type').mark, cardAt('review').mark, cardAt('override').mark]).toEqual(['locked', 'check', 'edit']);
  });

  test('two files leave the flow, and the stock carries the new ID', () => {
    const [product, stock] = STOPS.at(-1)!.tables;
    expect(product!.row).toEqual({ Name: 'PONDLIGHT PEAR SELTZER 4PK 48 FL OZ (8MG THC)', Type: 'BEVERAGE', Amount: 8, Unit: 'MILLIGRAMS' });
    expect(stock!.row).toEqual({ 'Treez product ID': 'NEW-0091', Package: 'DEMO-0417', Units: 24 });
  });

  test('its trail is an unbroken line of real connectors that only grows', () => {
    STOPS.forEach((stop, at) => {
      const trail = trailTo(at);
      for (const edge of trail) expect(EDGES).toContain(edge);
      if (at === 0) return;
      expect(trail.some(({ to }) => to === stop.at), stop.id).toBe(true);
      expect(trail).toEqual(expect.arrayContaining(trailTo(at - 1)));
      const starts = [stepOf(2, 'Product Export (Active)').index, stepOf(2, 'Inventory Export').index];
      const reached = new Set([...starts, ...trail.map(({ to }) => to)]);
      expect(trail.filter(({ from }) => !reached.has(from))).toEqual([]);
    });
  });

  test('no way leads backwards', () => {
    expect(wayBetween(STOPS.at(-1)!.at, STOPS[0]!.at)).toEqual([]);
  });
});

describe('the camera', () => {
  const view = { width: 900, height: 560 };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const shown = (box: Box, camera: { x: number; y: number; zoom: number }): Box => ({
    x: box.x * camera.zoom + camera.x, y: box.y * camera.zoom + camera.y, width: box.width * camera.zoom, height: box.height * camera.zoom,
  });
  const frame = { x: -0.01, y: -0.01, width: view.width + 0.02, height: view.height + 0.02 };

  test('fits the whole map, and every stop beside the panel', () => {
    expect(holds(frame, shown(WORLD, fit(WORLD, view, none)))).toBe(true);
    for (const stop of STOPS) {
      const box = shown(stopBox(stop), fit(stopBox(stop), view, { ...none, right: 340 }));
      expect(holds({ ...frame, width: 560.02 }, box), stop.id).toBe(true);
    }
  });

  test('an open card shows its steps on the smallest phone, from its top left corner', () => {
    for (const card of CARDS) {
      const camera = fit(card, { width: 278, height: 190 }, { top: 50, right: 8, bottom: 8, left: 8 }, 0.8, ICONS_FROM);
      expect(levelOf(camera.zoom), card.title).not.toBe('far');
      const { x, y } = shown(card, camera);
      expect(x).toBeGreaterThanOrEqual(7.99);
      expect(y).toBeGreaterThanOrEqual(49.99);
    }
  });

  test('zooming keeps the point under the pointer', () => {
    const before = fit(WORLD, view, none);
    const after = zoomAt(before, 2, 300, 200, 0.01);
    expect((300 - after.x) / after.zoom).toBeCloseTo((300 - before.x) / before.zoom);
    expect(after.zoom).toBeCloseTo(before.zoom * 2);
    expect(zoomAt(before, 0.0001, 0, 0, 0.05).zoom).toBe(0.05);
  });

  test('a long drag never loses the map', () => {
    const lost = panBy(fit(WORLD, view, none), 90_000, -90_000);
    const world = shown(WORLD, keepInView(lost, WORLD, view));
    const seen = Math.min(world.x + world.width, view.width) - Math.max(world.x, 0);
    expect(seen).toBeGreaterThanOrEqual(view.width / 4 - 0.01);
    expect(Math.min(world.y + world.height, view.height) - Math.max(world.y, 0)).toBeGreaterThanOrEqual(view.height / 4 - 0.01);
  });

  test('moves just enough to show a box, and not at all when it shows already', () => {
    const camera = { x: 0, y: 0, zoom: 1 };
    const padding = { top: 50, right: 10, bottom: 10, left: 10 };
    const box = (x: number, y: number): Box => ({ x, y, width: 100, height: 100 });
    expect(panTo(camera, box(200, 200), view, padding)).toBe(camera);
    expect(panTo(camera, box(-40, 0), view, padding)).toEqual({ x: 50, y: 50, zoom: 1 });
    expect(panTo(camera, box(850, 500), view, padding)).toEqual({ x: -60, y: -50, zoom: 1 });
  });

  test('shows colors when it’s tiny, card names from afar, then icons, then every step’s name', () => {
    expect([0.03, 0.07, 0.2, 0.6].map(levelOf)).toEqual(['tiny', 'far', 'mid', 'near']);
  });
});
