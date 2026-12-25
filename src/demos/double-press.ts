export const DOUBLE_PRESS_MS = 500;
const DOUBLE_PRESS_PX = 40;

type Click = Pick<MouseEvent, 'detail' | 'timeStamp' | 'clientX' | 'clientY'>;

export function doublePressRule(): (click: Click, pointer: string) => boolean {
  let counted: Click | null = null;
  return (click, pointer) => {
    if (click.detail === 0) return false;
    const isSecondOfPair = click.detail % 2 === 0;
    const isFirstByMouse = click.detail === 1 && pointer === 'mouse';
    const isSoon = counted !== null && click.timeStamp - counted.timeStamp < DOUBLE_PRESS_MS;
    const isNear = counted !== null && Math.hypot(click.clientX - counted.clientX, click.clientY - counted.clientY) < DOUBLE_PRESS_PX;
    if (isSecondOfPair || (!isFirstByMouse && isSoon && isNear)) return true;
    counted = { detail: click.detail, timeStamp: click.timeStamp, clientX: click.clientX, clientY: click.clientY };
    return false;
  };
}

let pointer = '';
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', ({ pointerType }) => {
    pointer = pointerType;
  }, true);
}

export function doublePressCheck(): (click: Click) => boolean {
  const isSecondHalf = doublePressRule();
  return (click) => isSecondHalf(click, pointer);
}
