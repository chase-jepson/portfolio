import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { sizeLabel, skuName } from '../../product-catalog/format';
import { isComplete } from '../../product-catalog/ProductDrawer';
import { Overlay } from '../../product-catalog/Overlay';
import { emptySku, PRICE_TIERS, STORES } from '../../product-catalog/products';
import type { Choices } from '../../product-catalog/ProductSection';
import { UNITS, type Attribute, type Product, type Sku } from '../../product-catalog/types';
import { useSections } from '../../product-catalog/useSections';
import './drawer.css';
import { Field, ListField, LongField, TileField, Toggle } from './fields';
import { Plus } from './icons';
import { Button, CheckBox, CloseX } from './parts';

const SECTIONS = [{ id: 'product', label: 'Product Information' }, { id: 'sku', label: 'SKU' }, { id: 'pricing', label: 'Pricing' }];
const LEAD = 24;
const ATTRIBUTE_ORDER: readonly Attribute[] = ['Effects', 'Flavor', 'Aroma', 'General', 'Internal Tags', 'Ingredients'];
const ATTRIBUTE_NOTE =
  'Attributes help you track and tag products. You can show them on your retail labels and eCommerce menu, and use them to create discounts and reports. Internal Tags are only visible to employees.';

interface PanelProps {
  draft: Product;
  isNew: boolean;
  choices: Choices;
  section: string;
  onSection: (id: string) => void;
  skuId: string;
  onSku: (id: string) => void;
  onChange: (draft: Product) => void;
  onSave: () => void;
  onDrop: () => void;
  isLeaving: boolean;
  onStay: () => void;
}

type PartProps = Pick<PanelProps, 'draft' | 'choices' | 'onChange'>;

function Information({ draft, choices, onChange, isLocked }: PartProps & { isLocked: boolean }) {
  const set = <Key extends keyof Product>(key: Key, value: Product[Key]) => onChange({ ...draft, [key]: value });
  const [first, ...others] = draft.skus as [Sku, ...Sku[]];
  return (
    <section data-section="product">
      <h3>Product Information</h3>
      <div class="f-drawer__grid">
        <Field label="Product Name" value={draft.name} onChange={(value) => set('name', value)} />
        <ListField label="Brand" value={draft.brand} options={choices.brands} onChange={(value) => set('brand', value)} />
        {isLocked ? (
          <Field label="Product Category" value={draft.category} isFaded onChange={() => {}} />
        ) : (
          <ListField label="Product Category" value={draft.category} options={choices.categories} onChange={(value) => set('category', value)} />
        )}
        <ListField label="Subcategory" value={draft.subcategory} options={choices.subcategories} onChange={(value) => set('subcategory', value)} />
        <ListField label="Classification" value={draft.classification} options={choices.classifications} onChange={(value) => set('classification', value)} />
        <Field label="Strain" value={draft.strain} onChange={(value) => set('strain', value)} />
        <LongField label="Description" value={first.description} onChange={(description) => set('skus', [{ ...first, description }, ...others])} />
      </div>
      <h4>Attributes</h4>
      <p>{ATTRIBUTE_NOTE}</p>
      <div class="f-drawer__stack">
        {ATTRIBUTE_ORDER.map((name) => (
          <TileField key={name} label={name} options={choices.attributes[name] ?? []} chosen={draft.attributes[name]} onChange={(chosen) => set('attributes', { ...draft.attributes, [name]: chosen })} />
        ))}
      </div>
    </section>
  );
}

function Sizes({ draft, sku, isNew, onSku, onChange }: Pick<PanelProps, 'draft' | 'isNew' | 'onSku' | 'onChange'> & { sku: Sku }) {
  const change = (part: Partial<Sku>) => onChange({ ...draft, skus: draft.skus.map((each) => (each.id === sku.id ? { ...each, ...part } : each)) });
  const text = (key: 'thc' | 'cbd' | 'flowerWeight' | 'concentrateWeight' | 'netWeight' | 'labelPrinter' | 'externalId' | 'menuTitle', label: string) => (
    <Field key={`${sku.id} ${key}`} label={label} value={sku[key]} onChange={(value) => change({ [key]: value })} />
  );
  function add() {
    const next = emptySku(`${draft.id}-${draft.skus.length + 1}`);
    onChange({ ...draft, skus: [...draft.skus, next] });
    onSku(next.id);
  }
  return (
    <section data-section="sku">
      <h3>SKU Information</h3>
      <div class="f-drawer__skus">
        {draft.skus.map((each) => <button key={each.id} type="button" aria-pressed={each.id === sku.id} onClick={() => onSku(each.id)}>{sizeLabel(each)}</button>)}
        <button type="button" class="is-add" onClick={add}><Plus />Add SKU</button>
      </div>
      {!isNew && (
        <div class="f-drawer__off"><Button look="outline" onClick={() => change({ isActive: !sku.isActive })}>{sku.isActive ? 'Deactivate' : 'Activate'}</Button></div>
      )}
      <Toggle label="Use custom name" isOn={sku.usesCustomName} onChange={(isOn) => change({ usesCustomName: isOn, customName: isOn ? skuName(draft, sku) : '' })} />
      <div class="f-drawer__grid is-close">
        <Field label="Name" value={skuName(draft, sku)} isFaded={!sku.usesCustomName} onChange={(customName) => change({ customName })} />
        {text('menuTitle', 'Ecommerce Name')}
      </div>
      <div class="f-drawer__grid is-wide">
        <Field label="Total Amount" inputMode="decimal" value={sku.amount} onChange={(amount) => change({ amount })} />
        <ListField label="UoM" value={sku.unit} options={UNITS} onChange={(unit) => change({ unit })} />
        <Field label="Unit Count" inputMode="numeric" value={sku.count} onChange={(count) => change({ count })} />
      </div>
      <div class="f-drawer__barcode">
        <div>{sku.barcodes.map((barcode, index) => <Field key={`${sku.id} ${index}`} label="SKU Barcode" value={barcode} onChange={(value) => change({ barcodes: sku.barcodes.with(index, value) })} />)}</div>
        <Button look="outline" isSmall onClick={() => change({ barcodes: [...sku.barcodes, ''] })}><Plus />Add SKU Barcode</Button>
      </div>
      <div class="f-drawer__grid is-wide">
        {text('thc', 'Total mg THC')}
        {text('cbd', 'Total mg CBD')}
        {text('flowerWeight', 'Total Flower Weight')}
        {text('concentrateWeight', 'Total Concentrate Weight')}
        {text('netWeight', 'Net Weight')}
        <ListField label="Net Weight UoM" value={sku.netUnit} options={UNITS} onChange={(netUnit) => change({ netUnit })} />
        {text('labelPrinter', 'Label Printer')}
      </div>
      <Toggle label="Hide from menu" isOn={sku.isHidden} onChange={(isHidden) => change({ isHidden })} />
      <LongField key={`${sku.id} description`} label="Description" value={sku.description} onChange={(description) => change({ description })} />
      <h4>External ID</h4>
      <CheckBox isOn={sku.usesReferenceId} onChange={(usesReferenceId) => change({ usesReferenceId })}>Use External ID</CheckBox>
      {sku.usesReferenceId && text('externalId', 'External ID')}
    </section>
  );
}

function Prices({ draft, sku, onSku, onChange }: Pick<PanelProps, 'draft' | 'onSku' | 'onChange'> & { sku: Sku }) {
  const change = (part: Partial<Sku>) => onChange({ ...draft, skus: draft.skus.map((each) => (each.id === sku.id ? { ...each, ...part } : each)) });
  const setStore = (store: string, price?: string) => {
    const { [store]: _, ...others } = sku.storePrices;
    change({ storePrices: price === undefined ? others : { ...others, [store]: price } });
  };
  return (
    <section data-section="pricing">
      <h3>Pricing Management</h3>
      <div class="f-prices__sizes"><span>Configure pricing for:</span>{draft.skus.map((each) => <button key={each.id} type="button" aria-pressed={each.id === sku.id} onClick={() => onSku(each.id)}>{sizeLabel(each)}</button>)}</div>
      <div class="f-prices__box">
        <h4>Pricing Method</h4>
        <div class="f-drawer__grid is-close">
          <ListField label="Select pricing method" value={sku.tier ? 'Tier Pricing' : 'Flat Pricing'} options={['Flat Pricing', 'Tier Pricing']} onChange={(method) => change({ tier: method === 'Tier Pricing' ? PRICE_TIERS[0] : '' })} />
          {sku.tier ? <ListField label="Select price tier" value={sku.tier} options={PRICE_TIERS} onChange={(tier) => change({ tier })} /> : <Field label="Base Price" inputMode="decimal" value={sku.price} onChange={(price) => change({ price })} />}
        </div>
      </div>
      <div class="f-prices__box">
        <h4>Store-Specific Pricing</h4>
        <div class="f-prices__table">
          <div class="is-head"><span>Store</span><span>{sku.tier ? 'Tier' : 'Price'}</span></div>
          {STORES.map((store) => {
            const own = sku.storePrices[store];
            return (
              <div key={store}>
                <span>{store}</span>
                <span>
                  {sku.tier || <input type="text" inputMode="decimal" aria-label={`Price for ${store}`} value={own ?? sku.price} onInput={(event) => setStore(store, event.currentTarget.value)} />}
                  {own !== undefined && !sku.tier && <small>Custom price • <button type="button" onClick={() => setStore(store)}>Reset to base price</button></small>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function DrawerPanel({ draft, isNew, choices, section, onSection, skuId, onSku, onChange, onSave, onDrop, isLeaving, onStay }: PanelProps) {
  const id = useId();
  const isAdding = isNew && !draft.id.startsWith('copy');
  const [hasNext, setHasNext] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const isAsking = isSaving || isLeaving;
  function stay() {
    setSaving(false);
    onStay();
  }
  const isFirstStep = isAdding && !hasNext;
  const { ref, onScroll, slideTo } = useSections(section, onSection, draft.id, LEAD);
  const wasFirstStep = useRef(isFirstStep);
  const sku = draft.skus.find((each) => each.id === skuId) ?? draft.skus[0]!;

  useEffect(() => {
    if (wasFirstStep.current && !isFirstStep) slideTo('sku');
    wasFirstStep.current = isFirstStep;
  }, [isFirstStep]);

  return (
    <>
      <Overlay class="f f-drawer f-sheet pc-side f-drawer__panel" labelledBy={id} dim="80" closesOutside onClose={onDrop} focusKey={draft.id}>
        <div class="f-drawer__inside" inert={isAsking}>
          <CloseX onClose={onDrop} />
          <div class="f-drawer__head">
            <h2 id={id}>{isAdding ? 'Add New Product' : draft.name}</h2>
            {!isAdding && <p>{draft.category}</p>}
          </div>
          {!isAdding && (
            <div class="f-drawer__tabs">
              <div>{SECTIONS.map(({ id: part, label }) => <button key={part} type="button" aria-pressed={part === section} onClick={() => slideTo(part)}>{label}</button>)}</div>
            </div>
          )}
          <div ref={ref} class="f-drawer__body" onScroll={onScroll} tabIndex={0} role="group" aria-label="Product details">
            <Information draft={draft} choices={choices} onChange={onChange} isLocked={!isFirstStep} />
            {!isFirstStep && <Sizes draft={draft} sku={sku} isNew={isNew} onSku={onSku} onChange={onChange} />}
            {!isFirstStep && <Prices draft={draft} sku={sku} onSku={onSku} onChange={onChange} />}
          </div>
          <div class="f-drawer__foot">
            <Button look="outline" onClick={onDrop}>Cancel</Button>
            {isFirstStep ? (
              <Button disabled={!draft.name || !draft.category} onClick={() => setHasNext(true)}>Save &amp; Next</Button>
            ) : (
              <Button disabled={!isComplete(draft)} onClick={() => (isAdding ? onSave() : setSaving(true))}>{isAdding ? 'Save Product' : 'Save Changes'}</Button>
            )}
          </div>
        </div>
      </Overlay>
      {isAsking && (
        <Overlay class="f f-drawer f-ask pc-window" labelledBy={`${id}-ask`} dim="80" closesOutside onClose={stay}>
          <h2 id={`${id}-ask`}>Save Changes?</h2>
          <p>Do you want to save your changes to this product? This action cannot be undone.</p>
          <div>
            <Button look="outline" onClick={onDrop}>Discard &amp; Close</Button>
            <Button disabled={!isComplete(draft)} onClick={onSave}>Save &amp; Close</Button>
          </div>
        </Overlay>
      )}
    </>
  );
}
