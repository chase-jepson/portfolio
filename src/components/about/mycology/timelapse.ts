import { isCalm } from '../lazy';
import { BLOCK, TOTAL_MS, fruit, grow, momentAt, random, type Moment, type Mushroom, type Spot } from './growth';

const VIEW = { width: 920, height: 500 } as const;
const AT = { x: 60, y: 200 } as const;
const SEED = 11;
const SPOTS: readonly Spot[] = [
  { x: 130, y: 170 },
  { x: 330, y: 80 },
  { x: 520, y: 200 },
  { x: 690, y: 100 },
];
const IN_VIEW = 0.6;
const FLECKS = ['#8a6442', '#54381f', '#a07a52'];

const layer = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });

function paintSoil(ctx: CanvasRenderingContext2D): void {
  const shade = ctx.createLinearGradient(0, AT.y, 0, AT.y + BLOCK.height);
  shade.addColorStop(0, '#77543a');
  shade.addColorStop(1, '#573a26');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.roundRect(AT.x, AT.y, BLOCK.width, BLOCK.height, 22);
  ctx.fill();
  const rand = random(SEED * 977);
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = FLECKS[i % FLECKS.length]!;
    ctx.fillRect(AT.x + 10 + rand() * (BLOCK.width - 24), AT.y + 10 + rand() * (BLOCK.height - 20), 4 + rand() * 8, 2 + rand() * 3);
  }
  ctx.globalAlpha = 1;
}

function paintMushroom(ctx: CanvasRenderingContext2D, { x, size, lean }: Mushroom, t: number): void {
  if (t <= 0) return;
  const height = 104 * t;
  const open = 0.35 + 0.65 * t;
  const top = { x: lean * height, y: -height };
  ctx.save();
  ctx.translate(AT.x + x, AT.y + 6);
  ctx.scale(size, size);

  const stem = ctx.createLinearGradient(-10, 0, 12, 0);
  stem.addColorStop(0, '#fbf4e4');
  stem.addColorStop(1, '#d9c8a8');
  ctx.fillStyle = stem;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-6, top.y * 0.5, top.x - 6, top.y);
  ctx.lineTo(top.x + 6, top.y);
  ctx.quadraticCurveTo(8, top.y * 0.5, 11, 0);
  ctx.fill();

  ctx.translate(top.x, top.y);
  ctx.rotate(lean * 0.6);
  ctx.scale(open, open);
  ctx.fillStyle = '#7d4f31';
  ctx.beginPath();
  ctx.ellipse(0, 2, 45, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const cap = ctx.createRadialGradient(-14, -34, 4, 0, -10, 62);
  cap.addColorStop(0, '#eab98a');
  cap.addColorStop(0.55, '#c98a5a');
  cap.addColorStop(1, '#94592f');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.moveTo(-46, 2);
  ctx.bezierCurveTo(-46, -54, 46, -54, 46, 2);
  ctx.quadraticCurveTo(0, 13, -46, 2);
  ctx.fill();
  ctx.restore();
}

export function initTimelapse(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d')!;
  const mushrooms = fruit(SEED);
  const { segments } = grow(SEED, SPOTS);
  const total = segments.length / 6;
  let scale = 1;
  let now: Moment = momentAt(isCalm() ? TOTAL_MS : 0, mushrooms);
  let block = layer(1, 1);
  let threads = 0;

  const addThreads = (upTo: number) => {
    const b = block.getContext('2d')!;
    b.lineCap = 'round';
    for (; threads < upTo; threads++) {
      const o = threads * 6;
      const width = segments[o + 4]!;
      b.strokeStyle = `rgba(250,246,234,${0.32 + width * 0.16})`;
      b.lineWidth = width;
      b.beginPath();
      b.moveTo(AT.x + segments[o]!, AT.y + segments[o + 1]!);
      b.lineTo(AT.x + segments[o + 2]!, AT.y + segments[o + 3]!);
      b.stroke();
    }
  };

  const draw = () => {
    addThreads(Math.floor(total * now.threads));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    mushrooms.forEach((mushroom, i) => paintMushroom(ctx, mushroom, now.risen[i]!));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(block, 0, 0);
  };

  const fit = () => {
    const { width } = canvas.getBoundingClientRect();
    if (width === 0) return;
    scale = (width * Math.min(2, devicePixelRatio || 1)) / VIEW.width;
    canvas.width = Math.round(VIEW.width * scale);
    canvas.height = Math.round(VIEW.height * scale);
    block = layer(canvas.width, canvas.height);
    const b = block.getContext('2d')!;
    b.setTransform(scale, 0, 0, scale, 0, 0);
    paintSoil(b);
    threads = 0;
    draw();
  };

  const show = (ms: number) => {
    now = momentAt(ms, mushrooms);
    draw();
    if (now.isOver) canvas.dataset.over = '';
  };

  const play = () => {
    if (isCalm()) return show(TOTAL_MS);
    const start = performance.now();
    const tick = (time: number) => {
      show(time - start);
      if (!now.isOver) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  new ResizeObserver(fit).observe(canvas);
  fit();
  if (now.isOver) canvas.dataset.over = '';
  else {
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        watcher.disconnect();
        play();
      },
      { threshold: IN_VIEW },
    );
    watcher.observe(canvas);
  }
  canvas.dataset.ready = '';
}
