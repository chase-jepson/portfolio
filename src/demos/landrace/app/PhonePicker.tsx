import type { ReactElement } from 'react';
import { DISCLAIMER, PICKER_TITLE } from './copy';
import type { StoreCard } from './store-cards';

export interface PhonePickerProps {
  stores: readonly StoreCard[];
  onPick: (id: string) => void;
}

export function PhonePicker({ stores, onPick }: PhonePickerProps): ReactElement {
  return (
    <section aria-label="Dispensary picker" className="flex flex-1 flex-col justify-center gap-3 px-5 py-3">
      <div className="flex flex-col gap-1">
        <p className="text-xs leading-4 text-balance text-text-secondary">{DISCLAIMER}</p>
        <h1 tabIndex={-1} className="text-xl leading-7 font-semibold text-balance text-text-primary">
          {PICKER_TITLE}
        </h1>
        <p className="text-sm leading-5 text-pretty text-text-secondary short:hidden">
          A simulated scan of the 10 nearest menus shows where you rank and what to fix first.
        </p>
      </div>
      <div role="group" aria-label="Dispensaries" className="flex flex-col gap-1.5">
        {stores.map((store) => (
          <button
            key={store.id}
            type="button"
            onClick={() => onPick(store.id)}
            data-testid={`pick-${store.id}`}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border-active bg-bg-elevated px-3.5 py-1.5 text-left hover:border-mint active:border-mint active:bg-surface-1"
          >
            <span className="flex flex-col">
              <span className="text-[15px] leading-5 font-semibold text-balance text-text-primary">{store.name}</span>{' '}
              <span className="text-sm leading-5 text-mint">{store.headline}</span>{' '}
              <span className="text-[13px] leading-[1.125rem] text-text-secondary">
                {store.productCount} products, {store.photoPct}% with a photo
              </span>
            </span>
            <span aria-hidden="true" className="text-lg text-text-secondary">
              →
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
