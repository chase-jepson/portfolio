import { useEffect, useId } from 'preact/hooks';
import { Button, IconButton } from '../../kit/Button';
import { Checkbox } from '../../kit/Checks';
import '../../kit/css/dialog.css';
import { Select } from '../../kit/Fields';
import { IconCloseLarge, IconInfo, IconProgressActivity } from '../../kit/icons-controls';
import { Tooltip } from '../../kit/Tooltip';
import { Overlay } from '../../product-catalog/Overlay';
import { COLUMNS, isKept, LOCKED, STORE_PRICES, type ExportColumn } from '../export/columns';
import { choosePreset, countRows, PRESET_NAMES, setColumns, type Preset, type Scope } from '../export/state';
import type { ExportWindowProps } from '../first/ExportWindow';
import './export.css';

const WAIT_MS = 2200;
const SCOPES: readonly [Scope, string][] = [['active', 'Active Products'], ['inactive', 'Inactive Products'], ['all', 'All Products']];
const STORE_PRICE_NOTE = 'Each store with custom pricing becomes its own column. If a store-specific price exists, it will be exported.';

type ListProps = Pick<ExportWindowProps, 'state' | 'onChange'> & { title: string; group: ExportColumn['group'] };

function ColumnList({ title, group, state, onChange }: ListProps) {
  const columns = COLUMNS.shipped.filter((column) => column.group === group);
  const areAllOn = columns.every(({ id }) => state.columns.includes(id));
  return (
    <div class="x-columns" role="group" aria-label={`${title} columns`}>
      <div class="x-columns__head">
        <Checkbox isOn={areAllOn} onChange={(isOn) => onChange((now) => setColumns(now, columns.map(({ id }) => id), isOn))}><b class="is-same">{title}</b></Checkbox>
      </div>
      {columns.map((column) => (
        <div key={column.id} class="x-columns__row">
          <Checkbox isOn={state.columns.includes(column.id)} isDisabled={LOCKED.includes(column.id)} onChange={(isOn) => onChange((now) => setColumns(now, [column.id], isOn))}>
            <span class={isKept(column) ? 'is-same' : undefined}>{column.shipped}</span>
          </Checkbox>
          {column.id === STORE_PRICES && <Tooltip text={STORE_PRICE_NOTE}><IconButton label="About store prices"><IconInfo size={18} /></IconButton></Tooltip>}
        </div>
      ))}
    </div>
  );
}

interface ResultProps extends ExportWindowProps {
  id: string;
}

function Result({ id, state, onChange, onDownload, onClose }: ResultProps) {
  const waiting = state.step === 'waiting';
  const failed = state.step === 'failed';
  const restart = () => onChange((now) => ({ ...now, step: 'choose' }));
  return (
    <Overlay class="k-dialog pc-window x-export" labelledBy={`${id} ${id}-result`} dim="50" onClose={waiting ? () => {} : onClose}>
      <div class="k-dialog__head k-dialog__head--tall">
        <h2 id={id} class="k-dialog__title">Generate Catalog Export</h2>
        {!waiting && <button type="button" class="k-dialog__close" aria-label="Close" onClick={onClose}><IconCloseLarge /></button>}
      </div>
      <div class="x-result" role={failed ? 'alert' : 'status'}>
        {waiting && <IconProgressActivity class="x-spin" />}
        <h3 id={`${id}-result`} class="k-dialog__title">{waiting ? 'Generating Export...' : failed ? 'Export Failed' : 'Export Ready!'}</h3>
        {waiting && <p>Queue position: 1</p>}
        <p>{waiting ? 'Please wait while we prepare your catalog export.' : failed ? 'Failed to generate export. Please try again.' : 'Your catalog export has been generated successfully.'}</p>
      </div>
      {!waiting && (
        <div class="k-dialog__foot">
          <Button look="outline" onClick={onClose}>Close</Button>
          {failed ? <Button onClick={restart}>Try Again</Button> : <Button onClick={() => { onDownload(); onClose(); }}>Download</Button>}
        </div>
      )}
    </Overlay>
  );
}

export function ShippedExportWindow(props: ExportWindowProps) {
  const { state, products, onChange, onClose } = props;
  const id = useId();
  useEffect(() => {
    if (state.step !== 'waiting') return;
    const timer = setTimeout(() => onChange((now) => ({ ...now, step: 'ready' })), WAIT_MS);
    return () => clearTimeout(timer);
  }, [state.step]);

  const presets: Preset[] = ['full', 'price', 'custom'];
  if (state.step !== 'choose') return <Result {...props} id={id} />;
  return (
    <Overlay class="k-dialog pc-window x-export" labelledBy={id} dim="50" onClose={onClose}>
      <div class="k-dialog__head k-dialog__head--tall">
        <h2 id={id} class="k-dialog__title"><span class="is-same">Generate Catalog Export</span></h2>
        <button type="button" class="k-dialog__close" aria-label="Close" onClick={onClose}><IconCloseLarge /></button>
      </div>
      <div class="x-export__body">
        <Select label="Export Preset" value={state.preset} options={presets.map((value) => ({ value, label: value === 'price' ? 'Pricing Export' : PRESET_NAMES[value] }))} onChange={(value) => onChange((now) => choosePreset(now, value as Preset, 'shipped'))} />
        <Select
          label="Export Scope"
          value={state.scope}
          options={SCOPES.map(([value, name]) => ({ value, label: `${name} (${countRows(products, value).toLocaleString('en-US')} rows)` }))}
          onChange={(scope) => onChange((now) => ({ ...now, scope: scope as Scope }))}
        />
        <div class="x-export__lists k-scroll" tabIndex={0} role="group" aria-label="Columns to export">
          <ColumnList title="Product" group="product" state={state} onChange={onChange} />
          <ColumnList title="SKU" group="sku" state={state} onChange={onChange} />
        </div>
      </div>
      <div class="k-dialog__foot">
        <Button look="outline" onClick={onClose}><span class="is-same">Cancel</span></Button>
        <Button onClick={() => onChange((now) => ({ ...now, step: 'waiting' }))}><span class="is-same">Generate Export</span></Button>
      </div>
    </Overlay>
  );
}
