import { describe, expect, test } from 'vitest';
import { firstName } from '../../src/lib/form-rules';
import { MAX_LENGTH, cleanInquiry, findErrors } from '../../src/lib/inquiry';

const VALID = { name: 'Dana Lee', email: 'dana@example.com', company: '', service: 'development', description: 'Hi.' };
const errorsFor = (fields: Record<string, unknown>) => findErrors(cleanInquiry({ ...VALID, ...fields }));

describe('what a visitor must fill in', () => {
  test('a company is not needed', () => {
    expect(errorsFor({})).toEqual({});
  });

  test('an empty name and an empty email each get their own words', () => {
    expect(errorsFor({ name: '   ', email: '' })).toEqual({
      name: 'Please add your name.',
      email: 'Please add your email, so I can reply.',
    });
  });

  test.each([
    'dana@example.com',
    'dana.lee+jobs@mail.example.com',
    "o'neil_1@a-shop.example.com",
    `${'a'.repeat(64)}@example.com`,
    'dana@xn--bcher-kva.example',
  ])('accepts %s', (email) => {
    expect(errorsFor({ email })).toEqual({});
  });

  test.each([
    'dana',
    'dana@example',
    'dana@.com',
    'dana@example..com',
    'dana@-shop.example.com',
    'dana lee@example.com',
    'dana@example.com, eve@example.com',
    'Dana <dana@example.com>',
    'dana@example.com;eve@example.com',
    '"dana"@example.com',
    'dána@example.com',
    '.dana@example.com',
    'dana.@example.com',
    'dana..lee@example.com',
    'dana@example.com.',
    'dana@192.0.2.7',
    `${'a'.repeat(65)}@example.com`,
  ])('refuses %s', (email) => {
    expect(errorsFor({ email })).toEqual({ email: 'Please check your email. It should look like name@example.com.' });
  });

  test('a value that is not text counts as empty', () => {
    expect(errorsFor({ name: 42, email: ['dana@example.com'], company: null, description: { a: 1 } })).toEqual({
      name: 'Please add your name.',
      email: 'Please add your email, so I can reply.',
      description: 'Please tell me about your project.',
    });
  });
});

describe('length limits', () => {
  test('text at the limit is fine, and one more character is not', () => {
    for (const field of ['name', 'company', 'description'] as const) {
      expect(errorsFor({ [field]: 'x'.repeat(MAX_LENGTH[field]) }), field).toEqual({});
      expect(Object.keys(errorsFor({ [field]: 'x'.repeat(MAX_LENGTH[field] + 1) })), field).toEqual([field]);
    }
  });

  test('the words say the limit and the length now', () => {
    expect(errorsFor({ description: 'x'.repeat(2314) }).description).toBe(
      'Please keep this to 2,000 characters. It has 2,314 now.',
    );
  });

  test('an email over the limit is refused', () => {
    const longest = `dana@${'a.'.repeat(118)}example.com`;
    expect(longest).toHaveLength(MAX_LENGTH.email - 2);
    expect(errorsFor({ email: longest })).toEqual({});
    expect(errorsFor({ email: `dana@${'a.'.repeat(120)}example.com` }).email).toContain('254 characters');
  });
});

describe('cleaning', () => {
  test('one-line fields lose every kind of line break and control character', () => {
    const breaks = ['\r\n', '\n', '\r', '\u0000', '\u000b', '\u0085', '\u2028', '\u2029'];
    for (const lineBreak of breaks) {
      const cleaned = cleanInquiry({
        name: `Dana${lineBreak}Bcc: eve@example.com`,
        email: `dana@example.com${lineBreak}Bcc: eve@example.com`,
        company: `Shop${lineBreak}Subject: hi`,
      });
      expect(cleaned.name).toBe('Dana Bcc: eve@example.com');
      expect(cleaned.company).toBe('Shop Subject: hi');
      expect(findErrors(cleaned)).toHaveProperty('email');
    }
  });

  test('a description keeps its lines and tabs, and loses other control characters', () => {
    expect(cleanInquiry({ description: ' Hi\r\nthere\rChase\n\n\tbye\u0000\u001b ' }).description).toBe('Hi\nthere\nChase\n\n\tbye');
  });

  test('spaces around a value do not count', () => {
    expect(cleanInquiry({ name: '  Dana   Lee ', email: ' dana@example.com ' })).toEqual({
      name: 'Dana Lee', email: 'dana@example.com', company: '', service: '', description: '',
    });
  });
});

test('the thank-you line uses the first name', () => {
  expect(firstName('Dana Lee')).toBe('Dana');
  expect(firstName('  Dana ')).toBe('Dana');
});
