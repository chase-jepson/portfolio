import type { AuditRow } from './listings';

const DARK = '#7b8290';
const LIGHT = '#d9dce3';
const box = (x: number, y: number, width: number, height: number, round: number) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}" fill="${LIGHT}" stroke="${DARK}" stroke-width="7"/>`;
const lid = (x: number, y: number, width: number, height: number, round = 6) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}" fill="${DARK}"/>`;

const SHAPES = {
  jar: lid(89, 51, 102, 30) + box(74.5, 78.5, 131, 155, 22),
  smallJar: lid(103, 84, 75, 24) + box(93.5, 106.5, 93, 108, 18),
  cartridge: lid(126, 37, 28, 34) + lid(117, 208, 46, 35) + box(112.5, 69.5, 55, 144, 13),
  joint: `<path d="M69 214 199 71" stroke="${DARK}" stroke-width="33" stroke-linecap="round"/><path d="M72 211 184 87" stroke="${LIGHT}" stroke-width="20" stroke-linecap="round"/>`,
  tin: `<ellipse cx="140" cy="167" rx="80" ry="38" fill="${LIGHT}" stroke="${DARK}" stroke-width="7"/><path d="M61 121h158v47H61z" fill="${LIGHT}"/><ellipse cx="140" cy="121" rx="79" ry="37" fill="${DARK}"/>`,
  box: box(65.5, 93.5, 149, 103, 20) + lid(66, 94, 148, 27, 13),
  can: box(93.5, 56.5, 93, 177, 20) + lid(94, 57, 92, 22, 12),
};

const BY_CATEGORY: Readonly<Record<string, string>> = { Flower: SHAPES.jar, Concentrates: SHAPES.smallJar, Vapes: SHAPES.cartridge, 'Pre-rolls': SHAPES.joint, Topicals: SHAPES.tin, Edibles: SHAPES.box, Drinks: SHAPES.can };

export function photo(row: AuditRow, index: number): string {
  const isCategory = row.photos === 'category';
  const label = `${row.product.name} · ${isCategory ? 'category image' : `captured image ${index + 1}`}`;
  const words = isCategory ? `<text x="140" y="266" fill="#6b7280" font-family="Helvetica, Arial, sans-serif" font-size="21" text-anchor="middle">category image</text>` : '';
  return `<figure><svg viewBox="0 0 280 280" role="img" aria-label="${label.replaceAll('&', '&amp;')}"><rect width="280" height="280" fill="${isCategory ? '#ebedf1' : '#f3f5f7'}"/>${BY_CATEGORY[row.product.category]}${words}</svg><figcaption>${isCategory ? 'Captured category image' : 'Captured product photo'}</figcaption></figure>`;
}
