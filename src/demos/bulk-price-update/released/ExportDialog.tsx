import { Button } from '../../kit/Button';
import { Dialog } from '../../kit/Dialog';
import { Select } from '../../kit/Fields';
import { IconProgressActivity } from '../../kit/icons-controls';
import { countRows, type StatusFilter } from '../logic/export';
import type { Released, ReleasedAction } from '../state/released';

const NAMES: readonly (readonly [StatusFilter, string])[] = [['active', 'Active'], ['inactive', 'Inactive'], ['all', 'All']];
const TITLES = { pick: 'Generate Pricing Export', making: 'Generating Export...', ready: 'Export Ready!' };

interface ExportDialogProps {
  state: Released;
  act: (action: ReleasedAction) => void;
  onDownload: (filter: StatusFilter) => void;
}

export function ExportDialog({ state, act, onDownload }: ExportDialogProps) {
  const { dialog, exportStage: stage, exportFilter: filter, catalog } = state;
  const close = () => act({ type: 'dialog' });
  const foot = {
    pick: <><Button look="outline" onClick={close}>Cancel</Button><Button onClick={() => act({ type: 'export' })}>Generate Export</Button></>,
    making: undefined,
    ready: <><Button look="outline" onClick={close}>Close</Button><Button onClick={() => { onDownload(filter); close(); }}>Download</Button></>,
  };
  return (
    <Dialog isOpen={dialog === 'export'} onClose={() => stage !== 'making' && close()} title={TITLES[stage]} hasTallHead foot={foot[stage]}>
      {stage === 'pick' && (
        <>
          <Select label="Status Filter" value={filter} options={NAMES.map(([value, name]) => ({ value, label: `${name} (${countRows(catalog, value)} rows)` }))} onChange={(value) => act({ type: 'export-filter', filter: value as StatusFilter })} />
          <p class="r-hint">To export only some products, select or filter them in the Product Catalog and use its Pricing Export preset.</p>
        </>
      )}
      {stage === 'making' && <div class="r-wait" role="status"><IconProgressActivity size={24} class="r-spin" />Please wait while we prepare your pricing export.</div>}
      {stage === 'ready' && <p role="status">Your pricing export has been generated successfully.</p>}
    </Dialog>
  );
}
