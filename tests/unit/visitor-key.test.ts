import { describe, expect, test } from 'vitest';
import { visitorKey } from '../../worker/visitor-key';

describe('one key per visitor', () => {
  test('an IPv4 address is its own key', () => {
    expect(visitorKey('192.0.2.7')).toBe('192.0.2.7');
    expect(visitorKey('192.0.2.8')).toBe('192.0.2.8');
  });

  test.each([
    '2001:db8:1:2::1',
    '2001:db8:1:2::ffff',
    '2001:DB8:1:2::ABCD',
    '2001:0db8:0001:0002:0000:0000:0000:0001',
    '2001:db8:1:2:aaaa:bbbb:cccc:dddd',
    '2001:db8:1:2::192.0.2.7',
    '2001:db8:1:ff::1',
  ])('%s counts by its first 56 bits', (address) => {
    expect(visitorKey(address)).toBe('2001:db8:1:0::/56');
  });

  test.each([
    ['::1', '0:0:0:0::/56'],
    ['2001:db8::1', '2001:db8:0:0::/56'],
    ['2001:db8::', '2001:db8:0:0::/56'],
    ['2001:db8:0:0:1::', '2001:db8:0:0::/56'],
    ['2001::1234:0:0:0:1', '2001:0:0:1200::/56'],
    ['::2:3:4567:5:6:7:8', '0:2:3:4500::/56'],
  ])('%s is written out before it is cut', (address, key) => {
    expect(visitorKey(address)).toBe(key);
  });

  test('two networks next to each other are two visitors', () => {
    expect(visitorKey('2001:db8:1:200::1')).not.toBe(visitorKey('2001:db8:1:300::1'));
  });

  test.each(['::ffff:192.0.2.7', '::FFFF:192.0.2.7', '::ffff:c000:207', '0:0:0:0:0:ffff:c000:0207'])(
    '%s is an IPv4 address in IPv6 clothes',
    (address) => {
      expect(visitorKey(address)).toBe('192.0.2.7');
    },
  );

  test('anything else shares one key, so a strange address never gets around the limit', () => {
    for (const address of ['', 'nonsense', '2001:db8::1::2', 'fe80::1%en0', '1.2.3.4.5']) {
      expect(visitorKey(address), address).toBe('unknown');
    }
  });
});
