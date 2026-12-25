const FIRST_CLAUSE = /^(.+?[.:;?!])\s+(.+)$/s;

export function splitFirstClause(point: string): [lead: string, rest: string] {
  const [, lead = point, rest = ''] = FIRST_CLAUSE.exec(point) ?? [];
  return [lead, rest];
}
