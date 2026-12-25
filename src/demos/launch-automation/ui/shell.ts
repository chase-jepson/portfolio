import { html, type Html } from '../../salesforce/html';
import { icon } from '../../salesforce/icons';
import type { Logic } from '../../weedy/engine/flow';
import { panelFrame, screenBody, screenButtons, type View as FormView } from '../../weedy/ui/panel';
import { LISTS } from '../request/form';
import { casePage } from '../request/page';
import { TOOLS } from '../tools';
import { toolWindow } from '../tools/window';
import { guide } from './guide';
import { viewOf, type State } from './state';

export const formView = ({ flow }: State, logic: Logic): FormView => ({ flow, logic, lists: LISTS, words: {} });

function formStage(state: State, logic: Logic): Html {
  const view = formView(state, logic);
  return html`<nav class="sf-appbar" aria-label="App"><span class="sf-appbar__name">Implementation</span><span class="sf-appbar__tab" aria-current="page"><span>Cases</span></span></nav>
    <div class="org__page" role="region" aria-label="The case behind the form" tabindex="0">${casePage()}</div>
    ${panelFrame({ id: 'weedy-panel', title: 'Weedy', icon: 'leaf', screen: logic.tool.screens[state.flow.screen]!.name, body: screenBody(view), buttons: screenButtons(view), isOpen: true })}
    <div class="sf-utility" role="toolbar" aria-label="Utility bar"><button type="button" id="weedy-button" data-action="toggle-panel" aria-controls="weedy-panel" aria-expanded="true">${icon('leaf', 16)}<span>Weedy</span></button></div>`;
}

export const tabs = ({ focus, changed }: State): Html => html`${TOOLS.map(
  ({ id, name }) => html`<button type="button" id="tab-${id}" data-action="tab" data-tab="${id}" aria-pressed="${id === focus ? 'true' : 'false'}">${name}${
    changed.includes(id) && id !== focus ? html`<i><span class="sf-only-read"> changed</span></i>` : ''}</button>`,
)}`;

export function shell(state: State, logic: Logic): Html {
  const view = viewOf(state);
  return html`<section class="la-guide" aria-label="Guide" data-part="guide">${guide(state)}</section>
    <div class="org" data-stage="form">${formStage(state, logic)}</div>
    <div class="desk" data-stage="desk" data-focus="${state.focus}" data-side="${state.side}" hidden>
      <div class="desk__tabs" role="group" aria-label="Tools" data-part="tabs">${tabs(state)}</div>
      ${TOOLS.map((tool) => toolWindow(tool, view))}
      <div class="desk__lists" data-part="lists" hidden></div>
      <p class="desk__foot">Added for this site: the window frames and the Zapier list. Rebuilt from my notes: the case card, tickets, channel, plan and calendar.</p>
    </div>
    <div class="stage" data-stage="zap" hidden></div>
    <div class="stage" data-stage="call" hidden></div>`;
}
