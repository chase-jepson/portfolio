const SVG = 'http://www.w3.org/2000/svg';
type Attributes = Record<string, string | number>;

export function set(node: Element, attributes: Attributes): void {
  for (const [name, value] of Object.entries(attributes)) {
    const text = typeof value === 'number' ? value.toFixed(1) : value;
    if (node.getAttribute(name) !== text) node.setAttribute(name, text);
  }
}

export function svg(tag: string, attributes: Attributes = {}, ...children: (Element | string)[]): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

export const setText = (node: Element, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};
