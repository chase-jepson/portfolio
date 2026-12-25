import { tag } from './plot';
import type { ShopType } from './model';

const CELL = 9;
const PITCH = 11;

export function unitGrid(type: ShopType, { signed, launched }: { signed: number; launched: number }, columns: number): string {
  const rows = Math.ceil(signed / columns);
  const squares = Array.from({ length: signed }, (_, i) =>
    tag('rect', {
      ...(i < launched ? { class: 'launched', style: `--i:${i}` } : {}),
      x: (i % columns) * PITCH,
      y: Math.floor(i / columns) * PITCH,
      width: CELL,
      height: CELL,
    }),
  );
  const [width, height] = [columns * PITCH - (PITCH - CELL), rows * PITCH - (PITCH - CELL)];
  return `<svg class="units ${type}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${squares.join('')}</svg>`;
}
