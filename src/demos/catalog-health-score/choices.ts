import { choicesFrom } from '../product-catalog/ProductDrawer';
import type { Choices } from '../product-catalog/ProductSection';
import type { Product } from '../product-catalog/types';
import { listings } from './listings';

const SUBCATEGORIES: Readonly<Record<string, readonly string[]>> = {
  Preroll: ['General Preroll', 'Infused Preroll', 'Multipack', 'Single Preroll'],
  Flower: ['General Flower', 'Prepacked Flower', 'Sold by Weight'],
  Edible: ['Chocolates', 'General Edible', 'Gummies'],
  Cartridge: ['510 Cartridge', 'All-In-One', 'Other Cartridges'],
  Beverage: ['General Beverage', 'Sparkling Drinks', 'Tea'],
  Tincture: ['Dropper Bottle', 'Other Tinctures', 'Spray'],
  Extract: ['General Extract', 'Live Resin', 'Rosin'],
  Topical: ['Balms', 'Lotions', 'Other Topicals'],
  Merch: ['Apparel', 'General Merch', 'Rolling Trays'],
  'Non-Inv': ['Bags', 'Store Supplies'],
};

const ATTRIBUTE_CHOICES: Readonly<Record<string, readonly string[]>> = {
  Aroma: ['Earthy', 'Floral', 'Fruity', 'Herbal', 'Spicy'],
  Effects: ['Calm', 'Creative', 'Energetic', 'Focused', 'Happy', 'Relaxed', 'Sleepy', 'Soothed', 'Uplifted'],
  Flavor: ['Apricot', 'Berry', 'Citrus', 'Earthy', 'Ginger', 'Mint', 'Peach', 'Pear', 'Pine', 'Sweet'],
  General: ['Local', 'New arrival', 'Staff pick'],
  Ingredients: ['Coconut oil', 'Live resin', 'Sugar'],
  'Internal Tags': ['Reorder weekly', 'Seasonal'],
};

const shared = choicesFrom(listings);

export const choicesFor = (product: Product): Choices => ({
  ...shared,
  categories: Object.keys(SUBCATEGORIES),
  subcategories: SUBCATEGORIES[product.category] ?? [product.subcategory],
  classifications: ['CBD', 'Hybrid', 'I/S', 'Indica', 'S/I', 'Sativa'],
  attributes: ATTRIBUTE_CHOICES,
});
