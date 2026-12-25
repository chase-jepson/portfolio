import { describe, expect, test } from 'vitest';
import { SERVICE_LIST } from '../../src/data/services';
import {
  MAX_LENGTH, SERVICE_OPTIONS, UNSURE, cleanInquiry, findErrors, inquiryText, serviceName,
} from '../../src/lib/inquiry';

const VALID = {
  name: 'Dana Lee', email: 'dana@example.com', company: '', service: 'data-migration', description: 'We move two stores.',
};
const errorsFor = (fields: Record<string, unknown>) => findErrors(cleanInquiry({ ...VALID, ...fields }));

test('the form offers the six services in order, then "Not sure yet"', () => {
  expect(SERVICE_OPTIONS.map(({ id }) => id)).toEqual([...SERVICE_LIST.map(({ id }) => id), UNSURE.id]);
  expect(SERVICE_OPTIONS.at(-1)).toEqual({ id: 'not-sure-yet', name: 'Not sure yet' });
});

describe('what a visitor must fill in', () => {
  test('everything but the company', () => {
    expect(errorsFor({})).toEqual({});
    expect(errorsFor({ name: ' ', email: '', company: '', description: '\n ' })).toEqual({
      name: 'Please add your name.',
      email: 'Please add your email, so I can reply.',
      description: 'Please tell me about your project.',
    });
  });

  test.each(SERVICE_OPTIONS.map(({ id }) => id))('accepts the service %s', (service) => {
    expect(errorsFor({ service })).toEqual({});
  });

  test.each([
    '', 'Data Migration', 'DATA-MIGRATION', 'consulting', 'constructor', '__proto__', 'data-migration, development',
    'data-migration\r\nBcc: eve@example.com', undefined, null, 7, ['data-migration'], { id: 'data-migration' },
  ])('refuses the service %j', (service) => {
    expect(errorsFor({ service })).toEqual({ service: 'Please choose a service, or “Not sure yet.”' });
  });

  test('an address that is not one plain address', () => {
    expect(Object.keys(errorsFor({ email: 'dana@example.com, eve@example.com' }))).toEqual(['email']);
  });
});

test('text at the limit is fine, and one more character is not', () => {
  for (const field of ['name', 'company', 'description'] as const) {
    expect(errorsFor({ [field]: 'x'.repeat(MAX_LENGTH[field]) }), field).toEqual({});
    expect(Object.keys(errorsFor({ [field]: 'x'.repeat(MAX_LENGTH[field] + 1) })), field).toEqual([field]);
  }
});

test('one-line fields lose line breaks, and the description keeps its own', () => {
  const broken = 'a\r\nb\u2028c\u0000';
  expect(cleanInquiry({ name: broken, email: broken, company: broken, service: broken, description: 'a\r\nb\u0000' })).toEqual({
    name: 'a b c', email: 'a b c', company: 'a b c', service: 'a b c', description: 'a\nb',
  });
});

test('a service has a name for people', () => {
  expect(serviceName('customer-implementation')).toBe('Customer Implementation');
  expect(serviceName('not-sure-yet')).toBe('Not sure yet');
});

describe('the message to paste elsewhere', () => {
  test('holds everything the visitor typed', () => {
    expect(inquiryText(cleanInquiry({ ...VALID, company: 'Example Shop', description: 'One.\nTwo.' }))).toBe(
      'Hi Chase, I’d like to discuss a project.\n\nService: Data Migration\n\nOne.\nTwo.\n\nDana Lee, Example Shop\ndana@example.com',
    );
  });

  test('leaves out an empty company', () => {
    expect(inquiryText(cleanInquiry(VALID))).toMatch(/\n\nDana Lee\ndana@example\.com$/);
  });
});
