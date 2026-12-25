import { useEffect, useRef, useState } from 'preact/hooks';
import type { Job, JobStatus } from '../data/jobs';
import { isActiveJob } from '../logic/store';
import { IconButton } from '../../kit/Button';
import { IconSync } from '../../kit/icons';
import { pageOf } from '../../kit/logic/pages';
import { Pages } from '../../kit/Pages';
import { Search } from '../../kit/Search';
import { Empty, Table, type Column } from '../../kit/Table';
import { fullTime } from './words';

const PAGE_SIZE = 20;

const COLORS: Record<JobStatus, string> = {
  Queued: '#fbf1cf', 'In Progress': '#fcc8a2', Completed: '#dbf5b3', Failed: '#f1d9d9', Skipped: '#f0f0f0',
};

const COLUMNS: Column<Job>[] = [
  { key: 'type', label: 'Job Type', width: 'var(--j-type)', phone: 'hide', cell: ({ type }) => type },
  { key: 'user', label: 'User Name', width: 'var(--j-user)', phone: 'hide', cell: ({ user }) => user },
  { key: 'start', label: 'Start Time', width: 'var(--j-time)', phone: 'hide', cell: ({ start }) => start },
  { key: 'complete', label: 'Complete Time', width: 'var(--j-time)', phone: 'hide', cell: ({ complete }) => complete },
  { key: 'products', label: 'Products', width: 'var(--j-number)', align: 'center', cell: ({ products }) => products },
  { key: 'before', label: 'Before', width: 'var(--j-name)', overflow: 'cut', phone: 'title', cell: ({ before, after }) => <span>{before}<span class="b-arrow"> → {after}</span></span> },
  { key: 'after', label: 'After', width: 'var(--j-name)', overflow: 'cut', phone: 'hide', cell: ({ after }) => after },
  { key: 'progress', label: 'Progress', width: 'var(--j-number)', align: 'center', cell: ({ progress }) => `${Math.round(progress * 100)}%` },
  { key: 'status', label: 'Status', width: 'var(--j-status)', phone: 'corner', cell: ({ status }) => <span class="k-pill" style={{ backgroundColor: COLORS[status] }}>{status}</span> },
];

function showRow(row: HTMLElement) {
  const box = [...document.querySelectorAll<HTMLElement>('.b-list > .k-table-wrap, .k-app__main')].find(
    (each) => each.contains(row) && each.scrollHeight > each.clientHeight + 1 && getComputedStyle(each).overflowY !== 'visible',
  );
  if (!box) return;
  const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
  box.scrollTop += offset - box.clientHeight / 2;
}

export function Jobs({ jobs }: { jobs: readonly Job[] }) {
  const list = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [updated, setUpdated] = useState(() => fullTime(new Date()));
  const query = search.trim().toLowerCase();
  const found = jobs.filter(({ before, after, type, user }) => [before, after, type, user].some((text) => text.toLowerCase().includes(query)));
  const { rows, page: current, count } = pageOf(found, page, PAGE_SIZE);
  const running = jobs.find(({ status }) => status === 'In Progress');
  const isLine = jobs.filter(isActiveJob).length > 1;

  useEffect(() => setUpdated(fullTime(new Date())), [jobs]);
  useEffect(() => {
    if (!running || !isLine) return;
    const row = list.current!.querySelectorAll<HTMLElement>('tbody tr')[rows.indexOf(running)];
    if (row) showRow(row);
  }, [running?.id]);

  return (
    <>
      <div class="b-updated">
        <span>Last Updated {updated}</span>
        <IconButton label="Refresh" isGreen onClick={() => setUpdated(fullTime(new Date()))}><IconSync size={18} /></IconButton>
      </div>
      <div class="k-table-tools b-tools b-tools--jobs">
        <span class="k-results k-results--black">{found.length} Jobs</span>
        <Search label="Search jobs" isWide value={search} onChange={(text) => { setSearch(text); setPage(1); }} />
      </div>
      <div class="b-list b-list--jobs" ref={list}>
        <Table
          label="Reassignment jobs"
          columns={COLUMNS}
          rows={rows}
          rowKey={({ id }) => String(id)}
          rowName={({ before }) => before}
          empty={<Empty title="No jobs found"><p>Try another name.</p></Empty>}
        />
      </div>
      <div class="b-pages"><Pages page={current} count={count} onPage={setPage} /></div>
    </>
  );
}
