import { previewPath } from './registry';

const scenes = new WeakMap<HTMLElement, Promise<HTMLElement | null>>();
const moving = new WeakSet<HTMLElement>();

function sceneIn({ contentDocument, contentWindow }: HTMLIFrameElement): HTMLElement | null {
  const scene = contentDocument?.querySelector<HTMLElement>('.scene');
  const isStyled = scene && contentWindow!.getComputedStyle(scene).containerType === 'inline-size';
  return isStyled ? scene : null;
}

function fetchScene(box: HTMLElement, slug: string): Promise<HTMLElement | null> {
  const frame = document.createElement('iframe');
  frame.tabIndex = -1;
  frame.title = 'Preview';
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.src = previewPath(slug);
  return new Promise((resolve) => {
    const finish = () => {
      const scene = sceneIn(frame);
      if (!scene) frame.remove();
      resolve(scene);
    };
    frame.addEventListener('load', finish, { once: true });
    box.append(frame);
  });
}

export function load(box: HTMLElement): Promise<HTMLElement | null> {
  const known = scenes.get(box);
  if (known) return known;
  const { scene: slug } = box.dataset;
  const inPage = box.querySelector<HTMLElement>(':scope > .scene');
  const scene = inPage || !slug ? Promise.resolve(inPage) : fetchScene(box, slug);
  scenes.set(box, scene);
  void scene.then((found) => found ?? scenes.delete(box));
  return scene;
}

export async function show(box: HTMLElement, isMoving: boolean): Promise<void> {
  if (isMoving) moving.add(box);
  else moving.delete(box);
  const scene = await load(box);
  if (!scene) return;
  scene.classList.add('still');
  if (moving.has(box)) {
    scene.getBoundingClientRect();
    scene.classList.remove('still');
  }
  box.classList.add('shown');
}

export function rest(box: HTMLElement): void {
  moving.delete(box);
  const known = scenes.get(box) ?? (box.querySelector(':scope > .scene') ? load(box) : undefined);
  void known?.then((scene) => scene?.classList.add('still'));
}
