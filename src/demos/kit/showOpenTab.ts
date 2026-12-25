export function showOpenTab(row: HTMLElement) {
  const open = row.querySelector<HTMLElement>('[aria-current]')!;
  const tabs = [...row.children] as HTMLElement[];
  const need = open.offsetLeft + open.offsetWidth - row.clientWidth;
  const left = (tabs.find((tab) => tab.offsetLeft >= need) ?? open).offsetLeft - tabs[0]!.offsetLeft;
  row.style.paddingInlineEnd = `${left - row.scrollWidth + row.clientWidth}px`;
  row.scrollLeft = left;
}
