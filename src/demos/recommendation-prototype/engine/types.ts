export const LANES = ['Buy Again', 'Replenishment Due', 'On Sale', 'Common Pair', 'Similar', 'Accessory Attach'] as const;
export type Lane = (typeof LANES)[number];

export type Classification = 'SATIVA' | 'S/I' | 'HYBRID' | 'I/S' | 'INDICA';

export interface Product {
  id: string;
  familyId: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  classification: Classification | null;
  size: string;
  thcPercent: number | null;
  thcMg: number | null;
  infused: boolean;
  price: number;
  salePrice: number | null;
  stock: number;
  hiddenFromMenu: boolean;
  medicalOnly: boolean;
  sample: boolean;
  limitGrams: number;
  vapePlatform: string | null;
  accessoryType: string | null;
  look: string;
}

export interface HistoryLine {
  productId: string;
  date: string;
  quantity: number;
  returned: number;
}

export interface Shopper {
  id: string;
  name: string;
  story: string;
  medical: boolean;
  limitGramsLeft: number;
  history: HistoryLine[];
  startCart?: string[];
}

export interface PairRow {
  id: string;
  from: { category: string; subcategory?: string };
  to: { category: string; subcategory?: string };
  strength: number;
  basis: 'sales pattern' | 'product decision';
  maxClassificationSteps?: number;
  preferNotInfused?: boolean;
  cheapestFirst?: boolean;
}

export interface AccessoryRule {
  fromCategory: string;
  accessoryTypes: string[];
  samePlatformOnly?: boolean;
}

export type SimilarKey = 'subcategory' | 'classification' | 'size' | 'onSale' | 'brand';

export interface Rules {
  classificationOrder: Classification[];
  methodGroups: Record<string, string[]>;
  familiarDays: number;
  buyAgainDays: number;
  recencyHalfLifeDays: number;
  maxClassificationSteps: number;
  percentHeadroom: number;
  edibleMgThreshold: number;
  replenishmentMinVisits: number;
  replenishmentMinRegularity: number;
  useFamiliarity: boolean;
  useHardwareFit: boolean;
  useBrandFit: boolean;
  pairs: PairRow[];
  accessories: AccessoryRule[];
  similarOrder: SimilarKey[];
  lanePrecedence: Lane[];
  slotOrder: Lane[];
  refreshPoolSize: number;
}

export interface Menu {
  today: string;
  rules: Rules;
  products: Product[];
  shoppers: Shopper[];
}

export type Reason =
  | 'SAMPLE'
  | 'IN_CART'
  | 'DISMISSED'
  | 'OUT_OF_STOCK'
  | 'HIDDEN'
  | 'MEDICAL_ONLY'
  | 'OVER_LIMIT'
  | 'NEW_TO_INFUSED'
  | 'NEW_METHOD'
  | 'UNKNOWN_CLASSIFICATION'
  | 'CLASSIFICATION_TOO_FAR'
  | 'TOO_STRONG'
  | 'NO_STRENGTH_TO_COMPARE'
  | 'NOT_A_REAL_SALE'
  | 'TOO_FEW_VISITS'
  | 'IRREGULAR'
  | 'NOT_DUE'
  | 'PAIR_CLASSIFICATION_TOO_FAR';

export interface Context {
  today: string;
  rules: Rules;
  products: readonly Product[];
  byId: ReadonlyMap<string, Product>;
  shopper: Shopper;
  cart: readonly string[];
  limitLeft: number;
  dismissed: ReadonlySet<string>;
}

export type Facts =
  | { lane: 'Buy Again'; visits: number; lastDaysAgo: number; isOtherSize: boolean }
  | { lane: 'Replenishment Due'; visits: number; medianGap: number; lastDaysAgo: number; daysOverdue: number; regularity: number }
  | { lane: 'On Sale'; discount: number; needsBattery: boolean }
  | { lane: 'Common Pair'; rowId: string; basis: PairRow['basis']; fromId: string; score: number }
  | { lane: 'Similar'; cartItemId: string; matches: SimilarKey[] }
  | { lane: 'Accessory Attach'; forIds: string[] };

export interface Pick {
  id: string;
  facts: Facts;
}

export interface LaneResult {
  lane: Lane;
  picks: Pick[];
  candidates: ReadonlySet<string>;
  dropped: ReadonlyMap<string, Reason>;
  rows?: { rowId: string; picks: Pick[] }[];
}
