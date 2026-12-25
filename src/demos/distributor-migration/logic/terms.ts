export const termKey = (label: string) => label.toLowerCase().replace(/[\s\-_.]+/g, '');

export const findTerms = (terms: readonly string[], label: string) => terms.filter((term) => termKey(term) === termKey(label));

const NAMED: Readonly<Record<string, string>> = { COD: 'Cash on Delivery', PIA: 'Paid in Advance', EOM: 'End of Month' };

export interface CommonTerm {
  readonly label: string;
  readonly meaning: string;
}

export function commonTerm(label: string): CommonTerm | undefined {
  const days = /^net([1-9]\d{0,2})$/.exec(termKey(label))?.[1];
  if (days) return { label: `Net ${days}`, meaning: `Net ${days} = payment due ${days} days after invoice.` };
  const name = termKey(label).toUpperCase();
  return NAMED[name] ? { label: name, meaning: `${name} = ${NAMED[name]}` } : undefined;
}

export function sharedTerms(stores: readonly { terms: readonly string[] }[]): string[] {
  const [first, ...others] = stores;
  return (first?.terms ?? []).filter((term) => others.every(({ terms }) => findTerms(terms, term).length > 0));
}
