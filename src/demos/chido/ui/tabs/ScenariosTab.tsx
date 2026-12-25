import categories from '../../data/scenario-categories.json';
import { APP_STORE_URL } from '../AppStoreLink.tsx';
import { CardFace } from '../app/CardFace.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { TabProps } from '../app/tabs.ts';
import { scenarioIcon } from './scenario-icons.tsx';

const total = categories.reduce((sum, { count }) => sum + count, 0);

export function ScenariosTab(_: TabProps) {
  return (
    <>
      <ScreenHeader title="Scenarios" />
      <section class="card in-app">
        <span class="badge">In the app</span>
        <h2 class="card-title">{total} scenarios from daily life in the city</h2>
        <p class="card-subtitle">
          Order at a taquería, ride the metro, or get through a trámite. This demo shows the categories. The app
          has the scenarios.
        </p>
        <a class="primary" href={APP_STORE_URL} target="_blank" rel="noopener">
          Get the app <span aria-hidden="true">↗</span>
        </a>
      </section>
      <ul class="card-grid">
        {categories.map(({ name, count }) => (
          <li key={name} class="grid-card">
            <CardFace icon={scenarioIcon(name)} title={name} subtitle={`${count} scenarios`} />
          </li>
        ))}
      </ul>
    </>
  );
}
