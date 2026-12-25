import { readFileSync } from 'node:fs';
import { pdfText } from '../../../scripts/launch/pdf-text.ts';

export const RESUME = 'public/chase-jepson-resume.pdf';

const ADDRESS = /[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9-]+\.)+[a-z]{2,}/gi;
const BASE64 = /[A-Za-z0-9+/_-]{12,}={0,2}/g;

const ALLOWED = [
  /@(?:[a-z0-9-]+\.)*example(?:\.(?:com|org|net))?$/i,
  /^project-inquiry@chasejepson\.com$/i,
];

const reverse = (text: string) => [...text].reverse().join('');
const isAllowed = (address: string) => ALLOWED.some((pattern) => pattern.test(address));
const decodeBase64 = (text: string) =>
  (text.match(BASE64) ?? []).map((token) => Buffer.from(token, 'base64').toString('latin1')).join('\n');
const decodeEscapes = (text: string) =>
  text
    .replace(/&commat;/gi, '@')
    .replace(/&period;/gi, '.')
    .replace(/%([0-9a-f]{2})|\\x([0-9a-f]{2})|\\u00([0-9a-f]{2})|&#x([0-9a-f]{2});/gi, (_, ...hex) =>
      String.fromCharCode(parseInt(hex.slice(0, 4).join(''), 16)),
    )
    .replace(/&#(\d{2,3});/g, (_, code) => String.fromCharCode(Number(code)));

export function findStrangeAddresses(text: string): string[] {
  const decoded = decodeBase64(text);
  const readings = [text, decodeEscapes(text), reverse(text), decoded, reverse(decoded), decodeBase64(reverse(text))];
  const found = readings.flatMap((reading) => reading.match(ADDRESS) ?? []);
  return [...new Set(found)].filter((address) => !isAllowed(address) && !isAllowed(reverse(address)));
}

export function isAddressInPdf(pdf: Buffer): boolean {
  const text = pdfText(pdf);
  return [text, text.replace(/\s+/g, '')].some(
    (reading) => /[^\s@]@[^\s@]+\.[a-z]{2}|mailto:/i.test(reading) || findStrangeAddresses(reading).length > 0,
  );
}

export function filesWithAddresses(files: string[]): string[] {
  return files
    .map((file) => ({ file, count: findStrangeAddresses(file.endsWith('.png') ? pngWords(readFileSync(file)) : readFileSync(file, 'latin1')).length + Number(file === RESUME && isAddressInPdf(readFileSync(file))) }))
    .filter(({ count }) => count > 0)
    .map(({ file, count }) => `${file}: ${count} address(es) that are not on the list`);
}

const CALL_LINK = /\btel\s*:/i;
const PHONE = /(?<!\w)(?<!\d\.)(?:(?:1|52)[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}(?!\w|\.\d)/;
const INTERNATIONAL = /\+(?:[ ().-]*\d){8,15}\b/;

function withoutNumericData(file: string, text: string): string {
  if (file.endsWith('.ts')) text = text.replaceAll('>>> 0) / ' + 2 ** 32 + ';', '');
  if (file === 'tests/unit/corc-player.test.ts' || file === 'src/demos/recommendation-prototype/race.ts') {
    return text.replaceAll('1664525 + ' + 1_013_904_223 + ') >>> 0', '');
  }
  if (file === 'public/demos/use-ai/vendor/main.js') return text.replace('token count: ' + 5_101_555_766 + ' -> "5.1b"', '');
  if (file === 'src/demos/sales-demo/view.ts' || file === 'tests/unit/media-range.test.ts') {
    return text.replace(/const (?:DIGITS|FILE) = '01234(?:56789)'/, '');
  }
  if (file === 'src/demos/corc/avatar/avatar.svg.html') return text.replace(/\sd="M[MLHVCSQTAZ\d .,-]+"/gi, '');
  return text;
}

export function hasPhone(file: string, raw: string): boolean {
  const text = decodeEscapes(raw);
  if (CALL_LINK.test(text)) return true;
  const content = withoutNumericData(file, text);
  return PHONE.test(content) || INTERNATIONAL.test(content);
}
export const isPhoneInPdf = (pdf: Buffer): boolean => hasPhone(RESUME, pdfText(pdf));

const PNG_START = 8;
export function pngWords(png: Buffer): string {
  const parts: Buffer[] = [];
  let at = PNG_START;
  while (at + 12 <= png.length) {
    const end = at + 12 + png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    if (end > png.length) break;
    if (type !== 'IDAT') parts.push(png.subarray(at + 4, end - 4));
    at = end;
    if (type === 'IEND') break;
  }
  return [...parts, png.subarray(at)].map((part) => part.toString('latin1')).join('\n');
}

export const filesWithPhones = (files: string[]): string[] =>
  files.filter((file) => {
    if (file === RESUME) return isPhoneInPdf(readFileSync(file));
    return hasPhone(file, file.endsWith('.png') ? pngWords(readFileSync(file)) : readFileSync(file, 'utf8'));
  });
