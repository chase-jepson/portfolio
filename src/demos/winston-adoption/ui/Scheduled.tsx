import { useState } from 'preact/hooks';
import { GROUPS, TASKS, shownTasks, type StarterTask } from '../data/tasks';
import { Icon } from './icons';

interface ScheduledProps {
  onSetUp: (task: StarterTask) => void;
  onNewTask: () => void;
}

const Row = ({ task, onSetUp }: { task: StarterTask; onSetUp: (task: StarterTask) => void }) => (
  <li class="wa-task" data-task={task.id}>
    <div class="wa-task__words">
      <p class="wa-task__top">
        <span class="wa-task__title">{task.title}</span>
        {task.person && <span class="wa-task__person">· {task.person}</span>}
        {task.needsOk && <span class="wa-task__ok">Needs your OK</span>}
      </p>
      <p class="wa-task__when">{task.when}</p>
    </div>
    <button type="button" class="wa-task__setup" aria-label={`Set up ${task.title}`} onClick={() => onSetUp(task)}>Set up</button>
  </li>
);

export function Scheduled({ onSetUp, onNewTask }: ScheduledProps) {
  const [isAll, setAll] = useState(false);
  const shown = shownTasks(TASKS, isAll);
  return (
    <div class="wa-sched">
      <header class="wa-sched__head">
        <div>
          <h1>Scheduled</h1>
          <p>Open a task to see what it does, when it runs, and where the results go.</p>
        </div>
        <button type="button" class="wa-pill" onClick={onNewTask}><Icon name="plus" />New task in chat</button>
      </header>
      {GROUPS.map((group) => {
        const tasks = shown.filter((task) => task.group === group);
        const id = `group-${group.toLowerCase().replaceAll(' ', '-')}`;
        return (
          tasks.length > 0 && (
            <section key={group} class="wa-sched__group" aria-labelledby={id}>
              <h2 id={id}>{group}</h2>
              <ul class="wa-tasks">{tasks.map((task) => <Row key={task.id} task={task} onSetUp={onSetUp} />)}</ul>
            </section>
          )
        );
      })}
      <button type="button" class="wa-more" aria-expanded={isAll} onClick={() => setAll(!isAll)}>
        {isAll ? 'Show fewer' : `Show all ${TASKS.length}`}
      </button>
    </div>
  );
}
