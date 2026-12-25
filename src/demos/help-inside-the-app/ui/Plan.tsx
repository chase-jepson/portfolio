import mapUrl from '../map.svg?url';

const USER_TASKS = ['Add a user', 'Edit a User', 'Deactivate a User', 'Activate a User'];

const Sketch = ({ onBuild }: { onBuild: () => void }) => (
  <div class="hd-sketch">
    <span class="hd-sketch__x" aria-hidden="true">x</span>
    <h2>Welcome to Organization Settings</h2>
    <p>This page contains all training resources for the Organization Settings module. To explore other modules, click the <b>All Resources</b> button.</p>
    <p class="hd-sketch__key">Click the icons to access specific resources:<br /><i>🖱️</i>Launch a quick in-app guide<br /><i>▶</i>Watch a training video<br /><i>📄</i>View a help center article</p>
    <table>
      <thead><tr><th>Task</th><th>Guide</th><th>Video</th><th>Article</th></tr></thead>
      <tbody>{USER_TASKS.map((task) => <tr key={task}><td>{task}</td><td>🖱️</td><td>▶</td><td>📄</td></tr>)}</tbody>
    </table>
    <span class="hd-sketch__all">All Resources</span>
    <button type="button" class="hd-sketch__go" aria-label="See what I built from this sketch" onClick={onBuild} />
  </div>
);

const Legend = () => (
  <aside class="hd-legend" aria-label="Words on the map">
    <p>Added for this site</p>
    <dl>
      <div><dt>G/V/A</dt><dd>a guide, a video, or an article</dd></div>
      <div><dt>Module</dt><dd>a part of the product, like Catalog</dd></div>
      <div><dt>Resource Index</dt><dd>a page with a button for each module</dd></div>
    </dl>
  </aside>
);

interface PlanProps {
  isWhole: boolean;
  onToggle: () => void;
  onBuild: () => void;
}

export function Plan({ isWhole, onToggle, onBuild }: PlanProps) {
  return (
    <div class="hd-board">
      {isWhole ? (
        <>
          <div class="hd-board__map" tabIndex={0} role="region" aria-label="The whole map">
            <img
              src={mapUrl}
              width={1400}
              height={1090}
              alt="My map of the help system. The help icon leads to one menu for each part of the product: Organization Settings, Catalog, Discounts and a backup. Each menu leads to its guides, videos and articles. Every guide leads back to its menu, or on to a page with all nine parts, and from there to training courses."
            />
          </div>
          <Legend />
        </>
      ) : (
        <div class="hd-board__close">
          <div>
            <p class="hd-board__label">All Guides Layout</p>
            <Sketch onBuild={onBuild} />
          </div>
          <div class="hd-board__notes">
            <p class="hd-sticky">
              Click the Treez Helper Icon from any screen.<br /><br />
              If user is in a module, a dedicated All Guides guide will load with related content.<br /><br />
              If user is not in a module, the default All Guides will load with links to each module and a button to navigate to the Resource Index.
              <small>Chase Jepson</small>
            </p>
            <p class="hd-sticky hd-sticky--white">
              AG’s will have a table of all related guides, videos, and help articles.<br /><br />
              They will also include a button to navigate to <b>All Resources</b>
              <small>Chase Jepson</small>
            </p>
            <span class="hd-circle">Treez Help Icon</span>
          </div>
        </div>
      )}
      <button type="button" class="hd-board__zoom" onClick={onToggle}>{isWhole ? 'Back to the sketch' : 'See the whole map'}</button>
    </div>
  );
}
