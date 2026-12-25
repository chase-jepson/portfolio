export type Tool = 'rocketlane' | 'salesforce' | 'zapier' | 'jira';
export type Action = 'later' | 'finish' | 'reset';

export interface MapState {
  weeks: number;
  isDone: boolean;
}

export interface MapView {
  launch: string;
  migration: string;
  status: 'In progress' | 'Done';
}

export interface Step {
  state: MapState;
  route: readonly Tool[];
  carried: string;
  message: string;
}

export const MAX_WEEKS = 3;
export const START: MapState = { weeks: 0, isDone: false };
export const START_MESSAGE = 'Change something, and follow it.';
export const START_CARRIED = 'Waiting for a change';

const FIRST_LAUNCH = Date.UTC(2027, 2, 18);
const DAY_MS = 86_400_000;
const DAYS_IN_WEEK = 7;
const DATE = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

export function viewOf({ weeks, isDone }: MapState): MapView {
  const launch = FIRST_LAUNCH + weeks * DAYS_IN_WEEK * DAY_MS;
  return {
    launch: DATE.format(launch),
    migration: DATE.format(launch - DAY_MS),
    status: isDone ? 'Done' : 'In progress',
  };
}

export function canDo({ weeks, isDone }: MapState, action: Action): boolean {
  if (action === 'reset') return weeks !== 0 || isDone;
  if (isDone) return false;
  return action === 'finish' || weeks < MAX_WEEKS;
}

export function act(state: MapState, action: Action): Step {
  if (!canDo(state, action)) return { state, route: [], carried: START_CARRIED, message: START_MESSAGE };
  if (action === 'reset') return { state: START, route: [], carried: START_CARRIED, message: START_MESSAGE };
  if (action === 'finish') {
    return {
      state: { ...state, isDone: true },
      route: ['jira', 'zapier', 'salesforce'],
      carried: '“Done”, to Salesforce',
      message: 'The data team finished in Jira. Salesforce says so too, and nobody had to ask.',
    };
  }
  const next = { ...state, weeks: state.weeks + 1 };
  const { launch, migration } = viewOf(next);
  return {
    state: next,
    route: ['rocketlane', 'salesforce', 'zapier', 'jira'],
    carried: `${migration}, to Jira`,
    message: `You changed one date. The launch is now ${launch}, so Salesforce set the migration to ${migration}, and the Jira ticket followed.`,
  };
}
