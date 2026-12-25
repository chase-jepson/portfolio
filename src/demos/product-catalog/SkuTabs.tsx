import { useRef } from 'preact/hooks';
import { Button, IconButton } from '../kit/Button';
import { IconAdd, IconChevronLeft, IconChevronRight } from '../kit/icons';
import { Tabs } from '../kit/Tabs';
import { sizeLabel } from './format';
import type { Product } from './types';

export interface SkuTabsProps {
  product: Product;
  skuId: string;
  onSku: (id: string) => void;
  onAdd?: () => void;
}

const STEP = 160;

export function SkuTabs({ product, skuId, onSku, onAdd }: SkuTabsProps) {
  const row = useRef<HTMLDivElement>(null);
  const move = (by: number) => row.current!.querySelector('.k-tabs')!.scrollBy({ left: by });
  const isShort = product.skus.length <= 6;
  return (
    <div ref={row} class="k-sku-row pc-sku-row">
      <IconButton label="Earlier sizes" size={40} disabled={isShort} onClick={() => move(-STEP)}><IconChevronLeft size={24} /></IconButton>
      <Tabs look="pill" label="Sizes" tabs={product.skus.map((sku) => ({ id: sku.id, label: sizeLabel(sku) }))} value={skuId} onChange={onSku} />
      <IconButton label="Later sizes" size={40} disabled={isShort} onClick={() => move(STEP)}><IconChevronRight size={24} /></IconButton>
      {onAdd && <Button look="text" onClick={onAdd}><IconAdd />Add SKU</Button>}
    </div>
  );
}
