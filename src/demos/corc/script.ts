import type { PaneId, Script } from './types';

const PANE_IDS: readonly string[] = ['a', 'b', 'c', 'd'];
const STATUSES: readonly string[] = ['working', 'waiting', 'idle'];
const MESSAGE_STATES: readonly string[] = ['queued', 'delivered', 'acknowledged'];
const PHASES: readonly string[] = [
  'pending',
  'awaitingSafePoint',
  'requestingHandoff',
  'spinningUp',
  'seeding',
  'cutover',
  'rotated',
];
const HANDOFF_LINES = 4;

type Rec = Record<string, unknown>;

function fail(where: string, message: string): never {
  throw new Error(`invalid corc script: ${where}: ${message}`);
}

function isRecord(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(r: Rec, key: string, where: string): string {
  const value = r[key];
  if (typeof value !== 'string') fail(where, `${key} must be a string`);
  return value;
}

function num(r: Rec, key: string, where: string): number {
  const value = r[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(where, `${key} must be a finite number`);
  return value;
}

function oneOf(r: Rec, key: string, allowed: readonly string[], where: string): string {
  const value = str(r, key, where);
  if (!allowed.includes(value)) fail(where, `${key} "${value}" is not one of ${allowed.join(', ')}`);
  return value;
}

function strings(value: unknown, key: string, where: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    fail(where, `${key} must be an array of strings`);
  }
  return value as string[];
}

function paneId(r: Rec, key: string, where: string): PaneId {
  const value = r[key];
  if (typeof value !== 'string' || !PANE_IDS.includes(value)) fail(where, `unknown pane id in ${key}`);
  return value as PaneId;
}

function checkOptionalString(r: Rec, key: string, where: string): void {
  if (r[key] !== undefined) str(r, key, where);
}

function checkStage(r: Rec, stageCount: number, where: string): void {
  const { stage } = r;
  if (stage === undefined) return;
  if (typeof stage !== 'number' || !Number.isInteger(stage) || stage < 0 || stage >= stageCount) {
    fail(where, `stage must name one of the pane's ${stageCount} stages`);
  }
}

function checkResumeStep(step: unknown, stageCount: number, where: string): number {
  if (!isRecord(step)) fail(where, 'must be an object');
  const afterMs = num(step, 'afterMs', where);
  if (afterMs < 0) fail(where, 'afterMs must be 0 or more');
  checkStage(step, stageCount, where);
  switch (step.type) {
    case 'line':
      str(step, 'text', where);
      break;
    case 'status':
      oneOf(step, 'status', STATUSES, where);
      break;
    case 'ctx':
      num(step, 'delta', where);
      break;
    case 'message':
      str(step, 'id', where);
      str(step, 'body', where);
      paneId(step, 'to', where);
      checkOptionalString(step, 'ackLine', where);
      break;
    default:
      fail(where, `unknown step type "${String(step.type)}"`);
  }
  return afterMs;
}

function checkStages(value: unknown, where: string): void {
  if (!Array.isArray(value) || value.length === 0) fail(where, 'claude pane needs one or more stages');
  value.forEach((stage: unknown, index) => {
    const at = `${where}, stage ${index}`;
    if (!isRecord(stage)) fail(at, 'must be an object');
    const handoff = strings(stage.handoff, 'handoff', at);
    if (handoff.length !== HANDOFF_LINES) fail(at, `needs exactly ${HANDOFF_LINES} handoff lines`);
    if (!Array.isArray(stage.resume)) fail(at, 'resume must be an array');
    const times = stage.resume.map((step: unknown, i) =>
      checkResumeStep(step, value.length, `${at}, step ${i}`),
    );
    if (times.some((ms, i) => i > 0 && ms < times[i - 1]!)) fail(at, 'resume steps are out of order');
  });
}

function checkPane(pane: unknown, index: number, accounts: Rec): PaneId {
  const where = `pane ${index}`;
  if (!isRecord(pane)) fail(where, 'must be an object');
  const id = paneId(pane, 'id', where);
  str(pane, 'label', where);
  const ctx = num(pane, 'ctxPct', where);
  if (ctx < 0 || ctx > 100) fail(where, 'ctxPct must be 0 to 100');
  strings(pane.startLines, 'startLines', where);
  if (!Object.hasOwn(accounts, str(pane, 'account', where))) fail(where, 'account is missing from accounts');
  if (pane.provider === 'claude') {
    checkStages(pane.stages, where);
  } else if (pane.provider === 'codex') {
    if (pane.stages !== undefined) fail(where, 'codex pane must not have stages');
  } else {
    fail(where, 'unknown provider');
  }
  return id;
}

function checkEvent(
  event: unknown,
  index: number,
  accounts: Rec,
  stageCounts: Record<string, number>,
): number {
  const where = `event ${index}`;
  if (!isRecord(event)) fail(where, 'must be an object');
  const atMs = num(event, 'atMs', where);
  if (atMs < 0) fail(where, 'atMs must be 0 or more');
  if (event.generation !== undefined) {
    const g = event.generation;
    if (typeof g !== 'number' || !Number.isInteger(g) || g < 0) {
      fail(where, 'generation must be a whole number 0 or more');
    }
  }
  switch (event.type) {
    case 'line':
      checkStage(event, stageCounts[paneId(event, 'pane', where)]!, where);
      str(event, 'text', where);
      break;
    case 'status':
      paneId(event, 'pane', where);
      oneOf(event, 'status', STATUSES, where);
      break;
    case 'ctx':
      paneId(event, 'pane', where);
      num(event, 'delta', where);
      break;
    case 'usage':
      if (!Object.hasOwn(accounts, str(event, 'account', where))) fail(where, 'account is missing from accounts');
      num(event, 'fiveHourPct', where);
      num(event, 'weekPct', where);
      num(event, 'resetMin', where);
      break;
    case 'rotation':
      paneId(event, 'pane', where);
      str(event, 'rotationId', where);
      if (!Number.isInteger(num(event, 'fromGeneration', where))) fail(where, 'fromGeneration must be whole');
      oneOf(event, 'phase', PHASES, where);
      break;
    case 'message':
      checkStage(event, stageCounts[paneId(event, 'from', where)]!, where);
      checkOptionalString(event, 'ackLine', where);
      paneId(event, 'to', where);
      str(event, 'id', where);
      str(event, 'body', where);
      oneOf(event, 'state', MESSAGE_STATES, where);
      break;
    default:
      fail(where, `unknown event type "${String(event.type)}"`);
  }
  return atMs;
}

export function parseScript(json: unknown): Script {
  if (!isRecord(json)) fail('script', 'must be an object');
  if (json.version !== 1) fail('script', 'version must be 1');
  const { accounts, panes, events } = json;
  const durationMs = num(json, 'durationMs', 'script');
  if (durationMs <= 0) fail('script', 'durationMs must be positive');
  if (!isRecord(accounts)) fail('script', 'accounts must be an object');
  if (!Array.isArray(panes)) fail('script', 'panes must be an array');
  if (!Array.isArray(events)) fail('script', 'events must be an array');

  for (const [name, usage] of Object.entries(accounts)) {
    const where = `account "${name}"`;
    if (!isRecord(usage)) fail(where, 'must be an object');
    num(usage, 'fiveHourPct', where);
    num(usage, 'weekPct', where);
    num(usage, 'resetMin', where);
  }

  const ids = panes.map((pane, index) => checkPane(pane, index, accounts));
  for (const id of PANE_IDS) {
    if (ids.filter((x) => x === id).length !== 1) fail('script', `pane ${id} must appear exactly once`);
  }

  const stageCounts = Object.fromEntries(
    (panes as Rec[]).map((pane) => [pane.id, Array.isArray(pane.stages) ? pane.stages.length : 0]),
  );
  let previous = 0;
  events.forEach((event, index) => {
    const atMs = checkEvent(event, index, accounts, stageCounts);
    if (atMs < previous) fail(`event ${index}`, 'events are not sorted by atMs');
    if (atMs > durationMs) fail(`event ${index}`, 'event is past durationMs');
    previous = atMs;
  });

  return json as unknown as Script;
}

export function inlineScript(json: unknown): string {
  return JSON.stringify(parseScript(json)).replaceAll('<', '\\u003c');
}
