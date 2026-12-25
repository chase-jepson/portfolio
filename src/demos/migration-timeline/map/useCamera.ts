import { useLayoutEffect, useRef } from 'preact/hooks';
import { fit, keepInView, levelOf, panBy, panTo, zoomAt, type Camera, type Padding } from './camera';
import { WORLD, type Box } from './world';

const DRAG_PX = 5;
const WHEEL_SPEED = 0.01;
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Target { box: Box; padding: () => Padding; maxZoom?: number; minZoom?: number }

export function useCamera(home: () => Target) {
  const frame = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, zoom: 1 });
  const target = useRef<Target | null>(null);

  const view = () => ({ width: frame.current!.clientWidth, height: frame.current!.clientHeight });
  const minZoom = () => fit(WORLD, view(), { top: 8, right: 8, bottom: 8, left: 8 }).zoom;

  const show = (next: Camera, isGliding: boolean) => {
    const box = world.current;
    if (!box) return;
    camera.current = next;
    box.dataset.level = levelOf(next.zoom);
    box.toggleAttribute('data-gliding', isGliding && !isStill());
    box.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.zoom})`;
    box.style.setProperty('--inv', String(1 / next.zoom));
  };
  const lookAt = (next: Target, isGliding = true) => {
    target.current = next;
    show(fit(next.box, view(), next.padding(), next.maxZoom, next.minZoom), isGliding);
  };
  const byHand = (next: Camera, isGliding = false) => {
    target.current = null;
    show(keepInView(next, WORLD, view()), isGliding);
  };
  const uncover = (box: Box, padding: Padding) => {
    const next = panTo(camera.current, box, view(), padding);
    if (next !== camera.current) byHand(next, true);
  };
  const zoom = (factor: number) => {
    const { width, height } = view();
    byHand(zoomAt(camera.current, factor, width / 2, height / 2, minZoom()), true);
  };

  useLayoutEffect(() => {
    const box = frame.current!;
    if (!target.current) lookAt(home(), false);
    const resize = new ResizeObserver(() => {
      if (box.clientWidth > 0 && target.current) lookAt(target.current, false);
    });
    resize.observe(box);

    const pointers = new Map<number, { x: number; y: number }>();
    let travelled = 0;
    const middle = () => {
      const [a, b = a] = [...pointers.values()];
      return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, spread: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (pointers.size === 0) travelled = 0;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    };
    const move = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      if (event.pointerType === 'mouse' && event.buttons === 0) return up(event);
      const before = middle();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const after = middle();
      travelled += Math.hypot(after.x - before.x, after.y - before.y) + Math.abs(after.spread - before.spread);
      if (travelled < DRAG_PX) return;
      if (!box.hasPointerCapture(event.pointerId)) box.setPointerCapture(event.pointerId);
      box.dataset.dragging = '';
      const { left, top } = box.getBoundingClientRect();
      const moved = panBy(camera.current, after.x - before.x, after.y - before.y);
      byHand(before.spread > 0 && after.spread > 0 ? zoomAt(moved, after.spread / before.spread, after.x - left, after.y - top, minZoom()) : moved);
    };
    const up = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      delete box.dataset.dragging;
    };
    const click = (event: MouseEvent) => {
      if (travelled < DRAG_PX || event.detail === 0) return;
      event.stopPropagation();
      event.preventDefault();
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const { left, top } = box.getBoundingClientRect();
      byHand(zoomAt(camera.current, Math.exp(-event.deltaY * WHEEL_SPEED), event.clientX - left, event.clientY - top, minZoom()));
    };
    const unscroll = () => box.scrollTo(0, 0);
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('click', click, true);
    box.addEventListener('wheel', wheel, { passive: false });
    box.addEventListener('scroll', unscroll);
    return () => {
      resize.disconnect();
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', up);
      box.removeEventListener('pointercancel', up);
      box.removeEventListener('click', click, true);
      box.removeEventListener('wheel', wheel);
      box.removeEventListener('scroll', unscroll);
    };
  }, []);

  return { frame, world, lookAt, uncover, zoom };
}
