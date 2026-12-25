import { YOU, isYou, type Store } from '../market/menus';

type Hue = number | null;
const colorOf = (hue: Hue) => (hue === null ? '' : `--hue:${hue}`);
const kindOf = (store: Store, hue: Hue) => {
  if (isYou(store)) return ' wn-dot--you';
  return hue === null ? ' wn-dot--none' : '';
};

export const swatch = (store: Store, size: number, hue: Hue = store.hue) => `<i class="wn-swatch${kindOf(store, hue)}" style="width:${size}px;height:${size}px;${colorOf(hue)}"></i>`;

export const dot = (store: Store, size: number, [x, y]: readonly [number, number], label: string, action = '', hue: Hue = store.hue) =>
  `<div class="wn-dot${kindOf(store, hue)}" role="${action ? 'button' : 'img'}" tabindex="0" data-store="${store.id}" ${action} aria-label="${label.replaceAll('&', '&amp;')}" style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;${colorOf(hue)}"></div>`;

export const legend = () => `<div class="wn-legend"><span><i class="wn-swatch wn-dot--you"></i>${YOU.name}</span><span><i class="wn-swatch" style="--hue:230"></i>Competitor (readable menu)</span><span><i class="wn-swatch wn-dot--none"></i>Menu not readable</span></div>`;

export const mapCard = (note: string, dots: string, below: string) =>
  `<div class="wn-card wn-plot"><div class="wn-plot__head"><b>Where they are</b><span>${note}</span></div><div class="wn-map">${dots}</div>${below}</div>`;
