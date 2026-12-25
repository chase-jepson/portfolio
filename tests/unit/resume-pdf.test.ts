import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pdfText } from '../../scripts/launch/pdf-text';
import { RESUME, isAddressInPdf, isPhoneInPdf } from './helpers/addresses';
import { smallPdf } from './helpers/small-pdf';

const ADDRESS = 'an email address';
const PHONE = 'a phone number';
const contactsIn = (pdf: Buffer) => [...(isAddressInPdf(pdf) ? [ADDRESS] : []), ...(isPhoneInPdf(pdf) ? [PHONE] : [])];

test('the résumé holds no email address and no phone number, also in its links', () => {
  expect(contactsIn(readFileSync(RESUME))).toEqual([]);
});

test('the public résumé leaves out the line on remote work', () => {
  expect(pdfText(readFileSync(RESUME)).replace(/\s+/g, ' ')).not.toMatch(/open to remote/i);
});

test('the search reads the whole résumé: its first and last lines, its links, and its title', () => {
  const text = pdfText(readFileSync(RESUME));
  for (const part of ['Chase Jepson', 'Work Experience', 'Education and Certification', 'Salesforce Certified Administrator', 'https://github.com/chase-jepson']) {
    expect(text).toContain(part);
  }
});

describe('the search itself', () => {
  const address = ['sam.private', 'mailbox.test'].join('@');
  const [area, ...rest] = ['202', '555', '0138'];
  const scheme = 'tel';
  const phone = [area, ...rest].join('-');

  test('reads the words, the link and the title of a small PDF', () => {
    const text = pdfText(smallPdf({ words: 'First line\nSecond (line)', title: 'Its title' }));
    expect(text).toContain('First line\nSecond (line)');
    expect(text).toContain('https://example.com/');
    expect(text).toContain('Its title');
    expect(contactsIn(smallPdf())).toEqual([]);
  });

  test.each<[string, Parameters<typeof smallPdf>[0], string]>([
    ['an address on the page', { words: `Write to ${address} today` }, ADDRESS],
    ['an address over two lines', { words: `Write to ${address.replace('@', '@\n')}` }, ADDRESS],
    ['an invented address, which other files may hold', { words: 'dana@example.com' }, ADDRESS],
    ['a mail link', { link: `mailto:${address}` }, ADDRESS],
    ['an address in the title', { title: address }, ADDRESS],
    ['a phone number on the page', { words: `Call ${phone}` }, PHONE],
    ['a phone number with a country code', { words: `+1 (${area}) ${rest.join('-')}` }, PHONE],
    ['a call link', { link: `${scheme}:${phone}` }, PHONE],
  ])('finds %s', (_, what, why) => {
    expect(contactsIn(smallPdf(what))).toEqual([why]);
  });

  test('a plain search of the bytes finds nothing on the same page', () => {
    const bytes = smallPdf({ words: `${address} ${phone}` }).toString('latin1');
    expect(bytes).not.toContain(address);
    expect(bytes).not.toContain(phone);
  });

  test.each<[string, (pdf: string) => string]>([
    ['is encrypted', (pdf) => pdf.replace('/Root', '/Encrypt 9 0 R/Root')],
    ['packs its parts in another way', (pdf) => pdf.replace('/FlateDecode', '/LZWDecode')],
    ['has a font that hides its letters', (pdf) => pdf.replace('/TrueType', '/Type0').replace('/ToUnicode 6 0 R', '')],
    ['has no page', (pdf) => pdf.replace('/Type/Page/', '/Type/Other/')],
    ['is not a PDF', () => 'hello'],
  ])('a file that %s is an error, never "nothing found"', (_, change) => {
    const pdf = Buffer.from(change(smallPdf().toString('latin1')), 'latin1');
    expect(() => contactsIn(pdf)).toThrow(/PDF/);
  });
});
