export const OFFER = { name: 'Last Chance Shelf', price: 5, tag: 'Last Chance Shelf' };

export interface Package { id: string; product: string; price: number; tag: string | null; note: string }

export const PACKAGES: readonly Package[] = [
  { id: 'PKG-A', product: 'Plum Gummies', price: 20, tag: OFFER.tag, note: 'Best by next week' },
  { id: 'PKG-B', product: 'Plum Gummies', price: 20, tag: null, note: 'Arrived this morning' },
  { id: 'PKG-C', product: 'Plum Gummies', price: 20, tag: null, note: 'Arrived this morning' },
];

export const oldPrice = ({ tag, price }: Package) => (tag === OFFER.tag ? OFFER.price : price);

export const collection = (packages: readonly Package[]) => [...new Set(packages.filter(({ tag }) => tag === OFFER.tag).map(({ product }) => product))];
export const newPrice = (each: Package, packages: readonly Package[]) => (collection(packages).includes(each.product) ? OFFER.price : each.price);

export const hitByAccident = (packages: readonly Package[]) => packages.filter((each) => newPrice(each, packages) < oldPrice(each));

export interface Call { id: 'on' | 'narrow' | 'leave'; label: string; lead: string; result: string; isRight?: boolean }

export const CALLS: readonly Call[] = [
  { id: 'on', label: 'Turn it on anyway', lead: 'Nothing would warn you.', result: 'The store would find out from its sales.' },
  { id: 'narrow', label: 'Pick fewer products', lead: 'There’s only one product here.', result: 'The tag is on the package, where a collection can’t see it.' },
  {
    id: 'leave', label: 'Leave it behind', lead: 'That was my call too.', isRight: true,
    result: 'My rule was never wider, unless the store says yes in writing. The store set its clearance offers up again in Treez.',
  },
];
