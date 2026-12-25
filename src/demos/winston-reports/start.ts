import { FIRST, REPORTS, type ReportId } from './reports';

export async function startDemo(root: HTMLElement): Promise<void> {
  const frame = root.querySelector<HTMLElement>('[data-report]')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  const problem = root.querySelector<HTMLElement>('[data-problem]')!;
  let running = new AbortController();
  let wanted: ReportId = FIRST;

  (await REPORTS[FIRST].load()).start(frame, running.signal);
  root.dataset.ready = 'true';

  async function show(id: ReportId): Promise<void> {
    wanted = id;
    const report = await REPORTS[id].load().catch(() => null);
    if (wanted !== id) return;
    if (!report) {
      problem.textContent = 'This report did not load. Check your connection and press it again.';
      return;
    }
    problem.textContent = '';
    running.abort();
    running = new AbortController();
    frame.innerHTML = report.html();
    report.start(frame, running.signal);
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.tab === id)));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => void show(tab.dataset.tab as ReportId)));
}
