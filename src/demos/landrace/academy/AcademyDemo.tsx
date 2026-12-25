import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as PressEvent, type ReactElement } from 'react';
import { isPlainClick } from '../app/visitor';
import { CourseView } from './CourseView';
import { HomeView } from './HomeView';
import { LessonView } from './LessonView';
import { courses } from './content';
import { nextRoute, parentRoute, type Route } from './route';
import { isSamePress, type Press } from './same-press';
import type { CourseId } from './types';

const HOME: Route = { view: 'home' };

export function AcademyDemo(): ReactElement {
  const [route, setRoute] = useState<Route>(HOME);
  const [openedLessons, setOpenedLessons] = useState<ReadonlySet<CourseId>>(new Set());
  const root = useRef<HTMLElement>(null);
  const isFirstView = useRef(true);
  const lastPress = useRef<Press | null>(null);
  const openedBy = useRef<Press | null>(null);

  function show(next: Route | null): void {
    if (!next) return;
    if (next.view === 'lesson') setOpenedLessons((opened) => new Set([...opened, next.course]));
    openedBy.current = lastPress.current;
    setRoute(next);
  }

  function onPress(event: PressEvent<HTMLElement>): void {
    const press = event.detail === 0 ? null : { at: event.timeStamp, x: event.clientX, y: event.clientY };
    if (press && isSamePress(openedBy.current, press)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastPress.current = press;
  }

  useEffect(() => {
    if (root.current) root.current.dataset.ready = 'true';
  }, []);

  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>('[data-demo-bar] a[aria-current="page"]');
    const goHome = (event: MouseEvent) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      show(HOME);
    };
    link?.addEventListener('click', goHome);
    return () => link?.removeEventListener('click', goHome);
  }, []);

  const viewKey = route.view === 'home' ? 'home' : `${route.view} ${route.course}`;
  useLayoutEffect(() => {
    if (isFirstView.current) {
      isFirstView.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    root.current?.querySelector<HTMLElement>('h1:not([hidden] *)')?.focus({ preventScroll: true });
  }, [viewKey]);

  const openCourse = route.view === 'course' ? courses.find(({ id }) => id === route.course) : undefined;
  return (
    <main ref={root} onClickCapture={onPress}>
      {route.view === 'home' ? (
        <HomeView courses={courses} onOpen={(id) => show({ view: 'course', course: id })} />
      ) : null}
      {openCourse ? (
        <CourseView
          key={openCourse.id}
          course={openCourse}
          onBack={() => show(parentRoute(route))}
          onStart={() => show({ view: 'lesson', course: openCourse.id, step: 'video' })}
        />
      ) : null}
      {courses
        .filter(({ id }) => openedLessons.has(id))
        .map((course) => (
          <LessonView
            key={course.id}
            course={course}
            step={route.view === 'lesson' && route.course === course.id ? route.step : null}
            onStep={(step) => show({ view: 'lesson', course: course.id, step })}
            onNext={() => show(nextRoute(route))}
            onBack={() => show(parentRoute(route))}
          />
        ))}
    </main>
  );
}
