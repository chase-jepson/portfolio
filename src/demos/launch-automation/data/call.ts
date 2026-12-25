export const CALL_TITLE = 'Kickoff call, Wrenfold - Harborview';

export const TRANSCRIPT: readonly (readonly [1 | 2 | 3, string])[] = [
  [1, 'Welcome, everyone. I’m your implementation manager, so you’ll hear from me every week until you open.'],
  [2, 'Great to be here. I look after all six stores. Harborview is the first one we’re moving.'],
  [3, 'And I run Harborview day to day.'],
  [1, 'Perfect. Our target launch is Tuesday, June 13. Does that still work?'],
  [2, 'It does. We want two weekends of practice before that.'],
  [1, 'Then I’ll have your new store system ready on Tuesday, May 23.'],
  [3, 'How many label sizes do we need?'],
  [1, 'Two. A small one for jars and a larger one for everything else.'],
  [3, 'I’ll order those today.'],
  [2, 'Can we keep the prices we have today?'],
  [1, 'Yes. I’ll bring them over from your old system.'],
  [3, 'One problem. Our checkout counters are being replaced that week in May.'],
  [1, 'Which week, the 23rd?'],
  [3, 'Yes. The carpenters are in until Friday the 26th.'],
  [1, 'OK, let’s move it. I’ll deliver the system on Tuesday, May 30 instead.'],
  [2, 'Does that change the launch?'],
  [1, 'No. June 13 still holds if training starts right away.'],
  [2, 'Then I’ll send you the staff list by Wednesday, so logins are ready.'],
  [3, 'I still need to finish the application for card payments.'],
  [1, 'Please send that by May 23. The bank needs about three weeks.'],
  [2, 'Thanks, everyone. Talk next week.'],
];

export interface PromptLine {
  text: string;
  isNew?: boolean;
}

export const PROMPT: readonly PromptLine[] = [
  { text: 'You are an assistant to a customer success team. Summarize this conversation as bullet points.' },
  { text: 'I will send a list of participants, then the transcript.', isNew: true },
  { text: 'Add a list of action items.' },
  { text: 'Take the names from the participant list: Robin Vale, Mina Duarte, Owen Tashiro.', isNew: true },
];

export interface Summary {
  points: readonly string[];
  actions: readonly (readonly [string, string])[];
}

const DELIVERY = 'The store system will be delivered on May 30.';
const LAUNCH = 'The launch is planned for June 13.';

export const WITHOUT_NAMES: Summary = {
  points: ['The team discussed moving the Harborview store to the new system.', DELIVERY, LAUNCH],
  actions: [
    ['The employee', 'will prepare the store system.'],
    ['The customer', 'will order labels.'],
    ['The customer', 'will send a staff list and finish an application.'],
  ],
};

export const WITH_NAMES: Summary = {
  points: ['Robin Vale, Mina Duarte, and Owen Tashiro planned the move of the Harborview store.', DELIVERY, LAUNCH],
  actions: [
    ['Robin Vale', 'will prepare the store system and bring the prices over.'],
    ['Mina Duarte', 'will send the staff list.'],
    ['Owen Tashiro', 'will order labels and finish the card payment application.'],
  ],
};

export const PATH = ['Call recorder', 'ChatGPT', 'Salesforce', 'Slack'] as const;
