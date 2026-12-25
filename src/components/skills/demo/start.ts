import { keepButtonsFromSelecting } from '../../../demos/double-click-selection';
import { doublePressCheck } from '../../../demos/double-press';
import { stepAfter, type Scene } from './scene';

const LOADERS: Record<string, () => Promise<Scene>> = {
  rotate: () => import('./scenes/rotate').then(({ rotate }) => rotate),
  'wind-down': () => import('./scenes/wind-down').then(({ windDown }) => windDown),
  'check-in': () => import('./scenes/check-in').then(({ checkIn }) => checkIn),
  pause: () => import('./scenes/pause').then(({ pause }) => pause),
};

const findAll = <T extends HTMLElement>(parent: ParentNode, selector: string) => [...parent.querySelectorAll<T>(selector)];
const setText = (node: HTMLElement, text: string) => {
  if (node.textContent !== text) node.textContent = text;
};

function play(panel: HTMLElement, scene: Scene) {
  const status = panel.querySelector<HTMLElement>('[data-status]')!;
  const parts = findAll(panel, '[data-part]');
  const texts = findAll(panel, '[data-text]');
  const actions = findAll<HTMLButtonElement>(panel, '[data-action]');
  const controls = findAll<HTMLButtonElement>(panel, '[data-control]');
  let at = scene.start;

  const draw = () => {
    const step = scene.steps[at]!;
    const held = document.activeElement;
    setText(status, step.status);
    status.parentElement!.dataset.tone = step.tone ?? '';
    parts.forEach((part) => (part.dataset.state = step.parts[part.dataset.part!]));
    texts.forEach((node) => setText(node, step.texts[node.dataset.text!]!));
    actions.forEach((button, index) => {
      const action = step.actions[index];
      button.disabled = !action;
      button.toggleAttribute('data-empty', !action);
      if (action) setText(button, action.label);
    });
    controls.forEach((button) => (button.disabled = !step.controls?.[button.dataset.control!]));
    if (held instanceof HTMLButtonElement && held.disabled && panel.contains(held)) {
      [...actions, ...controls].find(({ disabled }) => !disabled)?.focus({ preventScroll: true });
    }
  };
  const go = (to: string | undefined) => {
    if (!to) return;
    at = stepAfter(scene, at, to);
    draw();
  };
  const showResult = () => {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.querySelector('.result')!.scrollIntoView({ block: 'nearest', behavior: isCalm ? 'instant' : 'smooth' });
  };

  const isSecondHalf = doublePressCheck();
  const onPress = (button: HTMLButtonElement, press: () => void) =>
    button.addEventListener('click', (click) => {
      if (!isSecondHalf(click)) press();
    });
  actions.forEach((button, index) => onPress(button, () => go(scene.steps[at]!.actions[index]?.to)));
  controls.forEach((button) =>
    onPress(button, () => {
      go(scene.steps[at]!.controls?.[button.dataset.control!]);
      showResult();
    }),
  );
  draw();
  panel.dataset.ready = '';
}

function start(root: HTMLElement) {
  const tabs = findAll<HTMLButtonElement>(root, '[role="tab"]');
  const loaded = new Set<string>();

  const load = async (panel: HTMLElement, id: string) => {
    if (loaded.has(id)) return;
    loaded.add(id);
    try {
      play(panel, await LOADERS[id]!());
    } catch (error) {
      loaded.delete(id);
      console.error(`The /${id} replay did not load`, error);
      setText(panel.querySelector<HTMLElement>('[data-status]')!, 'This replay didn’t load. Reload the page to try again.');
    }
  };
  const select = (chosen: HTMLButtonElement) => {
    for (const tab of tabs) {
      const isChosen = tab === chosen;
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)!;
      tab.setAttribute('aria-selected', String(isChosen));
      tab.tabIndex = isChosen ? 0 : -1;
      panel.toggleAttribute('data-shown', isChosen);
      if (isChosen) void load(panel, tab.id);
      else panel.querySelector('details')!.open = false;
    }
  };
  const fromAddress = () => tabs.find(({ id }) => `#${id}` === location.hash);
  const open = (tab: HTMLButtonElement) => {
    select(tab);
    history.replaceState(history.state, '', `#${tab.id}`);
  };

  tabs.forEach((tab, index) => {
    tab.disabled = false;
    tab.addEventListener('click', () => open(tab));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const moves: Record<string, number> = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      };
      const next = tabs[moves[event.key] ?? -1];
      if (!next) return;
      event.preventDefault();
      open(next);
      next.focus();
    });
  });
  addEventListener('hashchange', () => {
    const tab = fromAddress();
    if (tab) select(tab);
  });
  keepButtonsFromSelecting(root);
  select(fromAddress() ?? tabs[0]!);
  root.dataset.ready = '';
}

const root = document.querySelector<HTMLElement>('[data-skills-demo]');
if (root) start(root);
