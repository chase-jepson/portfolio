import { Button } from '../kit/Button';
import { Select, TextField } from '../kit/Fields';
import { isPrice, numberError } from './format';
import { PRICE_TIERS, STORES } from './products';
import { SkuTabs, type SkuTabsProps } from './SkuTabs';
import type { Sku } from './types';

const priceError = (price: string) => (isPrice(price) ? undefined : numberError(price, 'Use a number'));
const METHODS = [{ value: 'flat', label: 'Flat' }, { value: 'tier', label: 'Tier' }];

interface PricingSectionProps extends SkuTabsProps {
  onChange: (sku: Sku) => void;
}

export function PricingSection({ product, skuId, onSku, onChange }: PricingSectionProps) {
  const sku = product.skus.find((each) => each.id === skuId) ?? product.skus[0]!;
  const isTier = sku.tier !== '';
  const setStore = (store: string, price: string) => {
    const { [store]: _, ...others } = sku.storePrices;
    onChange({ ...sku, storePrices: price === '' ? others : { ...others, [store]: price } });
  };

  return (
    <section class="k-drawer__section pc-section" data-section="pricing" aria-labelledby="pc-pricing">
      <h3 id="pc-pricing" class="k-h-section">Pricing</h3>
      <div class="k-card k-card--10 pc-pricing">
        <h4>Default Price Method</h4>
        <div class="k-grid-2">
          <Select label="Default Price Method" options={METHODS} value={isTier ? 'tier' : 'flat'} onChange={(method) => onChange({ ...sku, tier: method === 'tier' ? PRICE_TIERS[0] : '' })} />
          {isTier && (
            <Select label="Price Tier" options={PRICE_TIERS.map((value) => ({ value, label: value }))} value={sku.tier} onChange={(tier) => onChange({ ...sku, tier })} />
          )}
        </div>
        <SkuTabs product={product} skuId={sku.id} onSku={onSku} />
        <h4>Store Prices</h4>
        <div class="pc-price-scroll k-scroll" tabIndex={0} role="group" aria-label="Store prices">
          <table class="pc-prices">
            <thead><tr><th scope="col">Store</th><th scope="col">Method</th><th scope="col">Price</th><th scope="col">Price Source</th><th scope="col">Action</th></tr></thead>
            <tbody>
              {!isTier && (
                <tr>
                  <th scope="row">Default Price</th>
                  <td>Flat</td>
                  <td><TextField label="Base Price" inputMode="decimal" value={sku.price} error={priceError(sku.price)} onChange={(price) => onChange({ ...sku, price })} /></td>
                  <td>Default</td>
                  <td />
                </tr>
              )}
              {STORES.map((store) => {
                const own = sku.storePrices[store];
                const custom = !isTier && own !== undefined;
                return (
                  <tr key={store}>
                    <th scope="row">{store}</th>
                    <td>{isTier ? 'Tier' : 'Flat'}</td>
                    <td>{isTier ? sku.tier : <TextField key={sku.id} label="Price" inputMode="decimal" value={own ?? sku.price} error={own && priceError(own)} onChange={(price) => setStore(store, price)} />}</td>
                    <td>{custom ? 'Custom' : 'Default'}</td>
                    <td>{custom && <Button look="text" size="small" onClick={() => setStore(store, '')}>Reset</Button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
