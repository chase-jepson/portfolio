import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { filesWithAddresses, filesWithPhones, findStrangeAddresses } from './helpers/addresses';

const LOCKFILE = 'pnpm-lock.yaml';

function repositoryLeaks(files: string[]) {
  return [...filesWithAddresses(files.filter((file) => file !== LOCKFILE)), ...filesWithPhones(files)];
}

test('no file in the repo holds a private address, phone number or call link', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  expect(files.length).toBeGreaterThan(100);
  expect(repositoryLeaks(files)).toEqual([]);
});

test('the repository scan flags phone formats and call links without printing the number', () => {
  const dir = mkdtempSync(join(tmpdir(), 'private-contact-'));
  const file = join(dir, 'contact.html');
  const parts = ['202', '555', '0138'];
  const scheme = 'TeL';
  try {
    for (const value of [
      parts.join(''), parts.join('-'), parts.join('.'), parts.join(' '),
      `+1 (${parts[0]}) ${parts[1]}-${parts[2]}`, `1${parts.join('')}`,
      `+52 ${parts.join(' ')}`, `<a href="${scheme}:123">Call</a>`, `${scheme}%3A${parts[2]}`,
    ]) {
      writeFileSync(file, value);
      const leaks = repositoryLeaks([file]);
      expect.soft(leaks).toHaveLength(1);
      expect(leaks.join('')).not.toContain(value);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a phone number or an address in a picture counts in its text and after its end, and not in its pixels', () => {
  const dir = mkdtempSync(join(tmpdir(), 'private-picture-'));
  const file = join(dir, 'card.png');
  const number = ['202', '555', '0138'].join('-');
  const part = (type: string, content: string) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(content.length);
    return Buffer.concat([size, Buffer.from(type + content), Buffer.alloc(4)]);
  };
  const png = (...parts: Buffer[]) => Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), ...parts]);
  const end = part('IEND', '');
  try {
    const address = ['sam.private', 'mailbox.test'].join('@');
    writeFileSync(file, png(part('IDAT', ` ${number} ${address} `), end));
    expect([...filesWithPhones([file]), ...filesWithAddresses([file])]).toEqual([]);
    for (const leak of [png(part('tEXt', `Comment\0${number}`), end), png(end, Buffer.from(` ${number}`))]) {
      writeFileSync(file, leak);
      expect(filesWithPhones([file])).toEqual([file]);
    }
    for (const leak of [png(part('tEXt', `Comment\0${address}`), end), png(end, Buffer.from(` ${address}`))]) {
      writeFileSync(file, leak);
      expect(filesWithAddresses([file])).toHaveLength(1);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('the search itself', () => {
  const address = ['sam.private', 'mailbox.test'].join('@');
  const backwards = [...address].reverse().join('');
  const base64 = (text: string) => Buffer.from(text).toString('base64');
  const hidingPlaces = {
    plain: address,
    'in upper case': address.toUpperCase(),
    'in a mail link': `mailto:${address}?subject=Hi`,
    backwards,
    'in Base64': base64(address),
    'backwards, then Base64': base64(backwards),
    'Base64, then backwards': [...base64(address)].reverse().join(''),
    'as HTML codes': [...address].map((letter) => `&#${letter.charCodeAt(0)};`).join(''),
    'with a coded @': address.replace('@', '%40'),
  };

  test.each(Object.entries(hidingPlaces))('finds an address %s', (_, hidden) => {
    expect(findStrangeAddresses(`const contact = "${hidden}";`)).not.toEqual([]);
  });

  test('allows invented addresses and the site’s one sender, and no other address of the site', () => {
    const sender = 'project-inquiry@chasejepson.com';
    expect(findStrangeAddresses(`dana.lee@example.com, owner@mail.example.org, ${sender}`)).toEqual([]);
    for (const other of ['someone', 'resume-request']) expect(findStrangeAddresses([other, 'chasejepson.com'].join('@'))).toHaveLength(1);
  });
});
