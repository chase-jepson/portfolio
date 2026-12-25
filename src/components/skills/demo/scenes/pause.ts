import type { Scene } from '../scene';

export const pause: Scene = {
  start: 'paused',
  steps: {
    paused: {
      status: 'Work is paused until 2 PM, and I need more time.',
      parts: { first: 'current', second: '', work: 'paused' },
      texts: { first: 'Restarts the work', second: 'Not set', work: 'Paused' },
      actions: [{ label: 'Move it to 5 PM', to: 'moved' }],
    },
    moved: {
      status: '5 PM replaces 2 PM. Now ring the old alarm anyway.',
      parts: { first: 'replaced', second: 'current', work: 'paused' },
      texts: { first: 'Replaced', second: 'Restarts the work', work: 'Paused' },
      actions: [{ label: 'Ring the 2 PM alarm', to: 'rejected' }],
    },
    rejected: {
      status: 'Rejected. Only the latest alarm counts.',
      tone: 'stop',
      parts: { first: 'rejected', second: 'current', work: 'paused' },
      texts: { first: 'Rejected', second: 'Restarts the work', work: 'Still paused' },
      actions: [{ label: 'Ring the 5 PM alarm', to: 'resumed' }],
    },
    resumed: {
      status: 'It’s 5 PM. The session checks its files, then work restarts.',
      tone: 'ok',
      parts: { first: 'replaced', second: 'rang', work: 'running' },
      texts: { first: 'Replaced', second: 'Accepted', work: 'Running again' },
      actions: [{ label: 'Start over', to: 'paused' }],
    },
  },
};
