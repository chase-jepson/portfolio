import { dollars } from '../product-catalog/format';
import type { Change, Entry } from '../product-catalog/history';
import type { Product } from '../product-catalog/types';

const STAFF = 'TreezAdmin';

const LEMON_STATIC: readonly Entry[] = [
  {
    id: 'lemon-5', when: '2027-01-14T11:30', who: 'Dez Halloway',
    groups: [
      {
        title: '3.5 g SKU updated',
        changes: [
          { kind: 'updated', field: 'Base Price', from: '$30', to: '$20' },
          { kind: 'updated', field: 'Total mg THC', from: '700', to: '770' },
          { kind: 'images', title: 'Images added', images: ['lemon-static-front'] },
        ],
      },
      { title: '7 g SKU updated', changes: [{ kind: 'updated', field: 'Base Price', from: '$55', to: '$50' }] },
    ],
  },
  {
    id: 'lemon-4', when: '2027-01-14T11:25', who: 'Dez Halloway',
    groups: [{
      title: 'Product updated',
      changes: [
        { kind: 'list', title: 'General attributes added', items: ['Lab tested', 'Small batch'] },
        { kind: 'list', title: 'General attributes removed', items: ['New arrival'] },
      ],
    }],
  },
  {
    id: 'lemon-3', when: '2027-01-12T11:20', who: 'Inez Fairweather',
    groups: [{
      title: '28 g SKU created',
      changes: [
        { kind: 'set', field: 'SKU Name', to: 'Lemon Static - 28 g' },
        { kind: 'set', field: 'SKU Barcode', to: '0001234500023' },
        { kind: 'set', field: 'Total mg THC', to: '6160' },
      ],
    }],
  },
  {
    id: 'lemon-2', when: '2027-01-12T11:15', who: STAFF,
    groups: [{
      title: 'Product updated',
      changes: [
        { kind: 'updated', field: 'Subcategory', from: 'Pre-Ground', to: 'Pre-Pack' },
        { kind: 'set', field: 'Classification', to: 'Sativa' },
      ],
    }],
  },
  {
    id: 'lemon-1', when: '2027-01-09T11:10', who: 'Inez Fairweather',
    groups: [{
      title: 'Flower product created',
      changes: [
        { kind: 'set', field: 'Name', to: 'Lemon Static' },
        { kind: 'set', field: 'Brand', to: 'Quillbright' },
        { kind: 'set', field: 'Subcategory', to: 'Pre-Ground' },
      ],
    }],
  },
];

const startedRecording = (id: string): Entry => ({
  id: `${id}-start`, when: '2025-07-07T00:00', who: STAFF,
  groups: [{ title: 'Product History Recording Started', changes: [] }],
});

export function seedEntries(product: Product): readonly Entry[] {
  if (product.id === 'lemon-static') return LEMON_STATIC;
  const brand: Change = { kind: 'set', field: 'Brand', to: product.brand };
  return [
    { id: `${product.id}-1`, when: product.updated, who: 'Inez Fairweather', groups: [{ title: 'Product updated', changes: [brand] }] },
    startedRecording(product.id),
  ];
}

const FIRST_WORDS: Readonly<Record<string, string>> = { 'Base Price': 'Price', 'SKU Barcode': 'Barcode' };
const withCents = (value: string) => (/^\$\d+$/.test(value) ? dollars(value.slice(1)) : value);

export function inFirstWords(change: Change): Change {
  switch (change.kind) {
    case 'updated': return { ...change, field: FIRST_WORDS[change.field] ?? change.field, from: withCents(change.from), to: withCents(change.to) };
    case 'set': return { ...change, field: FIRST_WORDS[change.field] ?? change.field, to: withCents(change.to) };
    default: return change;
  }
}
