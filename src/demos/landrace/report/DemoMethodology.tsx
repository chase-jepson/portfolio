import type { ReactElement, ReactNode } from 'react';
import { PRICE_POINTS_PER_PERCENT, STALE_CONTENT_TEXT } from '../score/constants';

export interface DemoMethodologyProps {
  cohortSize: number;
  skuCount: number;
  comparedSkuCount: number;
  contentSkuCount: number;
}

export function DemoMethodology({
  cohortSize,
  skuCount,
  comparedSkuCount,
  contentSkuCount,
}: DemoMethodologyProps): ReactElement {
  return (
    <section
      className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"
      data-testid="demo-methodology"
    >
      <h2 className="text-sm leading-6 font-semibold text-text-primary">Demo scoring</h2>
      <Note>
        This report scores 5 dimensions with equal weight (20% each), using simple formulas on invented menus. It
        compares your store with its {cohortSize} nearest stores. The live product scores 8 dimensions, and its method
        is not public.
      </Note>
      <Note title="Pricing">
        Each price is compared with the nearby median for the same product type and package size. Pricing starts at 100
        and loses {PRICE_POINTS_PER_PERCENT} points for every 1% of average distance from the nearby price, up or down:
        too high loses shoppers, and too low gives away margin. A SKU counts only when at least 3 nearby stores sell
        its match: here, {comparedSkuCount} of your {skuCount} SKUs.
      </Note>
      <Note title="Content freshness">
        The score is the share of SKUs whose description or photo changed in the last {STALE_CONTENT_TEXT}. A SKU with
        neither is left out: here, {contentSkuCount} of your {skuCount} SKUs count. Prices and stock play no part,
        because synced menus update them every day. The edit dates are invented. The live product cannot see when a
        description or photo was edited.
      </Note>
    </section>
  );
}

function Note({ title, children }: { title?: string; children: ReactNode }): ReactElement {
  return (
    <p className="mt-2 text-sm leading-6 text-text-secondary">
      {title ? <strong className="font-medium text-text-primary">{title}. </strong> : null}
      {children}
    </p>
  );
}
