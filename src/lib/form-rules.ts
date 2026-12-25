export const OPEN_EVENT = 'dialog:open';

export const MIN_FILL_MS = 2000;

export const TRAP_FIELD = 'subject';

export const CHECK_EMAIL = 'Please check your email. It should look like name@example.com.';

export const PERSON_LENGTH = { name: 100, email: 254, company: 100 } as const;

export type Errors<Field extends string> = Partial<Record<Field, string>>;

const LINE_BREAKS_AND_SPACES = /[\s\p{Cc}]+/gu;
const CONTROL_EXCEPT_TAB_AND_NEWLINE = /[^\P{Cc}\t\n]/gu;
const EMAIL =
  /^(?=.{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/i;

const asText = (value: unknown) => (typeof value === 'string' ? value : '');
export const cleanLine = (value: unknown) => asText(value).replace(LINE_BREAKS_AND_SPACES, ' ').trim();
export const cleanLines = (value: unknown) =>
  asText(value).replace(/\r\n?/g, '\n').replace(CONTROL_EXCEPT_TAB_AND_NEWLINE, '').trim();

export function findLengthError(value: string, max: number): string | undefined {
  if (value.length <= max) return undefined;
  const [limit, now] = [max, value.length].map((count) => count.toLocaleString('en-US'));
  return `Please keep this to ${limit} characters. It has ${now} now.`;
}

export const findPersonErrors = ({ name, email, company }: Record<keyof typeof PERSON_LENGTH, string>) => ({
  name: findLengthError(name, PERSON_LENGTH.name) ?? (name ? undefined : 'Please add your name.'),
  email: findLengthError(email, PERSON_LENGTH.email) ?? findEmailError(email),
  company: findLengthError(company, PERSON_LENGTH.company),
});

function findEmailError(email: string): string | undefined {
  if (!email) return 'Please add your email, so I can reply.';
  return EMAIL.test(email) ? undefined : CHECK_EMAIL;
}

export const onlyErrors = <Field extends string>(errors: Record<Field, string | undefined>): Errors<Field> =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as Errors<Field>;

export const firstName = (name: string) => name.trim().split(/\s+/)[0]!;
