import { firstName } from '../../lib/form-rules';
import { INQUIRY_PATH, SERVICE_OPTIONS, cleanInquiry, findErrors, inquiryText, type Field } from '../../lib/inquiry';
import type { FormSpec } from './form-dialog';

export const inquiryForm: FormSpec<Field> = {
  id: 'inquiry',
  path: INQUIRY_PATH,
  title: 'Discuss a project',
  intro: 'Tell me about your project, and I’ll reply by email.',
  sendLabel: 'Send message',
  fields: [
    { name: 'name', label: 'Name', tag: 'input', attributes: 'required autocomplete="name"' },
    { name: 'email', label: 'Email', tag: 'input', attributes: 'required type="email" autocomplete="email"' },
    { name: 'company', label: 'Company (optional)', tag: 'input', attributes: 'autocomplete="organization"' },
    { name: 'service', label: 'Service', tag: 'select', attributes: 'autocomplete="off"', options: SERVICE_OPTIONS },
    { name: 'description', label: 'Project description', tag: 'textarea', attributes: 'required rows="4" autocomplete="off"' },
  ],
  clean: cleanInquiry,
  findErrors,
  thanks: ({ name }) => `Thanks, ${firstName(name)}. Your project details are on their way to my inbox.`,
  message: inquiryText,
  copyLabel: 'Copy my message',
};
