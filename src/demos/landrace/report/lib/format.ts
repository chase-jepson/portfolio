const CENTS_PER_DOLLAR = 100;
const AGGREGATE_THRESHOLD_DOLLARS = 100;

function dollarsFromCents(cents: number): number {
  return cents / CENTS_PER_DOLLAR;
}

export function formatUnitPrice(dollars: number): string {
  return `$${dollars.toFixed(2)}`;
}

export function formatUnitPriceFromCents(cents: number): string {
  return formatUnitPrice(dollarsFromCents(cents));
}

export function formatAggregate(dollars: number): string {
  if (Math.abs(dollars) >= AGGREGATE_THRESHOLD_DOLLARS) {
    return `$${Math.round(dollars).toLocaleString('en-US')}`;
  }
  return `$${dollars.toFixed(2)}`;
}

export function formatAggregateFromCents(cents: number): string {
  return formatAggregate(dollarsFromCents(cents));
}

export function formatPerSkuDelta(dollars: number): string {
  const sign = dollars >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(dollars).toFixed(2)} / SKU`;
}
