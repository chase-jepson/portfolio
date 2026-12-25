import { describe, expect, test } from 'vitest';
import { courses } from '../../../src/demos/landrace/academy/content';
import { STEPS, nextLabel, nextRoute, parentRoute, type Route } from '../../../src/demos/landrace/academy/route';
import type { CourseId, Step } from '../../../src/demos/landrace/academy/types';

const HOME: Route = { view: 'home' };
const course = (id: CourseId): Route => ({ view: 'course', course: id });
const lesson = (id: CourseId, step: Step): Route => ({ view: 'lesson', course: id, step });
const IDS = courses.map(({ id }) => id);

test('a lesson has four steps, in the order a visitor takes them', () => {
  expect(STEPS).toEqual(['video', 'takeaways', 'workbook', 'quiz']);
});

describe('Next', () => {
  test.each(IDS)('goes from step to step in %s', (id) => {
    expect(nextRoute(lesson(id, 'video'))).toEqual(lesson(id, 'takeaways'));
    expect(nextRoute(lesson(id, 'takeaways'))).toEqual(lesson(id, 'workbook'));
    expect(nextRoute(lesson(id, 'workbook'))).toEqual(lesson(id, 'quiz'));
  });

  test('goes from a quiz to the next course', () => {
    expect(nextRoute(lesson('operational-analytics', 'quiz'))).toEqual(course('retail-strategy'));
    expect(nextRoute(lesson('retail-strategy', 'quiz'))).toEqual(course('compliance-mastery'));
  });

  test('goes home from the last quiz', () => {
    expect(nextRoute(lesson('compliance-mastery', 'quiz'))).toEqual(HOME);
  });

  test('its label names the place where it leads', () => {
    const labels = (id: CourseId) => STEPS.map((step) => nextLabel(id, step));
    const inLesson = ['Next: Key takeaways', 'Next: Workbook', 'Next: Quiz'];
    expect(labels('operational-analytics')).toEqual([...inLesson, 'Next course: Retail Strategy']);
    expect(labels('retail-strategy')).toEqual([...inLesson, 'Next course: Compliance Mastery']);
    expect(labels('compliance-mastery')).toEqual([...inLesson, 'Back to all courses']);
  });

  test('does not exist outside a lesson', () => {
    expect(nextRoute(HOME)).toBeNull();
    for (const id of IDS) expect(nextRoute(course(id))).toBeNull();
  });
});

describe('Back', () => {
  test.each(IDS)('goes up one level at a time in %s', (id) => {
    for (const step of STEPS) expect(parentRoute(lesson(id, step))).toEqual(course(id));
    expect(parentRoute(course(id))).toEqual(HOME);
  });

  test('does not exist at the top', () => {
    expect(parentRoute(HOME)).toBeNull();
  });
});
