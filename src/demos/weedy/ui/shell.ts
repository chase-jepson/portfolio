import { html, type Html } from '../../salesforce/html';
import { icon } from '../../salesforce/icons';
import { contactsBody, contactsButtons, type ContactsScreen } from './contacts';
import { guideBar, type Changed } from './guide';
import { panelFrame, screenBody, screenButtons, type View } from './panel';
import type { State } from './state';

export const viewOf = ({ flow, role }: State): View => ({ flow, logic: role.logic, lists: role.lists(flow), words: role.words(flow) });

export function navigation({ role, page, flow }: State): Html {
  const record = page ? flow.world.records[page] : undefined;
  const notes = role.notifications(flow.world);
  const apps = [
    { id: 'implementation', name: 'Implementation' },
    { id: 'success', name: 'Customer Success' },
  ];
  return html`<div class="sf-global">
      <div class="sf-with-icon"><span class="sf-inside">${icon('search', 14)}</span><input class="sf-input" type="text" role="combobox" id="w-global" data-control="global" data-search="${role.searchIn}"
        placeholder="Search..." aria-label="Search Salesforce" aria-expanded="false" aria-autocomplete="list" autocomplete="off"></div>
      <details class="sf-menu sf-menu--right"><summary aria-label="Notifications: ${notes.length}">${icon('bell', 18)}${notes.length > 0 ? html`<b>${notes.length}</b>` : ''}</summary>
        <div><h2>Notifications</h2>${notes.length > 0 ? notes.map((note) => html`<p>${note}</p>`) : html`<p>You're all caught up.</p>`}</div></details>
      <span class="sf-avatar" aria-hidden="true">${flow.world.user.split(' ').map((name) => name[0])}</span>
    </div>
    <nav class="sf-appbar" aria-label="App">
      <details class="sf-menu"><summary aria-label="App Launcher">${icon('grid', 18)}</summary>
        <div><h2>Apps</h2>${apps.map(({ id, name }) => html`<button type="button" data-role="${id}" aria-pressed="${id === role.id ? 'true' : 'false'}">${name}</button>`)}</div></details>
      <span class="sf-appbar__name">${role.app}</span>
      <button type="button" class="sf-appbar__tab" data-action="open-list" ${record ? '' : html`aria-current="page"`}>${role.listName}</button>
      ${record ? html`<button type="button" class="sf-appbar__tab" data-open="${page}" aria-current="page"><span>${role.recordName(record)}</span></button>` : ''}
    </nav>`;
}

export function pageBehind(state: State, details?: Html): Html {
  const { role, page, flow, picked } = state;
  return page ? role.recordPage(flow.world, page, picked, details) : role.listPage(flow.world);
}

function helpFor({ scenario, flow, role }: State): string | null {
  if (scenario.isByHand) return 'Use Weedy instead';
  if (flow.screen === 'lead_exists') return 'Go back for me';
  return Object.keys(role.logic.tool.screens[flow.screen]!.fields).length > 0 ? 'Fill it in for me' : null;
}

export const guide = (state: State, text: string, changed: Changed | null = null): Html =>
  guideBar({ role: state.role.id, scenario: state.scenario, text, help: helpFor(state), changed });

export function shell(state: State): Html {
  const view = viewOf(state);
  const contacts: ContactsScreen = { job: 'thumbs_up', isDone: false };
  return html`<section class="guide" aria-label="Guide" data-part="guide">${guide(state, state.scenario.hint)}</section>
    <div class="org" data-part="org">
      <div data-part="nav">${navigation(state)}</div>
      <div class="org__page" data-part="page" role="region" aria-label="The page behind the panel" tabindex="0">${pageBehind(state)}</div>
      <div class="sf-toasts" data-part="toasts"></div>
      <aside class="g-card" data-part="card" aria-label="What Weedy did" hidden></aside>
      ${panelFrame({ id: 'weedy-panel', title: 'Weedy', icon: 'leaf', screen: view.logic.tool.screens[state.flow.screen]!.name, body: screenBody(view), buttons: screenButtons(view), isOpen: true })}
      ${panelFrame({ id: 'contacts-panel', title: 'Contacts', icon: 'contact', screen: 'Contacts', body: contactsBody(contacts), buttons: contactsButtons(contacts), isOpen: false })}
      <div class="sf-utility" role="toolbar" aria-label="Utility bar">
        <button type="button" data-panel="weedy-panel" aria-controls="weedy-panel" aria-expanded="true">${icon('leaf', 16)}<span>Weedy</span></button>
        <button type="button" data-panel="contacts-panel" aria-controls="contacts-panel" aria-expanded="false">${icon('contact', 16)}<span>Contacts</span></button>
      </div>
    </div>`;
}
