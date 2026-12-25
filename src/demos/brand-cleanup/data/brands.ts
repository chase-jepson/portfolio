export interface Brand {
  id: string;
  name: string;
  products: number;
  collections: number;
  website: string;
  description: string;
  logo?: string;
  isActive: boolean;
  isCurated: boolean;
}

export interface CuratedBrand {
  name: string;
  website: string;
  states: readonly string[];
  description: string;
  logo?: string;
}

type Extra = Partial<Pick<Brand, 'collections' | 'website' | 'description' | 'logo'>>;

const brand = (id: string, name: string, products: number, extra: Extra = {}): Brand => ({
  id, name, products, collections: 0, website: '', description: '', isActive: true, isCurated: false, ...extra,
});

export const START_BRANDS: readonly Brand[] = [
  brand('b01', 'Lanternfig', 12, { website: 'lanternfig.example' }),
  brand('b02', 'LANTERNFIG', 148, { collections: 2 }),
  brand('b03', 'Lantern Fig', 31),
  brand('b04', 'Lanternfgi', 3),
  brand('b05', 'Lantrenfig', 1),
  brand('b06', 'Lanternfig Extracts', 44, { collections: 1 }),
  brand('b07', 'Moss Otter', 86, { website: 'mossotter.example', collections: 1, logo: 'moss-otter-store' }),
  brand('b08', 'moss otter', 9),
  brand('b09', 'Moss Oter', 2),
  brand('b10', 'Moss-Otter', 5),
  brand('b11', 'Moss Otter Farms', 27),
  brand('b12', 'Moss Otter x Lanternfig', 4),
  brand('b13', 'Quillbrook', 63, { website: 'quillbrook.example', description: 'Our best-selling pre-roll brand. Ask about the seasonal box.' }),
  brand('b14', 'Quilbrook', 7),
  brand('b15', 'QUILLBROOK', 22, { collections: 1 }),
  brand('b16', 'Quillbrook Co.', 6),
  brand('b17', 'Quill & Brook', 18, { website: 'quillandbrook.example', description: 'Pocket tins with a new print on every lid.', logo: 'quill-and-brook' }),
  brand('b18', 'Tidewick', 40),
  brand('b19', 'Tide Wick', 0),
  brand('b20', 'Tidewik', 5),
  brand('b21', 'Tidewink', 15, { website: 'tidewink.example', description: 'Tiny gummies in a pink tin.', logo: 'tidewink' }),
  brand('b22', 'Nine Kettles', 52, { website: 'wickerby.example/nine-kettles' }),
  brand('b23', '9 Kettles', 11),
  brand('b24', 'NINE KETTLES', 0),
  brand('b25', 'Dr. Plumhollow', 19, { website: 'drplumhollow.example' }),
  brand('b26', 'Dr Plumhollow', 8),
  brand('b27', 'Doctor Plumhollow', 2),
  brand('b28', 'Vesper & Thyme', 33, { website: 'vesperandthyme.example' }),
  brand('b29', 'Vesper and Thyme', 14),
  brand('b30', 'Vesper+Thyme', 1),
];

export const BELONGS_TO: Readonly<Record<string, string>> = {
  b02: 'b01', b03: 'b01', b04: 'b01', b05: 'b01', b06: 'b01',
  b08: 'b07', b09: 'b07', b10: 'b07', b11: 'b07', b12: 'b07',
  b14: 'b13', b15: 'b13', b16: 'b13',
  b19: 'b18', b20: 'b18',
  b23: 'b22', b24: 'b22',
  b26: 'b25', b27: 'b25',
  b29: 'b28', b30: 'b28',
};

const LOADED = 'curated-';

export const loadedId = (name: string, load: number): string => `${LOADED}${name}-${load}`;

function ownerOfLoaded(id: string): string {
  const name = id.slice(LOADED.length, id.lastIndexOf('-'));
  return START_BRANDS.find((brand) => brand.name === name)?.id ?? `${LOADED}${name}`;
}

export const ownerOf = (id: string): string => (id.startsWith(LOADED) ? ownerOfLoaded(id) : BELONGS_TO[id] ?? id);

export const SELLS: Readonly<Record<string, string>> = { b13: 'pre-rolls', b17: 'pocket tins', b18: 'cartridges', b21: 'gummies' };

export const NOTES: Readonly<Record<string, string>> = {
  b06: 'a product line',
  b11: 'the same farm, full name',
  b12: 'two brands, one product: the first one keeps it',
  b16: 'a company word at the end',
  b23: 'a number for a word',
  b27: 'a title written out',
  b29: '“and” for “&”',
};

export const CURATED: readonly CuratedBrand[] = [
  { name: 'Bramblewren', website: 'bramblewren.example', states: ['CO'], description: 'Chocolate squares with mountain berries.', logo: 'bramblewren' },
  { name: 'Copper Heron', website: 'copperheron.example', states: ['MI'], description: 'Lakeside flower from a family greenhouse.', logo: 'copper-heron' },
  { name: 'Dr. Plumhollow', website: 'drplumhollow.example', states: ['CA'], description: 'Quiet, low-dose tablets and balms.', logo: 'dr-plumhollow' },
  { name: 'Fennel & Fog', website: 'fennelandfog.example', states: ['CA', 'NJ'], description: 'Sparkling teas with a savory edge.', logo: 'fennel-and-fog' },
  { name: 'Lanternfig', website: 'lanternfig.example', states: ['CA', 'MI'], description: "Small-batch extracts pressed the day they’re picked.", logo: 'lanternfig' },
  { name: 'Moss Otter', website: 'mossotter.example', states: ['CA', 'CO', 'NV'], description: 'River-valley flower, grown outdoors and cured slowly.', logo: 'moss-otter' },
  { name: 'Nine Kettles', website: 'ninekettles.example', states: ['CA', 'CO', 'MI'], description: 'Gummies cooked in copper, nine flavors at a time.', logo: 'nine-kettles' },
  { name: 'Quillbrook', website: 'quillbrook.example', states: ['CA'], description: 'Hand-rolled pre-rolls from a two-table workshop.', logo: 'quillbrook' },
  { name: 'Tidewick', website: 'tidewick.example', states: ['CA', 'NJ'], description: 'Cartridges filled in small runs by the coast.', logo: 'tidewick' },
  { name: 'Vesper & Thyme', website: 'vesperandthyme.example', states: ['NJ'], description: 'Evening tinctures made with garden herbs.', logo: 'vesper-and-thyme' },
];

export const STATE_NAMES: Readonly<Record<string, string>> = {
  CA: 'California', CO: 'Colorado', MI: 'Michigan', NJ: 'New Jersey', NV: 'Nevada',
};

export const CURATED_STATES = Object.keys(STATE_NAMES)
  .filter((code) => CURATED.some(({ states }) => states.includes(code)))
  .toSorted((a, b) => STATE_NAMES[a]!.localeCompare(STATE_NAMES[b]!));
