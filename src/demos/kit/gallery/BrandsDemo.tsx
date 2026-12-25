import { useState } from 'preact/hooks';
import { Button } from '../Button';
import '../css/page.css';
import { Dialog } from '../Dialog';
import { Select, TextArea, TextField } from '../Fields';
import { AppliedFilter, Filter } from '../Filters';
import { Frame } from '../Frame';
import { IconBlock, IconChangeCircle, IconCheck, IconEdit } from '../icons';
import { sortRows, type Sort } from '../logic/sort';
import { RowMenu } from '../Menu';
import { Pages } from '../Pages';
import { Panel } from '../Panel';
import { Search } from '../Search';
import { Table, type Column } from '../Table';
import { Tabs } from '../Tabs';
import { Toast } from '../Toast';
import { brands, type Brand } from './data';

const TOP = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'].map((label) => ({ id: label, label }));
const SECOND = ['Categories', 'Subcategories', 'Brands', 'Bulk Price Update', 'Reassignment Jobs'].map((label) => ({ id: label, label }));
const LISTS = ['My Brands', 'Curated'].map((label) => ({ id: label, label }));
const ACTIONS = [
  { id: 'edit', label: 'Edit', icon: <IconEdit /> },
  { id: 'reassign', label: 'Reassign', icon: <IconChangeCircle /> },
  { id: 'deactivate', label: 'Deactivate', icon: <IconBlock /> },
];

export function BrandsDemo() {
  const [second, setSecond] = useState('Brands');
  const [list, setList] = useState('My Brands');
  const [sort, setSort] = useState<Sort>({ key: 'name', direction: 'ascending' });
  const [gone, setGone] = useState<readonly string[]>([]);
  const [action, setAction] = useState<{ id: string; brand: Brand }>();
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState('');
  const [message, setMessage] = useState<{ id: number; text: string }>();

  const rows = sortRows(brands.filter((brand) => !gone.includes(brand.id) && brand.name.toLowerCase().includes(search.toLowerCase())), (brand) => (sort.key === 'products' ? brand.products : brand.name), sort.direction);
  const close = () => setAction(undefined);
  const say = (text: string) => setMessage({ id: (message?.id ?? 0) + 1, text });

  const columns: Column<Brand>[] = [
    {
      key: 'menu', label: 'Actions', isLabelHidden: true, width: 56, phone: 'corner',
      cell: (brand) => (
        <RowMenu
          label={`More actions for ${brand.name}`}
          items={ACTIONS}
          onSelect={(id) => {
            setTarget('');
            if (id === 'deactivate') say(`${brand.name} deactivated`);
            else setAction({ id, brand });
          }}
        />
      ),
    },
    { key: 'name', label: 'Brand', isSortable: true, phone: 'title', cell: (brand) => brand.name },
    { key: 'status', label: 'Status', width: 108, cell: () => 'Active' },
    { key: 'products', label: 'Products', width: 126, isSortable: true, cell: (brand) => brand.products },
    { key: 'curated', label: 'Curated', width: 90, align: 'center', cell: (brand) => (brand.isCurated ? <span class="g-check"><IconCheck /><span class="k-hidden">Yes</span></span> : <span class="k-hidden">No</span>) },
    { key: 'website', label: 'Website', width: 215, overflow: 'cut', cell: (brand) => brand.website },
    { key: 'description', label: 'Description', overflow: 'cut', phone: 'hide', cell: (brand) => brand.description },
  ];

  return (
    <Frame tabs={TOP} tab="Manage" rail="none" badges={['news']} label="Brands page">
      <div class="k-tabbar"><Tabs label="Manage" tabs={SECOND} value={second} onChange={setSecond} /></div>
      <div class="k-pillbar">
        <Tabs label="Brand lists" look="pill" tabs={LISTS} value={list} onChange={setList} />
        <Button onClick={() => say('Nothing to add here')}>Add Brand</Button>
      </div>
      <div class="k-body k-body--manage">
        <div class="k-body__filters">
          <Filter label="Status" height={32} options={['Active', 'Inactive']} chosen={['Active']} onChange={() => {}} />
          <AppliedFilter label="Active" onRemove={() => {}} />
        </div>
        <div class="k-table-tools k-body__tools">
          <span class="k-results k-results--black">{rows.length} Results</span>
          <Search label="Search brands" isWide value={search} onChange={setSearch} />
        </div>
        <Table label="Brand list" columns={columns} rows={rows} rowKey={(brand) => brand.id} rowName={(brand) => brand.name} sort={sort} onSort={setSort} minWidth={1000} />
        <div class="k-body__pages"><Pages page={1} count={1} onPage={() => {}} /></div>
      </div>

      <Dialog
        isOpen={action?.id === 'reassign'}
        onClose={close}
        title={`Reassign Brand ${action?.brand.name}`}
        foot={
          <>
            <Button look="outline" onClick={close}>Cancel</Button>
            <Button
              disabled={!target}
              onClick={() => {
                setGone([...gone, action!.brand.id]);
                say(`${action!.brand.name} reassigned to ${target}`);
                close();
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p>{action?.brand.products} products will be reassigned and the brand will be deleted.</p>
        <Select
          label="Reassign to"
          isTall
          value={target}
          onChange={setTarget}
          options={brands.filter((brand) => brand.id !== action?.brand.id).map(({ name }) => ({ value: name, label: name }))}
        />
        <p class="k-dialog__warning">This action cannot be undone.</p>
      </Dialog>
      <Panel
        isOpen={action?.id === 'edit'}
        onClose={close}
        title="Edit Brand"
        isFootEven
        foot={
          <>
            <Button look="outline" onClick={close}>Cancel</Button>
            <Button onClick={close}>Save</Button>
          </>
        }
      >
        <div class="g-stack">
          <TextField label="Brand" isRequired value={action?.brand.name ?? ''} />
          <TextField label="Website" type="url" value={action?.brand.website ?? ''} />
          <TextArea label="Description" rows={4} value={action?.brand.description ?? ''} />
        </div>
      </Panel>
      <Toast message={message} onClose={() => setMessage(undefined)} />
    </Frame>
  );
}
