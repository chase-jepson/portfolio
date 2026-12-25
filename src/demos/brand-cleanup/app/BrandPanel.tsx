import { useId, useState } from 'preact/hooks';
import type { Brand } from '../data/brands';
import { Logo } from '../logos-all';
import { draftErrors, type BrandDraft } from '../logic/store';
import { Button, IconButton } from '../../kit/Button';
import { Dialog } from '../../kit/Dialog';
import { TextArea, TextField } from '../../kit/Fields';
import { IconDelete, IconUpload } from '../../kit/icons';
import { Panel } from '../../kit/Panel';

const LINE_LETTERS = 66;
const EMPTY: BrandDraft = { name: '', website: '', description: '' };
const isSame = (a: BrandDraft, b: BrandDraft) => a.name === b.name && a.website === b.website && a.description === b.description && a.logo === b.logo;

function ImageBox({ logo, onChange }: { logo?: string; onChange: (logo?: string) => void }) {
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  if (logo) {
    return (
      <div class="b-image">
        <Logo logo={logo} class="b-image__logo" />
        <IconButton label="Remove image" class="b-image__remove" onClick={() => onChange(undefined)}><IconDelete size={16} /></IconButton>
      </div>
    );
  }
  return (
    <div class="b-image b-image--empty">
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png"
        onChange={({ currentTarget: { files } }) => {
          const [file] = files ?? [];
          if (!file) return;
          const valid = ['image/jpeg', 'image/png'].includes(file.type) && file.size <= 10 * 1024 * 1024;
          setInvalid(!valid);
          if (valid) onChange(URL.createObjectURL(file));
        }}
      />
      <label for={id}><IconUpload />Upload Image</label>
      <span role={invalid ? 'alert' : undefined}>{invalid && 'Choose another image. '}Supported formats .jpeg .jpg .png. Max file size 10 MB.</span>
    </div>
  );
}

interface BrandPanelProps {
  brand?: Brand;
  brands: readonly Brand[];
  onClose: () => void;
  onSave: (draft: BrandDraft) => void;
}

export function BrandPanel({ brand, brands, onClose, onSave }: BrandPanelProps) {
  const before: BrandDraft = brand ?? EMPTY;
  const [draft, setDraft] = useState<BrandDraft>({ name: before.name, website: before.website, description: before.description, logo: before.logo });
  const [isAsking, setAsking] = useState(false);
  const errors = draftErrors(brands, draft, brand?.id);
  const canSave = draft.name.trim() !== '' && !errors.name && !errors.website;
  const set = (change: Partial<BrandDraft>) => setDraft({ ...draft, ...change });
  const leave = () => (isSame(before, draft) ? onClose() : setAsking(true));

  return (
    <>
      <Panel
        isOpen
        onClose={leave}
        title={brand ? 'Edit Brand' : 'Add Brand'}
        isFootEven
        foot={
          <>
            <Button look="outline" onClick={leave}>Cancel</Button>
            <Button disabled={!canSave} onClick={() => onSave(draft)}>Save</Button>
          </>
        }
      >
        <div class="b-form">
          <TextField label="Brand" isRequired value={draft.name} onChange={(name) => set({ name })} error={errors.name} />
          <TextField label="Website" value={draft.website} onChange={(website) => set({ website })} error={errors.website} />
          <TextArea label="Description" rows={Math.max(2, Math.ceil(draft.description.length / LINE_LETTERS))} value={draft.description} onChange={(description) => set({ description })} />
          <div>
            <h3 class="b-form__title">Image</h3>
            <ImageBox logo={draft.logo} onChange={(logo) => set({ logo })} />
          </div>
        </div>
      </Panel>
      <Dialog
        isOpen={isAsking}
        onClose={() => setAsking(false)}
        title="UNSAVED CHANGES"
        foot={
          <>
            <Button look="outline" onClick={onClose}>No</Button>
            <Button disabled={!canSave} onClick={() => onSave(draft)}>Yes</Button>
          </>
        }
      >
        <p>Would you like to save the changes you made?</p>
      </Dialog>
    </>
  );
}
