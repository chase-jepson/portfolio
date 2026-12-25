import type { ReactElement } from 'react';
import { CheckCircleIcon } from './icons';
import { BackButton, Eyebrow, Glow, PrimaryButton } from './parts';
import type { Chapter, Course, Lesson } from './types';

export function CourseView({
  course,
  onBack,
  onStart,
}: {
  course: Course;
  onBack: () => void;
  onStart: () => void;
}): ReactElement {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6 sm:pb-10">
      <BackButton onClick={onBack}>Operations Academy</BackButton>
      <Hero course={course} onStart={onStart} />
      <section aria-labelledby="outcomes" className="mt-8 sm:mt-10">
        <Eyebrow>What you’ll master</Eyebrow>
        <SectionTitle id="outcomes">Outcomes you can defend.</SectionTitle>
        <ul role="list" className="mt-4 grid gap-3 wide:grid-cols-3">
          {course.outcomes.map((outcome) => (
            <li
              key={outcome}
              className="flex items-start gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 text-sm leading-6 text-pretty text-text-primary"
            >
              <CheckCircleIcon className="mt-0.5 size-5 text-mint" />
              {outcome}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="syllabus" className="mt-8 sm:mt-10">
        <Eyebrow>Curriculum</Eyebrow>
        <SectionTitle id="syllabus">The full syllabus.</SectionTitle>
        <ol role="list" className="mt-3">
          {course.chapters.map((chapter, index) => (
            <ChapterRow
              key={chapter.title}
              chapter={chapter}
              part={index + 1}
              openLesson={chapter.hasOpenLesson ? course.lesson : null}
              onStart={onStart}
            />
          ))}
        </ol>
      </section>
    </div>
  );
}

function SectionTitle({ id, children }: { id: string; children: string }): ReactElement {
  return (
    <h2 id={id} className="mt-1.5 text-2xl leading-8 font-semibold tracking-tight text-text-primary">
      {children}
    </h2>
  );
}

function Hero({ course, onStart }: { course: Course; onStart: () => void }): ReactElement {
  const size: [count: number, unit: string][] = [
    [course.lessonCount, 'lessons'],
    [course.hours, 'hours'],
    [course.chapters.length, 'chapters'],
  ];
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-elevated">
      <Glow />
      <div className="relative flex flex-col gap-4 px-4 py-5 sm:p-8 wide:flex-row wide:items-start wide:justify-between wide:gap-8 tall:p-10">
        <div className="flex max-w-3xl flex-col gap-2.5 sm:gap-3">
          <Eyebrow>Elective</Eyebrow>
          <h1
            tabIndex={-1}
            className="text-[1.75rem] leading-8 font-semibold tracking-tight text-balance text-text-primary sm:text-4xl sm:leading-11 tall:text-5xl tall:leading-14"
          >
            {course.title}
          </h1>
          <p className="text-sm leading-6 text-pretty text-text-secondary sm:text-base sm:leading-7 max-sm:order-last">
            {course.summary}
          </p>
          <p data-testid="course-size" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-5 text-text-muted sm:gap-x-5">
            {size.map(([count, unit], index) => (
              <span key={unit} className="flex items-center gap-x-3 whitespace-nowrap sm:gap-x-5">
                {index > 0 ? (
                  <span aria-hidden="true" className="max-[20rem]:hidden">
                    •
                  </span>
                ) : null}
                <span>
                  <span className="font-semibold text-text-primary tabular-nums">{count}</span> {unit}
                </span>
              </span>
            ))}
          </p>
          <div className="sm:hidden">
            <BeginCourse onStart={onStart} />
          </div>
        </div>
        <div className="shrink-0 max-sm:hidden">
          <BeginCourse onStart={onStart} />
        </div>
      </div>
    </div>
  );
}

function BeginCourse({ onStart }: { onStart: () => void }): ReactElement {
  return (
    <div className="flex flex-col items-start gap-2 wide:items-end">
      <PrimaryButton onClick={onStart}>Begin course</PrimaryButton>
      <p className="text-xs leading-4 text-text-muted">One lesson is open here</p>
    </div>
  );
}

function ChapterRow({
  chapter,
  part,
  openLesson,
  onStart,
}: {
  chapter: Chapter;
  part: number;
  openLesson: Lesson | null;
  onStart: () => void;
}): ReactElement {
  const { title, lessonCount } = chapter;
  return (
    <li className="border-b border-border py-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <p className="text-xs leading-5 font-medium tracking-wider whitespace-nowrap text-text-muted uppercase tabular-nums sm:tracking-[0.18em]">
          Part {String(part).padStart(2, '0')}
        </p>
        <h3 className="text-base leading-6 font-semibold text-text-primary max-sm:col-span-2 max-sm:row-start-2 sm:text-lg">
          {title}
        </h3>
        <p className="flex flex-wrap gap-x-1.5 text-xs leading-5 whitespace-nowrap text-text-muted tabular-nums max-sm:justify-end sm:gap-x-2">
          <span>
            {lessonCount} {lessonCount === 1 ? 'lesson' : 'lessons'}
          </span>
          <span aria-hidden="true">•</span>
          <span className={openLesson ? 'text-mint' : ''}>{openLesson ? 'One lesson open' : 'In Landrace Ops'}</span>
        </p>
      </div>
      {openLesson ? (
        <div className="mt-3 flex flex-col gap-3 rounded-[var(--radius-card)] border border-mint/30 bg-bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="flex max-w-2xl flex-col gap-1">
            <p className="text-[15px] leading-5 font-medium text-pretty text-text-primary">{openLesson.title}</p>
            <p className="text-[13px] leading-5 text-pretty text-text-secondary">{openLesson.summary}</p>
            <p className="text-xs leading-5 text-text-muted">{openLesson.minutesInFull} min in the full course</p>
          </div>
          <div className="shrink-0">
            <PrimaryButton onClick={onStart}>Start lesson</PrimaryButton>
          </div>
        </div>
      ) : null}
    </li>
  );
}
