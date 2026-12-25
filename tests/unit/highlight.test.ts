import { expect, test } from 'vitest';
import { finalText } from '../../src/lib/highlight';

test('groups thousands in a counted number', () => {
  expect(finalText({ countTo: 1272, label: 'words' })).toBe('1,272');
});

test('puts a counted number into its format', () => {
  expect(finalText({ countTo: 300, format: '{n} px', label: 'w' })).toBe('300 px');
});

test('returns a text value unchanged', () => {
  expect(finalText({ value: 'Claude + Codex', label: 'p' })).toBe('Claude + Codex');
});
