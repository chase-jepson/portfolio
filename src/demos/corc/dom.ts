export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function onChange<T>(write: (value: T) => void): (value: T) => void {
  let last: { value: T } | null = null;
  return (value) => {
    if (last && last.value === value) return;
    last = { value };
    write(value);
  };
}

export const textSetter = (node: HTMLElement): ((text: string) => void) =>
  onChange((text) => {
    node.textContent = text;
  });

export const attributeSetter = (node: HTMLElement, name: string): ((value: string) => void) =>
  onChange((value) => {
    node.setAttribute(name, value);
  });

export const hiddenSetter = (node: HTMLElement): ((isHidden: boolean) => void) =>
  onChange((isHidden) => {
    node.hidden = isHidden;
  });
