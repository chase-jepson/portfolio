import { LOG_WORDS, pendoLine, type Campaign } from '../data/popups';
import { reportFor, type PopupState } from '../logic/popups';

export function EventLog({ campaign, state }: { campaign: Campaign; state: PopupState }) {
  const report = reportFor(state, campaign.id);
  const events = state.log.filter((entry) => entry.campaign === campaign.id);
  return (
    <section class="wp-log" aria-label="Simulated event log" tabIndex={0}>
      <p class="wp-log__who"><b>Where it ran</b> {campaign.place}</p>
      <h3>Simulated event log</h3>
      <dl data-counts>
        <div><dt>Popup views</dt><dd>{report.views}</dd></div>
        {campaign.counts.map(({ action, label }) => (
          <div key={action} data-count={action}><dt>{label}</dt><dd>{report.count[action] ?? 0}</dd></div>
        ))}
        <div class="wp-log__outside"><dt>{campaign.outside}</dt><dd>not counted here</dd></div>
      </dl>
      <p class="wp-log__pendo" data-pendo>{pendoLine(report)}</p>
      <ol reversed data-events aria-live="polite" aria-relevant="additions">
        {events.map(({ action }, at) => <li key={at}>{LOG_WORDS[action]}</li>).toReversed()}
      </ol>
      <p class="wp-log__small">Rebuilt from the saved popups, on simplified pages. Nothing is sent.</p>
    </section>
  );
}
