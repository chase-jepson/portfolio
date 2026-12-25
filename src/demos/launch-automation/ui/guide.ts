import { html, type Html } from '../../salesforce/html';
import { REQUESTS } from '../data/requests';
import { DATES } from '../data/story';
import type { ToolId } from '../model/beats';
import { sameDay } from '../model/calendar';
import { dated, longDay } from '../model/days';
import { dayOf, goesOn, STEPS, type StepId } from '../model/steps';
import type { State } from './state';

export const STEP_NAMES: Readonly<Record<StepId, string>> = {
  ask: 'Ask', watch: 'Watch', deliver: 'Deliver', move: 'Move', break: 'Break', look: 'Look inside',
};

export const QUIET = [
  '4:10 PM. Kit is done. Now Salesforce should follow.',
  '4:30 PM. Nothing new.',
  '5:00 PM. No error on any screen.',
] as const;

export interface Say {
  lead?: string;
  text: string;
  button: { label: string; action: string } | null;
}

const skip = { label: 'Skip ahead', action: 'skip' };
const go = (step: StepId | 'call', label: string) => ({ label, action: `go-${step}` });

function sayForm({ flow, canSend, isElsewhere }: State): Say {
  const lead = 'Type it once. Every team sees it.';
  if (isElsewhere) return { lead, text: 'That job is on the Weedy page. Here, pick “Instance management”.', button: { label: 'Fill it in for me', action: 'fill' } };
  if (flow.screen === 'home') return { lead, text: 'This is Weedy, the assistant I built in Salesforce. Pick “Instance management” and the store.', button: { label: 'Fill it in for me', action: 'fill' } };
  const request = flow.answers.store_request?.request;
  return {
    lead,
    text: request && request !== 'new' ? 'You picked another request. It goes the same way: a ticket, a post and a status.' : 'You’re Robin, and you open stores. “Existing Shop Onboarding” means Larkhill already sells, on another system. Ask for its own copy of our software, an “instance”.',
    button: canSend ? { label: 'Send it', action: 'send' } : { label: 'Fill it in for me', action: 'fill' },
  };
}

function sayBreak({ phase, hour, desk, news }: State): Say {
  switch (phase) {
    case 'quiet':
      return { text: QUIET[hour]!, button: skip };
    case 'search':
      return { lead: 'A broken automation looks exactly like a quiet day.', text: 'One of these six screens is wrong. Which one?', button: { label: 'Show me', action: 'show-wrong' } };
    case 'lists':
      return {
        lead: 'Found it.',
        text: 'No screen shows it. The only clue was an email from Zapier, to me.',
        button: desk.salesforce.accepted.includes('Done') ? { label: 'Send it again', action: 'send-again' } : { label: 'Show me the word', action: 'add-word' },
      };
    case 'playing':
      return { text: news, button: skip };
    case 'done':
      return desk.salesforce.migrationStatus === 'Done'
        ? { lead: 'Both tools worked. They just didn’t share a word.', text: 'This happened in April 2024. Salesforce turned down the updates, and the board looked fine.', button: go('look', 'Next: look inside') }
        : { text: `“${desk.migrationTicket.status}” went through. Now set it to Done.`, button: { label: 'Set it to Done', action: 'finish-move' } };
    default:
      return { lead: 'Now it breaks.', text: 'It’s the day of the data move. You’re Kit, and the old data is in. Set your ticket to Done.', button: { label: 'Set it to Done', action: 'finish-move' } };
  }
}

function sayZap({ zap: { runs, hasFilter, isRunning, loops, step, isTried } }: State): Say {
  if (loops > 0) return { lead: 'Now they answer each other forever.', text: 'Each update in Salesforce changes the ticket, and that starts the Zap again.', button: { label: 'Put step 5 back', action: 'filter-in' } };
  if (isRunning) return { text: `Run ${runs.length + 1}, step ${step}.`, button: skip };
  if (runs.at(-1)?.result === 'Filtered') {
    return {
      lead: 'Step 5 knows when to stop.',
      text: 'Run 1 updated Salesforce. That touched the ticket, so run 2 began. Both sides agreed, so it stopped.',
      button: isTried || !hasFilter ? go('call', 'One more: AI call notes') : { label: 'Take step 5 out', action: 'filter-out' },
    };
  }
  return { lead: 'This is the automation in the middle.', text: 'It carries a ticket’s status back to Salesforce. Zapier calls it a “Zap”. This version is mine, from May 2024.', button: { label: 'Run it', action: 'zap-run' } };
}

const sayCall = ({ hasNames }: State): Say =>
  hasNames
    ? { lead: 'Two more lines, and everybody has a name.', text: 'It was an experiment, and only I got the summaries. Then my call recorder got its own, so I closed mine.', button: { label: 'Back to the launch', action: 'go-ask' } }
    : { lead: 'Spring 2023: a call that wrote its own notes.', text: 'I sent a call to ChatGPT, and the summary to Salesforce and Slack. Read the action items. Who does what?', button: { label: 'Give it the names', action: 'names' } };

function sayMove({ phase, desk, news }: State): Say {
  if (phase === 'playing') return { text: news, button: skip };
  if (phase === 'todo') {
    return {
      lead: 'The owner wants to open a week later.',
      text: 'Drag the go-live date in the project plan. The data move is scheduled for the day before go-live.',
      button: { label: `Make it ${longDay(DATES.busyGoLive)}`, action: 'move-date' },
    };
  }
  const others = sameDay(desk.projectGoLive);
  return others.length > 0
    ? { lead: 'One date changed, and four tools agree.', text: `Now look at ${longDay(desk.salesforce.migration)}. Kit has two stores to move on one day, and can see it early.`, button: go('break', 'Next: break it') }
    : { lead: 'One date changed, and four tools agree.', text: `Drag it again. On ${longDay(DATES.busyGoLive)}, something shows up on the calendar.`, button: go('break', 'Next: break it') };
}

export function sayFor(state: State): Say {
  const { stage, step, phase, news, desk } = state;
  if (stage === 'call') return sayCall(state);
  if (stage === 'zap') return sayZap(state);
  if (stage === 'form') return sayForm(state);
  if (step === 'break') return sayBreak(state);
  if (step === 'move') return sayMove(state);
  if (phase === 'playing') return { text: news, button: skip };
  if (step === 'watch') return { lead: 'One form. A ticket, a post and a status.', text: 'Nobody typed anything twice.', button: go('deliver', 'Next: be the engineer') };
  const plan = REQUESTS[desk.request?.type ?? 'new'];
  if (phase === 'done') {
    const lead = `Nobody had to ask “is it ${plan.isDelivery ? 'ready' : 'done'} yet?”`;
    return goesOn(desk)
      ? { lead, text: 'The answer came back by itself.', button: go('move', 'Next: move the launch') }
      : { lead, text: 'The answer came back by itself. The next step goes back to the sample request, a new instance.', button: go('move', 'Next: the sample launch') };
  }
  const built = desk.request?.type === 'new' ? 'The new instance is built.' : `The instance is ${plan.outcome}.`;
  const isWorking = desk.requestTicket?.status !== 'In Queue';
  return {
    lead: 'Now you’re the engineer, in Jira.',
    text: isWorking ? 'Salesforce follows each move. Set the ticket to Done.' : `${built} Set the ticket to Done.`,
    button: { label: 'Set it to Done', action: 'finish-request' },
  };
}

export const stepButtons = ({ step, stage, desk }: State): Html => html`<ol>${STEPS.map((id, index) => {
  const isHere = stage !== 'call' && id === step;
  return html`<li><button type="button" id="go-${id}" data-action="go-${id}" ${isHere ? html`aria-current="step"` : ''}><i>${index + 1}</i> <span>${STEP_NAMES[id]}</span></button></li>`;
})}</ol>
  <button type="button" class="la-extra" id="go-call" data-action="go-call" ${stage === 'call' ? html`aria-current="step"` : ''}>2023: AI call notes</button>
  <p class="la-day">${stage === 'call' ? 'Invented call' : dated(dayOf(step, desk))}</p>`;

export function words(state: State): Html {
  const { lead, text } = sayFor(state);
  return html`${lead ? html`<p class="la-lead">${lead}</p>` : ''}<p class="la-text">${text}</p>`;
}

export function mainButton(state: State): Html {
  const { button } = sayFor(state);
  return button ? html`<button type="button" class="la-main" id="main-button" data-action="${button.action}">${button.label}</button>` : html``;
}

export const guide = (state: State): Html => html`<nav class="la-steps" aria-label="Steps of the story" data-part="steps">${stepButtons(state)}</nav>
  <div class="la-say"><div role="status" data-part="words">${words(state)}</div><div data-part="main">${mainButton(state)}</div></div>`;

export const CHECKS: Readonly<Record<ToolId, string>> = {
  jira: 'This one is right. Kit set it to Done.',
  slack: 'No posts. Is that good news, or is something missing? Nobody can tell.',
  calendar: 'This one is right. The data move was scheduled for today.',
  rocketlane: 'This one is right. The go-live date is still good.',
  salesforce: '',
  zapier: '',
};
