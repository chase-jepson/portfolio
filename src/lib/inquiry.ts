import { SERVICE_LIST } from '../data/services';
import { PERSON_LENGTH, cleanLine, cleanLines, findLengthError, findPersonErrors, onlyErrors, type Errors } from './form-rules';

export const INQUIRY_PATH = '/api/project-inquiry/';

export const MAX_LENGTH = { ...PERSON_LENGTH, description: 2000 } as const;

export const UNSURE = { id: 'not-sure-yet', name: 'Not sure yet' } as const;
export const SERVICE_OPTIONS = [...SERVICE_LIST, UNSURE] as const;

export type Field = keyof typeof MAX_LENGTH | 'service';
export type Inquiry = Readonly<Record<Field, string>>;

export const serviceName = (id: string): string | undefined => SERVICE_OPTIONS.find((option) => option.id === id)?.name;

export function cleanInquiry(input: Partial<Record<Field, unknown>>): Inquiry {
  return {
    name: cleanLine(input.name),
    email: cleanLine(input.email),
    company: cleanLine(input.company),
    service: cleanLine(input.service),
    description: cleanLines(input.description),
  };
}

function findDescriptionError(description: string): string | undefined {
  if (!description) return 'Please tell me about your project.';
  return findLengthError(description, MAX_LENGTH.description);
}

export const findErrors = (inquiry: Inquiry): Errors<Field> =>
  onlyErrors({
    ...findPersonErrors(inquiry),
    service: serviceName(inquiry.service) ? undefined : 'Please choose a service, or “Not sure yet.”',
    description: findDescriptionError(inquiry.description),
  });

export const inquiryText = ({ name, email, company, service, description }: Inquiry): string =>
  [
    'Hi Chase, I’d like to discuss a project.',
    `Service: ${serviceName(service) ?? UNSURE.name}`,
    description,
    [[name, company].filter(Boolean).join(', '), email].filter(Boolean).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
