import { bar } from '../shared/chrome';
import { redraw, saveCsv, wire, wireMenu, type Report } from '../shared/report';
import { byPointer, startTip } from '../shared/tip';
import { showPart } from '../shared/scroll';
import { startToast } from '../shared/toast';
import { discountsSection } from './discounts';
import { explorerView, foundProducts, lowRows, presets, productsCsv, productsView } from './explorer';
import { insightsView } from './insights';
import { linesCsv, linesView } from './lines';
import { methodSection } from './method';
import { ALL_PRODUCTS, START, type Explorer, type LineColumn, type SizeColumn, type State, type StoreColumn } from './state';
import { fieldView, marketSection, marketView, storesCsv, tipOf } from './stores';
import { snapshotView } from './top';
import { fullName } from './words';

const LINKS = [['insights', 'Insights'], ['market', 'Market'], ['lines', 'Categories by size'], ['products', 'Products'], ['discounts', 'Discounts'], ['method', 'Method']] as const;
const html = () => `${bar('Competitive pricing', LINKS)}<main class="wn-page"><section id="snapshot" class="wn-top" data-part="snapshot">${snapshotView(START)}</section><section id="insights" data-part="insights">${insightsView(START)}</section>${marketSection(START)}<section id="lines" data-part="lines">${linesView(START)}</section><section id="products" data-part="products">${explorerView(START)}</section>${discountsSection}${methodSection}</main><div class="wn-tip" role="tooltip"></div><div class="wn-toast" role="status"></div>`;

function start(root: HTMLElement, signal: AbortSignal): void {
  let state: State = START;
  startTip(root, signal, (store) => tipOf(store, state.isTaxedIn), byPointer);
  const show = {
    snapshot: () => redraw(root, 'snapshot', snapshotView(state)),
    insights: () => redraw(root, 'insights', insightsView(state)),
    market: () => redraw(root, 'market', marketView(state)),
    field: () => redraw(root, 'field', fieldView(state)),
    lines: () => redraw(root, 'lines', linesView(state)),
    products: () => redraw(root, 'products', explorerView(state)),
    found: () => redraw(root, 'found', productsView(state)),
    low: () => { redraw(root, 'presets', presets(state.low.cap)); redraw(root, 'low', lowRows(state)); },
  };
  const everything = () => [show.snapshot, show.insights, show.market, show.lines, show.products].forEach((draw) => draw());
  const goTo = (section: string) => showPart(root.querySelector(`#${section}`)!);

  const setStores = (change: Partial<State['stores']>) => { state = { ...state, stores: { ...state.stores, ...change } }; show.field(); };
  const setLines = (change: Partial<State['lines']>) => { state = { ...state, lines: { ...state.lines, ...change } }; show.lines(); };
  const setFound = (change: Partial<Explorer>) => { state = { ...state, explorer: { ...state.explorer, page: 0, open: '', ...change } }; show.found(); };
  const explore = (explorer: Partial<Explorer>) => { state = { ...state, isLow: false, explorer: { ...ALL_PRODUCTS, ...explorer } }; show.products(); goTo('products'); };
  const setLow = (change: Partial<State['low']>) => { state = { ...state, low: { ...state.low, ...change } }; show.low(); };

  const say = startToast(root, signal);

  wire(root, signal, {
    clicks: {
      menu: wireMenu(root, signal),
      go: goTo,
      connect: () => say('In the live report, this opens the store’s Treez settings.'),
      compare: (kind) => { state = { ...state, isFull: kind === 'full', lines: { ...START.lines, isSizes: state.lines.isSizes } }; everything(); },
      tax: (kind) => { state = { ...state, isTaxedIn: kind === 'in', explorer: { ...state.explorer, store: '', page: 0, open: '' } }; everything(); },
      'store-sort': (column) => setStores({ column: column as StoreColumn, isUp: state.stores.column === column ? !state.stores.isUp : column !== 'items' }),
      'no-menu': () => setStores({ isAll: !state.stores.isAll }),
      'store-csv': () => saveCsv('winston-stores.csv', storesCsv(state)),
      'line-view': (view) => setLines({ isSizes: view === 'sizes', category: '', open: '' }),
      'line-category': (category) => setLines({ category, open: '' }),
      'line-sort': (column) => setLines({ column: column as LineColumn, isUp: state.lines.column === column ? !state.lines.isUp : column === 'key' }),
      'size-sort': (column) => setLines({ sizeColumn: column as SizeColumn, isSizeUp: state.lines.sizeColumn === column ? !state.lines.isSizeUp : column === 'category' || column === 'size' }),
      'line-csv': () => saveCsv('winston-categories.csv', linesCsv(state)),
      drill: (key, control) => {
        setLines({ open: state.lines.open === key ? '' : key });
        if (control.matches('.pr-tile')) goTo('lines');
      },
      'sizes-of': (category) => { setLines({ isSizes: true, category }); goTo('lines'); },
      explore: (line) => explore({ line }),
      find: (search) => explore({ search, open: foundProducts({ isTaxedIn: state.isTaxedIn, explorer: ALL_PRODUCTS }).find((match) => fullName(match) === search)!.product.id }),
      product: (id) => setFound({ page: state.explorer.page, open: state.explorer.open === id ? '' : id }),
      'product-page': (step) => setFound({ page: state.explorer.page + Number(step) }),
      'product-csv': () => saveCsv('winston-matched-products.csv', productsCsv(state)),
      'explorer-reset': () => { state = { ...state, explorer: ALL_PRODUCTS }; show.products(); },
      'explorer-view': (view) => { state = { ...state, isLow: view === 'low' }; show.products(); },
      shelf: (store) => setLow({ store: state.low.store === store ? '' : store }),
      'shelf-both': (store) => explore({ store, cap: state.low.cap }),
      'low-cap': (cap) => { root.querySelector<HTMLInputElement>('#low-cap')!.value = cap; setLow({ cap, store: '' }); },
    },
    changes: {
      'explorer-line': (line) => setFound({ line }),
      'explorer-store': (store) => setFound({ store }),
      'explorer-position': (position) => setFound({ position }),
      'explorer-sort': (sort) => setFound({ sort }),
    },
    inputs: {
      'explorer-search': (search) => setFound({ search }),
      'explorer-cap': (cap) => setFound({ cap }),
      'low-cap': (cap) => setLow({ cap, store: '' }),
    },
  });
}

export const pricing: Report = { html, start };
