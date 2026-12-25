import { html, type Html } from '../salesforce/html';
import { usageChart } from './chart';
import { ACCOUNTS, FALLING, FALL_STARTS, STEADY, shortDate, ticketRows } from './data';
import { PARTS, SHORT, USAGE, percent, stepOf } from './guide';
import { CHECK_LINE, annualRevenue, flag, belowLine, healthScore, monthlyTotal, type Account, type Monthly, type Series } from './model';
import { START, STEPS, type State } from './state';

const number = (value: number) => value.toLocaleString('en-US');
const PAIR: readonly Series[] = ['steady', 'falling'];
const accountOf = { steady: STEADY, falling: FALLING };
const pairHeads = PAIR.map((key) => html`<th scope="col" class="num">${SHORT[key]}</th>`);

function accountsNow({ isFlagged }: State): Account[] {
  return ACCOUNTS.map((account) => (isFlagged && account === FALLING ? flag(FALLING) : account));
}

function accountRow(account: Account, canOpen: boolean): Html {
  const isPair = account.tier === 1;
  const opens = (step: string, label: string, words: string) =>
    isPair && canOpen
      ? html`<button type="button" class="cell-link" data-action="${step}" aria-label="${label}">${words}</button>`
      : words;
  return html`<tr class="${isPair ? 'is-pair' : ''}" data-account="${account.name}">
    <th scope="row">${account.name}</th>
    <td>${opens('value', `Tier ${account.tier}. See what ${account.name} is worth`, `Tier ${account.tier}`)}</td>
    <td class="num wide">${number(annualRevenue(account.monthly))}</td>
    <td class="wide risk-start">${account.rating}</td>
    <td class="risk-start-phone">${opens('risk', `${account.band}. See why for ${account.name}`, account.band)}</td>
    <td class="num">${healthScore(account.parts).toFixed(1)}</td>
  </tr>`;
}

function accountTable(accounts: readonly Account[], canOpen: boolean): Html {
  return html`<table class="domo-table accounts">
    <thead>
      <tr class="groups" aria-hidden="true"><td></td><td>Value</td><td class="wide"></td><td class="wide risk-start">Risk</td><td class="risk-start-phone"><span class="narrow">Risk</span></td><td></td></tr>
      <tr><th scope="col">Account Name</th><th scope="col">Tier</th><th scope="col" class="num wide">ARR</th>
        <th scope="col" class="wide risk-start">Churn Risk</th><th scope="col" class="risk-start-phone">Health</th><th scope="col" class="num">Score</th></tr>
    </thead>
    <tbody>${accounts.map((account) => accountRow(account, canOpen))}</tbody>
  </table>`;
}

function filterCard(name: string, label: string, options: readonly (readonly [string, string])[], value: string): Html {
  return html`<label class="card filter"><span>${label}</span>
    <select data-control="${name}" aria-label="${label}">${options.map(
      ([id, words]) => html`<option value="${id}" ${id === value ? html`selected` : ''}>${words}</option>`,
    )}</select></label>`;
}

export function dashboardRows(state: State): Account[] {
  const shown = state.isBelowLine ? belowLine(accountsNow(state)) : accountsNow(state);
  return shown.filter(({ tier }) => !state.tier || String(tier) === state.tier);
}

function dashboard(state: State): Html {
  const shown = dashboardRows(state);
  const tiers = [['', 'All'], ['1', 'Tier 1'], ['2', 'Tier 2'], ['3', 'Tier 3']] as const;
  const scores = [['', 'All'], ['below', `Below ${CHECK_LINE}`]] as const;
  return html`<div class="filters">
      ${filterCard('tier', 'Account Tier', tiers, state.tier)}
      ${filterCard('line', 'Health Score', scores, state.isBelowLine ? 'below' : '')}
    </div>
    <section class="card"><h3>Customer Health Score</h3>
      ${shown.length > 0
        ? accountTable(shown, true)
        : html`<p class="empty">No accounts match these filters. <button type="button" class="cell-link" data-action="clear">Show all</button></p>`}
      ${state.isBelowLine ? html`<p class="note">${CHECK_LINE} is the line we used to check lost customers.</p>` : ''}
      <p class="note">ARR is annual recurring revenue, in invented units. I assigned the health labels by hand.</p>
    </section>`;
}

const MONTHLY: readonly { id: keyof Monthly; name: string; source: string }[] = [
  { id: 'live', name: 'Live subscriptions', source: 'Salesforce' },
  { id: 'booked', name: 'Booked subscriptions', source: 'Salesforce' },
  { id: 'payments', name: 'Payments revenue', source: 'Treez Pay' },
];

function value(): Html {
  const most = Math.max(...PAIR.map((key) => monthlyTotal(accountOf[key].monthly)));
  const cells = (read: (account: Account) => string) => PAIR.map((key) => html`<td class="num">${read(accountOf[key])}</td>`);
  return html`<section class="card"><h3>Account Tiers</h3><p class="sub">Last month, by source</p>
      <div class="mixes">${PAIR.map((key) => {
        const { monthly } = accountOf[key];
        return html`<div class="mix"><b>${SHORT[key]}</b><span class="mix-bar">${MONTHLY.map(
          ({ id }) => html`<i class="${id}" style="width:${(monthly[id] / most) * 100}%"></i>`,
        )}</span></div>`;
      })}</div>
      <table class="domo-table">
        <thead><tr><th scope="col">Input</th><th scope="col" class="wide">Dataset</th>${pairHeads}</tr></thead>
        <tbody>
          ${MONTHLY.map(({ id, name, source }) => html`<tr><th scope="row"><i class="key ${id}"></i>${name}<small class="narrow">${source}</small></th><td class="wide">${source}</td>${cells(({ monthly }) => number(monthly[id]))}</tr>`)}
          <tr class="total"><th scope="row">Monthly total</th><td class="wide"></td>${cells(({ monthly }) => number(monthlyTotal(monthly)))}</tr>
          <tr class="total"><th scope="row">ARR, times 12</th><td class="wide"></td>${cells(({ monthly }) => number(annualRevenue(monthly)))}</tr>
          <tr class="grand"><th scope="row">Account Tier</th><td class="wide"></td>${cells(({ tier }) => `Tier ${tier}`)}</tr>
        </tbody>
      </table>
      <p class="note">Invented units. The director of customer success set the tier lines.</p>
    </section>`;
}

function risk({ samePart }: State): Html {
  return html`<section class="card"><h3>Category Scores</h3><p class="sub">Each part, from 1 to 10</p>
      <div class="part-heads" aria-hidden="true"><span></span>${PAIR.map((key) => html`<span>${SHORT[key]}</span>`)}</div>
      <ul class="parts">${PARTS.map(({ id, name, source }) => {
        const points = PAIR.map((key) => accountOf[key].parts[id]);
        const action = id === 'business' ? 'usage' : 'same';
        return html`<li><button type="button" class="part ${samePart === id ? 'is-same' : ''}" data-action="${action}" data-part-id="${id}"
          aria-label="${name}, from ${source}. ${SHORT.steady} ${points[0]}, ${SHORT.falling} ${points[1]}">
          <span class="part-name"><span>${name}</span><small>${source}</small></span>
          ${points.map((point, i) => html`<span class="meter"><i class="${PAIR[i]}" style="width:${point * 10}%"></i><b>${point}</b></span>`)}
        </button></li>`;
      })}</ul>
      <p class="part-total"><span>Health Score</span>${PAIR.map((key) => html`<b>${healthScore(accountOf[key].parts).toFixed(1)}</b>`)}</p>
      <p class="note">Sample points, counted equally. The real score weighed them differently.</p>
    </section>`;
}

function usage({ picked }: State): Html {
  return html`<section class="card"><h3>Tickets per Day</h3><p class="sub">Ten-day averages, March to August</p>
      ${usageChart(picked)}
      <div class="picks" role="group" aria-label="Pick an account">${PAIR.map((key) => {
        const { prior, last, change } = USAGE[key];
        return html`<button type="button" class="pick ${key}" data-action="pick" data-series="${key}" aria-pressed="${picked === key ? 'true' : 'false'}">
          <i></i><b>${SHORT[key]}</b>
          <span>Prior 90 days <em>${number(prior)}</em></span><span>Last 90 days <em>${number(last)}</em></span><strong>${percent(change)}</strong>
        </button>`;
      })}</div>
    </section>`;
}

const EVENTS = [
  { date: FALLING.ratedOn, words: 'Rated No Risk', isLate: false },
  { date: FALL_STARTS, words: 'Sales start to fall', isLate: true },
  { date: ticketRows().at(-1)!.date, words: 'Still rated No Risk', isLate: true },
];

function sourceRows(): Html {
  const rows = ticketRows();
  return html`<div class="sources">
    <section class="card pos"><h3>Point-of-Sale Tickets</h3><p class="sub">${rows.length} daily rows</p>
      <div class="scroll" data-part="scroll" tabindex="0" role="region" aria-label="Daily tickets for both accounts">
        <table class="domo-table"><thead><tr><th scope="col">Date</th>${pairHeads}</tr></thead>
          <tbody>${rows.map(({ date, steady, falling }) => html`<tr class="${date === FALL_STARTS ? 'is-start' : ''}"><th scope="row">${shortDate(date)}</th><td class="num">${steady}</td><td class="num ${date >= FALL_STARTS ? 'is-falling' : ''}">${falling}</td></tr>`)}</tbody>
        </table></div>
    </section>
    <section class="card crm"><h3>Salesforce Accounts</h3><p class="sub">The customer success manager’s rating</p>
      <table class="domo-table"><thead><tr><th scope="col">Account</th><th scope="col">Churn Risk</th><th scope="col">Last rated</th></tr></thead>
        <tbody>${PAIR.map((key) => html`<tr><th scope="row">${SHORT[key]}</th><td>${accountOf[key].rating}</td><td class="${key === 'falling' ? 'is-old' : ''}">${shortDate(accountOf[key].ratedOn)}</td></tr>`)}</tbody>
      </table>
      <ol class="when wide" aria-hidden="true">${EVENTS.map(({ date, words, isLate }) => html`<li class="${isLate ? 'is-late' : ''}"><b>${shortDate(date)}</b>${words}</li>`)}</ol>
    </section>
  </div>`;
}

function missed(state: State): Html {
  const accounts = accountsNow(state);
  const list = belowLine(accounts);
  const left = accounts.filter((account) => !list.includes(account) && account.tier === 1);
  return html`<section class="card follow"><h3>Health Score below ${CHECK_LINE}</h3><p class="sub">${list.length} of ${ACCOUNTS.length} accounts</p>
      ${accountTable(list, false)}</section>
    <section class="card off-list"><h3>Tier 1, above ${CHECK_LINE}</h3>${accountTable(left, false)}
      <label class="switch"><input type="checkbox" role="switch" data-control="flag" ${state.isFlagged ? html`checked` : ''} /> Moonmilk’s customer success manager records a High Risk</label>
      <p class="note">The switch is new for this site.</p></section>`;
}

const VIEWS: Record<State['step'], (state: State) => Html> = {
  dashboard, value, risk, usage, rows: sourceRows, missed,
};

const TRAIL: Partial<Record<State['step'], readonly string[]>> = {
  value: ['Salesforce + Treez Pay', 'Account Tiers'],
  risk: ['Source rows', 'Ticket Usage', 'Category Scores', 'Health Score'],
  usage: ['Source rows', 'Ticket Usage', 'Category Scores', 'Health Score'],
  rows: ['Source rows', 'Ticket Usage', 'Category Scores', 'Health Score'],
};
const LIT: Partial<Record<State['step'], string>> = {
  value: 'Account Tiers', risk: 'Category Scores', usage: 'Ticket Usage', rows: 'Source rows',
};

function pageHead({ step }: State): Html {
  const trail = TRAIL[step];
  return html`<div class="page-head"><div><small>Customer Success Dashboard</small><h2>Customer Health</h2></div>
    ${trail
      ? html`<ol class="trail" aria-label="Datasets, from the source to the result">${trail.map((name) => html`<li ${name === LIT[step] ? html`aria-current="step"` : ''}>${name}</li>`)}</ol>`
      : ''}
    <p class="tag">Reconstructed from notes. Invented data.</p></div>`;
}

export const stepMarkup = (state: State): Html => html`${pageHead(state)}<div class="cards" data-step="${state.step}">${VIEWS[state.step](state)}</div>`;

export function shell(state: State = START): Html {
  const { title, text, go } = stepOf(state);
  return html`<h1 class="sr-only">Customer Health dashboard</h1>
    <div class="tabs" role="tablist" aria-label="From the dashboard to the source">${STEPS.map(
      ({ id, name }, i) => html`<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="stage" aria-selected="${id === state.step ? 'true' : 'false'}" tabindex="${id === state.step ? '0' : '-1'}"><b>${i + 1}</b><span>${name}</span></button>`,
    )}</div>
    <div id="stage" class="stage" role="tabpanel" aria-labelledby="tab-${state.step}">
      <section class="guide" aria-label="Guide">
        <div class="say" role="status"><h2 data-part="title" tabindex="-1">${title}</h2><p data-part="text">${text}</p></div>
        <button type="button" class="go" data-part="go" data-action="${go.action}">${go.label}</button>
      </section>
      <div class="product" data-part="product">${stepMarkup(state)}</div>
    </div>`;
}
