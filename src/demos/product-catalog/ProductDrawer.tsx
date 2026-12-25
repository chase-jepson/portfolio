import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { Button, IconButton } from '../kit/Button';
import '../kit/css/base.css';
import '../kit/css/cards.css';
import '../kit/css/drawer.css';
import { Segments } from '../kit/Drawer';
import { IconClose } from '../kit/icons';
import './drawer.css';
import { isAmount, isCount, isPrice } from './format';
import { optionsOf } from './list';
import { Overlay } from './Overlay';
import { PricingSection } from './PricingSection';
import { emptySku } from './blank';
import { ProductSection, type Choices } from './ProductSection';
import { SkuSection, type SkuAddOns } from './SkuSection';
import { ATTRIBUTES, type Product, type Sku } from './types';
import { useSections } from './useSections';

const SECTIONS = [{ id: 'product', label: 'Product' }, { id: 'sku', label: 'SKU' }, { id: 'pricing', label: 'Pricing' }];

const LEAD = 93;

export const choicesFrom = (products: readonly Product[]): Choices => ({
  categories: optionsOf(products, 'Category'),
  subcategories: optionsOf(products, 'Subcategory'),
  brands: optionsOf(products, 'Brand'),
  classifications: optionsOf(products, 'Classification'),
  attributes: Object.fromEntries(ATTRIBUTES.map((name) => [name, optionsOf(products, name)])),
});

export const isComplete = ({ name, brand, category, subcategory, skus }: Product) =>
  [name, brand, category, subcategory, ...skus.map((sku) => sku.unit)].every((value) => value.trim() !== '') &&
  skus.every((sku) => isAmount(sku.amount) && isCount(sku.count)) &&
  skus.every((sku) => sku.tier !== '' || [sku.price, ...Object.values(sku.storePrices)].every(isPrice));

export interface ProductDrawerProps {
  draft: Product;
  isNew?: boolean;
  hasChanges: boolean;
  choices: Choices;
  section: string;
  onSection: (id: string) => void;
  skuId: string;
  onSku: (id: string) => void;
  onChange: (draft: Product) => void;
  onSave: () => void;
  onClose: () => void;
  onCopy?: () => void;
  onHistory?: () => void;
  top?: ComponentChildren;
  titleEnd?: ComponentChildren;
  skuAddOns?: SkuAddOns;
  isBehind?: boolean;
}

export function ProductDrawer(props: ProductDrawerProps) {
  const { draft, isNew = false, hasChanges, choices, section, onSection, skuId, onSku, onChange, onSave, onClose, onCopy, onHistory, top, titleEnd, skuAddOns, isBehind } = props;
  const id = useId();
  const { ref, onScroll, slideTo } = useSections(section, onSection, draft.id, LEAD);
  const changeSku = (sku: Sku) => onChange({ ...draft, skus: draft.skus.map((each) => (each.id === sku.id ? sku : each)) });
  const sizes = { product: draft, skuId, onSku };

  function addSku() {
    const sku = emptySku(`${draft.id}-${draft.skus.length + 1}`);
    onChange({ ...draft, skus: [...draft.skus, sku] });
    onSku(sku.id);
  }

  return (
    <Overlay class="k-drawer pc-side pc-drawer k-readable" labelledBy={id} onClose={onClose} focusKey={draft.id}>
      <div class="pc-drawer__inside" inert={isBehind}>
        <div class="k-drawer__head">
          <div>
            <h2 id={id} class="k-drawer__title">{draft.name || (isNew ? 'Add Product' : 'Product')}</h2>
            <p class="k-drawer__sub">{draft.category}</p>
          </div>
          {titleEnd}
          <IconButton label="Close" class="k-drawer__close" onClick={onClose}><IconClose /></IconButton>
        </div>
        <div ref={ref} class="k-drawer__body k-scroll" onScroll={onScroll} tabIndex={0} role="group" aria-label="Product details">
          <div class="pc-segments" data-sticky><Segments label="Sections" tabs={SECTIONS} value={section} onChange={slideTo} /></div>
          {top}
          <ProductSection product={draft} choices={choices} isNew={isNew} onChange={onChange} />
          <SkuSection {...sizes} onAdd={addSku} onChange={changeSku} addOns={skuAddOns} />
          <PricingSection {...sizes} onChange={changeSku} />
        </div>
        <div class="k-drawer__foot">
          <div class="pc-links">
            {onHistory && <Button look="text" disabled={isNew} onClick={onHistory}>View History Log</Button>}
            {onCopy && <Button look="text" disabled={isNew} onClick={onCopy}>Copy Product</Button>}
          </div>
          <Button size="save" disabled={!hasChanges || !isComplete(draft)} onClick={onSave}>Save</Button>
        </div>
      </div>
    </Overlay>
  );
}
