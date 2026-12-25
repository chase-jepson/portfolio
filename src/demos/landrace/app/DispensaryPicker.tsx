import type { ReactElement, Ref } from 'react';
import { DISCLAIMER, PICKER_TITLE } from './copy';
import type { StoreCard } from './store-cards';

export interface DispensaryPickerProps {
  stores: readonly StoreCard[];
  pickedId: string | null;
  onPick: (id: string) => void;
  headingRef: Ref<HTMLHeadingElement>;
}

const LAYOUT = {
  full: {
    section: 'mx-auto flex min-h-[calc(100vh-var(--bar-height))] max-w-6xl flex-col justify-center px-4 py-6 sm:px-6 wide:py-4',
    group:
      'mt-4 grid gap-x-5 gap-y-2.5 sm:grid-cols-[minmax(0,1fr)_repeat(3,auto)] wide:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_repeat(4,auto)] wide:gap-x-4 wide:gap-y-2 snug:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_repeat(4,auto)] snug:gap-x-2.25 tall:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_repeat(4,auto)] tall:gap-x-5',
  },
  compact: {
    section: 'h-[4.5rem] border-b border-border',
    group: 'mx-auto flex h-full max-w-6xl items-center gap-2 overflow-x-auto px-4 sm:px-6',
  },
};

const COMPACT_WIDTH = 'max-sm:w-max max-sm:max-w-56 max-sm:shrink-0 sm:flex-auto min-[55rem]:flex-1';

const ROW = {
  box: 'group grid gap-y-2.5 px-4 py-3 sm:col-span-full sm:grid-cols-subgrid wide:items-center wide:py-(--row-padding) snug:px-3',
  name: 'text-base leading-5 font-semibold text-balance text-text-primary wide:text-[15px] tall:text-base',
  city: 'text-[13px] leading-[1.125rem] text-text-secondary',
  about: 'sm:col-start-1 sm:row-start-2 wide:col-start-2 wide:row-start-1',
  headline: 'text-[15px] leading-5 font-medium text-balance text-mint wide:text-sm tall:text-[15px]',
  story: 'text-sm leading-5 text-pretty text-text-secondary wide:text-xs wide:leading-[1.0625rem] tall:text-sm tall:leading-5',
  facts: 'grid grid-cols-[repeat(3,auto)] justify-start max-sm:gap-x-5 sm:col-span-3 sm:col-start-2 sm:row-start-1 sm:grid-cols-subgrid wide:col-start-3',
  label: 'text-xs leading-4 whitespace-nowrap text-text-secondary',
  value: 'text-sm leading-5 font-medium whitespace-nowrap text-text-primary tabular-nums snug:text-[13px]',
  action:
    'text-sm leading-5 font-medium whitespace-nowrap text-text-primary group-hover:text-mint sm:col-span-3 sm:col-start-2 sm:row-start-2 sm:self-end sm:justify-self-end wide:col-span-1 wide:col-start-6 wide:row-start-1 wide:self-center snug:text-[13px]',
};

export function DispensaryPicker({ stores, pickedId, onPick, headingRef }: DispensaryPickerProps): ReactElement {
  const layout = pickedId === null ? LAYOUT.full : LAYOUT.compact;
  return (
    <section className={layout.section} aria-label="Dispensary picker">
      {pickedId === null ? <Intro headingRef={headingRef} /> : null}
      <div key="stores" role="group" aria-label="Dispensaries" className={layout.group}>
        {stores.map((store) => (
          <StoreButton
            key={store.id}
            store={store}
            isPicked={store.id === pickedId}
            isCompact={pickedId !== null}
            onPick={() => onPick(store.id)}
          />
        ))}
      </div>
    </section>
  );
}

function Intro({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs leading-4 text-text-secondary wide:hidden">{DISCLAIMER}</p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl leading-8 font-semibold text-text-primary tall:text-[1.75rem] tall:leading-9"
      >
        {PICKER_TITLE}
      </h1>
      <p className="max-w-4xl text-sm leading-6 text-text-secondary wide:short:hidden tall:text-[15px]">
        A simulated scan of the 10 nearest menus shows where you rank and what to fix first. Each row hints at what
        its report puts first.
      </p>
    </div>
  );
}

function StoreButton({
  store,
  isPicked,
  isCompact,
  onPick,
}: {
  store: StoreCard;
  isPicked: boolean;
  isCompact: boolean;
  onPick: () => void;
}): ReactElement {
  const size = isCompact ? `flex h-14 flex-col justify-center px-2 ${COMPACT_WIDTH}` : ROW.box;
  const tone = isPicked
    ? 'border-mint bg-mint-soft text-text-primary'
    : 'border-border-active bg-bg-elevated hover:border-mint hover:bg-surface-1';
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      onClick={onPick}
      data-testid={`pick-${store.id}`}
      aria-labelledby={isCompact ? undefined : `${store.id}-name ${store.id}-action`}
      aria-describedby={isCompact ? undefined : `${store.id}-city ${store.id}-about ${store.id}-facts`}
      className={`cursor-pointer rounded-[var(--radius-card)] border text-left ${size} ${tone}`}
    >
      {isCompact ? (
        <span className="text-center text-xs leading-[0.95rem] font-medium text-balance">{store.name}</span>
      ) : (
        <StoreStory store={store} />
      )}
    </button>
  );
}

const factsOf = (store: StoreCard): { label: string; value: string }[] => [
  { label: 'Products', value: String(store.productCount) },
  { label: 'Photos', value: `${store.photoPct}%` },
  { label: 'Stale content', value: `${store.staleContentPct}%` },
];

function StoreStory({ store }: { store: StoreCard }): ReactElement {
  return (
    <>
      <span className="flex flex-col">
        <span id={`${store.id}-name`} className={ROW.name}>
          {store.name}
        </span>
        <span id={`${store.id}-city`} className={ROW.city}>
          {store.city}
        </span>
      </span>
      <span id={`${store.id}-about`} className={`flex flex-col gap-0.5 ${ROW.about}`}>
        <span className={ROW.headline}>{store.headline}</span>
        <span className={ROW.story}>{store.story}</span>
      </span>
      <span id={`${store.id}-facts`} className={ROW.facts}>
        {factsOf(store).map((fact) => (
          <span key={fact.label} className="flex flex-col-reverse justify-end">
            <span className={ROW.label}>{fact.label}</span>
            <span className={ROW.value}>{fact.value}</span>
          </span>
        ))}
      </span>
      <span id={`${store.id}-action`} className={ROW.action}>
        Run the scan <span aria-hidden="true">→</span>
      </span>
    </>
  );
}
