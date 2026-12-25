export const CHAPTERS = [
  { id: 'parabola', number: 1, name: 'External migrations', tool: 'Parabola' },
  { id: 'snowflake', number: 2, name: 'Moving to Catalog', tool: 'Snowflake' },
  { id: 'service', number: 3, name: 'Migration service', tool: 'Custom software' },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]['id'];

export const PARTS = [
  { id: 'map', chapter: 'parabola', name: 'The map' },
  { id: 'clearance', chapter: 'parabola', name: 'Clearance' },
  { id: 'launch-night', chapter: 'parabola', name: 'Launch night' },
  { id: 'lost-products', chapter: 'snowflake', name: 'Two lost products' },
  { id: 'teach-a-rule', chapter: 'service', name: 'Teach a rule' },
] as const;
export type PartId = (typeof PARTS)[number]['id'];

export const REVIEW = 'second-review';
export type OpenId = PartId | typeof REVIEW;

const isOpenId = (id: string | null): id is OpenId => id === REVIEW || PARTS.some((part) => part.id === id);

export function openFrom(...searches: readonly string[]): OpenId | undefined {
  return searches.map((search) => new URLSearchParams(search).get('open')).find(isOpenId);
}

export const partOf = (id: OpenId): PartId => (id === REVIEW ? 'map' : id);
export const nextPart = (id: PartId) => PARTS[PARTS.findIndex((part) => part.id === id) + 1];

export function addressFor(id: OpenId, href: string): string {
  const url = new URL(href);
  if (id === 'map') url.searchParams.delete('open');
  else url.searchParams.set('open', id);
  return url.pathname + url.search + url.hash;
}
