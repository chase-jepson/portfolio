export interface Span {
  top: number;
  bottom: number;
}

export function scrollToShow(scrollTop: number, height: number, spans: readonly Span[]): number {
  if (spans.length === 0) return scrollTop;
  const top = Math.floor(Math.min(...spans.map((span) => span.top)));
  const bottom = Math.ceil(Math.max(...spans.map((span) => span.bottom)));
  if (bottom - top > height || top < scrollTop) return top;
  return bottom > scrollTop + height ? bottom - height : scrollTop;
}

export function reveal(room: HTMLElement, names: readonly string[], attribute: 'data-field' | 'data-box' = 'data-field') {
  const { top, height } = room.getBoundingClientRect();
  const spans = names.flatMap((name) =>
    [...room.querySelectorAll(`[${attribute}="${name}"]`)].map((field) => {
      const box = field.getBoundingClientRect();
      return { top: box.top - top + room.scrollTop, bottom: box.bottom - top + room.scrollTop };
    }),
  );
  room.scrollTop = scrollToShow(room.scrollTop, Math.floor(height), spans);
}
