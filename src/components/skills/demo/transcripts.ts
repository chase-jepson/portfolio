export type Line =
  | { kind: 'me' | 'agent'; text: string }
  | { kind: 'message'; from: string; text: string }
  | { kind: 'script'; command: string; output: string; failed?: boolean };

const CUTOFF = '2027-03-10T16:00:00-05:00';

export const CLOSING_LINES = {
  reporting: 'Do NOT close this session yet: 1 lane(s) still report here (latest ETA 16:40).',
  'taken-over': 'orc2 (.claude-second, started 16:24) has fully taken over. You can close this session.',
} as const;

export const rotateLines: readonly Line[] = [
  { kind: 'me', text: '/rotate to orc2' },
  {
    kind: 'script',
    command: 'find-session.py orc2',
    output: `"result": "found",
"target": {
  "name": "orc2",
  "account": ".claude-second",
  "status": "idle"
},
"warnings": [
  "'orc-2' (pid 48213, .claude) matched, but its process is gone.",
  "'Orc2' (pid 1, .claude) matched, but its pid now belongs to another process."
]`,
  },
  { kind: 'agent', text: 'Rotation offer 0310-a for photo-sync from orc to orc2. Expires 16:45 EST.' },
  { kind: 'message', from: 'orc2', text: 'ready 0310-a' },
  { kind: 'agent', text: 'transferred 0310-a' },
  { kind: 'agent', text: CLOSING_LINES.reporting },
  { kind: 'message', from: 'retry-uploads', text: 'Report saved. All checks pass.' },
  { kind: 'agent', text: CLOSING_LINES['taken-over'] },
];

export const windDownLines: readonly Line[] = [
  { kind: 'me', text: '/wind-down in 2 hours' },
  {
    kind: 'script',
    command: 'wind_down.py arm --in 2h',
    output: `"phase": "scheduled",
"cutoff": "${CUTOFF}",
"minutes_until_cutoff": 120,
"admission": "open",
"frozen_at": null`,
  },
  {
    kind: 'script',
    command: 'wind_down.py check',
    failed: true,
    output: `Error: Exit code 3
"phase": "draining",
"cutoff": "${CUTOFF}",
"admission": "closed",
"frozen_at": "${CUTOFF}",
"note": "closed: start no new agent, review, fix, or development step. Only assignments already running may finish."`,
  },
  {
    kind: 'script',
    command: 'wind_down.py reschedule --in 1h --user-instruction ""',
    failed: true,
    output: `Error: Exit code 2
"error": "--user-instruction is required: quote the user's new instruction. A timer, callback, or summary can never move or cancel the cutoff."`,
  },
];

export const checkInLines: readonly Line[] = [
  { kind: 'me', text: '/check-in' },
  { kind: 'agent', text: 'Resize photos is still running. The import preview needs one decision.' },
  { kind: 'agent', text: 'Should the preview include hidden photos?\n1. Leave them out (Recommended)\n2. Include them' },
  { kind: 'me', text: 'Leave it open. I’ll decide later.' },
  {
    kind: 'agent',
    text: 'Hidden photos stays open until you decide. The preview waits for it.\nNothing else needed from you. Next: I’m finishing Resize photos.',
  },
];

export const pauseLines: readonly Line[] = [
  { kind: 'me', text: '/pause until 2 PM, then carry on' },
  { kind: 'script', command: 'pause_record.py begin', output: `"generation": 1,\n"status": "paused-config-pending"` },
  {
    kind: 'script',
    command: 'pause_record.py plan --mode auto --at 2027-03-10T14:00:00-05:00',
    output: `"status": "paused-auto",
"plan_id": "g1-r1-ab12cd",
"mode": "auto",
"at": "2027-03-10T14:00:00-05:00"`,
  },
  { kind: 'me', text: '/pause' },
  { kind: 'script', command: 'pause_record.py begin', output: `"generation": 2,\n"status": "paused-config-pending"` },
  {
    kind: 'script',
    command: 'pause_record.py wake --plan-id <old plan>',
    failed: true,
    output: `Error: Exit code 3
"error": "stale timer: plan g1-r1-ab12cd is not the current plan (generation 2, status paused-config-pending). Do nothing else."`,
  },
];
