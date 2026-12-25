import type { Beat } from '../model/beats';

const FLIGHT_MS = 620;
const LEG_MS = 420;
const HAS_ROOM = '(min-width: 900px)';

const centerOf = (tool: Element, desk: DOMRect) => {
  const box = tool.getBoundingClientRect();
  return { x: box.left + box.width / 2 - desk.left, y: box.top + box.height / 2 - desk.top };
};

export function fly(desk: HTMLElement, { from, to, by, carries }: Beat): { done: Promise<unknown>; land: () => void } | null {
  if (!from || !matchMedia(HAS_ROOM).matches) return null;
  const stops = [from, ...(by === 'Zapier' ? (['zapier'] as const) : []), to];
  const room = desk.getBoundingClientRect();
  const points = stops.map((id) => centerOf(desk.querySelector(`[data-tool="${id}"]`)!, room));
  const card = document.createElement('p');
  card.className = 'packet';
  card.setAttribute('aria-hidden', 'true');
  card.textContent = carries;
  desk.append(card);
  const flight = card.animate(
    points.map(({ x, y }) => ({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%)`, easing: 'cubic-bezier(.45,0,.25,1)' })),
    { duration: stops.length > 2 ? LEG_MS * 2 : FLIGHT_MS, fill: 'both' },
  );
  const done = flight.finished.catch(() => undefined).then(() => card.remove());
  return { done, land: () => flight.finish() };
}
