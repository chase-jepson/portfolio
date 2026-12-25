import { OPEN_EVENT } from '../../lib/form-rules';
import { UNSURE, type Field } from '../../lib/inquiry';
import css from './dialog.css?inline';
import { buildForm, type OpenForm } from './form-dialog';
import { inquiryForm } from './inquiry';

const style = document.createElement('style');
style.textContent = css;
document.head.append(style);

let openInquiry: OpenForm<Field> | undefined;

document.addEventListener(OPEN_EVENT, (event) => {
  const link = event.target as HTMLAnchorElement;
  openInquiry ??= buildForm(inquiryForm, link.href);
  openInquiry(link, { service: link.dataset.inquiry || UNSURE.id });
  event.preventDefault();
});
