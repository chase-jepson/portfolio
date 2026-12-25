import type { Condition, Field, Operator, Placement } from './types';

export const FIELDS: Readonly<Record<Field, string>> = {
  name: 'product name',
  sourceCategory: 'source category',
  sourceSubCategory: 'source subcategory',
  brand: 'brand',
};

export const OPERATORS: Readonly<Record<Operator, string>> = {
  contains: 'contains',
  notContains: 'does not contain',
  equals: 'equals',
  notEquals: 'does not equal',
  startsWith: 'starts with',
  endsWith: 'ends with',
};

const UNITS: Readonly<Record<string, string>> = { grams: 'g', milligrams: 'mg', each: 'each' };
export const unitWord = (unit: string) => UNITS[unit] ?? unit;

export const amountName = (amount: number | null, unit: string) => (unit === 'each' ? 'each' : `${amount ?? 'no amount'} ${unitWord(unit)}`);
export const placeName = ({ category, subCategory }: Placement) => `${category} / ${subCategory}`;
export const conditionName = ({ field, op, value }: Condition) => `${FIELDS[field]} ${OPERATORS[op]} “${value}”`;
export const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
