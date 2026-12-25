import type { CSSProperties, ReactElement, ReactNode } from 'react';
import type { ScrapePayload } from '../score/scrape-payload';
import { CARD, Eyebrow, StoreTitle } from './PhoneCard';

export const PHONE_SCAN_MS = 1500;

export function ScanCard({ storeName, children }: { storeName: string; children: ReactNode }): ReactElement {
  return (
    <section aria-label="Simulated scan" data-testid="scan" className="flex flex-1 flex-col px-5 py-2 min-[20rem]:py-3">
      <div className={`${CARD} flex-1`}>
        <Eyebrow>Simulated scan</Eyebrow>
        <StoreTitle>{storeName}</StoreTitle>
        {children}
      </div>
    </section>
  );
}

export function ScanProgress({ scrape }: { scrape: ScrapePayload | null }): ReactElement {
  const menus = scrape?.competitors ?? [];
  const timing = { '--scan-ms': `${PHONE_SCAN_MS}ms`, '--scan-steps': menus.length } as CSSProperties;
  return (
    <div className="mt-3" style={timing}>
      <p className="text-[15px] leading-6 text-text-secondary">
        {scrape ? `Reading ${menus.length} menus…` : 'Loading the menus…'}
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-[var(--radius-pill)] bg-surface-1">
        {scrape ? <div className="scan-bar h-full bg-mint" /> : null}
      </div>
      <ul role="list" className="mt-3 text-[13px] leading-[1.125rem]">
        {menus.map((menu, index) => (
          <li
            key={menu.id}
            data-testid="scan-menu"
            style={{ '--scan-step': index } as CSSProperties}
            className="scan-menu flex items-baseline justify-between gap-3 border-t border-border py-1 text-text-primary"
          >
            <span>{menu.name}</span>{' '}
            <span className="shrink-0 tabular-nums">
              {menu.totalProducts} products{' '}
              <span aria-hidden="true" className="scan-tick text-mint">
                ✓
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
