import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import '../../kit/css/buttons.css';
import '../../kit/css/categories.css';
import '../../kit/css/fields.css';
import '../../kit/css/rules.css';
import {
  CategoryBeverage, CategoryCartridge, CategoryFlower, CategoryMisc, CategoryPreroll, CategoryTincture, CategoryTopical,
} from '../../kit/drawings';
import { TextField } from '../../kit/Fields';
import {
  IconAdd, IconApparel, IconArrowDropDown, IconClose, IconCookie, IconDelete, IconHive, IconInfo, IconLanguage, IconMedication, IconVerified,
} from '../../kit/icons';
import { PopList } from '../../kit/Popover';
import { canSave, CATEGORIES, FILTERS, isComplete, type Category, type Draft, type Rule, type RuleList } from '../logic/collections';
import type { Action } from '../logic/story';

const ICONS = {
  Global: IconLanguage, Beverage: CategoryBeverage, Cartridge: CategoryCartridge, CBD: IconVerified, Edible: IconCookie, Extract: IconHive, Flower: CategoryFlower,
  Merch: IconApparel, Misc: CategoryMisc, 'Non-inv': IconVerified, Pill: IconMedication, Preroll: CategoryPreroll, Tincture: CategoryTincture, Topical: CategoryTopical,
} satisfies Record<Category, unknown>;

interface PickerProps {
  label: string;
  options: readonly string[];
  selected?: string;
  onPick: (option: string) => void;
  isDisabled?: boolean;
  class: string;
  children?: ComponentChildren;
}

function Picker({ label, options, selected, onPick, isDisabled, class: look, children }: PickerProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  function choose(option: string) {
    anchor.current!.focus({ preventScroll: true });
    setOpen(false);
    onPick(option);
  }
  return (
    <>
      <button ref={anchor} type="button" class={look} disabled={isDisabled} aria-haspopup="listbox" aria-expanded={isOpen} aria-label={selected ? `${label}: ${selected}` : label} onClick={() => setOpen(!isOpen)}>
        {children}
      </button>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isAnchorWide onClose={() => setOpen(false)}>
          {options.map((option) => (
            <button key={option} type="button" role="option" tabIndex={-1} aria-selected={option === selected} onClick={() => choose(option)}>{option}</button>
          ))}
        </PopList>
      )}
    </>
  );
}

interface RuleRowProps {
  rule: Rule;
  name: string;
  onChange: (rule: Rule) => void;
  onRemove: () => void;
}

function RuleRow({ rule, name, onChange, onRemove }: RuleRowProps) {
  const { filter, values } = rule;
  const left = (FILTERS[filter] ?? []).filter((value) => !values.includes(value));
  const isLocked = values.length > 0;
  return (
    <div class="k-rule">
      <div class="hd-filter-cell" data-tour="filter">
        <Picker
          class={['hd-filter', filter && 'has-filter'].filter(Boolean).join(' ')}
          label={`Filter of the ${name}`}
          options={Object.keys(FILTERS)}
          selected={filter}
          isDisabled={isLocked}
          onPick={(next) => onChange({ filter: next, values: [] })}
        >
          <span class="hd-filter__label">Filter</span>
          {filter}
          <IconArrowDropDown />
        </Picker>
      </div>
      <div class="k-multi k-multi--outlined">
        {values.map((value) => (
          <span key={value} class="k-token">
            <span>{value.toUpperCase()}</span>
            <button type="button" aria-label={`Remove ${value}`} onClick={() => onChange({ filter, values: values.filter((entry) => entry !== value) })}><IconClose /></button>
          </span>
        ))}
        <Picker class="hd-values" label={`Values of the ${name}`} options={left} isDisabled={!filter || left.length === 0} onPick={(value) => onChange({ filter, values: [...values, value] })} />
      </div>
      <button type="button" class="k-icon-btn k-icon-btn--36" aria-label={`Delete the ${name}`} disabled={!filter} onClick={onRemove}><IconDelete /></button>
    </div>
  );
}

interface CollectionFormProps {
  draft: Draft;
  tell: (action: Action) => void;
}

export function CollectionForm({ draft, tell }: CollectionFormProps) {
  const ruleRows = (list: RuleList, word: string) =>
    draft[list].map((rule, index) => (
      <RuleRow
        key={index}
        rule={rule}
        name={`${word} rule ${index + 1}`}
        onChange={(next) => tell({ type: 'rule', list, index, rule: next })}
        onRemove={() => tell({ type: 'remove-rule', list, index })}
      />
    ));
  const more = (list: RuleList) => (
    <button type="button" class={list === 'exclude' ? 'k-btn k-btn--text k-btn--danger hd-more' : 'k-btn k-btn--text hd-more'} aria-disabled={!isComplete(draft[list].at(-1)!)} onClick={() => isComplete(draft[list].at(-1)!) && tell({ type: 'add-rule', list })}>
      <IconAdd />Additional Filter
    </button>
  );

  return (
    <div class="hd-form">
      <div class="hd-form__scroll k-scroll" tabIndex={0} role="region" aria-label="Collection form">
        <div data-tour="details">
          <h2 class="hd-form__title">{draft.id ? 'Edit' : 'Add'} Automated Collection <IconInfo /></h2>
          <TextField label="Product collection name" isRequired value={draft.name} onChange={(name) => tell({ type: 'name', name })} />
          <h3 class="hd-form__cats">All Categories | Select a Category</h3>
          <div class="k-cats" data-tour="categories" role="group" aria-label="Category">
            {CATEGORIES.map((category) => {
              const Icon = ICONS[category];
              return (
                <button key={category} type="button" class="k-cat" aria-pressed={draft.category === category} onClick={() => tell({ type: 'category', category })}>
                  <span class="k-cat__icon"><Icon /></span>
                  <span class="k-cat__name">{category}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div class="hd-form__rules" data-tour="rules">
          <h3 class="k-rule-title">Included Product Rules</h3>
          <p class="k-rule-note">All rules must match. Within each rule, any value qualifies.</p>
          {ruleRows('include', 'included')}
          {more('include')}
        </div>
        <div class="hd-form__rules">
          <h3 class="k-rule-title">Excluded Product Rules</h3>
          <p class="k-rule-note">A product matching any rule will be excluded.</p>
          {ruleRows('exclude', 'excluded')}
          {more('exclude')}
        </div>
      </div>
      <div class="hd-form__foot">
        <button type="button" class="k-btn k-btn--outline" onClick={() => tell({ type: 'cancel' })}>Cancel</button>
        <button type="button" class="k-btn" data-tour="save" disabled={!canSave(draft)} onClick={() => tell({ type: 'save', now: new Date() })}>Save</button>
      </div>
    </div>
  );
}
