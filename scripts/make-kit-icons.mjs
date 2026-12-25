import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded';
const LICENSE = 'https://www.apache.org/licenses/LICENSE-2.0.txt';
const inRepo = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const OUTLINED = `
  add apparel arrow_back arrow_drop_down arrow_drop_up arrow_forward block calendar_month call cancel category
  change_circle check check_circle chevron_left chevron_right close cloud_upload content_copy cookie data_usage
  delete description domain download edit edit_note error expand_less expand_more filter_list folder_copy
  format_list_bulleted help history hive home horizontal_rule image info inventory inventory_2 language link
  lock loyalty medication minimize more_horiz more_vert open_in_new payments pending person play_arrow
  progress_activity refresh remove schedule school search settings shopping_cart star storefront sync tune
  undo unfold_more upload verified visibility visibility_off warning
`.trim().split(/\s+/);
const FILLED = ['call', 'check_circle', 'eco', 'edit_note', 'error', 'featured_seasonal_and_gifts', 'info', 'question_mark', 'warning'];
const LARGE = ['close'];

const pascal = (name) => name.split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join('');

async function pathOf(name, style, size) {
  const response = await fetch(`${SOURCE}/${name}/${style}/${size}px.svg`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const svg = await response.text();
  const paths = [...svg.matchAll(/<path d="([^"]+)"\/>/g)].map((match) => match[1]);
  if (!svg.includes('viewBox="0 -960 960 960"') || paths.length !== 1) throw new Error(`${name} has an unexpected shape`);
  return paths[0];
}

const icons = await Promise.all([
  ...OUTLINED.map(async (name) => [`Icon${pascal(name)}`, await pathOf(name, 'default', 20)]),
  ...FILLED.map(async (name) => [`Icon${pascal(name)}Filled`, await pathOf(name, 'fill1', 20)]),
  ...LARGE.map(async (name) => [`Icon${pascal(name)}Large`, await pathOf(name, 'default', 24)]),
]);
const controls = new Set(`
  ArrowDropDown ArrowDropUp Check CheckCircle CheckCircleFilled ChevronLeft ChevronRight Close CloseLarge
  DataUsage Domain Download Error ExpandLess ExpandMore FeaturedSeasonalAndGiftsFilled FolderCopy
  Home Info Inventory Loyalty MoreVert Payments Person ProgressActivity QuestionMarkFilled School
  Search Settings ShoppingCart Storefront Sync Undo Upload Warning
`.trim().split(/\s+/).map((name) => `Icon${name}`));
const sorted = icons.toSorted(([a], [b]) => a.localeCompare(b));
for (const common of [true, false]) {
  const lines = sorted
    .filter(([name]) => controls.has(name) === common)
    .map(([name, path]) => `export const ${name} = /* @__PURE__ */ icon('${path}');`);
  const file = `// Made by scripts/make-kit-icons.mjs. Don't edit by hand.
// Material Symbols Rounded by Google, Apache License 2.0: /demos/kit/icons-license.txt
import { icon } from './icon';

${lines.join('\n')}
`;
  await writeFile(inRepo(`src/demos/kit/icons-${common ? 'controls' : 'editor'}.tsx`), file);
}
await writeFile(inRepo('src/demos/kit/icons.tsx'), `// Made by scripts/make-kit-icons.mjs. Don't edit by hand.
export * from './icons-controls';
export * from './icons-editor';
`);
const license = await fetch(LICENSE);
if (!license.ok) throw new Error(`license: ${license.status}`);
await mkdir(inRepo('public/demos/kit/'), { recursive: true });
await writeFile(inRepo('public/demos/kit/icons-license.txt'), await license.text());
console.log(`${icons.length} icons`);
