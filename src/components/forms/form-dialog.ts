import { copyText } from '../../lib/copy-text';
import { CHECK_EMAIL, MIN_FILL_MS, TRAP_FIELD, type Errors } from '../../lib/form-rules';

const SEND_TIMEOUT_MS = 15_000;
const MAX_UNZOOMED_SCALE = 1.01;
const SENDING_LABEL = 'Sending…';
const CANCEL_LABEL = 'Cancel';
const CLOSE_LABEL = 'Close';

const FAILED = 'That didn’t send. Try again, or message me on ';
const UNKNOWN = 'I couldn’t confirm that it sent. Try again with the same details, or message me on ';

const COPY_HINT = 'The link opens in a new tab, and copies a message for you to paste.';
const COPY_DONE = 'The message is copied. Paste it when you write to me on LinkedIn.';
const COPY_BLOCKED = 'Your browser didn’t copy the message. Copy it here, then press LinkedIn again:';

const COPY_DONE_ALONE = 'Your message is copied. Paste it wherever you like.';
const COPY_BLOCKED_ALONE = 'Your browser didn’t copy your message. Copy it here:';

export interface FieldSpec<Field extends string> {
  name: Field;
  label: string;
  tag: 'input' | 'textarea' | 'select';
  attributes: string;
  options?: ReadonlyArray<{ id: string; name: string }>;
}

export interface FormSpec<Field extends string> {
  id: string;
  path: string;
  title: string;
  intro: string;
  sendLabel: string;
  fields: ReadonlyArray<FieldSpec<Field>>;
  clean(input: Partial<Record<Field, unknown>>): Readonly<Record<Field, string>>;
  findErrors(filled: Readonly<Record<Field, string>>): Errors<Field>;
  thanks(filled: Readonly<Record<Field, string>>): string;
  message(filled: Readonly<Record<Field, string>>): string;
  copyLabel: string;
}

export type OpenForm<Field extends string> = (from: HTMLElement, starting?: Partial<Record<Field, string>>) => void;

function fieldMarkup(formId: string, { name, label, tag, attributes, options = [] }: FieldSpec<string>) {
  const inside = options.map((option) => `<option value="${option.id}">${option.name}</option>`).join('');
  return `
    <div class="field">
      <label for="${formId}-${name}">${label}</label>
      <${tag} ${attributes} id="${formId}-${name}" name="${name}" aria-describedby="${formId}-${name}-error">${tag === 'input' ? '' : `${inside}</${tag}>`}
      <p class="error" id="${formId}-${name}-error"></p>
    </div>`;
}

const markupOf = ({ id, title, intro, sendLabel, fields, copyLabel }: FormSpec<string>) => `
  <div class="sheet">
    <h2 id="${id}-title">${title}</h2>
    <form novalidate>
      <p>${intro}</p>
      ${fields.map((field) => fieldMarkup(id, field)).join('')}
      <div class="trap" aria-hidden="true">
        <label>Leave this empty <input name="${TRAP_FIELD}" tabindex="-1" autocomplete="off"></label>
      </div>
      <p class="failed" role="alert"></p>
      <p class="copy-note" id="${id}-copy-note" role="status"></p>
      <textarea class="copy-text" rows="4" readonly hidden aria-label="Your message"></textarea>
      <button type="button" class="copy" hidden>${copyLabel}</button>
      <div class="actions">
        <button type="submit">${sendLabel}</button>
        <button type="button" data-close>${CANCEL_LABEL}</button>
      </div>
      <p class="privacy">I only use this to reply to you. The site doesn’t store it.</p>
    </form>
    <div class="sent" hidden>
      <p tabindex="-1"></p>
      <button type="button" data-close>Close</button>
    </div>
  </div>`;

type Outcome = 'sent' | 'bad-address' | 'failed' | 'unknown';
type Phase = 'ready' | 'waiting' | 'sending';

const REFUSED_FIELD_STATUS = 422;
const STILL_SENDING_STATUS = 409;
const FIRST_SERVER_ERROR = 500;

const newFormId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

function pause(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve(true);
    }, ms);
    function stop() {
      clearTimeout(timer);
      resolve(false);
    }
    signal.addEventListener('abort', stop, { once: true });
  });
}

async function send(path: string, submission: object): Promise<Outcome> {
  const isOffline = !navigator.onLine;
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(submission),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (response.status === REFUSED_FIELD_STATUS) return 'bad-address';
    if (response.status === STILL_SENDING_STATUS) return 'unknown';
    const isJson = response.headers.get('content-type')?.includes('json');
    if (!isJson) return response.status >= FIRST_SERVER_ERROR ? 'unknown' : 'failed';
    const answer: unknown = await response.json();
    return response.ok && (answer as { ok?: unknown } | null)?.ok === true ? 'sent' : 'failed';
  } catch {
    return isOffline ? 'failed' : 'unknown';
  }
}

function mount(spec: FormSpec<string>): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'form-dialog';
  dialog.setAttribute('aria-labelledby', `${spec.id}-title`);
  dialog.innerHTML = markupOf(spec);
  document.body.append(dialog);
  return dialog;
}

function fitToVisibleWindow(dialog: HTMLDialogElement) {
  const view = window.visualViewport;
  if (!view || !dialog.open) return;
  const isZoomed = view.scale > MAX_UNZOOMED_SCALE;
  dialog.style.setProperty('--visible-top', isZoomed ? null : `${view.offsetTop}px`);
  dialog.style.setProperty('--visible-height', isZoomed ? null : `${view.height}px`);
}

function holdPage(isHeld: boolean) {
  const root = document.documentElement;
  const barWidth = window.innerWidth - root.clientWidth;
  root.style.paddingRight = isHeld && barWidth > 0 ? `${barWidth}px` : '';
  root.style.overflow = isHeld ? 'hidden' : '';
}

export function buildForm<Field extends string>(spec: FormSpec<Field>, linkedin: string): OpenForm<Field> {
  type Filled = Readonly<Record<Field, string>>;
  const { fields, clean, findErrors } = spec;
  const dialog = mount(spec);
  const find = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;
  const form = find<HTMLFormElement>('form');
  const failed = find<HTMLElement>('.failed');
  const copyNote = find<HTMLElement>('.copy-note');
  const copyArea = find<HTMLTextAreaElement>('.copy-text');
  const copyButton = find<HTMLButtonElement>('.copy');
  const sent = find<HTMLElement>('.sent');
  const sentText = find<HTMLElement>('.sent p');
  const submit = find<HTMLButtonElement>('[type="submit"]');
  const cancel = find<HTMLButtonElement>('form [data-close]');
  const trap = find<HTMLInputElement>(`[name="${TRAP_FIELD}"]`);
  const input = (name: Field) => find<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#${spec.id}-${name}`);

  let opener: HTMLElement;
  let startedAt = 0;
  let phase: Phase = 'ready';
  let pending: AbortController | undefined;
  let lastTry = { content: '', id: '' };
  let isUnsure = false;
  const picked = new Set<EventTarget>();

  const read = () =>
    clean(Object.fromEntries(fields.map(({ name }) => [name, input(name).value])) as Partial<Record<Field, unknown>>);
  const elapsedMs = () => performance.now() - startedAt;

  function showError(name: Field, message = '') {
    find(`#${spec.id}-${name}-error`).textContent = message;
    input(name).ariaInvalid = message ? 'true' : null;
  }

  function idFor(request: Filled): string {
    const content = JSON.stringify(request);
    if (content !== lastTry.content) lastTry = { content, id: newFormId() };
    return lastTry.id;
  }

  function showErrors(errors: Errors<Field>) {
    fields.forEach(({ name }) => showError(name, errors[name]));
    const first = fields.find(({ name }) => errors[name]);
    if (first) input(first.name).focus();
    return Boolean(first);
  }

  function lock(field: ReturnType<typeof input>, isLocked: boolean) {
    if (!(field instanceof HTMLSelectElement)) return void (field.readOnly = isLocked);
    if (isLocked && document.activeElement === field) submit.focus();
    field.disabled = isLocked;
  }

  function setPhase(next: Phase) {
    phase = next;
    const isBusy = next !== 'ready';
    const isOnItsWay = next === 'sending';
    submit.ariaDisabled = isBusy ? 'true' : null;
    submit.textContent = isBusy ? SENDING_LABEL : spec.sendLabel;
    fields.forEach(({ name }) => lock(input(name), isOnItsWay));
    cancel.textContent = isOnItsWay ? CLOSE_LABEL : CANCEL_LABEL;
  }

  async function waitOutTheLimit(): Promise<boolean> {
    pending = new AbortController();
    const { signal } = pending;
    while (elapsedMs() < MIN_FILL_MS && !signal.aborted) await pause(MIN_FILL_MS - elapsedMs(), signal);
    pending = undefined;
    return !signal.aborted && dialog.open;
  }

  function showForm(isForm: boolean) {
    form.hidden = !isForm;
    sent.hidden = isForm;
  }

  function clearFailure() {
    failed.replaceChildren();
    copyNote.textContent = '';
    copyArea.hidden = true;
    copyButton.hidden = true;
  }

  function offerMessage(done: string, blocked: string): boolean {
    copyArea.value = spec.message(read());
    const isCopied = copyText(copyArea.value, dialog);
    copyNote.textContent = isCopied ? done : blocked;
    copyArea.hidden = isCopied;
    (isCopied ? copyNote : copyArea).scrollIntoView({ block: 'nearest' });
    return isCopied;
  }

  function copyForLinkedIn(event: MouseEvent) {
    const wasShown = !copyArea.hidden;
    if (!offerMessage(COPY_DONE, COPY_BLOCKED) && !wasShown) event.preventDefault();
  }

  function showFailure() {
    const link = document.createElement('a');
    link.href = linkedin;
    link.target = '_blank';
    link.textContent = 'LinkedIn';
    link.setAttribute('aria-describedby', copyNote.id);
    link.addEventListener('click', copyForLinkedIn);
    failed.replaceChildren(isUnsure ? UNKNOWN : FAILED, link, '.');
    copyNote.textContent = COPY_HINT;
    copyButton.hidden = false;
    submit.scrollIntoView({ block: 'nearest' });
  }

  async function submitRequest() {
    if (phase !== 'ready') return;
    clearFailure();
    const request = read();
    if (showErrors(findErrors(request))) return;
    setPhase('waiting');
    if (!(await waitOutTheLimit())) return setPhase('ready');
    setPhase('sending');
    const id = idFor(request);
    const outcome = await send(spec.path, { ...request, id, [TRAP_FIELD]: trap.value, elapsedMs: elapsedMs() });
    setPhase('ready');
    if (outcome === 'bad-address') return void showErrors({ email: CHECK_EMAIL } as Errors<Field>);
    if (outcome !== 'sent') {
      isUnsure ||= outcome === 'unknown';
      return showFailure();
    }
    lastTry = { content: '', id: '' };
    isUnsure = false;
    sentText.textContent = spec.thanks(request);
    form.reset();
    picked.clear();
    showForm(false);
    if (dialog.open) sentText.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submitRequest();
  });
  form.addEventListener('input', () => {
    pending?.abort();
    if (!copyArea.hidden) copyArea.value = spec.message(read());
    const errors = findErrors(read());
    fields.filter(({ name }) => input(name).ariaInvalid).forEach(({ name }) => showError(name, errors[name]));
  });
  form.addEventListener('change', ({ target }) => void picked.add(target!));

  copyButton.addEventListener('click', () => {
    if (!offerMessage(COPY_DONE_ALONE, COPY_BLOCKED_ALONE)) copyArea.focus();
  });
  copyArea.addEventListener('focus', () => copyArea.select());

  let isPressOutside = false;
  dialog.addEventListener('pointerdown', ({ target }) => {
    isPressOutside = target === dialog;
  });
  dialog.addEventListener('click', ({ target }) => {
    const isClose = (target as Element).closest('[data-close]');
    if (isClose || (isPressOutside && target === dialog)) dialog.close();
  });
  dialog.addEventListener('close', () => {
    pending?.abort();
    holdPage(false);
    if (form.hidden) showForm(true);
    opener.focus({ preventScroll: true });
  });
  window.visualViewport?.addEventListener('scroll', () => fitToVisibleWindow(dialog));
  window.visualViewport?.addEventListener('resize', () => {
    fitToVisibleWindow(dialog);
    if (dialog.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'nearest' });
  });

  function startWith(starting: Partial<Record<Field, string>>) {
    if (phase !== 'ready') return;
    fields
      .filter(({ name }) => starting[name] !== undefined && !picked.has(input(name)))
      .forEach(({ name }) => (input(name).value = starting[name]!));
  }

  return (from, starting = {}) => {
    if (dialog.open) return;
    opener = from;
    startedAt ||= performance.now();
    startWith(starting);
    holdPage(true);
    dialog.showModal();
    fitToVisibleWindow(dialog);
    (form.hidden ? sentText : input(fields[0]!.name)).focus();
  };
}
