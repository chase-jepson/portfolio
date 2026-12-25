import type { Scene, Step } from '../scene';

const MORNING = '9:10 AM';
const EVENING = '5:30 PM';
const resizeAt = (when: string) => (when === EVENING ? { state: 'reported', text: 'Done' } : { state: 'running', text: 'Running' });

const asked = (status: string, when: string, to: { later: string; exclude: string; include: string }): Step => ({
  status,
  parts: { decision: 'open', exclude: 'suggested', include: '', later: '', preview: 'waiting', resize: resizeAt(when).state },
  texts: { when, decision: 'Waiting for me', preview: 'Waits for my answer', resize: resizeAt(when).text },
  actions: [],
  controls: { exclude: to.exclude, include: to.include, later: to.later },
});

const answered = (status: string, picked: 'exclude' | 'include', when: string, next: Step['actions'][number]): Step => ({
  status,
  tone: 'ok',
  parts: {
    decision: 'decided',
    exclude: picked === 'exclude' ? 'picked' : '',
    include: picked === 'include' ? 'picked' : '',
    later: '',
    preview: 'running',
    resize: resizeAt(when).state,
  },
  texts: { when, decision: 'Decided', preview: 'Running', resize: resizeAt(when).text },
  actions: [next],
});

const CHECK_AGAIN = 'Check in again';
const START_OVER = { label: 'Start over', to: 'asked' };
const SETTLED = 'My answer is saved, so it doesn’t ask again.';

const PICKED = 'Decided, because I picked it.';
const checkAgain = (to: string) => ({ label: CHECK_AGAIN, to });
const held = (step: Step): Step => ({
  ...step,
  parts: { ...step.parts, decision: 'held' },
  texts: { ...step.texts, decision: 'Still open' },
});
const deferred = (status: string, when: string, next: Step['actions'][number]): Step => {
  const step = held(asked(status, when, { later: '', exclude: '', include: '' }));
  return { ...step, parts: { ...step.parts, later: 'chosen' }, actions: [next], controls: {} };
};

export const checkIn: Scene = {
  start: 'asked',
  steps: {
    asked: asked('The agent recommends an answer. I can still decide later.', MORNING, {
      later: 'deferred',
      exclude: 'left-out',
      include: 'included',
    }),
    deferred: deferred('Still open. Only the preview waits.', MORNING, checkAgain('again')),
    again: held(asked('Still open. The recommendation never became my answer.', EVENING, {
      later: 'deferred-again',
      exclude: 'left-out-evening',
      include: 'included-evening',
    })),
    'deferred-again': deferred('Still open. It comes back until I decide.', EVENING, START_OVER),
    'left-out': answered(PICKED, 'exclude', MORNING, checkAgain('left-out-settled')),
    included: answered(PICKED, 'include', MORNING, checkAgain('included-settled')),
    'left-out-evening': answered(PICKED, 'exclude', EVENING, START_OVER),
    'included-evening': answered(PICKED, 'include', EVENING, START_OVER),
    'left-out-settled': answered(SETTLED, 'exclude', EVENING, START_OVER),
    'included-settled': answered(SETTLED, 'include', EVENING, START_OVER),
  },
};
