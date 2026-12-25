import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button, IconButton } from '../kit/Button';
import { Checkbox, Switch } from '../kit/Checks';
import { Select, TextArea, TextField } from '../kit/Fields';
import { IconAdd, IconError, IconSettings, IconVisibility, IconVisibilityOff } from '../kit/icons';
import { Tooltip } from '../kit/Tooltip';
import { isAmount, isCount, numberError, skuName } from './format';
import { SkuTabs, type SkuTabsProps } from './SkuTabs';
import { UNITS, type Product, type Sku } from './types';

const WRITING_MS = 900;
const UNIT_OPTIONS = UNITS.map((value) => ({ value, label: value }));

const amountError = (amount: string) => (amount.trim() === '' || isAmount(amount) ? undefined : numberError(amount, 'Use a number above 0'));
const countError = (count: string) => (count.trim() === '' || isCount(count) ? undefined : numberError(count, 'Use a whole number above 0'));

export interface SkuAddOns {
  beside?: (sku: Sku) => ComponentChildren;
  end?: (sku: Sku) => ComponentChildren;
}

interface SkuSectionProps extends SkuTabsProps {
  onChange: (sku: Sku) => void;
  addOns?: SkuAddOns;
}

const draftDescription = ({ name, brand, category, classification, attributes }: Product) => {
  const flavors = attributes.Flavor.join(' and ').toLowerCase();
  const kind = [classification, category.toLowerCase()].filter(Boolean).join(' ');
  return `${name} is a ${kind} from ${brand}${flavors && ` with ${flavors} notes`}.`;
};

function DescriptionPart({ product, sku, onChange }: { product: Product; sku: Sku; onChange: (sku: Sku) => void }) {
  const [isWriting, setWriting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ product, sku, onChange });
  latest.current = { product, sku, onChange };
  useEffect(() => () => clearTimeout(timer.current), []);

  function write() {
    setWriting(true);
    timer.current = setTimeout(() => {
      setWriting(false);
      const now = latest.current;
      now.onChange({ ...now.sku, description: draftDescription(now.product) });
    }, WRITING_MS);
  }

  function type(description: string) {
    clearTimeout(timer.current);
    setWriting(false);
    onChange({ ...sku, description });
  }

  return (
    <>
      <div class="pc-generate">
        <button type="button" class="pc-generate__button" disabled={isWriting} onClick={write}>{isWriting ? 'Generating...' : 'Generate Description'}</button>
        <span class="pc-generate__settings" aria-hidden="true"><IconSettings size={16} /></span>
      </div>
      <TextArea label="Description" rows={3} value={sku.description} onChange={type} />
    </>
  );
}

export function SkuSection({ product, skuId, onSku, onAdd, onChange, addOns }: SkuSectionProps) {
  const sku = product.skus.find((each) => each.id === skuId) ?? product.skus[0]!;
  const set = <Key extends keyof Sku>(key: Key, value: Sku[Key]) => onChange({ ...sku, [key]: value });
  const text = (key: 'labelPrinter' | 'thc' | 'cbd' | 'flowerWeight' | 'concentrateWeight' | 'netWeight' | 'externalId' | 'menuTitle', label: string) => (
    <TextField key={`${sku.id} ${key}`} label={label} value={sku[key]} onChange={(value) => set(key, value)} />
  );

  return (
    <section class="k-drawer__section pc-section" data-section="sku" aria-labelledby="pc-sku">
      <h3 id="pc-sku" class="k-h-section">SKU</h3>
      <SkuTabs product={product} skuId={sku.id} onSku={onSku} onAdd={onAdd} />
      <div class="k-card k-card--10 pc-sku">
        <div class="pc-product__top">
          {addOns?.beside?.(sku)}
          <Button look="outline" size="small" onClick={() => set('isActive', !sku.isActive)}>
            {sku.isActive ? <IconVisibilityOff /> : <IconVisibility />}
            {sku.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
        <div class="pc-line">
          <h4 class="k-h-caps">
            SKU Name
            <Tooltip text="The name builds itself from the product and the size."><IconButton label="About the SKU name"><IconError /></IconButton></Tooltip>
          </h4>
          <span class="pc-line__end">
            <Switch isOn={sku.usesCustomName} onChange={(isOn) => onChange({ ...sku, usesCustomName: isOn, customName: isOn ? skuName(product, sku) : '' })}>Use custom name</Switch>
            <Tooltip text="Turn this on to write your own name."><IconButton label="About custom names"><IconError /></IconButton></Tooltip>
          </span>
        </div>
        <TextField label="Name" value={skuName(product, sku)} isDisabled={!sku.usesCustomName} onChange={(value) => set('customName', value)} />

        <h4 class="k-h-caps pc-caps">Size definition</h4>
        <div class="k-grid-2">
          <TextField label="Total Amount" isRequired inputMode="decimal" value={sku.amount} error={amountError(sku.amount)} onChange={(value) => set('amount', value)} />
          <Select label="UoM *" options={UNIT_OPTIONS} value={sku.unit} onChange={(value) => set('unit', value)} />
          <TextField label="Unit Count" isRequired inputMode="numeric" value={sku.count} error={countError(sku.count)} onChange={(value) => set('count', value)} />
        </div>

        <h4 class="k-h-caps pc-caps pc-caps--details">SKU details</h4>
        <div class="k-grid-2">
          <div class="is-wide">{text('labelPrinter', 'Label Printer')}</div>
          {sku.barcodes.map((barcode, index) => (
            <TextField
              key={`${sku.id} barcode ${index}`}
              label="SKU Barcode"
              inputMode="numeric"
              value={barcode}
              onChange={(value) => set('barcodes', sku.barcodes.with(index, value))}
            />
          ))}
          <div class="pc-barcode"><Button look="text" onClick={() => set('barcodes', [...sku.barcodes, ''])}><IconAdd />Add SKU Barcode</Button></div>
          {sku.barcodes.length % 2 === 0 && <span />}
          {text('thc', 'Total mg THC')}
          {text('cbd', 'Total mg CBD')}
          {text('flowerWeight', 'Total Flower Weight (g)')}
          {text('concentrateWeight', 'Total Concentrate Weight (g)')}
          {text('netWeight', 'Net Weight')}
          <Select label="Net Weight UoM" options={UNIT_OPTIONS} value={sku.netUnit} onChange={(value) => set('netUnit', value)} />
          {text('externalId', 'External ID')}
        </div>

        <h4 class="k-h-caps pc-caps pc-caps--reference">Reference ID</h4>
        <Checkbox isOn={sku.usesReferenceId} onChange={(isOn) => set('usesReferenceId', isOn)}>Use Reference ID</Checkbox>

        <div class="pc-line pc-line--menu">
          <h4 class="k-h-caps">Ecommerce information</h4>
          <Switch isOn={sku.isHidden} onChange={(isOn) => set('isHidden', isOn)}>Hide from menu</Switch>
        </div>
        {text('menuTitle', 'Menu Title')}
        <DescriptionPart key={sku.id} product={product} sku={sku} onChange={onChange} />
        {addOns?.end?.(sku)}
      </div>
    </section>
  );
}
