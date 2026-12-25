const UNDER_THE_PANEL = '[data-part="tabs"], .r-pane';

export function coverControls(root: HTMLElement): void {
  const panel = root.querySelector('.r-panel');
  const isBeside = panel !== null && getComputedStyle(panel).position !== 'fixed';
  const edge = isBeside ? panel.getBoundingClientRect().left : Infinity;
  for (const part of root.querySelectorAll<HTMLElement>(UNDER_THE_PANEL)) {
    let isAllCovered = isBeside;
    for (const control of part.querySelectorAll<HTMLElement>('button, input, a[href]')) {
      const { left, width } = control.getBoundingClientRect();
      control.inert = left + width / 2 >= edge;
      isAllCovered &&= control.inert;
    }
    part.inert = isAllCovered;
  }
}
