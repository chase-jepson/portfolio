import { STORES, YOU, menuOf, type Listing } from '../market/menus';
import { bar } from '../shared/chrome';
import { redraw, saveCsv, wire, wireMenu, type Report } from '../shared/report';
import { startTip } from '../shared/tip';
import { COMPARED, at, categoryCounts, inCategory, rangeCounts, sliceOf, typeCounts, type Count, type Slice } from './counts';
import { listRows, listView } from './list';
import { ROWS, fieldTable, marketCsv, marketSection, tipOf } from './market';
import { methodSection } from './method';
import { BRANDS } from './popular';
import { brandChoices, popularRows, popularSection, popularView } from './popularity';
import { START, type Column, type ListView, type PopularView, type State } from './state';
import { compareSection, compareView, rangesSection, rangesView } from './tables';
import { insights, snapshot } from './top';
import { packageOf, rounded, sliceTitle } from './words';

const LINKS = [['insights', 'Insights'], ['market', 'Market'], ['categories', 'Assortment'], ['price-ranges', 'Price ranges'], ['popularity', 'Popularity'], ['method', 'Method']] as const;

const html = () => `${bar('Competitive assortment', LINKS)}<main class="wn-page">${snapshot}${insights}${marketSection(START.market)}${compareSection(START.types)}${rangesSection(START.slice)}${popularSection(START.popular)}${methodSection()}</main>
<dialog class="wn-list" aria-labelledby="list-title" data-part="list"></dialog><div class="wn-tip" role="tooltip"></div>`;

const EVERYONE = 'Your menu and competitor menus · every captured listing in this selection';
const NEIGHBORS = 'Competitor menus · every captured listing in this selection';
const typicalWords = ({ typical, stores }: Count) =>
  `Typical competitor: ${rounded(typical)} items per store, the median across ${stores.length} eligible competitor menus, including stores with no items. The list combines the underlying products across those stores. Choose a store to see its count.`;

function listOf(row: Count, side: string, title: string): Omit<ListView, 'search' | 'store' | 'page'> {
  const nearby = row.listings.filter(({ store }) => row.stores.includes(store));
  if (side === 'yours') return { title, context: `Your menu · ${YOU.name}`, listings: at(row.listings, YOU) };
  if (side === 'typical') return { title, context: typicalWords(row), listings: nearby, stores: row.stores.map(({ id }) => id) };
  if (side === 'carry') return { title, context: NEIGHBORS, listings: nearby };
  return { title, context: EVERYONE, listings: row.listings };
}

function start(root: HTMLElement, signal: AbortSignal): void {
  let state: State = START;
  const dialog = root.querySelector('dialog')!;
  const tip = startTip(root, signal, tipOf);
  const show = {
    market: () => redraw(root, 'market', fieldTable(state.market)),
    types: () => redraw(root, 'types', compareView(state.types)),
    slice: () => redraw(root, 'ranges', rangesView(state.slice)),
    popular: () => redraw(root, 'popular', popularView(state.popular)),
    popularRows: () => redraw(root, 'popular-rows', popularRows(state.popular)),
    listRows: () => redraw(root, 'list-rows', listRows(state.list!)),
  };
  const setMarket = (change: Partial<State['market']>) => { state = { ...state, market: { ...state.market, ...change } }; show.market(); };
  const setTypes = (change: Partial<State['types']>) => { state = { ...state, types: { ...state.types, ...change } }; show.types(); };
  const setSlice = (slice: Slice) => { state = { ...state, slice }; show.slice(); };
  const setPopular = (change: Partial<PopularView>, draw = show.popular) => { state = { ...state, popular: { ...state.popular, page: 0, ...change } }; draw(); };
  const setList = (change: Partial<ListView>) => { state = { ...state, list: { ...state.list!, page: 0, ...change } }; show.listRows(); };

  const openList = (list: Omit<ListView, 'search' | 'store' | 'page'>) => {
    tip.hide();
    state = { ...state, list: { ...list, search: '', store: '', page: 0 } };
    dialog.innerHTML = listView(state.list!);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  };
  const openStore = (id: string, control: HTMLElement) => {
    const store = STORES.find((one) => one.id === id)!;
    if (ROWS.find((row) => row.store === store)!.items === null) return tip.show(control);
    return openList({ title: store.name, context: EVERYONE, listings: menuOf(store) });
  };
  const everythingIn = (category: string) => openList({ title: `${category} · all observed products`, context: EVERYONE, listings: inCategory(category) });
  const openType = (side: string) => (type: string) => {
    const { category } = state.types;
    openList(listOf(typeCounts(category).find(({ name }) => name === type)!, side, `${category} · ${type}`));
  };
  const openCategory = (side: string) => (category: string) => openList(listOf(categoryCounts().find(({ name }) => name === category)!, side, category));
  const openRange = (side: string) => (range: string) => openList(listOf(rangeCounts(state.slice).find(({ name }) => name === range)!, side, `${sliceTitle(state.slice)} · ${range}`));
  const openProduct = (id: string) => {
    const listings: readonly Listing[] = COMPARED.filter(({ product }) => product.id === id);
    const { product } = listings[0]!;
    openList({ title: `${product.name} · ${packageOf(product)}`, context: `${EVERYONE} Grouped by a shared source product ID and package. Other provider listings may remain separate.`, listings });
  };
  const pickBrand = (brand: string) => setPopular({ isProducts: true, brand, search: '', isOpen: false });
  const isUpAtFirst = (column: Column) => column === 'name' || column === 'miles';

  wire(root, signal, {
    clicks: {
      menu: wireMenu(root, signal),
      store: openStore,
      sort: (column) => setMarket({ column: column as Column, isUp: state.market.column === column ? !state.market.isUp : isUpAtFirst(column as Column) }),
      unreadable: () => setMarket({ isAll: !state.market.isAll }),
      'market-reset': () => setMarket(START.market),
      'market-csv': () => saveCsv('competitive-assortment-market.csv', marketCsv(state.market)),
      browse: everythingIn,
      view: (view) => setTypes({ isTypes: view === 'types' }),
      'types-reset': () => setTypes(START.types),
      'category-all': (category) => setTypes({ isTypes: true, category }),
      'category-yours': openCategory('yours'), 'category-typical': openCategory('typical'), 'category-carry': openCategory('carry'),
      'type-all': openType('all'), 'type-yours': openType('yours'), 'type-typical': openType('typical'), 'type-carry': openType('carry'),
      'range-all': openRange('all'), 'range-yours': openRange('yours'), 'range-typical': openRange('typical'), 'range-carry': openRange('carry'),
      'range-reset': () => setSlice(START.slice),
      popular: (tab) => setPopular({ ...START.popular, isProducts: tab === 'products' }),
      'popular-reset': () => setPopular({ ...START.popular, isProducts: state.popular.isProducts }),
      'popular-page': (step) => setPopular({ page: state.popular.page + Number(step) }, show.popularRows),
      brand: pickBrand,
      'brand-yours': (brand) => openList({ title: brand, context: `Your menu · ${YOU.name}`, listings: at(COMPARED, YOU).filter(({ product }) => product.brand === brand) }),
      'brand-off': () => setPopular({ brand: '' }),
      'brand-clear': () => setPopular({ search: '', isOpen: false }),
      'brand-list': () => { setPopular({ isOpen: !state.popular.isOpen, search: '' }); root.querySelector<HTMLElement>('#popular-search')!.focus(); },
      product: openProduct,
      'list-page': (step) => { setList({ page: state.list!.page + Number(step) }); dialog.scrollTop = 0; },
      'list-close': () => dialog.close(),
    },
    changes: {
      'type-category': (category) => setTypes({ category }),
      'range-category': (category) => setSlice(sliceOf(category)),
      'range-type': (type) => setSlice(sliceOf(state.slice.category, type)),
      'range-size': (size) => setSlice({ ...state.slice, size, pack: '' }),
      'range-pack': (pack) => setSlice({ ...state.slice, pack }),
      'popular-category': (category) => setPopular({ category }),
      'popular-yours': (yours) => setPopular({ yours }),
      'list-store': (store) => setList({ store }),
    },
    inputs: {
      list: (search) => setList({ search }),
      popular: (search, box) => {
        if (!state.popular.isProducts && BRANDS.some((brand) => brand.toLowerCase() === search.trim().toLowerCase())) return pickBrand(BRANDS.find((brand) => brand.toLowerCase() === search.trim().toLowerCase())!);
        setPopular({ search, isOpen: !state.popular.isProducts }, show.popularRows);
        if (!state.popular.isProducts) showChoices(box, search);
      },
    },
  });

  function showChoices(box: HTMLElement, search: string): void {
    const picker = box.closest('.wn-picker')!;
    const list = picker.querySelector<HTMLElement>('[role="listbox"]')!;
    list.innerHTML = brandChoices(search);
    list.hidden = false;
    box.setAttribute('aria-expanded', 'true');
    picker.querySelector<HTMLElement>('.wn-picker__clear')!.hidden = search === '';
  }
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  }, { signal });
  root.addEventListener('focusout', (event) => {
    if (!(event.target as Element).closest('.wn-picker')) return;
    setTimeout(() => {
      const picker = root.querySelector('.wn-picker');
      if (signal.aborted || !picker || !state.popular.isOpen || picker.contains(document.activeElement)) return;
      state = { ...state, popular: { ...state.popular, isOpen: false } };
      picker.querySelector<HTMLElement>('[role="listbox"]')!.hidden = true;
      picker.querySelector('input')!.setAttribute('aria-expanded', 'false');
    });
  }, { signal });
  root.addEventListener('keydown', (event) => {
    const picker = (event.target as Element).closest('.wn-picker');
    if (!picker || event.key === 'Tab') return;
    const choices = [...picker.querySelectorAll<HTMLElement>('[role="option"]')];
    const now = choices.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape' && state.popular.isOpen) return setPopular({ isOpen: false });
    const next = { ArrowDown: now + 1, ArrowUp: now - 1 }[event.key];
    if (next === undefined || picker.querySelector<HTMLElement>('[role="listbox"]')!.hidden) return;
    event.preventDefault();
    if (next < 0) picker.querySelector('input')!.focus();
    else choices[Math.min(next, choices.length - 1)]?.focus();
  }, { signal });
}

export const assortment: Report = { html, start };
