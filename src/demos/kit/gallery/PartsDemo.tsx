import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Alert } from '../Alert';
import { Button, IconButton } from '../Button';
import { Checkbox, RowCheck, Switch } from '../Checks';
import { Chip, Pill, Sizes, Status, Tag } from '../Chips';
import '../css/stores.css';
import { Dialog } from '../Dialog';
import { Select, TextArea, TextField } from '../Fields';
import { AppliedFilter, Filter, ResetFilters } from '../Filters';
import { IconAdd, IconClose, IconDownload, IconInfo, IconMoreVert, IconSync, IconUpload } from '../icons';
import { Pages } from '../Pages';
import { Search } from '../Search';
import { Steps } from '../Steps';
import { Empty, Table } from '../Table';
import { Tooltip } from '../Tooltip';
import { FileTile, UploadTile } from '../Upload';

const UNITS = ['GRAMS', 'MILLIGRAMS', 'EACH'].map((unit) => ({ value: unit, label: unit }));
const PRICE_STEPS = ['Choose File', 'Review Validation', 'Review Changes', 'Import'];
const MOVE_STEPS = ['Setup', 'Review', 'Import'];
const GRID = Array.from({ length: 6 }, (_, index) => ({ id: `r${index + 1}`, name: `Distributor ${index + 1}`, city: ['Elkmoor', 'Marisol'][index % 2]! }));

const Row = ({ name, children }: { name: string; children: ComponentChildren }) => (
  <div class="g-row">
    <h3>{name}</h3>
    <div class="g-items">{children}</div>
  </div>
);

const Part = ({ id, title, children }: { id: string; title: string; children: ComponentChildren }) => (
  <section id={id} class="g-sec">
    <h2>{title}</h2>
    <div class="g-stage">{children}</div>
  </section>
);

function Controls() {
  const [state, setState] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  return (
    <>
      <Part id="buttons" title="Buttons">
        <Row name="Main"><Button>Add Product</Button><Button disabled>Validate File</Button><Button size="short">Add Price Tier</Button><Button size="save" disabled>Save</Button></Row>
        <Row name="Outlined"><Button look="outline">Export Catalog</Button><Button look="outline" disabled>Cancel</Button><Button look="outline" size="small">Deactivate</Button></Row>
        <Row name="Text"><Button look="text">View History Log</Button><Button look="text"><IconAdd />Additional Filter</Button><Button look="danger"><IconAdd />Additional Filter</Button></Row>
        <Row name="Icon"><IconButton label="More actions"><IconMoreVert /></IconButton><IconButton label="Close"><IconClose size={18} /></IconButton><IconButton label="Refresh" isGreen><IconSync size={18} /></IconButton></Row>
      </Part>
      <Part id="filters" title="Filters, search, and pages">
        <Row name="37 px"><Filter label="Status" options={['Active', 'Inactive']} chosen={['Active']} onChange={() => {}} /></Row>
        <Row name="32 px"><Filter label="State" height={32} options={['California', 'Michigan', 'New Jersey', 'Illinois']} chosen={state} onChange={setState} /></Row>
        <Row name="Applied"><AppliedFilter label="Active" /><AppliedFilter label="Weight" onRemove={() => {}} /><ResetFilters isClear onReset={() => setState([])} /><ResetFilters isDisabled onReset={() => {}} /></Row>
        <Row name="Search"><Search label="Search, small" value={search} onChange={setSearch} /><Search label="Search, wide" isWide value={search} onChange={setSearch} /></Row>
        <Row name="Pages"><Pages page={page} count={16} onPage={setPage} /></Row>
      </Part>
      <Part id="chips" title="Chips">
        <Row name="Sizes"><Sizes sizes={['3.5 g', '7 g', '100 mg']} /></Row>
        <Row name="Types"><Chip color="yellow">Line Item</Chip><Chip color="pink">Cart</Chip></Row>
        <Row name="In a cell"><Tag count={4}>Multiple</Tag><Tag>Gummies, 100 mg packs</Tag></Row>
        <Row name="States"><Pill color="green">Completed</Pill><Pill color="blue">Processing</Pill><Pill color="orange">Completed with Errors</Pill><Pill color="peach">Failed</Pill><Pill>Pending</Pill></Row>
        <Row name="Status"><Status>Active</Status></Row>
      </Part>
    </>
  );
}

function Forms() {
  const [amount, setAmount] = useState('3.5');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('GRAMS');
  const [target, setTarget] = useState('');
  const [boxes, setBoxes] = useState({ one: true, two: false, custom: true });
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File>();
  return (
    <>
      <Part id="fields" title="Fields">
        <div class="k-grid-2 g-fields">
          <TextField label="Total Amount" isRequired inputMode="decimal" value={amount} onChange={setAmount} error={Number(amount) > 0 ? undefined : 'Enter a number above 0'} />
          <Select label="UoM *" options={UNITS} value={unit} onChange={setUnit} />
          <TextField label="Label Printer" value={name} onChange={setName} />
          <TextField label="Name" value="Lemon Static - 3.5 g" isDisabled />
          <Select label="Reassign to" isTall options={UNITS} value={target} onChange={setTarget} />
          <Select label="UoM *" options={UNITS} value="EACH" onChange={() => {}} isDisabled />
          <div class="is-wide"><TextArea label="Description" value={note} onChange={setNote} /></div>
        </div>
      </Part>
      <Part id="checks" title="Checkboxes and switches">
        <Row name="In a form">
          <Checkbox isOn={boxes.one} onChange={(one) => setBoxes({ ...boxes, one })}>Product Name</Checkbox>
          <Checkbox isOn={boxes.two} onChange={(two) => setBoxes({ ...boxes, two })}>Brand</Checkbox>
          <Checkbox isOn isDisabled onChange={() => {}}>Product Id</Checkbox>
        </Row>
        <Row name="In a table">
          <RowCheck label="Off" isOn={false} onChange={() => {}} />
          <RowCheck label="On" isOn onChange={() => {}} />
          <RowCheck label="Some" isOn={false} isMixed onChange={() => {}} />
        </Row>
        <Row name="Switch">
          <Switch isOn={boxes.custom} onChange={(custom) => setBoxes({ ...boxes, custom })}>Use custom name</Switch>
          <Switch isOn={false} onChange={() => {}}>Off</Switch>
        </Row>
      </Part>
      <Part id="uploads" title="Upload tiles">
        <div class="g-tiles">
          <UploadTile icon={<IconDownload />} name="Get a Pricing Export" note="Your prices now, in a spreadsheet." onClick={() => {}} />
          <FileTile icon={<IconUpload />} name="Choose a CSV File" note={file?.name ?? 'Max file size 100 MB.'} accept=".csv,text/csv" onFile={setFile} />
        </div>
      </Part>
    </>
  );
}

function Messages() {
  const [step, setStep] = useState(2);
  const [isOpen, setOpen] = useState(false);
  const [isShown, setShown] = useState(true);
  const [isLate, setLate] = useState(false);
  return (
    <>
      <Part id="steps" title="Steps">
        <Steps steps={PRICE_STEPS} current={step} />
        <div class="g-dark-steps"><Steps look="dark" steps={MOVE_STEPS} current={step} /></div>
        <Button look="outline" onClick={() => setStep((step % 4) + 1)}>Next step</Button>
      </Part>
      <Part id="alerts" title="Alerts">
        <div class="g-stack">
          <Alert color="red" title="3 rows have errors"><p>Fix them in your file, then upload it again.</p></Alert>
          <Alert color="yellow" title="Keep this page open"><p>The import stops when you leave.</p></Alert>
          <Alert color="green"><p>Your file is ready to import.</p></Alert>
          {isShown && <Alert color="blue" onDismiss={() => setShown(false)}><p>Only prices that changed will be imported.</p></Alert>}
        </div>
      </Part>
      <Part id="notes" title="Tooltip and wide dialog">
        <div class="g-items">
          <Tooltip text="The name that shoppers see on the menu."><IconButton label="About the menu name"><IconInfo /></IconButton></Tooltip>
          <Button look="outline" onClick={() => setOpen(true)}>Store Details</Button>
        </div>
        <Dialog isOpen={isOpen} onClose={() => setOpen(false)} title="Store Details" isWide foot={<Button onClick={() => setOpen(false)}>Done</Button>}>
          <p>Up to 1,152 px wide.</p>
        </Dialog>
      </Part>
      <Part id="late" title="A table that opens later">
        <Button look="outline" onClick={() => setLate(!isLate)}>{isLate ? 'Hide the table' : 'Show the table'}</Button>
        {isLate && (
          <Table
            label="Late table"
            hasCards={false}
            minWidth={1500}
            height={200}
            rows={GRID}
            rowKey={(row) => row.id}
            rowName={(row) => row.name}
            checked={new Set<string>()}
            detail={(row) => <p>{row.city}</p>}
            detailWidth={56}
            canExpandAll={false}
            columns={[
              { key: 'id', label: 'Row', width: 70, isPinned: true, cell: (row) => row.id },
              { key: 'name', label: 'Name', width: 150, isPinned: true, cell: (row) => row.name },
              { key: 'city', label: 'City', cell: (row) => row.city },
            ]}
          />
        )}
      </Part>
      <Part id="grid" title="Pinned columns, and the empty and loading states">
        <div class="g-stack">
          <Table
            label="Wide grid"
            look="ruled"
            hasCards={false}
            minWidth={1500}
            rows={GRID}
            rowKey={(row) => row.id}
            rowName={(row) => row.name}
            columns={[
              { key: 'id', label: 'Row', width: 70, isPinned: true, cell: (row) => row.id },
              { key: 'name', label: 'Name', width: 150, isPinned: true, cell: (row) => row.name },
              ...['City', 'Phone', 'Email', 'License', 'Term'].map((label) => ({ key: label, label, cell: (row: (typeof GRID)[number]) => row.city })),
            ]}
          />
          <Table label="Empty list" rows={[]} columns={[{ key: 'name', label: 'Name', cell: () => '' }]} rowKey={String} rowName={String} empty={<Empty title="Nothing here yet"><p>Start with the first one.</p></Empty>} />
          <Table label="Loading list" isLoading rows={[]} columns={['Name', 'City', 'Status'].map((label) => ({ key: label, label, cell: () => '' }))} rowKey={String} rowName={String} />
        </div>
      </Part>
    </>
  );
}

export const PartsDemo = () => (
  <>
    <Controls />
    <Forms />
    <Messages />
  </>
);
