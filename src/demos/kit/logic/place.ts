const GAP = 4;
const EDGE = 8;

interface Size {
  width: number;
  height: number;
}

export function placeBelow(anchor: { left: number; top: number; bottom: number }, size: Size, view: Size) {
  const below = view.height - anchor.bottom - GAP - EDGE;
  const above = anchor.top - GAP - EDGE;
  const isAbove = size.height > below && above > below;
  return {
    left: Math.max(EDGE, Math.min(anchor.left, view.width - size.width - EDGE)),
    top: isAbove ? anchor.top - GAP - Math.min(size.height, above) : anchor.bottom + GAP,
    maxHeight: isAbove ? above : below,
  };
}
