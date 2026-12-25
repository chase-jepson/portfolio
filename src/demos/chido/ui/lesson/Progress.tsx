import { PHASE_LABEL, PHASE_ORDER, type Exercise } from '../../lib/session.ts';

export function Progress({ exercises, index }: { exercises: readonly Exercise[]; index: number }) {
  const segments = PHASE_ORDER.map((type) => ({
    type,
    start: exercises.findIndex((e) => e.type === type),
    count: exercises.filter((e) => e.type === type).length,
  })).filter(({ count }) => count > 0);
  const step = index + 1;
  return (
    <div
      class="progress"
      role="progressbar"
      aria-label="Lesson progress"
      aria-valuemin={1}
      aria-valuemax={exercises.length}
      aria-valuenow={step}
      aria-valuetext={`Card ${step} of ${exercises.length}`}
    >
      {segments.map(({ type, start, count }) => {
        const done = Math.min(Math.max(step - start, 0), count);
        const isActive = exercises[index]?.type === type;
        return (
          <span key={type} class={isActive ? 'segment is-active' : 'segment'} style={{ flexGrow: count }}>
            <span class="track">
              <span class="fill" style={{ transform: `scaleX(${done / count})` }} />
            </span>
            {PHASE_LABEL[type]}
          </span>
        );
      })}
    </div>
  );
}
