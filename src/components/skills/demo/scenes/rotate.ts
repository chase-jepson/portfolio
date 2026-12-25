import type { Scene } from '../scene';

export const rotate: Scene = {
  start: 'open',
  steps: {
    open: {
      status: 'My old session ran low on usage, so a new one took over. One agent still works in the old one.',
      parts: { oldWindow: 'open', upload: 'running' },
      texts: { oldNote: '1 agent', upload: 'Still working here', report: 'No report yet' },
      actions: [{ label: 'Close the old session', to: 'warned' }],
      controls: { close: 'warned' },
    },
    warned: {
      status: '/rotate already told me not to close it. Retry uploads would stop halfway. It expects to finish at 4:40 PM.',
      tone: 'stop',
      parts: { oldWindow: 'open', upload: 'at-risk' },
      texts: { oldNote: '1 agent', upload: 'Would be interrupted', report: 'No report yet' },
      actions: [
        { label: 'Let it finish', to: 'safe' },
        { label: 'Close it anyway', to: 'interrupted' },
      ],
      controls: { close: 'interrupted' },
    },
    safe: {
      status: 'The report arrived. Now it’s safe to close.',
      tone: 'ok',
      parts: { oldWindow: 'open', upload: 'reported' },
      texts: { oldNote: 'No agents', upload: 'Done', report: 'Report received' },
      actions: [{ label: 'Close the old session', to: 'closed' }],
      controls: { close: 'closed' },
    },
    closed: {
      status: 'Closed. Nothing was interrupted.',
      tone: 'ok',
      parts: { oldWindow: 'closed', upload: 'reported' },
      texts: { oldNote: 'Closed', upload: 'Done', report: 'Report received' },
      actions: [{ label: 'Start over', to: 'open' }],
    },
    interrupted: {
      status: 'It closed. /rotate can only warn me, so Retry uploads stopped halfway.',
      tone: 'stop',
      parts: { oldWindow: 'closed', upload: 'stopped' },
      texts: { oldNote: 'Closed', upload: 'Stopped', report: 'Stopped halfway' },
      actions: [{ label: 'Start over', to: 'open' }],
    },
  },
};
