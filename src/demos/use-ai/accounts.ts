type AppWindow = Window & { render(): void; syncWindowSize(): void };

const kindOf = (node: Node) =>
  node instanceof HTMLElement ? `${node.nodeName} ${node.classList[0] ?? ''}` : node.nodeName;

export function keepAccounts(win: Window): void {
  const app = win as AppWindow;
  const shown = win.document.getElementById('accounts')!;
  const draft = win.document.createElement('div');
  draft.hidden = true;
  win.document.body.append(draft);
  const drawApp = app.render;
  const { syncWindowSize } = app;
  const headings = new WeakMap<Element, HTMLElement>();

  const makeButton = (heading: HTMLElement) => {
    const button = win.document.createElement('button');
    button.type = 'button';
    button.className = heading.className;
    const caret = heading.querySelector('.caret')!;
    button.setAttribute('aria-expanded', String(caret.textContent === '▾'));
    caret.setAttribute('aria-hidden', 'true');
    button.append(...heading.childNodes);
    heading.replaceWith(button);
    headings.set(button, heading);
  };

  const update = (old: Element, next: Element) => {
    if (headings.has(next)) headings.set(old, headings.get(next)!);
    for (const { name, value } of next.attributes) {
      if (name !== 'style' && old.getAttribute(name) !== value) old.setAttribute(name, value);
    }
    if (old instanceof HTMLElement && next instanceof HTMLElement && old.style.cssText !== next.style.cssText) {
      old.style.cssText = next.style.cssText;
    }
    updateChildren(old, next);
  };
  const updateChildren = (old: Element, next: Element) => {
    const children = [...next.childNodes];
    while (old.childNodes.length > children.length) old.lastChild!.remove();
    children.forEach((child, index) => {
      const there = old.childNodes[index];
      if (!there) old.append(child);
      else if (kindOf(there) !== kindOf(child)) there.replaceWith(child);
      else if (there instanceof Element) update(there, child as Element);
      else if (there.nodeValue !== child.nodeValue) there.nodeValue = child.nodeValue;
    });
  };

  shown.addEventListener('click', ({ target }) => {
    const button = (target as Element).closest('button');
    if (button) headings.get(button)?.click();
  });

  app.render = () => {
    shown.id = '';
    draft.id = 'accounts';
    app.syncWindowSize = () => {};
    try {
      drawApp();
    } finally {
      draft.id = '';
      shown.id = 'accounts';
      app.syncWindowSize = syncWindowSize;
    }
    for (const heading of draft.querySelectorAll<HTMLElement>('.clickable')) makeButton(heading);
    updateChildren(shown, draft);
    draft.replaceChildren();
    syncWindowSize();
  };
}
