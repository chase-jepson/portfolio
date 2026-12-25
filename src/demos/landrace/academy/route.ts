import { courses } from './content';
import type { CourseId, Step } from './types';

export type Route =
  | { view: 'home' }
  | { view: 'course'; course: CourseId }
  | { view: 'lesson'; course: CourseId; step: Step };

export const STEPS: readonly Step[] = ['video', 'takeaways', 'workbook', 'quiz'];

export const STEP_LABELS: Readonly<Record<Step, string>> = {
  video: 'Video',
  takeaways: 'Key takeaways',
  workbook: 'Workbook',
  quiz: 'Quiz',
};

const courseAfter = (id: CourseId) => courses[courses.findIndex((course) => course.id === id) + 1];
const stepAfter = (step: Step) => STEPS[STEPS.indexOf(step) + 1];

export function nextRoute(route: Route): Route | null {
  if (route.view !== 'lesson') return null;
  const step = stepAfter(route.step);
  if (step) return { ...route, step };
  const course = courseAfter(route.course);
  return course ? { view: 'course', course: course.id } : { view: 'home' };
}

export function nextLabel(id: CourseId, step: Step): string {
  const next = stepAfter(step);
  if (next) return `Next: ${STEP_LABELS[next]}`;
  const course = courseAfter(id);
  return course ? `Next course: ${course.title}` : 'Back to all courses';
}

export function parentRoute(route: Route): Route | null {
  if (route.view === 'home') return null;
  return route.view === 'lesson' ? { view: 'course', course: route.course } : { view: 'home' };
}
