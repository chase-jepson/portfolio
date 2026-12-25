import { expect, test } from 'vitest';
import { formatCdmxTime } from '../../src/lib/clock';

test('formats evening time in Mexico City', () => {
  expect(formatCdmxTime(new Date('2026-12-21T01:18:00Z'))).toBe('7:18 PM');
});

test('uses the same offset in July (no DST in Mexico City)', () => {
  expect(formatCdmxTime(new Date('2026-07-01T17:05:00Z'))).toBe('11:05 AM');
});
