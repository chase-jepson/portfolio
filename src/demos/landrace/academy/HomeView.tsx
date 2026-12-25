import type { ReactElement } from 'react';
import { ArrowRightIcon } from './icons';
import { Eyebrow, Glow } from './parts';
import type { Course, CourseId } from './types';

export function HomeView({
  courses,
  onOpen,
}: {
  courses: readonly Course[];
  onOpen: (id: CourseId) => void;
}): ReactElement {
  return (
    <div className="mx-auto flex max-w-6xl flex-col justify-center gap-3 px-4 py-3 sm:gap-3.5 sm:px-6 sm:pt-4 wide:min-h-[calc(100vh-var(--bar-height))] wide:py-6 tall:gap-6">
      <div className="relative sm:overflow-hidden sm:rounded-[var(--radius-card)] sm:border sm:border-border sm:bg-bg-elevated sm:px-6 sm:py-5 tall:px-10 tall:py-12">
        <Glow />
        <div className="relative flex flex-col gap-1.5 tall:gap-3">
          <Eyebrow>Operations Academy</Eyebrow>
          <h1
            tabIndex={-1}
            className="text-2xl leading-7 font-semibold tracking-tight text-balance text-text-primary sm:text-3xl sm:leading-10 tall:text-[2.75rem] tall:leading-13"
          >
            Three courses, one open lesson in each.
          </h1>
          <p className="max-w-3xl text-sm leading-5 text-pretty text-text-secondary sm:text-base sm:leading-6 tall:text-lg tall:leading-7">
            Training for cannabis dispensary teams: a short video, key takeaways, a workbook, and a quiz.
          </p>
        </div>
      </div>
      <ul role="list" className="grid gap-3 wide:grid-cols-3 wide:grid-rows-[repeat(4,auto)] wide:gap-x-4">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} onOpen={() => onOpen(course.id)} />
        ))}
      </ul>
    </div>
  );
}

const BADGE = 'rounded-[var(--radius-pill)] bg-surface-1 px-2 py-0.5 font-mono text-xs leading-4 whitespace-nowrap text-text-secondary';

function CourseCard({ course, onOpen }: { course: Course; onOpen: () => void }): ReactElement {
  return (
    <li
      data-card
      className="group relative grid gap-1.5 overflow-hidden rounded-[var(--radius-card)] border border-border-active bg-bg-elevated px-4 pt-3.5 pb-3 hover:border-mint hover:shadow-[var(--shadow-hover)] sm:gap-2 sm:px-5 sm:pt-5 sm:pb-4 wide:row-span-4 wide:grid-rows-subgrid tall:gap-3 tall:px-6 tall:pt-7 tall:pb-5"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-mint/40 via-mint/10 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg leading-6 font-semibold text-text-primary">
          <button type="button" onClick={onOpen} className="cursor-pointer text-left after:absolute after:inset-0">
            {course.title}
          </button>
        </h2>
        <ArrowRightIcon className="mt-0.5 size-5 text-text-muted group-hover:text-mint" />
      </div>
      <p className="text-sm leading-5 text-pretty text-text-secondary tall:leading-6">{course.sentence}</p>
      <p className="flex flex-wrap gap-2">
        <span className={BADGE}>{course.lessonCount} lessons</span> <span className={BADGE}>{course.hours} hours</span>
      </p>
      <p className="border-t border-border pt-2.5 text-[13px] leading-5 text-pretty text-text-primary max-sm:hidden tall:pt-4">
        <span className="text-mint">Open lesson:</span> {course.lesson.title}
      </p>
    </li>
  );
}
