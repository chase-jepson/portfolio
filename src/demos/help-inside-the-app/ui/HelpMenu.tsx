import { useLayoutEffect, useRef } from 'preact/hooks';
import '../../kit/css/help.css';
import { DrawingPage, DrawingPlay, DrawingPointer } from '../../kit/drawings';
import { MENUS, MODULE_ORDER, TOUR_TASK, type ModuleId } from '../logic/menus';
import type { Action } from '../logic/story';
import { Layer } from './Layer';
import { scrollIntoBox } from './scroll';

interface HelpProps {
  tell: (action: Action) => void;
}

export function HelpMenu({ module, isHinted, tell }: HelpProps & { module: ModuleId; isHinted?: boolean }) {
  const { name, tasks } = MENUS[module];
  const tourRow = useRef<HTMLTableRowElement>(null);
  useLayoutEffect(() => {
    if (tourRow.current) scrollIntoBox(tourRow.current, 'nearest');
  }, [isHinted]);
  return (
    <Layer class={tasks.length > 8 ? 'k-help hd-help hd-menu hd-menu--long' : 'k-help hd-help hd-menu'} label={`Welcome to ${name}`} onClose={() => tell({ type: 'close' })}>
      <h3>Welcome to {name}</h3>
      <p class="hd-help__intro">This page contains all training resources for the {name} module. To explore other modules, click the All Resources button.</p>
      <p><b>Click the icons to access specific resources:</b></p>
      <ul class="k-help__key" role="list">
        <li><DrawingPointer />Launch a quick in-app guide</li>
        <li><DrawingPlay />Watch a training video</li>
        <li><DrawingPage />View a help center article</li>
      </ul>
      <table>
        <thead>
          <tr>{['Task', 'Guide', 'Video', 'Article'].map((column) => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody>
          {tasks.map(({ name: task, video }) => (
            <tr key={task} ref={task === TOUR_TASK ? tourRow : undefined} class={isHinted && task === TOUR_TASK ? 'is-hinted' : undefined}>
              <td>{task}</td>
              <td><button type="button" class="k-help__go" aria-label={`Launch guide: ${task}`} onClick={() => tell({ type: 'guide', task })}><DrawingPointer /></button></td>
              <td><button type="button" class="k-help__go" aria-label={`Watch video: ${task}`} onClick={() => tell({ type: 'video', module, video })}><DrawingPlay /></button></td>
              <td><button type="button" class="k-help__go" aria-label={`Read article: ${task}`} onClick={() => tell({ type: 'article' })}><DrawingPage /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" class="k-overlay-btn k-overlay-btn--outline k-help__all" onClick={() => tell({ type: 'all-resources' })}>All Resources</button>
    </Layer>
  );
}

export const ModulePicker = ({ tell }: HelpProps) => (
  <Layer class="k-help hd-help hd-picker" label="Welcome to Treez Help" onClose={() => tell({ type: 'close' })}>
    <h3>Welcome to Treez Help</h3>
    <p>Select a module to view all of its training resources.</p>
    <div class="hd-picker__grid">
      {MODULE_ORDER.map((module) => (
        <button key={module} type="button" class="hd-big-button hd-big-button--lift" onClick={() => tell({ type: 'menu', module })}>{MENUS[module].name}</button>
      ))}
    </div>
  </Layer>
);

export const VideoPanel = ({ module, video, tell }: HelpProps & { module: ModuleId; video: string }) => (
  <Layer class="k-help hd-help hd-video" label={`Video: ${video}`} onClose={() => tell({ type: 'close' })}>
    <div class="hd-video__screen">
      <DrawingPlay />
      <strong>{video}</strong>
      <span>My training video played here. It stays at Treez.</span>
    </div>
    <div class="hd-video__buttons">
      <button type="button" class="hd-small-button hd-small-button--outline" onClick={() => tell({ type: 'all-resources' })}>All Resources</button>
      <button type="button" class="hd-small-button hd-small-button--outline hd-video__module" onClick={() => tell({ type: 'menu', module })}>{MENUS[module].name}</button>
      <button type="button" class="hd-small-button" onClick={() => tell({ type: 'next-video' })}>Next</button>
      <button type="button" class="hd-small-button hd-small-button--plain" onClick={() => tell({ type: 'close' })}>Done</button>
    </div>
  </Layer>
);
