import type { Job, JobStatus } from '../data/jobs';

const TOP = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'];
const SECOND = ['Products', 'Prices', 'Price Update', 'Brands', 'Attributes', 'Classifications', 'Subcategories', 'Categories', 'Job Status'];
const COLORS: Partial<Record<JobStatus, string>> = { Completed: 'v1-pill v1-pill--done', 'In Progress': 'v1-pill v1-pill--runs' };

const RAIL = [
  'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  'M12 12a4 4 0 100-8 4 4 0 000 8zM5 21c0-8 14-8 14 0',
  'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5',
  'M4 3v18h17M9 17v-5M14 17V8M19 17V5',
  'M4 5h16v12H9l-5 4z',
  'M3 5v7l8 8 7-7-8-8zM14 5l7 7-5 6M7 9h.01',
  'M3 6h7l2 3h9v11H3z',
  'M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
];

export function FirstVersion({ jobs }: { jobs: readonly Job[] }) {
  return (
    <div class="v1">
      <div class="v1-rail" aria-hidden="true">
        {RAIL.map((path) => <svg key={path} viewBox="0 0 24 24"><path d={path} /></svg>)}
      </div>
      <div class="v1-page">
        <div class="v1-top" aria-hidden="true">
          <b>Wickerby</b>
          {TOP.map((label) => <span key={label} class={label === 'Manage' ? 'is-on' : undefined}>{label}</span>)}
          <i>Sandbox</i>
        </div>
        <div class="v1-tabs" aria-hidden="true">
          {SECOND.map((label) => <span key={label} class={label === 'Job Status' ? 'is-on' : undefined}>{label}</span>)}
        </div>
        <main class="v1-body" tabIndex={0} aria-label="Job Status, first version">
          <h1>Job Status</h1>
          <p>Track the progress of your reassignment jobs</p>
          <div class="v1-card">
            <table>
              <thead>
                <tr>{['Job Type', 'Start Time', 'Complete Time', 'Products', 'Before', 'After', 'Status'].map((label) => <th key={label} scope="col">{label}</th>)}</tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.type}</td>
                    <td data-label="Start">{job.start || '-'}</td>
                    <td data-label="Complete">{job.complete || '-'}</td>
                    <td data-label="Products">{job.products}</td>
                    <td data-label="Before">{job.before}</td>
                    <td data-label="After">{job.after}</td>
                    <td><span class={COLORS[job.status] ?? 'v1-pill'}>{job.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      </div>
    </div>
  );
}
