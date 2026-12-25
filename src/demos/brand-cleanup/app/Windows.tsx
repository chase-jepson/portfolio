import { useState } from 'preact/hooks';
import { CURATED_STATES, type Brand } from '../data/brands';
import { plural } from '../logic/store';
import { Button } from '../../kit/Button';
import { Dialog } from '../../kit/Dialog';
import { BrandPicker, StatePicker } from './Picker';

interface WindowProps {
  onClose: () => void;
}

interface ReassignProps extends WindowProps {
  brand: Brand;
  targets: readonly Brand[];
  onConfirm: (to: string) => void;
}

export function ReassignWindow({ brand, targets, onClose, onConfirm }: ReassignProps) {
  const [target, setTarget] = useState<Brand>();
  const isOne = brand.collections === 1;
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={`Reassign Brand ${brand.name}`}
      foot={
        <>
          <Button look="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!target} onClick={() => onConfirm(target!.id)}>Confirm</Button>
        </>
      }
    >
      <p>{plural(brand.products, 'product')} will be reassigned and the brand will be deleted.</p>
      {brand.collections > 0 && (
        <p>{plural(brand.collections, 'automated collection')} {isOne ? 'references' : 'reference'} this brand and will be updated to the new brand.</p>
      )}
      <BrandPicker brands={targets} value={target} onChange={setTarget} />
      <p class="k-dialog__warning">This action cannot be undone.</p>
    </Dialog>
  );
}

export function LoadWindow({ onClose, onConfirm }: WindowProps & { onConfirm: (states: string[]) => void }) {
  const [states, setStates] = useState<string[]>([]);
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title="Load Curated Brands"
      foot={
        <>
          <Button look="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={states.length === 0} onClick={() => onConfirm(states)}>Confirm</Button>
        </>
      }
    >
      <p>Select the states you operate in. Curated brands from those states will be added to your catalog.</p>
      <StatePicker options={CURATED_STATES} chosen={states} onChange={setStates} />
    </Dialog>
  );
}

const verb = (count: number, one: string, many: string) => (count === 1 ? one : many);

function AssignedProducts({ brands }: { brands: readonly Brand[] }) {
  return (
    <div class="b-assigned k-scroll" tabIndex={0}>
      <table class="b-small-table">
        <thead><tr><th scope="col">Brand</th><th scope="col">Assigned products</th></tr></thead>
        <tbody>
          {brands.map(({ id, name, products }) => <tr key={id}><td>{name}</td><td>{products || '—'}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function DeleteWindow({ brands, onClose, onConfirm }: WindowProps & { brands: readonly Brand[]; onConfirm: () => void }) {
  const empty = brands.filter(({ products }) => products === 0);
  const retained = brands.filter(({ products }) => products > 0);
  const kept = retained.length;
  const action = `Delete ${plural(empty.length, 'brand')}`;
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={`${action}?`}
      foot={
        <>
          <Button look="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={empty.length === 0} onClick={onConfirm}>{action}</Button>
        </>
      }
    >
      {kept > 0 && (
        <p>
          {kept} selected {verb(kept, 'brand', 'brands')} will be skipped because {verb(kept, 'it still has', 'they still have')} products assigned.
          To delete {verb(kept, 'that brand', 'those brands')} later, first reassign {verb(kept, 'its', 'their')} products.
        </p>
      )}
      {empty.length > 0 && (
        <>
          <p><b class="b-strong">Will be deleted ({empty.length})</b><br />These brands have no assigned products.</p>
          <div class="b-names k-scroll" tabIndex={0}>{empty.map(({ id, name }) => <div key={id}>{name}</div>)}</div>
        </>
      )}
      {empty.some(({ isCurated }) => isCurated) && (
        <p>Imported curated brands will be removed from My Brands and will still be available in Curated.</p>
      )}
      {kept > 0 && (
        <>
          <p class="b-strong">Cannot be deleted ({kept})</p>
          <AssignedProducts brands={retained} />
        </>
      )}
      {empty.filter(({ collections }) => collections > 0).map(({ id, name, collections }) => (
        <p key={id}>{empty.length > 1 ? name : 'This brand'} is used in {plural(collections, 'automated collection')}. Those collection rules will keep referencing it until they are edited.</p>
      ))}
    </Dialog>
  );
}

export function DeactivateWindow({ brands, activate, onClose, onConfirm }: WindowProps & { brands: readonly Brand[]; activate: boolean; onConfirm: () => void }) {
  const action = activate ? 'Activate' : 'Deactivate';
  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={`${action} ${plural(brands.length, 'brand')}?`}
      foot={
        <>
          <Button look="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onConfirm}>{action} brands</Button>
        </>
      }
    >
      <p>Existing products will keep their assigned brands. These brands will {activate ? '' : 'no longer '}be available to select when creating or editing a product.</p>
      <AssignedProducts brands={brands} />
    </Dialog>
  );
}
