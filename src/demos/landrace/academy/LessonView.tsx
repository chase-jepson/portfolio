import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { StepNav } from './StepNav';
import { BackButton } from './parts';
import { STEPS, STEP_LABELS, nextLabel } from './route';
import { QuizStep } from './steps/QuizStep';
import { TakeawaysStep } from './steps/TakeawaysStep';
import { VideoStep } from './steps/VideoStep';
import { WorkbookStep } from './steps/WorkbookStep';
import type { Course, Step, StepProps } from './types';

const STEP_VIEWS: Readonly<Record<Step, (props: StepProps) => ReactElement>> = {
  video: VideoStep,
  takeaways: TakeawaysStep,
  workbook: WorkbookStep,
  quiz: QuizStep,
};

export interface LessonViewProps {
  course: Course;
  step: Step | null;
  onStep: (step: Step) => void;
  onNext: () => void;
  onBack: () => void;
}

export function LessonView({ course, step, onStep, onNext, onBack }: LessonViewProps): ReactElement {
  const { lesson } = course;
  const panels = useRef<HTMLDivElement>(null);
  const isNextDue = useRef(false);

  function next(): void {
    isNextDue.current = true;
    onNext();
  }

  useLayoutEffect(() => {
    const wasNext = isNextDue.current;
    isNextDue.current = false;
    const panel = panels.current?.querySelector<HTMLElement>(':scope > section:not([hidden])');
    if (!panel) return;
    const rowHeight = panels.current?.previousElementSibling?.clientHeight ?? 0;
    const top = panel.getBoundingClientRect().top + window.scrollY - rowHeight;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
    if (wasNext) panel.focus({ preventScroll: true });
  }, [step]);

  return (
    <div hidden={step === null}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <BackButton onClick={onBack}>{course.title}</BackButton>
          <p className="text-right text-xs leading-4 text-balance text-text-muted tabular-nums max-[20rem]:max-w-24">
            {lesson.minutesInFull} min in the full course
          </p>
        </div>
        <h1
          tabIndex={-1}
          className="mb-1.5 text-lg leading-6 font-semibold tracking-tight text-pretty text-text-primary sm:text-2xl sm:leading-8 tall:mb-3 tall:text-3xl tall:leading-9"
        >
          {lesson.title}
        </h1>
      </div>
      <StepNav current={step} onStep={onStep} />
      <div ref={panels} className="mx-auto max-w-6xl px-4 sm:px-6">
        {STEPS.map((id) => {
          const StepView = STEP_VIEWS[id];
          return (
            <section
              key={id}
              aria-label={STEP_LABELS[id]}
              tabIndex={-1}
              hidden={id !== step}
              className="-mx-3 rounded-[var(--radius-card)] px-3 pt-4 pb-1 -outline-offset-2"
            >
              <StepView lesson={lesson} isActive={id === step} nextLabel={nextLabel(course.id, id)} onNext={next} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
