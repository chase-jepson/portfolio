export type CampaignId = 'recap' | 'webinar';
export type Link = 'recap' | 'signup' | 'register' | 'signin';
export type Press = Link | 'close' | 'later' | 'launcher' | 'again';
export type Action = Exclude<Press, 'again'> | 'shown';

export interface Entry {
  campaign: CampaignId;
  action: Action;
}

export interface PopupState {
  campaign: CampaignId;
  isOpen: Readonly<Record<CampaignId, boolean>>;
  log: readonly Entry[];
}

const LINKS: ReadonlySet<Action> = new Set<Link>(['recap', 'signup', 'register', 'signin']);

export const FIRST_POPUP: PopupState = {
  campaign: 'recap',
  isOpen: { recap: true, webinar: false },
  log: [{ campaign: 'recap', action: 'shown' }],
};

const after = (state: PopupState, isOpen: boolean, ...actions: Action[]): PopupState => ({
  ...state,
  isOpen: { ...state.isOpen, [state.campaign]: isOpen },
  log: [...state.log, ...actions.map((action) => ({ campaign: state.campaign, action }))],
});

export function choose(state: PopupState, campaign: CampaignId): PopupState {
  const next = { ...state, campaign };
  return state.log.some((entry) => entry.campaign === campaign) ? next : after(next, true, 'shown');
}

export function press(state: PopupState, action: Press): PopupState {
  const opens = action === 'launcher' || action === 'again';
  if (opens === state.isOpen[state.campaign]) return state;
  if (action === 'again') return after(state, true, 'shown');
  return opens ? after(state, true, action, 'shown') : after(state, false, action);
}

export interface Report {
  views: number;
  clicks: number;
  count: Partial<Record<Action, number>>;
}

export function reportFor(state: PopupState, campaign: CampaignId): Report {
  const actions = state.log.filter((entry) => entry.campaign === campaign).map(({ action }) => action);
  const count = actions.reduce<Report['count']>((sum, action) => ({ ...sum, [action]: (sum[action] ?? 0) + 1 }), {});
  return { views: count.shown ?? 0, clicks: actions.filter((action) => LINKS.has(action)).length, count };
}
