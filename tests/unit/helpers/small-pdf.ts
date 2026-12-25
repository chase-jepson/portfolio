import { deflateSync } from 'node:zlib';

const hex = (code: number, digits: number) => code.toString(16).toUpperCase().padStart(digits, '0');

export function smallPdf({ words = 'Hello.', link = 'https://example.com/', title = 'Small' }: { words?: string; link?: string; title?: string } = {}): Buffer {
  const letters = [...new Set(words.replaceAll('\n', ''))];
  const codes = (line: string) => [...line].map((letter) => hex(letters.indexOf(letter) + 1, 2)).join('');
  const page = words.split('\n').map((line, i) => `BT\n1 0 0 1 72 ${700 - 14 * i} Tm\n/F1 12 Tf <${codes(line)}> Tj\nET`).join('\n');
  const table = `${letters.length} beginbfchar\n${letters.map((letter, i) => `<${hex(i + 1, 2)}> <${hex(letter.charCodeAt(0), 4)}>`).join('\n')}\nendbfchar`;
  const stream = (text: string) => {
    const bytes = deflateSync(text).toString('latin1');
    return `<</Length ${bytes.length}/Filter/FlateDecode>>\nstream\n${bytes}\nendstream`;
  };
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 5 0 R>>>>/Contents 4 0 R/Annots[7 0 R]>>',
    stream(page),
    '<</Type/Font/Subtype/TrueType/BaseFont/Small/ToUnicode 6 0 R>>',
    stream(table),
    `<</Type/Annot/Subtype/Link/Rect[72 690 200 710]/A<</S/URI/URI(${link})>>>>`,
    `<</Title<FEFF${[...title].map((letter) => hex(letter.charCodeAt(0), 4)).join('')}>>>`,
  ];
  return Buffer.from(`%PDF-1.7\n${objects.map((object, i) => `${i + 1} 0 obj\n${object}\nendobj\n`).join('')}trailer\n<</Root 1 0 R/Info 8 0 R>>\n%%EOF\n`, 'latin1');
}
