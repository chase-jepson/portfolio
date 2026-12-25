import { dateForBox } from '../../salesforce/parts';
import type { Logic, Flow } from '../../weedy/engine/flow';
import { answer, back } from '../../weedy/engine/flow';
import type { Value } from '../../weedy/engine/types';
import { startGifs } from '../../weedy/ui/gif';
import { boxId, hiddenLines, screenBody, screenButtons } from '../../weedy/ui/panel';
import { reveal } from './reveal';
import { formView } from './shell';
import type { State } from './state';

export function requestForm(root: HTMLElement, logic: Logic, read: () => State, write: (flow: Flow) => void) {
  const panel = root.querySelector<HTMLElement>('#weedy-panel')!;
  const body = panel.querySelector<HTMLElement>('[data-part="body"]')!;
  const buttons = panel.querySelector<HTMLElement>('[data-part="buttons"]')!;

  function draw() {
    const view = formView(read(), logic);
    body.innerHTML = screenBody(view).markup;
    buttons.innerHTML = screenButtons(view).markup;
    body.setAttribute('aria-label', logic.tool.screens[view.flow.screen]!.name);
    startGifs(body);
  }

  function set(field: string, value: Value) {
    const { flow } = read();
    write(answer(flow, field, value));
    for (const [index, isHidden] of hiddenLines(formView(read(), logic))) {
      const line = body.querySelector<HTMLElement>(`[data-line="${index}"]`);
      if (line) line.hidden = isHidden;
    }
    if (!flow.errors[field]) return;
    const box = body.querySelector<HTMLElement>(`[data-box="${field}"]`)!;
    box.classList.remove('has-error');
    box.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    box.querySelector('.sf-error')!.textContent = '';
  }

  function focus(field: string) {
    reveal(body, [field], 'data-box');
    const control = document.getElementById(boxId(read().flow.screen, field)) ?? body;
    control.focus({ preventScroll: true });
  }

  function showErrors() {
    draw();
    const [first] = Object.keys(read().flow.errors);
    if (first) focus(first);
  }

  function pick(control: HTMLElement, value: string | null) {
    const field = control.dataset.control!;
    if (control.hasAttribute('data-date')) {
      (control as HTMLInputElement).value = dateForBox(value);
      return set(field, value);
    }
    set(field, value);
    draw();
    focus(field);
  }

  function type(control: HTMLInputElement) {
    const { control: field } = control.dataset;
    if (!field || control.hasAttribute('data-search') || control.hasAttribute('data-date')) return;
    set(field, control.type === 'checkbox' ? control.checked : control.value || null);
  }

  function clear(field: string) {
    set(field, null);
    draw();
    focus(field);
  }

  function previous() {
    write(back(read().flow));
    draw();
    body.focus({ preventScroll: true });
  }

  function keepEarlyAnswers() {
    const controls = [...body.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-control]')];
    const isChanged = (control: HTMLInputElement | HTMLSelectElement) => {
      if (control instanceof HTMLSelectElement) {
        const first = [...control.options].find(({ defaultSelected }) => defaultSelected) ?? control.options[0];
        return control.value !== (first?.value ?? '');
      }
      return control.checked !== control.defaultChecked || control.value !== control.defaultValue;
    };
    controls.filter(isChanged).forEach((control) => type(control as HTMLInputElement));
  }

  return { panel, body, draw, showErrors, pick, type, clear, previous, keepEarlyAnswers };
}
