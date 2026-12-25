interface Rule {
  path: string;
  lines: string[];
}

export function parseRules(text: string): Rule[] {
  const lines = text.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#'));
  return lines
    .reduce<Rule[]>((rules, line) => {
      if (!/^\s/.test(line)) return [...rules, { path: line.trim(), lines: [] }];
      const last = rules.at(-1);
      if (!last) throw new Error('_headers starts with a header that has no path');
      return [...rules.slice(0, -1), { ...last, lines: [...last.lines, line.trim()] }];
    }, [])
    .toSorted((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
}

const matches = (rule: string, path: string) =>
  new RegExp(`^${rule.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(path);

export function headersFor(rules: readonly Rule[], path: string): Record<string, string> {
  return rules
    .filter((rule) => matches(rule.path, path))
    .flatMap((rule) => rule.lines)
    .reduce<Record<string, string>>((headers, line) => {
      if (line.startsWith('!')) {
        const { [line.slice(1).trim().toLowerCase()]: _, ...rest } = headers;
        return rest;
      }
      const at = line.indexOf(':');
      const name = line.slice(0, at).trim().toLowerCase();
      const value = line.slice(at + 1).trim();
      return { ...headers, [name]: name in headers ? `${headers[name]}, ${value}` : value };
    }, {});
}
