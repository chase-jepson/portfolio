import { bar, sectionHead } from '../shared/chrome';
import { redraw, saveCsv, wire, wireMenu, type Report } from '../shared/report';
import { showPart } from '../shared/scroll';
import { startToast } from '../shared/toast';
import { filtered, type Filter, type Tab } from './listings';
import { methodView } from './method';
import { overviewView } from './overview';
import { listFound, panelRows, panelView } from './panel';
import { productsCsv, reviewView, rowsView } from './products';
import { NO_FILTER, START, type Panel, type State } from './state';
import { listings } from './words';

const LINKS = [['overview', 'Overview'], ['products', 'Products'], ['method', 'Method']] as const;
const LEDE = 'Review the findings or browse every included menu listing, including products with no issues found in the completed checks. Open Details to inspect photos, full descriptions, attributes, and availability from the same snapshot.';
const html = () => `<div class="au-report"><a class="au-skip" href="#overview">Skip to report</a>${bar('E-Commerce Catalog Audit', LINKS, 'Report sections')}<main class="wn-page"><section id="overview" class="wn-top" data-part="overview">${overviewView('')}</section>
  <section id="products">${sectionHead('Products', 'Product-by-product review', LEDE)}<div data-part="review">${reviewView(START)}</div></section><section id="method" data-part="method">${methodView('')}</section></main>
  <dialog class="au-panel" aria-labelledby="panel-title"></dialog><div class="wn-toast" role="status"></div></div>`;

function start(root: HTMLElement, signal: AbortSignal): void {
  let state: State = START;
  let listTop = 0;
  const panel = root.querySelector('dialog')!;
  const say = startToast(root, signal);

  const showRows = () => redraw(root, 'rows', rowsView(state));
  const showReview = () => {
    const slid = root.querySelector('.au-tabs')!.scrollLeft;
    redraw(root, 'review', reviewView(state));
    const tabs = root.querySelector('.au-tabs')!;
    tabs.scrollLeft = slid;
    const [box, tab] = [tabs.getBoundingClientRect(), tabs.querySelector('[aria-pressed="true"]')!.getBoundingClientRect()];
    if (tab.right > box.right) tabs.scrollLeft += tab.right - box.right + 1;
    if (tab.left < box.left) tabs.scrollLeft -= box.left - tab.left + 1;
  };
  const setFilter = (change: Partial<Filter>, draw = showReview) => { state = { ...state, page: 0, filter: { ...state.filter, ...change } }; draw(); };
  const drawPanel = (top = 0) => {
    panel.innerHTML = panelView(state.panel!, state.store);
    if (!panel.open) panel.showModal();
    panel.scrollTop = top;
    panel.querySelector<HTMLElement>('#panel-title')!.focus({ preventScroll: true });
  };
  const openPanel = (next: Partial<Panel>) => {
    state = { ...state, panel: { list: '', category: '', title: '', search: '', page: 0, product: '', ...next } };
    drawPanel();
  };
  const setPanel = (change: Partial<Panel>) => { state = { ...state, panel: { ...state.panel!, page: 0, ...change } }; redraw(root, 'panel-rows', panelRows(state.panel!, state.store)); panel.querySelector<HTMLButtonElement>('[data-act="panel-export"]')!.disabled = listFound(state.panel!).length === 0; };

  wire(root, signal, {
    clicks: {
      menu: wireMenu(root, signal),
      list: (value) => {
        const [list = '', category = '', title = ''] = value.split('|');
        openPanel({ list, category, title });
      },
      product: (product) => {
        listTop = panel.scrollTop;
        openPanel({ ...(panel.open ? state.panel : {}), product });
      },
      'panel-back': () => { state = { ...state, panel: { ...state.panel!, product: '' } }; drawPanel(listTop); },
      'panel-close': () => panel.close(),
      'panel-page': (step) => setPanel({ page: state.panel!.page + Number(step) }),
      'panel-export': () => {
        const rows = listFound(state.panel!);
        saveCsv('quillfeather-cannabis-listings.csv', productsCsv(rows));
        say(`Exported ${rows.length} store ${rows.length === 1 ? 'listing' : 'listings'}.`);
      },
      tab: (tab) => setFilter({ tab: tab as Tab, finding: '' }),
      'filters-reset': () => setFilter({ ...NO_FILTER }),
      page: (step) => { state = { ...state, page: state.page + Number(step) }; showRows(); showPart(root.querySelector('#products .wn-card')!); },
      export: () => {
        const rows = filtered(state.filter);
        saveCsv('quillfeather-cannabis-ecommerce-products.csv', productsCsv(rows));
        say(`Exported ${rows.length} store ${listings(rows.length).split(' ')[1]}.`);
      },
    },
    changes: {
      store: (store) => {
        const { tab, isAll } = state.filter;
        state = { ...state, store, page: 0, filter: { ...NO_FILTER, tab, isAll } };
        redraw(root, 'overview', overviewView(store));
        redraw(root, 'method', methodView(store));
        showReview();
      },
      'audit-show': (show) => setFilter({ isAll: show === 'all' }, showRows),
      'audit-category': (category) => setFilter({ category }, showRows),
      'audit-finding': (finding) => setFilter({ finding }, showRows),
      'audit-stock': (stock) => setFilter({ stock }, showRows),
      'audit-sort': (sort) => setFilter({ sort }, showRows),
    },
    inputs: {
      'audit-search': (search) => setFilter({ search }, showRows),
      'panel-search': (search) => setPanel({ search }),
    },
  });
  panel.addEventListener('close', () => { state = { ...state, panel: null }; }, { signal });
}

export const audit: Report = { html, start };
