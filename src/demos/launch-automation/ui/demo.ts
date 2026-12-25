import { doublePressCheck } from '../../double-press';
import type { Html } from '../../salesforce/html';
import { addPopups } from '../../salesforce/popups';
import { search } from '../../weedy/engine/lists';
import type { Tool as Weedy } from '../../weedy/engine/types';
import { toggleGif } from '../../weedy/ui/gif';
import { DATES, type MigrationStatus, type RequestStatus } from '../data/story';
import { addWord, carryStatus, dateBeats, migrationBeats, play, requestBeats, requestTicketBeats, type Beat, type ToolId } from '../model/beats';
import { GO_LIVE_DAYS } from '../model/calendar';
import { weekday } from '../model/days';
import { DEFAULT_REQUEST, isDelivered, type Request } from '../model/desk';
import { carryOver, deskAt, type StepId } from '../model/steps';
import { runUntilQuiet } from '../model/zap';
import { canSend, fillForm, LISTS, logicOf, openForm, sendForm } from '../request/form';
import { TOOLS } from '../tools';
import { START_ZAP, zapEditor, zapNotes, zapSteps, type ZapView } from '../tools/zap-editor';
import { callResult, callStage, callSwitch } from './call';
import { fly } from './flight';
import { CHECKS, mainButton, QUIET, stepButtons, words } from './guide';
import { lists } from './lists';
import { requestForm } from './request-form';
import { reveal } from './reveal';
import { tabs } from './shell';
import { lookAt, startState, viewOf, type Stage, type State } from './state';

const HOLD_MS = 620;
const HOUR_MS = 1250;
const ZAP_STEP_MS = 330;
const LOOP_MS = 60;
const MAX_LOOPS = 500;
const SETTLE_MS = 350;

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startDemo(root: HTMLElement, tool: Weedy) {
  const logic = logicOf(tool);
  let state = startState(openForm(logic));
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  const stage = (name: Stage) => root.querySelector<HTMLElement>(`[data-stage="${name}"]`)!;
  const form = requestForm(root, logic, () => state, (flow) => {
    state = { ...state, flow, canSend: canSend(flow, logic), isElsewhere: false };
    drawGuide();
  });

  function put(place: HTMLElement | null, { markup }: Html) {
    if (!place || drawn.get(place) === markup) return;
    const focused = place.contains(document.activeElement) ? document.activeElement!.id : '';
    place.innerHTML = markup;
    drawn.set(place, markup);
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }
  const drawn = new WeakMap<HTMLElement, string>();

  function drawGuide() {
    put(part('steps'), stepButtons(state));
    put(part('words'), words(state));
    put(part('main'), mainButton(state));
  }

  function drawDesk() {
    const desk = stage('desk');
    const view = viewOf(state);
    const isSearch = state.phase === 'search';
    desk.dataset.focus = state.focus;
    desk.dataset.side = state.side;
    put(part('tabs'), tabs(state));
    for (const { id, body, role } of TOOLS) {
      put(part(id), body(view));
      part(`role-${id}`).textContent = role(state.step);
      const isChecked = state.checked.includes(id);
      desk.querySelector<HTMLElement>(`[data-check="${id}"]`)!.hidden = !isSearch || isChecked;
      const note = part(`note-${id}`);
      note.hidden = !isSearch || !isChecked;
      note.textContent = CHECKS[id];
    }
    desk.querySelectorAll('.is-lit').forEach((field) => field.classList.remove('is-lit'));
    for (const { to, lit } of state.trail) {
      for (const name of lit) desk.querySelector(`[data-tool="${to}"] [data-field="${name}"]`)?.classList.add('is-lit');
    }
    const isOpen = state.phase === 'lists';
    const wasOpen = !part('lists').hidden;
    part('lists').hidden = !isOpen;
    desk.querySelectorAll<HTMLElement>('.desk__tabs, .win').forEach((covered) => { covered.inert = isOpen; });
    if (isOpen) put(part('lists'), lists(state.desk, state.wrongWord));
    if (isOpen && !wasOpen) document.getElementById('lists-title')!.focus({ preventScroll: true });
  }

  function drawZap() {
    if (!stage('zap').firstChild) stage('zap').innerHTML = zapEditor(state.zap).markup;
    put(part('zap-notes'), zapNotes(state.zap));
    put(part('zap-steps'), zapSteps(state.zap));
    stage('zap').classList.toggle('is-looping', state.zap.loops > 0);
  }

  function drawCall() {
    if (!stage('call').firstChild) stage('call').innerHTML = callStage(state.hasNames).markup;
    put(part('call-switch'), callSwitch(state.hasNames));
    put(part('call-result'), callResult(state.hasNames));
  }

  function draw() {
    for (const name of ['form', 'desk', 'zap', 'call'] as const) stage(name).hidden = name !== state.stage;
    drawGuide();
    if (state.stage === 'desk') drawDesk();
    if (state.stage === 'zap') drawZap();
    if (state.stage === 'call') drawCall();
  }

  function set(change: Partial<State>) {
    state = { ...state, ...change };
    draw();
  }

  let turn = 0;
  let settling = 0;
  let isSkipping = false;
  let wake = () => {};
  let pending: readonly Beat[] = [];

  const sleep = (ms: number) =>
    isCalm() || isSkipping
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, ms);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });

  function begin(): number {
    clearTimeout(settling);
    turn += 1;
    wake();
    if (pending.length > 0) state = { ...state, desk: play(state.desk, pending) };
    pending = [];
    isSkipping = false;
    return turn;
  }

  async function travel(beat: Beat) {
    const flight = isCalm() || isSkipping ? null : fly(stage('desk'), beat);
    if (!flight) return beat.from ? sleep(HOLD_MS / 2) : undefined;
    wake = flight.land;
    await flight.done;
  }

  async function playBeats(beats: readonly Beat[]): Promise<boolean> {
    const mine = begin();
    pending = beats;
    set({ phase: 'playing', trail: [], changed: [], news: beats[0]?.text ?? '' });
    for (const beat of beats) {
      if (beat.from) set({ news: beat.text });
      await travel(beat);
      if (mine !== turn) return false;
      pending = pending.slice(1);
      state = lookAt({ ...state, desk: beat.change(state.desk), trail: [...state.trail, beat], news: beat.text }, beat.to);
      set({ changed: [...state.changed, beat.to] });
      if (beat.kept.length > 0) reveal(part(beat.to), [...beat.lit, ...beat.kept]);
      await sleep(HOLD_MS);
      if (mine !== turn) return false;
    }
    return true;
  }

  const fresh = { trail: [], changed: [], checked: [], wrongWord: null, hour: 0, phase: 'todo' } as const;
  const START_AT: Readonly<Partial<Record<StepId, ToolId>>> = { deliver: 'jira', move: 'rocketlane', break: 'jira' };

  function openStep(step: StepId, desk = deskAt(step)) {
    begin();
    scrollTo(0, 0);
    if (step === 'ask') {
      set({ ...fresh, stage: 'form', step, desk, flow: openForm(logic), canSend: false, isElsewhere: false });
      form.draw();
      return showPanel(true);
    }
    if (step === 'watch') return void ask(DEFAULT_REQUEST);
    if (step === 'look') return set({ ...fresh, stage: 'zap', step, desk, zap: START_ZAP });
    set(lookAt({ ...state, ...fresh, stage: 'desk', step, desk }, START_AT[step] ?? 'salesforce'));
  }

  async function ask(request: Request) {
    state = lookAt({ ...state, ...fresh, stage: 'desk', step: 'watch', desk: deskAt('watch') }, 'salesforce');
    if (await playBeats(requestBeats(request))) set({ phase: 'done' });
  }

  async function moveRequest(status: RequestStatus) {
    const beats = requestTicketBeats(state.desk, status);
    if (beats.length > 0 && (await playBeats(beats))) set({ phase: isDelivered(state.desk) ? 'done' : 'todo' });
  }

  async function moveDate(goLive: string) {
    const beats = dateBeats(state.desk, goLive);
    if (beats.length > 0 && (await playBeats(beats))) set({ phase: 'done' });
  }

  async function moveMigration(status: MigrationStatus) {
    const beats = migrationBeats(state.desk, status);
    if (beats.length === 0) return;
    const isStopped = beats.some(({ result }) => result === 'stopped');
    if (!isStopped) {
      if (await playBeats(beats)) set({ phase: 'done' });
      return;
    }
    const [moved] = beats;
    if (!(await playBeats([moved!]))) return;
    const mine = begin();
    state = { ...state, desk: play(state.desk, beats.slice(1)), changed: [], trail: [] };
    for (const hour of QUIET.keys()) {
      set({ phase: 'quiet', hour });
      await sleep(HOUR_MS);
      if (mine !== turn) return;
    }
    set({ phase: 'search' });
  }

  function check(id: ToolId) {
    if (id === 'salesforce' || id === 'zapier') return set({ phase: 'lists' });
    set({ checked: [...state.checked, id] });
  }

  function pickWord(word: string) {
    if (state.desk.salesforce.accepted.includes(word)) return set({ wrongWord: word });
    set({ wrongWord: null, desk: addWord(state.desk) });
    document.getElementById('send-again')?.focus({ preventScroll: true });
  }

  async function sendAgain() {
    state = { ...state, wrongWord: null };
    if (await playBeats([carryStatus(state.desk)])) set({ phase: 'done' });
    document.getElementById('main-button')?.focus({ preventScroll: true });
  }

  const setZap = (change: Partial<ZapView>) => set({ zap: { ...state.zap, ...change } });

  async function runTheZap() {
    const mine = begin();
    const { isTried } = state.zap;
    setZap({ ...START_ZAP, isTried, isRunning: true });
    for (const run of runUntilQuiet(START_ZAP.sides, true, 2)) {
      for (let step = 1; step <= run.last; step += 1) {
        setZap({ step, reached: step });
        await sleep(ZAP_STEP_MS);
        if (mine !== turn) return;
      }
      setZap({ runs: [...state.zap.runs, run], sides: run.after });
      await sleep(ZAP_STEP_MS * 2);
      if (mine !== turn) return;
    }
    setZap({ isRunning: false });
  }

  async function takeFilterOut() {
    const mine = begin();
    setZap({ hasFilter: false, isTried: true, step: 5, reached: 6, loops: 1 });
    while (mine === turn && state.zap.loops < MAX_LOOPS) {
      setZap({ loops: isCalm() ? MAX_LOOPS : state.zap.loops + 1 });
      await sleep(LOOP_MS);
    }
  }

  function putFilterBack() {
    begin();
    setZap({ hasFilter: true, loops: 0, step: 5, reached: 5 });
  }

  function showPanel(isOpen: boolean) {
    form.panel.hidden = !isOpen;
    form.panel.classList.remove('is-popped');
    document.getElementById('weedy-button')!.setAttribute('aria-expanded', String(isOpen));
  }

  function send() {
    const { flow, request, isElsewhere } = sendForm(state.flow, logic);
    state = { ...state, flow, canSend: canSend(flow, logic), isElsewhere };
    if (request) return void ask(request);
    drawGuide();
    if (Object.keys(flow.errors).length > 0) return form.showErrors();
    form.draw();
    form.body.scrollTop = 0;
    form.body.focus({ preventScroll: true });
  }

  function fill() {
    showPanel(true);
    const flow = fillForm(state.flow);
    set({ flow, canSend: canSend(flow, logic), isElsewhere: false });
    form.draw();
  }

  addPopups({
    root,
    today: () => state.flow.world.today,
    find: (source, typed) => search(LISTS[source] ?? [], typed),
    onPick: form.pick,
  });

  const showWrong = () => check('salesforce');
  const ACTIONS: Record<string, (button: HTMLElement) => void> = {
    next: send,
    send,
    fill,
    previous: form.previous,
    minimize: () => {
      showPanel(false);
      document.getElementById('weedy-button')!.focus({ preventScroll: true });
    },
    'pop-out': (button) => button.setAttribute('aria-pressed', String(form.panel.classList.toggle('is-popped'))),
    'toggle-panel': () => showPanel(form.panel.hidden !== false),
    'toggle-gif': (button) => toggleGif(button.closest<HTMLElement>('[data-gif]')!),
    'go-ask': () => openStep('ask'),
    'go-watch': () => openStep('watch'),
    'go-deliver': () => goOn('deliver'),
    'go-move': () => goOn('move'),
    'go-break': () => goOn('break'),
    'go-look': () => openStep('look'),
    'go-call': () => {
      begin();
      set({ stage: 'call', hasNames: false });
    },
    skip: () => {
      isSkipping = true;
      wake();
    },
    tab: ({ dataset }) => set(lookAt({ ...state, changed: state.changed.filter((id) => id !== dataset.tab) }, dataset.tab as ToolId)),
    show: ({ dataset }) => {
      set(lookAt(state, dataset.show as ToolId));
      const target = stage('desk').querySelector<HTMLElement>(`[data-tool="${dataset.show}"]`)!;
      target.classList.remove('is-shown');
      void target.offsetWidth;
      target.classList.add('is-shown');
    },
    'finish-request': () => void moveRequest('Done'),
    'move-date': () => void moveDate(DATES.busyGoLive),
    'finish-move': () => void moveMigration('Done'),
    check: ({ dataset }) => check(dataset.check as ToolId),
    'show-wrong': showWrong,
    word: ({ dataset }) => pickWord(dataset.word!),
    'add-word': () => pickWord('Done'),
    'send-again': () => void sendAgain(),
    'zap-run': () => void runTheZap(),
    'zap-step': ({ dataset }) => !state.zap.isRunning && setZap({ step: Number(dataset.number) }),
    'filter-out': () => void takeFilterOut(),
    'filter-in': putFilterBack,
    names: () => set({ hasNames: true }),
    prompt: ({ dataset }) => set({ hasNames: dataset.names === 'yes' }),
  };

  function goOn(step: StepId) {
    const before: Partial<Record<StepId, StepId>> = { deliver: 'watch', move: 'deliver', break: 'move' };
    const isNext = state.stage === 'desk' && (state.phase === 'done' || state.phase === 'playing') && before[step] === state.step;
    begin();
    openStep(step, isNext ? carryOver(state.desk, step) : deskAt(step));
  }

  const isSecondHalf = doublePressCheck();
  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('button');
    if (!button) return;
    const { action, clear } = button.dataset;
    if (isSecondHalf(event) && (action === `go-${state.step}` || button.id === 'main-button')) return;
    if (action) ACTIONS[action]?.(button);
    else if (clear) form.clear(clear);
  });

  root.addEventListener('input', ({ target }) => {
    const control = target as HTMLInputElement;
    if (!('days' in control.dataset)) return form.type(control);
    const day = GO_LIVE_DAYS[Number(control.value)]!;
    part('picked-day').textContent = weekday(day);
    control.setAttribute('aria-valuetext', weekday(day));
    clearTimeout(settling);
  });

  root.addEventListener('change', ({ target }) => {
    const control = target as HTMLInputElement;
    const { status, days } = control.dataset;
    if (status === 'ticket_status') return void moveRequest(control.value as RequestStatus);
    if (status) return void moveMigration(control.value as MigrationStatus);
    if (days === undefined) return;
    clearTimeout(settling);
    settling = window.setTimeout(() => void moveDate(GO_LIVE_DAYS[Number(control.value)]!), SETTLE_MS);
  });

  form.keepEarlyAnswers();
  root.dataset.ready = '';
}
