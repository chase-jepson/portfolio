import { html, type Html } from '../../salesforce/html';
import { field, recordHeader, section, timeline } from '../../salesforce/parts';
import { DATES, PEOPLE, STORE } from '../data/story';

const FACTS = [
  { name: 'owner', label: 'Case Owner', value: PEOPLE.manager },
  { name: 'kickoff', label: 'Kickoff Date', value: '2024-05-20' },
  { name: 'go_live', label: 'Projected Go Live Date', value: DATES.goLive },
  { name: 'state', label: 'State', value: STORE.state },
  { name: 'status', label: 'Status', value: 'Implementation' },
  { name: 'contact', label: 'Primary Contact', value: 'Mina Duarte' },
];

const FIELDS = [
  { name: 'number', label: 'Case Number', value: STORE.caseNumber },
  { name: 'store', label: 'Account Name', value: STORE.name },
  { name: 'type', label: 'Type', value: STORE.type },
  { name: 'request', label: 'Instance Request Status', value: '' },
  { name: 'url', label: 'Treez URL', value: '' },
  { name: 'delivery', label: 'Instance Delivery Date', value: '' },
  { name: 'specialist', label: 'Migration Specialist', value: PEOPLE.specialist },
  { name: 'system', label: 'Previous POS', value: 'Another point of sale' },
];

export const casePage = (): Html => html`${recordHeader({ icon: 'case', kind: 'Case', title: `${STORE.name} - ${STORE.type}`, facts: FACTS })}
  <div class="sf-columns">
    <section class="sf-card" aria-label="Details"><h3 class="sf-tab"><span>Details</span></h3>${section('Case Information', FIELDS.map((one) => field(one)))}</section>
    ${timeline([], [
      { id: 'kickoff', kind: 'call', title: 'Kickoff call', date: '2024-05-20', line: 'Opening day is June 18. The system comes on June 3.' },
      { id: 'assigned', kind: 'note', title: 'Case assigned', date: '2024-05-13', line: `To ${PEOPLE.manager}` },
    ])}
  </div>`;
