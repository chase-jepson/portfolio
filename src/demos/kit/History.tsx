import './css/base.css';
import './css/log.css';

export interface HistoryEntry {
  id: string;
  when: string;
  who: string;
  what: string;
  changes: readonly string[];
}

export const History = ({ entries }: { entries: readonly HistoryEntry[] }) => (
  <ol class="k-log">
    {entries.map((entry) => (
      <li key={entry.id}>
        <p class="k-log__when">
          <time>{entry.when}</time> {entry.who}
        </p>
        <p class="k-log__what">{entry.what}</p>
        <ul>
          {entry.changes.map((change) => <li key={change}>{change}</li>)}
        </ul>
      </li>
    ))}
  </ol>
);
