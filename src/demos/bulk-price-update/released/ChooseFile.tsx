import { useId, useState } from 'preact/hooks';
import { Alert } from '../../kit/Alert';
import { Button, IconButton } from '../../kit/Button';
import { IconCheck, IconClose, IconDownload, IconExpandLess, IconExpandMore, IconUpload } from '../../kit/icons-controls';
import { UploadTile } from '../../kit/Upload';
import type { Released, ReleasedAction } from '../state/released';

const SECTIONS = [
  {
    title: 'Start from a Pricing Export',
    bullets: [
      'Use the Generate Pricing Export tile on this tab. The exported CSV is your import template.',
      'Do not add or rename columns.',
      'Keep TreezProductId and TreezVariantId. They identify each SKU.',
      'Columns such as Brand, Product Category and SKU Name are for reference and are not imported. We recommend keeping them, as they help you find your products.',
      'Deleting a price column leaves those prices unchanged.',
    ],
  },
  {
    title: 'Edit prices in Excel or Google Sheets',
    bullets: [
      'Price Tier Name applies to the whole product. To move a product onto a tier, enter the same tier name on every row of that product. Promo, sample and display rows leave it blank, as they are priced by Base Price.',
      "Import cannot currently take a product off its price tier, and a blank Price Tier Name keeps the product's current tier. To remove a tier, open the product and set its Default Price Method to Flat.",
      'Base Price is set per SKU.',
      "Store columns: a number sets that store's price, and a tier name assigns that tier.",
      "Leave a store cell blank to keep the store's current price.",
      "Type DELETE in a store cell to clear that store's price.",
    ],
  },
];

function Instructions() {
  const id = useId();
  const [isOpen, setOpen] = useState(true);
  return (
    <div class="r-help-text">
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(!isOpen)}>
        Preparing your pricing file
        {isOpen ? <IconExpandLess /> : <IconExpandMore />}
      </button>
      <div id={id} class="r-help-columns" hidden={!isOpen}>
        {SECTIONS.map(({ title, bullets }) => (
          <section key={title}>
            <h3>{title}</h3>
            <ul>{bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

const FileBox = ({ name, onRemove }: { name: string; onRemove: () => void }) => (
  <div class="r-file">
    <IconCheck />
    <span>{name}</span>
    <IconButton label={`Remove ${name}`} onClick={onRemove}><IconClose /></IconButton>
  </div>
);

const BUTTON_WORDS: Partial<Record<Released['upload']['phase'], string>> = { checking: 'Checking file...', uploading: 'Uploading...' };

export function ChooseFile({ upload, act, onPick }: { upload: Released['upload']; act: (action: ReleasedAction) => void; onPick: () => void }) {
  const file = upload.phase === 'ready' || upload.phase === 'uploading' ? upload.raw : undefined;
  return (
    <>
      <section class="r-card">
        <h2>Upload your pricing file</h2>
        <p>Export your current prices, edit them in a spreadsheet, then upload the CSV. The file is checked before anything is imported, and no prices change until you confirm the import. Every import is listed on the History tab and can be undone from there.</p>
        <div class="r-tiles">
          <div><UploadTile icon={<IconDownload />} name="Generate Pricing Export" note="Download your catalog prices as the import template." onClick={() => act({ type: 'dialog', dialog: 'export' })} /></div>
          <div>
            <UploadTile icon={<IconUpload />} name="Choose CSV File to Import" note="Max file size 100 MB." onClick={onPick} />
            {file && <FileBox name={file.name} onRemove={() => act({ type: 'remove-file' })} />}
            {upload.phase === 'ready' && upload.wasReviewed && <Button look="text" onClick={onPick}>Choose a Different File</Button>}
            {upload.phase === 'rejected' && <Alert color="red" title={`We couldn't use ${upload.rejection.name}`}>{upload.rejection.message}</Alert>}
          </div>
        </div>
        <Instructions />
      </section>
      <div class="r-foot">
        <span />
        <Button disabled={upload.phase !== 'ready'} onClick={() => act({ type: 'validate' })}>{BUTTON_WORDS[upload.phase] ?? 'Validate File'}</Button>
      </div>
    </>
  );
}
