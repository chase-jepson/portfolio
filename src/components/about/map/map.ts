import { arc, fit, inFrame, isInView, pick, project, step, swipe, toScreen, toWorld, type Camera, type Point, type Rect } from './camera';
import dots from './dots.json';
import { nextIndex } from '../timeline';
import { CHAPTERS, idOf, placesOf, type Chapter } from './places';
import { VIEWS, type View } from './views';

const DOT_GAP = 6;
const DOT_RADIUS = 1.35;
const TAP_REACH = 32;
const PLAY_AT = 0.3;
const MIN_OUTLINE = 14;

interface Level {
  x0: number;
  y0: number;
  cell: number;
  columns: number;
  rows: (readonly [number, number])[][];
}

const LEVELS: Level[] = dots.levels
  .map(({ rows, ...level }) => ({
    ...level,
    rows: rows.split('|').map((row) => (row ? row.split(' ').map((run) => run.split('.').map(Number) as [number, number]) : [])),
  }))
  .toSorted((a, b) => a.cell - b.cell);

function isLand({ x, y }: Point): boolean {
  for (const { x0, y0, cell, columns, rows } of LEVELS) {
    const column = Math.floor((x - x0) / cell);
    const row = Math.floor((y - y0) / cell);
    if (column < 0 || row < 0 || column >= columns || row >= rows.length) continue;
    return rows[row]!.some(([start, length]) => column >= start && column < start + length);
  }
  return false;
}

const span = (className: string, textContent = '') => Object.assign(document.createElement('span'), { className, textContent });
const place = (element: HTMLElement, { x, y }: Point) => (element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);

function initFrame(frame: HTMLElement, chapter: Chapter, choose: (place: number) => void) {
  const canvas = frame.querySelector('canvas')!;
  const layer = frame.querySelector<HTMLElement>('[data-pins]')!;
  const ctx = canvas.getContext('2d')!;
  const style = getComputedStyle(frame);
  const color = (name: string) => style.getPropertyValue(name).trim();
  const views = VIEWS[chapter.id];
  const places = placesOf(chapter);
  const points = places.map(({ lon, lat }) => project(lon, lat));
  const viewOf = places.map((p) => views.findIndex((view) => view.places.includes(idOf(p))));
  let current = 0;
  let pins: Point[] = [];

  const samePlace = (i: number) => points.findIndex(({ x, y }) => x === points[i]!.x && y === points[i]!.y);
  const marks = places.map((p, i) => {
    if (samePlace(i) !== i) return null;
    const mark = span(`pin ${p.side}`);
    mark.append(span('dot'), span('name', p.name));
    mark.style.setProperty('--turn', String(i));
    layer.append(mark);
    return mark;
  });
  const outlines = views.map(({ title }) => {
    if (!title) return null;
    const [tag, outline] = [span('view-title', title), span('outline')];
    layer.prepend(outline);
    layer.append(tag);
    return { tag, outline };
  });

  const paintLand = (camera: Camera, box: Rect) => {
    ctx.fillStyle = color('--muted');
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    for (let y = box.y + DOT_GAP / 2; y < box.y + box.height; y += DOT_GAP) {
      for (let x = box.x + DOT_GAP / 2; x < box.x + box.width; x += DOT_GAP) {
        if (!isLand(toWorld(camera, { x, y }))) continue;
        ctx.moveTo(x + DOT_RADIUS, y);
        ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  };

  const paintView = ({ title, box: share }: View, camera: Camera, size: { width: number; height: number }) => {
    const box = inFrame(share, size);
    const edge = new Path2D();
    edge.roundRect(box.x, box.y, box.width, box.height, title ? 6 : 0);
    ctx.save();
    ctx.clip(edge);
    if (title) {
      ctx.fillStyle = color('--paper-2');
      ctx.fillRect(box.x, box.y, box.width, box.height);
    }
    paintLand(camera, box);
    ctx.restore();
    if (!title) return;
    ctx.strokeStyle = color('--rule');
    ctx.lineWidth = 1;
    ctx.stroke(edge);
  };

  const drawMoves = (cameras: readonly Camera[]) => {
    if (chapter.id !== 'lived') return;
    const legs = points.slice(1).flatMap((point, i) => {
      const isInside = viewOf[i] === viewOf[i + 1] && viewOf[i]! > 0;
      return [0, ...(isInside ? [viewOf[i]!] : [])].map((view) => {
        const [a, c, b] = arc(toScreen(cameras[view]!, points[i]!), toScreen(cameras[view]!, point));
        const leg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        leg.setAttribute('d', `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`);
        leg.setAttribute('pathLength', '1');
        leg.style.setProperty('--turn', String(i));
        return leg;
      });
    });
    frame.querySelector('[data-moves]')!.replaceChildren(...legs);
  };

  const draw = () => {
    const { width, height } = frame.getBoundingClientRect();
    if (width === 0) return;
    const size = { width: frame.clientWidth, height: frame.clientHeight };
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    const cameras = views.map((view) => fit(view.bounds, inFrame(view.fit, size)));
    views.forEach((view, i) => paintView(view, cameras[i]!, size));
    pins = points.map((point, i) => toScreen(cameras[viewOf[i]!]!, point));
    marks.forEach((mark, i) => mark && place(mark, pins[i]!));
    drawMoves(cameras);
    outlines.forEach((found, i) => {
      if (!found) return;
      const box = inFrame(views[i]!.box, size);
      place(found.tag, { x: box.x + 8, y: box.y + 7 });
      const [a, b] = [{ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y + box.height }].map((corner) =>
        toScreen(cameras[0]!, toWorld(cameras[i]!, corner)),
      );
      const [w, h] = [Math.max(MIN_OUTLINE, b!.x - a!.x), Math.max(MIN_OUTLINE, b!.y - a!.y)];
      Object.assign(found.outline.style, { width: `${w}px`, height: `${h}px` });
      place(found.outline, { x: (a!.x + b!.x - w) / 2, y: (a!.y + b!.y - h) / 2 });
    });
  };

  frame.addEventListener('click', (event) => {
    const box = canvas.getBoundingClientRect();
    const chosen = pick(pins, { x: event.clientX - box.left, y: event.clientY - box.top }, TAP_REACH, current);
    if (chosen !== null) choose(chosen);
  });
  new ResizeObserver(draw).observe(frame);
  draw();

  const light = (index: number) => {
    current = index;
    marks.forEach((mark, i) => mark?.toggleAttribute('data-current', i === samePlace(index)));
    outlines.forEach((found, i) => found?.outline.toggleAttribute('data-current', i === viewOf[index]));
  };
  const play = () => {
    frame.removeAttribute('data-play');
    void frame.offsetWidth;
    frame.setAttribute('data-play', '');
  };
  return { light, play };
}

function initChapter(panel: HTMLElement, chapter: Chapter) {
  const slides = [...panel.querySelectorAll<HTMLElement>('[data-slide]')];
  const items = [...panel.querySelectorAll<HTMLButtonElement>('[data-place]')];
  const show = panel.querySelector<HTMLElement>('[data-show]')!;
  const count = panel.querySelector<HTMLElement>('[data-count]')!;
  const live = panel.querySelector<HTMLElement>('[data-live]')!;
  const placeOf = (index: number) => Number(slides[index]!.dataset.slide);
  const first = slides.findIndex((slide) => slide.hasAttribute('data-current'));
  let current = first;

  const go = (index: number, isSpoken = true) => {
    current = index;
    slides.forEach((slide, i) => slide.toggleAttribute('data-current', i === index));
    items.forEach((item, i) => item.setAttribute('aria-current', String(i === placeOf(index))));
    light(placeOf(index));
    count.textContent = `${index + 1} / ${slides.length}`;
    live.textContent = isSpoken ? `${placesOf(chapter)[placeOf(index)]!.name}, ${index + 1} of ${slides.length}` : '';
  };
  const goToPlace = (wanted: number) => go(slides.findIndex((_, i) => placeOf(i) === wanted));
  const move = (by: number) => go(step(current, by, slides.length));
  const { light, play } = initFrame(panel.querySelector<HTMLElement>('[data-frame]')!, chapter, goToPlace);

  const reveal = () => {
    const slide = slides[current]!;
    const parts = [...slide.querySelectorAll('h4, p, .slide-photo')].map((part) => part.getBoundingClientRect());
    const top = Math.min(...parts.map((part) => part.top));
    const bottom = Math.max(...parts.map((part) => part.bottom));
    const bar = parseFloat(getComputedStyle(slide).scrollMarginTop) || 0;
    if (!isInView(top, bottom, bar, innerHeight)) slide.scrollIntoView({ block: 'start' });
  };
  items.forEach((item, i) =>
    item.addEventListener('click', () => {
      goToPlace(i);
      reveal();
    }),
  );
  panel.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => button.addEventListener('click', () => move(Number(button.dataset.step))));
  panel.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    move(by);
    if (items.includes(document.activeElement as HTMLButtonElement)) items[placeOf(current)]!.focus();
  });
  let from: Point | null = null;
  show.addEventListener('pointerdown', ({ pointerType, clientX, clientY }) => {
    from = pointerType === 'mouse' ? null : { x: clientX, y: clientY };
  });
  show.addEventListener('pointercancel', () => (from = null));
  show.addEventListener('pointerup', ({ clientX, clientY }) => {
    const by = from ? swipe(clientX - from.x, clientY - from.y) : 0;
    from = null;
    if (by) move(by);
  });

  go(first, false);
  return { reopen: () => go(first, false), play };
}

export function initMap(atlas: HTMLElement): void {
  const tabs = [...atlas.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = [...atlas.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  const chapters = panels.map((panel, i) => initChapter(panel, CHAPTERS[i]!));
  const open = (index: number) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    panels.forEach((panel, i) => panel.toggleAttribute('data-open', i === index));
    chapters[index]!.reopen();
    chapters[index]!.play();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => open(i));
    tab.addEventListener('keydown', (event) => {
      const next = nextIndex(i, event.key, tabs.length, true);
      if (next === null) return;
      event.preventDefault();
      open(next);
      tabs[next]!.focus();
    });
  });
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      watcher.disconnect();
      chapters[panels.findIndex((panel) => panel.hasAttribute('data-open'))]!.play();
    },
    { threshold: PLAY_AT },
  );
  watcher.observe(panels[0]!.querySelector('[data-frame]')!);
  atlas.dataset.ready = '';
}
