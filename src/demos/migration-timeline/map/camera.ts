import type { Box } from './world';

export interface Camera { x: number; y: number; zoom: number }
export interface View { width: number; height: number }
export interface Padding { top: number; right: number; bottom: number; left: number }

export const MAX_ZOOM = 1.6;
export const ICONS_FROM = 0.17;
const NAMES_FROM = 0.38;
const KEEP_IN_VIEW = 0.25;

const SHORT_NAMES_FROM = 0.05;
export type Level = 'tiny' | 'far' | 'mid' | 'near';
export const levelOf = (zoom: number): Level => (zoom < SHORT_NAMES_FROM ? 'tiny' : zoom < ICONS_FROM ? 'far' : zoom < NAMES_FROM ? 'mid' : 'near');

export function fit(box: Box, view: View, padding: Padding, maxZoom = MAX_ZOOM, minZoom = 0): Camera {
  const width = Math.max(1, view.width - padding.left - padding.right);
  const height = Math.max(1, view.height - padding.top - padding.bottom);
  const zoom = Math.max(Math.min(width / box.width, height / box.height, maxZoom), minZoom);
  return {
    zoom,
    x: padding.left + Math.max(0, width - box.width * zoom) / 2 - box.x * zoom,
    y: padding.top + Math.max(0, height - box.height * zoom) / 2 - box.y * zoom,
  };
}

const between = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export function zoomAt(camera: Camera, factor: number, x: number, y: number, minZoom: number): Camera {
  const zoom = between(camera.zoom * factor, minZoom, MAX_ZOOM);
  const change = zoom / camera.zoom;
  return { zoom, x: x - (x - camera.x) * change, y: y - (y - camera.y) * change };
}

export const panBy = (camera: Camera, dx: number, dy: number): Camera => ({ ...camera, x: camera.x + dx, y: camera.y + dy });

export function panTo(camera: Camera, box: Box, view: View, padding: Padding): Camera {
  const move = (start: number, end: number, low: number, high: number) => (start < low ? low - start : end > high ? Math.max(high - end, low - start) : 0);
  const [left, top] = [box.x * camera.zoom + camera.x, box.y * camera.zoom + camera.y];
  const dx = move(left, left + box.width * camera.zoom, padding.left, view.width - padding.right);
  const dy = move(top, top + box.height * camera.zoom, padding.top, view.height - padding.bottom);
  return dx === 0 && dy === 0 ? camera : panBy(camera, dx, dy);
}

export function keepInView(camera: Camera, world: Box, view: View): Camera {
  const axis = (offset: number, start: number, length: number, frame: number) =>
    between(offset, frame * KEEP_IN_VIEW - (start + length) * camera.zoom, frame * (1 - KEEP_IN_VIEW) - start * camera.zoom);
  return {
    zoom: camera.zoom,
    x: axis(camera.x, world.x, world.width, view.width),
    y: axis(camera.y, world.y, world.height, view.height),
  };
}
