import type { Scene } from '../scene';

export const windDown: Scene = {
  start: 'late',
  steps: {
    late: {
      status: 'It’s 4:05 PM, and the alarm is late. Try starting a new task.',
      parts: { clock: '405', alarm: 'late', captions: '', upload: 'running' },
      texts: { now: '4:05 PM', alarm: 'Hasn’t rung', captions: 'Not started', upload: 'Running' },
      actions: [{ label: 'Start a new task', to: 'blocked' }],
    },
    blocked: {
      status: 'Blocked since 4:00 PM. Retry uploads can still finish.',
      tone: 'stop',
      parts: { clock: '405', alarm: 'late', captions: 'blocked', upload: 'running' },
      texts: { now: '4:05 PM', alarm: 'Hasn’t rung', captions: 'Waits for tomorrow', upload: 'Running' },
      actions: [{ label: 'Wait for the alarm', to: 'rang' }],
    },
    rang: {
      status: 'The alarm rings 20 minutes late. The deadline already held.',
      parts: { clock: '420', alarm: 'rang', captions: 'blocked', upload: 'running' },
      texts: { now: '4:20 PM', alarm: 'Rang at 4:20 PM', captions: 'Waits for tomorrow', upload: 'Running' },
      actions: [{ label: 'Let the running task finish', to: 'done' }],
    },
    done: {
      status: 'Done. The session stops and leaves me a prompt for tomorrow.',
      tone: 'ok',
      parts: { clock: '445', alarm: 'rang', captions: 'blocked', upload: 'done' },
      texts: { now: '4:45 PM', alarm: 'Rang at 4:20 PM', captions: 'Waits for tomorrow', upload: 'Done' },
      actions: [{ label: 'Start over', to: 'late' }],
    },
  },
};
