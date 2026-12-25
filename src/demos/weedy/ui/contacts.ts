import { html, type Html } from '../../salesforce/html';
import { roundButtons } from '../../salesforce/controls';
import { reaction, stillOf, type ReactionId } from '../reactions';
import { picture } from './panel';

export const CONTACT_JOBS: readonly { id: ReactionId; label: string }[] = [
  { id: 'thumbs_up', label: 'Create a contact' },
  { id: 'great_success', label: 'Update a contact' },
  { id: 'bye_bye_bye', label: 'Deactivate a contact' },
];

export type ContactsScreen = { job: ReactionId; isDone: boolean };

export function contactsBody({ job, isDone }: ContactsScreen): Html {
  if (isDone) {
    const found = reaction(job)!;
    return html`<h3 class="w-text w-title w-center">${found.says}</h3><div class="w-art">${picture(found, stillOf(found))}</div>`;
  }
  return html`<p class="w-added"><b>Added for this site:</b> a short version of my contact manager.</p>
    ${roundButtons({ id: 'w-contact-job', name: 'contact_job', label: 'What would you like to do?', isRequired: true }, CONTACT_JOBS, job)}`;
}

export const contactsButtons = ({ isDone }: ContactsScreen): Html =>
  html`<button type="button" class="sf-btn sf-btn--brand" data-action="contacts-next">${isDone ? 'Finish' : 'Next'}</button>`;
