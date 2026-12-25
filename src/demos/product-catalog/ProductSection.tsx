import { Button, IconButton } from '../kit/Button';
import { Select, TextField, type Option } from '../kit/Fields';
import { IconInfo, IconVisibility, IconVisibilityOff } from '../kit/icons';
import { Tooltip } from '../kit/Tooltip';
import { MultiField } from './MultiField';
import { ATTRIBUTES, type Product } from './types';

export interface Choices {
  categories: readonly string[];
  subcategories: readonly string[];
  brands: readonly string[];
  classifications: readonly string[];
  attributes: Readonly<Record<string, readonly string[]>>;
}

const toOptions = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: value }));

interface ProductSectionProps {
  product: Product;
  choices: Choices;
  isNew: boolean;
  onChange: (product: Product) => void;
}

export function ProductSection({ product, choices, isNew, onChange }: ProductSectionProps) {
  const set = <Key extends keyof Product>(key: Key, value: Product[Key]) => onChange({ ...product, [key]: value });
  return (
    <section class="k-drawer__section pc-section" data-section="product" aria-labelledby="pc-product">
      <h3 id="pc-product" class="k-h-section">Product</h3>
      <div class="k-card pc-product">
        <div class="pc-product__top">
          <Button look="outline" size="small" onClick={() => set('isActive', !product.isActive)}>
            {product.isActive ? <IconVisibilityOff /> : <IconVisibility />}
            {product.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
        <div class="pc-fields">
          <Select label="Product Category *" options={toOptions(choices.categories)} value={product.category} isDisabled={!isNew} onChange={(value) => set('category', value)} />
          <Select label="Subcategory *" options={toOptions(choices.subcategories)} value={product.subcategory} onChange={(value) => set('subcategory', value)} />
          <TextField label="Product Name" isRequired value={product.name} onChange={(value) => set('name', value)} />
          <Select label="Brand*" options={toOptions(choices.brands)} value={product.brand} onChange={(value) => set('brand', value)} />
          <Select label="Classification" options={toOptions(choices.classifications)} value={product.classification} onChange={(value) => set('classification', value)} />
          <TextField label="Strain" value={product.strain} onChange={(value) => set('strain', value)} />
        </div>
        <h4 class="k-h-caps pc-caps">
          Attributes
          <Tooltip text="Attributes help you track and tag products. Internal Tags are only visible to employees.">
            <IconButton label="About attributes"><IconInfo /></IconButton>
          </Tooltip>
        </h4>
        <div class="pc-attributes">
          {ATTRIBUTES.map((name) => (
            <MultiField
              key={name}
              label={name}
              options={choices.attributes[name] ?? []}
              chosen={product.attributes[name]}
              onChange={(chosen) => set('attributes', { ...product.attributes, [name]: chosen })}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
