import { INQUIRY_PATH, cleanInquiry, findErrors, serviceName, type Inquiry } from '../src/lib/inquiry';
import type { FormKind } from './form-post';

export const inquiryForm: FormKind<Inquiry> = {
  path: INQUIRY_PATH,
  label: 'Project inquiry',
  sender: 'project-inquiry',
  clean: cleanInquiry,
  findErrors,
  write: ({ name, email, company, service, description }) => [
    'Someone wrote about a project on chasejepson.com. Press Reply to answer them.',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Company: ${company || 'not given'}`,
    `Service: ${serviceName(service)}`,
    `Project:\n\n${description}`,
  ],
};
