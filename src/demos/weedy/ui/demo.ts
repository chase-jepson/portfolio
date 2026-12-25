import { dateForBox, toast } from '../../salesforce/parts';
import { addPopups } from '../../salesforce/popups';
import { answer, back, findErrors, screenOf, submit, type Flow } from '../engine/flow';
import { search } from '../engine/lists';
import { fill } from '../engine/replay';
import type { Value, Values } from '../engine/types';
import { applyEffect, type World } from '../engine/world';
import { nextStatus } from '../implementation/logic';
import { implementation } from '../implementation/role';
import { ruleAgainst } from '../implementation/page';
import type { ReactionId } from '../reactions';
import { caseForm, dateAgainst, readForm } from './by-hand';
import { contactsBody, contactsButtons, type ContactsScreen } from './contacts';
import { startGifs, toggleGif } from './gif';
import { doneCard, type Changed } from './guide';
import { inTurn, lightSteps, readValues } from './light';
import { draftFor, hiddenLines, screenBody, screenButtons } from './panel';
import type { Role } from './role';
import { FIRST, scenario, type RoleId } from './scenarios';
import { guide, navigation, pageBehind, viewOf } from './shell';
import { CONTACTS, createStage, put, reveal, WEEDY } from './stage';
import { answersFor, isOnPath, startScenario, stepOf, type State } from './state';
import { countAnswers, summarize } from './summary';

const SPINNER_MS = 380;
const RULE_HINT = 'I wrote that message. The rule closed the wrong door, and Weedy opened the right one.';
const DATE_HINT = 'That day doesn’t exist, or isn’t written as a date. Nothing was saved.';
const SAMPLE_EMAIL = ['Your summer break', 'Hi Pat,\n\nNo problem. We will pick this up again after the summer. Reply here if anything changes.\n\nRobin Vale'] as const;
const OTHER_TOOL = 'That option opened a separate tool, so Weedy started over. The other tool is not in this demo.';
const LOOK_BEHIND = 'Look behind Weedy. The page has changed.';
const SAME_PAGE = 'This time, the page behind Weedy stays the same. The list shows what was saved.';
const READY = 'Weedy is ready for the next job. Or pick another day in Try.';
const NOT_LOADED = 'The second version did not load. Reload the page to try again.';

export function startDemo(root: HTMLElement) {
  const stage = createStage(root);
  const { part, inPanel, boxOf, openPanel, closeCard } = stage;

  let state = startScenario(implementation, FIRST.implementation);
  let hint = state.scenario.hint;
  let contacts: ContactsScreen = { job: 'thumbs_up', isDone: false };
  let nextPress: string | null = null;
  let changed: Changed | null = null;
  let working = 0;
  let turn = { finish: () => {} };

  const drawGuide = () => put(part('guide'), guide(state, nextPress ?? hint, changed));
  const drawNav = () => put(part('nav'), navigation(state));
  function drawPage() {
    const { editing, role } = state;
    put(part('page'), pageBehind(state, editing && role.id === 'implementation' ? caseForm(editing.values, editing.error) : undefined));
  }
  function drawScreen() {
    const view = viewOf(state);
    const body = inPanel(WEEDY, 'body');
    if (body.contains(part('card'))) closeCard();
    root.classList.toggle('is-success', state.role.id === 'success');
    put(body, screenBody(view));
    put(inPanel(WEEDY, 'buttons'), screenButtons(view));
    body.setAttribute('aria-label', view.logic.tool.screens[state.flow.screen]!.name);
    body.scrollTop = 0;
    startGifs(body);
    changed = null;
    drawGuide();
    stage.fitPanel(endsHere(state.flow.screen));
  }
  function drawContacts() {
    put(inPanel(CONTACTS, 'body'), contactsBody(contacts));
    put(inPanel(CONTACTS, 'buttons'), contactsButtons(contacts));
    startGifs(inPanel(CONTACTS, 'body'));
  }
  function say(text: string) {
    hint = text;
    nextPress = null;
    drawGuide();
  }

  const isFilled = () => Object.keys(findErrors(state.flow, state.role.logic)).length === 0;

  function setAnswer(field: string, value: Value) {
    const { [field]: hadError } = state.flow.errors;
    state = { ...state, flow: answer(state.flow, field, value) };
    if (hadError) stage.clearError(field);
    if (nextPress && !isFilled()) {
      nextPress = null;
      drawGuide();
    }
    const body = inPanel(WEEDY, 'body');
    for (const [index, isHidden] of hiddenLines(viewOf(state))) {
      const line = body.querySelector<HTMLElement>(`[data-line="${index}"]`);
      if (line) line.hidden = isHidden;
    }
  }

  function drawBox(field: string) {
    const fresh = document.createElement('div');
    fresh.innerHTML = screenBody(viewOf(state)).markup;
    boxOf(field)?.replaceWith(fresh.querySelector(`[data-box="${field}"]`)!);
  }

  function next() {
    const before = state;
    const step = stepOf(state);
    const result = submit(state.flow, state.role.logic);
    if (!result.isAccepted) {
      state = { ...state, flow: result.flow };
      return stage.showErrors(result.flow);
    }
    turn.finish();
    if (before.flow.screen === 'home') closeCard();
    wait(() => {
      const isHome = result.flow.screen === 'home';
      state = { ...state, flow: result.flow, pointer: step >= 0 && !isHome ? step + 1 : (state.scenario.from ?? 0) };
      nextPress = null;
      drawScreen();
      inPanel(WEEDY, 'body').focus({ preventScroll: true });
      if (endsHere(before.flow.screen)) say(READY);
      const { steps } = state.role.logic.tool;
      const isElsewhere = result.isRestart && result.steps.some((name) => steps[name]?.type === 'outside');
      if (isElsewhere) say(OTHER_TOOL);
      else showWork(before, result.isRestart);
      if (isHome) state = { ...state, jobStart: state.flow.world };
    });
  }

  function wait(then: () => void) {
    stage.showSpinner(true);
    working = window.setTimeout(() => {
      stopWaiting();
      then();
    }, SPINNER_MS);
  }

  function stopWaiting() {
    clearTimeout(working);
    working = 0;
    stage.showSpinner(false);
  }

  function showWork(before: State, isRestart: boolean) {
    const { flow, role, jobStart } = state;
    const run: Flow = { ...before.flow, history: [...before.flow.history, before.flow] };
    const isLast = endsHere(flow.screen) || (isRestart && !endsHere(before.flow.screen));
    const isSaved = flow.world !== before.flow.world;
    if (isSaved) {
      const step = summarize(before.flow.world, flow.world, role.labelFor);
      lightUp(before.flow.world, step.all);
    }
    const isRefresh = run.answers.home?.option === 'refresh';
    if (!isLast || isRefresh) return;
    const summary = summarize(jobStart, flow.world, role.labelFor);
    const { after, next: nextId } = state.scenario;
    const isChanged = summary.all.length > 0;
    const isMine = isOnPath({ ...state, flow: run });
    const picked = role.logic.record(run, role.icon)?.id;
    const touched = summary.all.flatMap(({ record }) => (record && flow.world.records[record] ? [record] : []));
    const record = touched.find((one) => one === picked) ?? touched[0];
    const isOnPage = state.page === null || record === state.page;
    changed = record ? { record, isOnPage } : null;
    stage.showCard(
      doneCard({
        answers: countAnswers(run, role.logic),
        summary,
        after: isMine && after?.isChanged === isChanged ? after.text : undefined,
        next: nextId ? scenario(nextId) : undefined,
        openRecord: record,
        isOnPage,
      }),
    );
    const isSeenBehind = state.page === null ? touched.length > 0 : touched.includes(state.page);
    const result = isSeenBehind ? LOOK_BEHIND : SAME_PAGE;
    say(isMine ? (isChanged ? result : (after?.text ?? hint)) : hint);
    stage.fitPanel(true);
  }

  const endsHere = (screen: string) => screen === 'done' || (screen.endsWith('_done') && screen !== 'license_done');

  function lightUp(before: World, changes: ReturnType<typeof summarize>['all']) {
    const page = part('page');
    const old = readValues(page);
    drawNav();
    drawPage();
    const isShown = (record: string) => (state.page ? record === state.page : Boolean(before.records[record]));
    turn = inTurn(
      changes
        .filter(({ record }) => record && isShown(record))
        .map(({ record, field }) => lightSteps(page, record!, field!, old)),
    );
  }

  function sendEmail() {
    const view = viewOf(state);
    const id = String(state.role.logic.record(state.flow, 'case')?.id);
    const draft = draftFor(view)!;
    const read = (name: string) => inPanel(WEEDY, 'body').querySelector<HTMLInputElement>(`[data-mail="${name}"]`)!;
    const { today, user } = state.flow.world;
    const email = { to: draft.to, cc: draft.cc, subject: read('subject').value || '(no subject)', body: read('body').value };
    const world = applyEffect(state.flow.world, { kind: 'log', record: id, entry: { type: 'Email', title: email.subject, date: today, by: user, email } });
    const before = state.flow.world;
    state = { ...state, flow: { ...answer(state.flow, 'message', 'sent'), world } };
    read('status').textContent = 'Email sent';
    say('Sent. Now do what the long button says. Weedy could not tell if you had pressed Send.');
    read('subject').disabled = true;
    read('body').disabled = true;
    root.querySelector<HTMLButtonElement>('[data-action="send-email"]')!.disabled = true;
    lightUp(before, summarize(before, world, state.role.labelFor).all);
  }

  function load(role: Role, id: string) {
    turn.finish();
    stopWaiting();
    closeCard();
    state = startScenario(role, id);
    hint = state.scenario.hint;
    nextPress = null;
    part('toasts').replaceChildren();
    drawGuide();
    drawNav();
    drawPage();
    part('page').scrollTop = 0;
    drawScreen();
    document.getElementById(WEEDY)!.classList.remove('is-popped');
    openPanel(state.scenario.isByHand ? null : WEEDY);
  }

  async function goTo(id: string) {
    if (scenario(id).role === 'implementation') return load(implementation, id);
    try {
      load((await import('../success/role')).success, id);
    } catch {
      say(NOT_LOADED);
    }
  }

  function fillIn() {
    if (state.scenario.isByHand) return void goTo('kickoff');
    openPanel(WEEDY);
    const { screen } = state.flow;
    if (screen === 'lead_exists') return previous();
    const values = answersFor(state);
    if (values.message === 'sent') {
      if (!state.flow.answers[screen]?.message) {
        const [subject, body] = ['subject', 'body'].map((name) => inPanel(WEEDY, 'body').querySelector<HTMLInputElement>(`[data-mail="${name}"]`)!);
        if (!subject!.value) [subject!.value, body!.value] = SAMPLE_EMAIL;
        sendEmail();
      }
    } else {
      state = { ...state, flow: fill(state.flow, readable(values)) };
      const { next_label: label } = screenOf(state.flow, state.role.logic);
      nextPress = label && isFilled() ? `Filled in. Now press ${label} in Weedy’s panel.` : null;
      drawScreen();
      const first = Object.keys(values).find((name) => boxOf(name));
      if (first) reveal(inPanel(WEEDY, 'body'), boxOf(first)!);
    }
    root.querySelector<HTMLElement>(`#${WEEDY} [data-action="next"]`)?.focus({ preventScroll: true });
  }

  const readable = (values: Values): Values =>
    Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === 'number' ? String(value) : value]));

  function previous() {
    state = { ...state, flow: back(state.flow) };
    nextPress = null;
    drawScreen();
    inPanel(WEEDY, 'body').focus({ preventScroll: true });
  }

  function openRecord(id: string | null) {
    turn.finish();
    part('toasts').replaceChildren();
    state = { ...state, page: id, picked: null, editing: null };
    drawNav();
    drawPage();
    part('page').scrollTop = 0;
  }

  const recordOnPage = () => state.flow.world.records[state.page!]!;

  function focusEditor(field: string) {
    const page = part('page');
    const control = document.getElementById(`case-${field}`);
    if (!control) return;
    const top = page.getBoundingClientRect().top;
    const footer = page.querySelector('.sf-editing footer')!;
    const covered = footer.getBoundingClientRect().bottom - (footer.querySelector('.sf-snag') ?? footer).getBoundingClientRect().top;
    const bottom = root.querySelector('.sf-utility')!.getBoundingClientRect().top - covered;
    const box = control.getBoundingClientRect();
    page.scrollTop += (box.top + box.bottom - top - bottom) / 2;
    control.focus({ preventScroll: true });
  }

  function edit(field: string) {
    part('toasts').replaceChildren();
    state = { ...state, editing: { values: recordOnPage(), error: null } };
    drawPage();
    focusEditor(field);
  }

  function saveByHand(values: Values, isForm: boolean) {
    const record = recordOnPage();
    const wrongDate = dateAgainst(values);
    const error = wrongDate ?? ruleAgainst(record, values);
    if (error) {
      state = { ...state, editing: isForm ? { values, error } : null };
      drawPage();
      if (!isForm) put(part('toasts'), toast('error', 'Review the errors on this page.', error.message));
      else focusEditor(error.field);
      if (wrongDate) return say(DATE_HINT);
      say(error.message.includes('Weedy') ? RULE_HINT : 'I wrote that message too. The case had rules, so nobody could skip a step.');
      return;
    }
    const before = state.flow.world;
    const world = applyEffect(before, { kind: 'set', record: String(record.id), values });
    const flow = { ...state.flow, world };
    state = { ...state, flow, jobStart: world, picked: null, editing: null };
    lightUp(before, summarize(before, world, state.role.labelFor).all);
    put(part('toasts'), toast('success', `Case "${String(record.number)}" was saved.`));
    say('Saved by hand. No note, no email and no reminder. Weedy did those too.');
  }

  addPopups({
    root,
    today: () => state.flow.world.today,
    find: (source, words) => search(state.role.lists(state.flow)[source] ?? [], words),
    onPick: (control, value) => {
      const name = control.dataset.control!;
      if (name === 'global') return openRecord(value);
      if (control.hasAttribute('data-date')) {
        (control as HTMLInputElement).value = dateForBox(value);
        if (!name.startsWith('case:')) setAnswer(name, value);
        return;
      }
      setAnswer(name, value);
      drawBox(name);
      boxOf(name)?.querySelector<HTMLElement>('[data-control]')?.focus({ preventScroll: true });
    },
  });

  root.addEventListener('input', ({ target }) => {
    const control = target as HTMLInputElement;
    const name = control.dataset.control;
    if (!name || name.startsWith('case:') || control.hasAttribute('data-search') || control.hasAttribute('data-date')) return;
    if (name === 'contact_job') {
      contacts = { job: control.value as ReactionId, isDone: false };
      return;
    }
    if ('many' in control.dataset) {
      const ticked = [...inPanel(WEEDY, 'body').querySelectorAll<HTMLInputElement>(`[data-control="${name}"]:checked`)];
      return setAnswer(name, ticked.map(({ value }) => value));
    }
    if (control.type === 'checkbox') return setAnswer(name, control.checked);
    setAnswer(name, control.value === '' ? null : control.value);
  });

  const ACTIONS: Record<string, (button: HTMLElement) => void> = {
    next,
    previous,
    fill: fillIn,
    'send-email': sendEmail,
    'add-photo': () => {
      setAnswer('files', ['counter.jpg']);
      drawBox('files');
    },
    'open-lead': () => say('In the real tool, this link opened the lead. Press Previous to use another email.'),
    minimize: (button) => {
      const { id } = button.closest('section')!;
      openPanel(null);
      root.querySelector<HTMLElement>(`[data-panel="${id}"]`)!.focus({ preventScroll: true });
    },
    'pop-out': (button) => {
      const isPopped = button.closest('section')!.classList.toggle('is-popped');
      button.setAttribute('aria-pressed', String(isPopped));
    },
    'toggle-gif': (button) => toggleGif(button.closest<HTMLElement>('[data-gif]')!),
    'contacts-next': () => {
      contacts = { ...contacts, isDone: !contacts.isDone };
      drawContacts();
      inPanel(CONTACTS, 'body').focus({ preventScroll: true });
    },
    'close-card': closeCard,
    'show-record': ({ dataset }) => {
      closeCard();
      if (state.page && dataset.record !== state.page) openRecord(dataset.record!);
      openPanel(null);
      changed = null;
      drawGuide();
      part('page').focus({ preventScroll: true });
    },
    scenario: ({ dataset }) => dataset.scenario && void goTo(dataset.scenario),
    'open-list': () => openRecord(null),
    'close-toast': () => part('toasts').replaceChildren(),
    'cancel-edit': () => {
      state = { ...state, editing: null };
      drawPage();
    },
    'save-edit': () => saveByHand(readForm(part('page'), recordOnPage()), true),
    advance: () => {
      const record = recordOnPage();
      const target = state.picked ?? nextStatus(record);
      if (!target || target === record.status) return edit('status');
      saveByHand({ ...record, status: target }, false);
    },
  };

  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const button = target.closest<HTMLElement>('button');
    if (!button || working) return;
    const { action, panel: panelId, role, open, clear, edit: field, step } = button.dataset;
    if (action) return ACTIONS[action]?.(button);
    if (panelId) return openPanel(button.getAttribute('aria-expanded') === 'true' ? null : panelId, true);
    if (role) return role === state.role.id ? undefined : void goTo(FIRST[role as RoleId]);
    if (open) return openRecord(open);
    if (field) return edit(field);
    if (step) {
      state = { ...state, picked: step };
      return drawPage();
    }
    if (clear) {
      setAnswer(clear, null);
      drawBox(clear);
      boxOf(clear)?.querySelector('input')?.focus({ preventScroll: true });
    }
  });

  root.addEventListener('change', ({ target }) => {
    const list = (target as HTMLElement).closest<HTMLSelectElement>('select[data-action="scenario"]');
    if (list) void goTo(list.value);
  });

  const whenIdle = () => {
    startGifs(inPanel(WEEDY, 'body'));
    import('../success/role').catch(() => {});
  };
  addEventListener('resize', () => stage.fitPanel(endsHere(state.flow.screen)));
  if (document.readyState === 'complete') whenIdle();
  else addEventListener('load', whenIdle, { once: true });
  root.dataset.ready = '';
}
