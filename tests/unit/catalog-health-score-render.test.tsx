import { renderToString } from 'preact-render-to-string';
import { expect, test } from 'vitest';
import { Card } from '../../src/demos/catalog-health-score/Card';
import { Ring, ringOf } from '../../src/demos/catalog-health-score/Ring';
import { listings, startPhotos } from '../../src/demos/catalog-health-score/listings';
import { resultOf } from '../../src/demos/catalog-health-score/store';

test('the grid, drawer, SKU and card reserve their measured ring sizes', () => {
  for (const [size, box] of [['list', 32], ['drawer', 44], ['size', 28], ['card', 48]] as const) {
    const html = renderToString(<Ring state={{ kind: 'score', score: 74 }} size={size} />);
    expect(html).toContain(`viewBox="0 0 ${box} ${box}"`);
    expect(html).toContain('stroke-linecap="round"');
    expect(html).toContain('#fcd34d');
    expect(html).toContain('#d97706');
  }
  const empty = renderToString(<Ring state={{ kind: 'none', reason: 'Inactive' }} size="list" />);
  expect(empty).not.toContain('<svg');
  expect(empty).toContain('No health score: inactive');
  expect(renderToString(<Ring state={{ kind: 'saving', score: 44 }} size="drawer" />)).toContain('viewBox="0 0 36 36"');
});

test('the note names how many sizes the two scores use, and only when there is more than one', () => {
  const result = resultOf(listings.find(({ name }) => name === 'Cloud Ladder')!, startPhotos);
  const noteFor = (sizesCounted: number) =>
    renderToString(<Card id="card" result={result} ring={ringOf(result, false)} sizesCounted={sizesCounted} isPinned onClose={() => {}} />)
      .replace(/<!--.*?-->/g, '')
      .match(/<p class="chs-card__note">(.*?)<\/p>/)?.[1];
  expect(noteFor(2)).toBe('The Image and Description scores are based on 2 sizes.');
  expect(noteFor(3)).toBe('The Image and Description scores are based on 3 sizes.');
  expect(noteFor(1)).toBeUndefined();
});

test('the pinned breakdown uses the extension order and only offers tips for failed checks', () => {
  const render = (name: string) => {
    const result = resultOf(listings.find((product) => product.name === name)!, startPhotos);
    return renderToString(<Card id="card" result={result} ring={ringOf(result, false)} sizesCounted={1} isPinned onClose={() => {}} />);
  };
  const card = render('Sunday Static');
  expect(card).toMatch(/Pinned.*Breakdown.*Product Details.*Description.*Image.*Attributes.*Quick Wins/);
  expect(card.match(/data-check=/g)).toHaveLength(12);
  const complete = render('Cloud Ladder');
  expect(complete).toContain('100/100');
  expect(complete).not.toContain('Quick Wins');
});
