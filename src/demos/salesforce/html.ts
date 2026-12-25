export class Html {
  constructor(readonly markup: string) {}
  toString(): string {
    return this.markup;
  }
}

const CODES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function toMarkup(part: unknown): string {
  if (part instanceof Html) return part.markup;
  if (Array.isArray(part)) return part.map(toMarkup).join('');
  if (part === null || part === undefined || part === false || part === true) return '';
  return String(part).replace(/[&<>"']/g, (letter) => CODES[letter]!);
}

export function html(strings: TemplateStringsArray, ...parts: readonly unknown[]): Html {
  return new Html(strings.reduce((markup, piece, index) => markup + toMarkup(parts[index - 1]) + piece));
}
