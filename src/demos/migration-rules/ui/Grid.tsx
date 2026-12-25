import { Fragment } from 'preact';
import { IconChevronRight, IconExpandMore } from '../../kit/icons';
import { CATEGORIES } from '../data/data';
import { isHiddenMistake, rightPlace } from '../logic/score';
import type { Edit, Outcome } from '../logic/types';
import { amountName, placeName, unitWord } from '../logic/words';
import { NumberCell } from './NumberCell';
import { RowHistory } from './RowHistory';
import './grid.css';

interface GridProps {
  outcomes: readonly Outcome[];
  lit: readonly string[];
  showHidden: boolean;
  openRow?: string;
  isLoading: boolean;
  onOpen: (id?: string) => void;
  onEdit: (id: string, edit: Edit) => void;
}

const HEADERS = ['Product Name', 'Source Category', 'Category', 'Subcategory', 'Amount', 'Price', 'Flags'];
const BONES = Array.from({ length: 9 }, (_, index) => index);

function Choice({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return (
    <select class="mr-control" aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

function Flags({ outcome, onEdit }: Pick<GridProps, 'onEdit'> & { outcome: Outcome }) {
  return (
    <>
      {outcome.flags.map(({ kind, message }) => (
        <div key={message} class={`mr-flag is-${kind}`}>
          <p>{message}</p>
          {kind === 'warning' && (
            <button type="button" class="mr-confirm" onClick={() => onEdit(outcome.product.id, { isConfirmed: true })}>
              Confirm<span class="k-hidden"> {outcome.product.name}</span>
            </button>
          )}
        </div>
      ))}
    </>
  );
}

function Line({ outcome, isLit, isWrong, isOpen, onOpen, onEdit }: Pick<GridProps, 'onOpen' | 'onEdit'> & { outcome: Outcome; isLit: boolean; isWrong: boolean; isOpen: boolean }) {
  const { product, category, subCategory, amount, unit, price, flags } = outcome;
  const { id, name, sourceCategory } = product;
  const isSkipped = !product.start;
  const right = { price: product.correct?.price, ...rightPlace(outcome)! };
  const edit = (change: Edit) => onEdit(id, change);
  const cell = (field: string) => (asks(field) ? 'is-asked' : undefined);
  const asks = (field: string) => flags.find((flag) => flag.field === field && flag.kind !== 'note')?.kind;
  const classes = ['mr-row', isLit && 'is-lit', isWrong && 'is-wrong', isOpen && 'is-open', isSkipped && 'is-skipped'].filter(Boolean).join(' ');

  return (
    <tr class={classes} data-row={id}>
      <th scope="row">
        {isSkipped ? <span class="mr-name">{name}</span> : (
          <button type="button" class="mr-name" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? undefined : id)}>
            {isOpen ? <IconExpandMore size={18} /> : <IconChevronRight size={18} />}
            <span>{name}</span>
          </button>
        )}
        {!isSkipped && <p class="mr-short">{sourceCategory} → {placeName({ category, subCategory })}{amount !== null && ` · ${amountName(amount, unit)}`}</p>}
        {isWrong && <p class="mr-wrong">Should be {placeName(right)}{right.amount !== amount && `, ${amountName(right.amount, right.unit)}`}{right.price !== undefined && right.price !== price && `, at ${right.price.toFixed(2)}`}</p>}
      </th>
      <td data-label="Source Category"><span class="mr-text">{sourceCategory}</span></td>
      {isSkipped ? <td class="mr-none" colSpan={4}>Skipped</td> : (
        <>
          <td data-label="Category">
            <Choice label={`Category of ${name}`} value={category} options={Object.keys(CATEGORIES)} onChange={(next) => edit({ category: next, subCategory: CATEGORIES[next]![0] })} />
          </td>
          <td data-label="Subcategory">
            <Choice label={`Subcategory of ${name}`} value={subCategory} options={CATEGORIES[category]!} onChange={(next) => edit({ category, subCategory: next })} />
          </td>
          <td data-label="Amount" class={cell('amount')}>
            {unit === 'each' ? <span class="mr-text">Each</span> : <NumberCell label={`Amount of ${name}, in ${unit}`} value={amount} unit={unitWord(unit)} mark={asks('amount')} onChange={(next) => edit({ amount: next })} />}
          </td>
          <td data-label="Price" class={cell('price')}><NumberCell label={`Price of ${name}`} value={price} isMoney mark={asks('price')} onChange={(next) => edit({ price: next })} /></td>
        </>
      )}
      <td data-label="Flags" class="mr-flags"><Flags outcome={outcome} onEdit={onEdit} /></td>
    </tr>
  );
}

export function Grid({ outcomes, lit, showHidden, openRow, isLoading, onOpen, onEdit }: GridProps) {
  return (
    <table class="mr-grid" aria-label="Products in the export" aria-busy={isLoading || undefined}>
      <thead>
        <tr>{HEADERS.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
      </thead>
      <tbody>
        {isLoading && BONES.map((bone) => <tr key={bone} class="mr-bone" aria-hidden="true">{HEADERS.map((header) => <td key={header}><span /></td>)}</tr>)}
        {!isLoading && outcomes.map((outcome) => {
          const { id } = outcome.product;
          const isOpen = openRow === id;
          return (
            <Fragment key={id}>
              <Line outcome={outcome} isLit={lit.includes(id)} isWrong={showHidden && isHiddenMistake(outcome)} isOpen={isOpen} onOpen={onOpen} onEdit={onEdit} />
              {isOpen && <tr class="mr-detail"><td colSpan={HEADERS.length}><RowHistory outcome={outcome} /></td></tr>}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
