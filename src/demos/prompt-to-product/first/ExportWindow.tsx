import { useEffect, useId } from 'preact/hooks';
import { Overlay } from '../../product-catalog/Overlay';
import type { Product } from '../../product-catalog/types';
import { Tooltip } from '../../kit/Tooltip';
import { COLUMNS, isKept, LOCKED, STORE_PRICES, type ExportColumn } from '../export/columns';
import { choosePreset, countRows, fileName, PRESET_NAMES, setColumns, type ExportState, type Preset, type Scope } from '../export/state';
import './export.css';
import { Download, Info, Sheet, Spinner } from './icons';
import { Button, CheckBox, CloseX, Pick } from './parts';

export const FIRST_WAIT_MS = 1500;
const STORE_PRICE_NOTE =
  'Each store with custom pricing becomes its own column. If a store-specific price exists, it will be exported. On re-upload, empty values keep the existing price; numeric values override it.';
const SCOPES: readonly [Scope, string][] = [['active', 'Active'], ['inactive', 'Inactive'], ['all', 'All']];

export interface ExportWindowProps {
  state: ExportState;
  products: readonly Product[];
  time: string;
  onChange: (change: (state: ExportState) => ExportState) => void;
  onDownload: () => void;
  onClose: () => void;
}

function ColumnList({ title, group, state, onChange }: { title: string; group: ExportColumn['group'] ; state: ExportState; onChange: ExportWindowProps['onChange'] }) {
  return (
    <fieldset class="f-columns">
      <legend><span class="is-same">{title}</span> Columns</legend>
      {COLUMNS.first.filter((column) => column.group === group).map((column) => {
        const isLocked = LOCKED.includes(column.id);
        return (
          <div key={column.id} class={isLocked ? 'is-locked' : undefined}>
            <CheckBox isOn={state.columns.includes(column.id)} isLocked={isLocked} onChange={(isOn) => onChange((now) => setColumns(now, [column.id], isOn))}>
              <span class={isKept(column) ? 'is-same' : undefined}>{column.first}</span>
              {isLocked && <small>(required)</small>}
            </CheckBox>
            {column.id === STORE_PRICES && (
              <Tooltip text={STORE_PRICE_NOTE}><button type="button" class="f-note" aria-label="About store prices"><Info size={14} /></button></Tooltip>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

export function ExportWindow({ state, products, time, onChange, onDownload, onClose }: ExportWindowProps) {
  const id = useId();
  useEffect(() => {
    if (state.step !== 'waiting') return;
    const timer = setTimeout(() => onChange((now) => ({ ...now, step: 'ready' })), FIRST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [state.step]);

  const presets: Preset[] = state.preset === 'custom' ? ['full', 'price', 'custom'] : ['full', 'price'];
  return (
    <Overlay class={`f f-export f-window pc-window is-${state.step}`} labelledBy={id} dim="80" closesOutside onClose={onClose}>
      <CloseX onClose={onClose} />
      {state.step === 'choose' && (
        <>
          <h2 id={id} class="f-window__title"><span class="is-same">Generate Catalog Export</span></h2>
          <p class="f-window__text">Select from a preset or select the specific columns you would like to export.</p>
          <div class="f-window__picks">
            <div>
              <span class="f-label">Preset</span>
              <Pick label="Preset" value={state.preset} choices={presets.map((value) => ({ value, label: PRESET_NAMES[value] }))} onChange={(value) => onChange((now) => choosePreset(now, value as Preset))}>
                <span class="is-same">{PRESET_NAMES[state.preset]}</span>
              </Pick>
            </div>
            <div>
              <span class="f-label">Status</span>
              <Pick
                label="Status"
                value={state.scope}
                choices={SCOPES.map(([value, name]) => ({ value, label: `${name} (${countRows(products, value).toLocaleString('en-US')} rows)` }))}
                onChange={(scope) => onChange((now) => ({ ...now, scope: scope as Scope }))}
              />
            </div>
          </div>
          <span class="f-label f-window__label">Columns to Export</span>
          <div class="f-window__box" tabIndex={0} role="group" aria-label="Columns to Export">
            <ColumnList title="Product" group="product" state={state} onChange={onChange} />
            <ColumnList title="SKU" group="sku" state={state} onChange={onChange} />
          </div>
          <div class="f-window__foot">
            <Button look="outline" onClick={onClose}><span class="is-same">Cancel</span></Button>
            <Button onClick={() => onChange((now) => ({ ...now, step: 'waiting' }))}><span class="is-same">Generate Export</span></Button>
          </div>
        </>
      )}
      {state.step === 'waiting' && (
        <div class="f-window__wait" role="status">
          <Spinner size={48} class="f-spin" />
          <h2 id={id}>Generating Export...</h2>
          <p>Please wait while we prepare your catalog export.</p>
        </div>
      )}
      {(state.step === 'ready' || state.step === 'failed') && (
        <div class="f-window__done">
          <span class="f-window__disc"><Sheet size={32} /></span>
          <h2 id={id}>Export Ready!</h2>
          <p>Your catalog export has been generated successfully.</p>
          <button type="button" class="f-window__file" onClick={onDownload}><Download /><span>Download {fileName(state, 'first', time)}</span></button>
          <Button look="plain" onClick={onClose}>Close</Button>
        </div>
      )}
    </Overlay>
  );
}
