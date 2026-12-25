import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANDRACE_SEED, generateMarket, serializeMarket } from '../../src/demos/landrace/fixture/generate';

const target = fileURLToPath(new URL('../../src/demos/landrace/fixture/market.json', import.meta.url));
const market = generateMarket(LANDRACE_SEED);
writeFileSync(target, serializeMarket(market));
const items = market.stores.reduce((sum, s) => sum + s.scrape.items.length, 0);
console.log(`Wrote ${market.stores.length} stores and ${items} items to ${target}`);
