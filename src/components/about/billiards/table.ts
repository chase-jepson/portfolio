import { isCalm } from '../lazy';
import {
  FRAME,
  POCKETS,
  R,
  TABLE,
  aim,
  bestPocket,
  isMoving,
  outcomeOf,
  plannedAngle,
  rack,
  shoot,
  step,
  type Outcome,
  type Table,
  type Vec,
} from './physics';
import { RACKS } from './racks';

const RAIL = 44;
const FULL = { width: TABLE.width + 2 * RAIL, height: TABLE.height + 2 * RAIL };
const DEAD_PULL = 22;
const FULL_PULL = 300;
const DEGREE = Math.PI / 180;
const POWER_STEP = 0.05;
const DEFAULT_POWER = 0.55;
const MISSES_BEFORE_HELP = 2;
const COLORS = { white: '#f6f1e6', red: '#c8452d', cloth: '#2f6b58', rail: '#5a3a24', pocket: '#15100d' };

const SAY: Record<Outcome, (tries: number) => string> = {
  clean: (tries) => (tries === 1 ? 'Clean, on the first try. You’ve done this before.' : `In, on try ${tries}. That counts.`),
  both: () => 'It went in, and so did the white one. Classic.',
  scratch: () => 'Scratch. It happens to all of us.',
  'no-contact': () => 'Missed the red ball. The table forgives you.',
  close: () => 'So close. Go again.',
  miss: () => 'Not that time. Go again.',
};

export function initTable(stage: HTMLElement): void {
  const canvas = stage.querySelector('canvas')!;
  const grab = stage.querySelector<HTMLElement>('[data-grab]')!;
  const section = stage.closest('section')!;
  const say = section.querySelector<HTMLElement>('[data-shot]')!;
  const again = section.querySelector<HTMLButtonElement>('[data-again]')!;
  const show = section.querySelector<HTMLButtonElement>('[data-show]')!;
  const next = section.querySelector<HTMLButtonElement>('[data-next]')!;
  const ctx = canvas.getContext('2d')!;
  const portrait = matchMedia('(max-width: 600px)');

  let layout = 0;
  let table: Table = rack(RACKS[0]!.white, RACKS[0]!.red);
  let angle = 0;
  let power = DEFAULT_POWER;
  let pull: number | null = null;
  let isAiming = false;
  let tries = 0;
  let misses = 0;
  let wasShown = false;
  let frame = 0;
  let toScreen = new DOMMatrix();

  const white = () => table.balls[0];
  const OFF_LINE = 9 * DEGREE;
  const pointAtRed = () => {
    const [w, r] = table.balls;
    angle = Math.atan2(r.y - w.y, r.x - w.x) + OFF_LINE;
  };

  const fit = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const isTall = portrait.matches;
    const scale = (isTall ? width / FULL.height : width / FULL.width) * dpr;
    toScreen = isTall
      ? new DOMMatrix().scale(scale).translate(RAIL + TABLE.height, RAIL).rotate(90)
      : new DOMMatrix().scale(scale).translate(RAIL, RAIL);
    draw();
  };

  const toTable = (event: PointerEvent): Vec => {
    const box = canvas.getBoundingClientRect();
    const dpr = canvas.width / box.width;
    const point = toScreen.inverse().transformPoint(new DOMPoint((event.clientX - box.left) * dpr, (event.clientY - box.top) * dpr));
    return { x: point.x, y: point.y };
  };

  const placeGrab = () => {
    const box = canvas.getBoundingClientRect();
    const dpr = canvas.width / box.width;
    const point = toScreen.transformPoint(new DOMPoint(white().x, white().y));
    grab.style.transform = `translate(${canvas.offsetLeft + point.x / dpr}px, ${canvas.offsetTop + point.y / dpr}px)`;
    grab.hidden = white().pocket !== null || isMoving(table);
  };

  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const drawTable = () => {
    ctx.fillStyle = COLORS.rail;
    ctx.beginPath();
    ctx.roundRect(-RAIL, -RAIL, FULL.width, FULL.height, 34);
    ctx.fill();
    const cloth = ctx.createRadialGradient(TABLE.width / 2, TABLE.height / 2, 60, TABLE.width / 2, TABLE.height / 2, TABLE.width * 0.7);
    cloth.addColorStop(0, '#367a64');
    cloth.addColorStop(1, '#285c4b');
    ctx.fillStyle = cloth;
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    ctx.fillStyle = '#e9d8b6';
    for (let i = 1; i < 8; i++) if (i !== 4) [-RAIL / 2, TABLE.height + RAIL / 2].forEach((y) => disc((TABLE.width * i) / 8, y, 3.2, '#e9d8b6'));
    for (let i = 1; i < 4; i++) [-RAIL / 2, TABLE.width + RAIL / 2].forEach((x) => disc(x, (TABLE.height * i) / 4, 3.2, '#e9d8b6'));
    POCKETS.forEach((p) => disc(p.x, p.y, 31, COLORS.pocket));
  };

  const drawBall = (x: number, y: number, color: string, size = 1) => {
    const r = R * size;
    disc(x + 3, y + 5, r + 1, 'rgba(0,0,0,.28)');
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    shade.addColorStop(0, '#fff');
    shade.addColorStop(0.18, color);
    shade.addColorStop(1, color === COLORS.white ? '#c9c1b2' : '#7d2414');
    disc(x, y, r, shade);
  };

  const drawAim = (isLined: boolean) => {
    const w = white();
    if (w.pocket !== null || isMoving(table) || table.balls[1].pocket !== null) return;
    const line = aim(table, angle);
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    if (isLined) drawLines(w, dir, line);
    drawCue(w);
  };

  const drawLines = (w: Vec, dir: Vec, line: ReturnType<typeof aim>) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-12, -12, TABLE.width + 24, TABLE.height + 24);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 11]);
    ctx.beginPath();
    ctx.moveTo(w.x + dir.x * (R + 4), w.y + dir.y * (R + 4));
    ctx.lineTo(line.ghost.x - dir.x * R, line.ghost.y - dir.y * R);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(line.ghost.x, line.ghost.y, R, 0, Math.PI * 2);
    ctx.stroke();
    if (line.hits && line.redPath) {
      const red = table.balls[1];
      const isIn = line.pocket !== null;
      ctx.strokeStyle = isIn ? '#ffe2a8' : 'rgba(255,226,168,.6)';
      ctx.lineWidth = isIn ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(red.x + line.redPath.x * (R + 4), red.y + line.redPath.y * (R + 4));
      ctx.lineTo(red.x + line.redPath.x * 220, red.y + line.redPath.y * 220);
      ctx.stroke();
      if (isIn) {
        const pocket = POCKETS[line.pocket!]!;
        ctx.strokeStyle = '#ffe2a8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(pocket.x, pocket.y, 36, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawCue = (w: Vec) => {
    const back = R + 10 + Math.min(pull ?? 0, FULL_PULL) * 0.35;
    const length = 560;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(angle);
    const wood = ctx.createLinearGradient(-back, 0, -back - length, 0);
    wood.addColorStop(0, '#f1e4c8');
    wood.addColorStop(0.03, '#d9b27a');
    wood.addColorStop(0.7, '#a8743f');
    wood.addColorStop(1, '#3b2414');
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(-back, -4);
    ctx.lineTo(-back - length, -8);
    ctx.lineTo(-back - length, 8);
    ctx.lineTo(-back, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(toScreen);
    drawTable();
    drawAim(isAiming || document.activeElement === canvas);
    const [w, r] = table.balls;
    if (r.pocket === null) drawBall(r.x, r.y, COLORS.red);
    if (w.pocket === null) drawBall(w.x, w.y, COLORS.white);
    placeGrab();
    describe();
  }

  const pocketName = (index: number) => {
    const point = toScreen.transformPoint(new DOMPoint(POCKETS[index]!.x, POCKETS[index]!.y));
    const third = (value: number, size: number, names: readonly [string, string, string]) =>
      value < size / 3 ? names[0] : value > (size * 2) / 3 ? names[2] : names[1];
    const row = third(point.y, canvas.height, ['top', 'middle', 'bottom']);
    const column = third(point.x, canvas.width, ['left', 'middle', 'right']);
    return row === 'middle' ? `${column} side` : `${row} ${column}`;
  };
  function describe() {
    const line = aim(table, angle);
    const where = !line.hits
      ? 'The white ball would miss the red ball.'
      : line.pocket !== null
        ? `The red ball would go into the ${pocketName(line.pocket)} pocket.`
        : 'The red ball would go toward a cushion.';
    const degrees = Math.round(((angle / DEGREE) % 360 + 360) % 360) % 360;
    canvas.setAttribute('aria-valuenow', String(degrees));
    canvas.setAttribute('aria-valuetext', `Aim ${degrees} degrees, power ${Math.round(power * 100)}%. ${where}`);
  }

  const finish = () => {
    const outcome = outcomeOf(table);
    const isIn = outcome === 'clean';
    if (!isIn) misses += 1;
    say.textContent = wasShown && isIn ? 'That’s the line: aim the white ball at the ghost ball, where it touches the red one.' : SAY[outcome](tries);
    next.hidden = !isIn;
    show.hidden = isIn || misses < MISSES_BEFORE_HELP || white().pocket !== null;
    if (white().pocket !== null || table.balls[1].pocket !== null) again.textContent = 'Set it up again';
    pointAtRed();
    draw();
  };

  const roll = () => {
    if (isCalm()) {
      while (isMoving(table)) table = step(table);
      finish();
      return;
    }
    let last = performance.now();
    let spare = 0;
    const tick = (now: number) => {
      spare += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (spare >= FRAME) {
        table = step(table);
        spare -= FRAME;
      }
      draw();
      if (isMoving(table)) frame = requestAnimationFrame(tick);
      else finish();
    };
    frame = requestAnimationFrame(tick);
  };

  let shownShot: ReturnType<typeof setTimeout> | undefined;

  const take = (shotAngle: number, shotPower: number) => {
    clearTimeout(shownShot);
    if (isMoving(table) || white().pocket !== null || table.balls[1].pocket !== null) return;
    tries += 1;
    angle = shotAngle;
    table = shoot(table, shotAngle, shotPower);
    say.textContent = 'Rolling…';
    roll();
  };

  const setUp = (index: number) => {
    clearTimeout(shownShot);
    cancelAnimationFrame(frame);
    layout = index % RACKS.length;
    table = rack(RACKS[layout]!.white, RACKS[layout]!.red);
    tries = 0;
    misses = 0;
    wasShown = false;
    power = DEFAULT_POWER;
    pointAtRed();
    say.textContent = 'Your shot.';
    show.hidden = true;
    next.hidden = true;
    draw();
  };

  const startAim = (event: PointerEvent) => {
    if (isMoving(table)) return;
    if (white().pocket !== null || table.balls[1].pocket !== null) return setUp(layout);
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    isAiming = true;
    moveAim(event);
  };
  const moveAim = (event: PointerEvent) => {
    if (!isAiming) return;
    const point = toTable(event);
    const w = white();
    const dx = w.x - point.x;
    const dy = w.y - point.y;
    const distance = Math.hypot(dx, dy);
    pull = Math.max(0, distance - R);
    if (distance > R) angle = Math.atan2(dy, dx);
    power = Math.min(1, Math.max(0, (pull - DEAD_PULL) / (FULL_PULL - DEAD_PULL)));
    draw();
  };
  const endAim = () => {
    if (!isAiming) return;
    isAiming = false;
    const shotPower = power;
    const isShot = (pull ?? 0) > DEAD_PULL;
    pull = null;
    if (isShot) take(angle, shotPower);
    else draw();
    power = isShot ? DEFAULT_POWER : power;
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return;
    startAim(event);
  });
  grab.addEventListener('pointerdown', startAim);
  for (const target of [canvas, grab]) {
    target.addEventListener('pointermove', moveAim);
    target.addEventListener('pointerup', endAim);
    target.addEventListener('pointercancel', () => {
      isAiming = false;
      pull = null;
      draw();
    });
  }

  canvas.addEventListener('keydown', (event) => {
    const fine = event.shiftKey ? 0.2 : 1;
    const turn: Record<string, number> = { ArrowLeft: -fine, ArrowRight: fine };
    if (event.key in turn) angle += turn[event.key]! * DEGREE;
    else if (event.key === 'ArrowUp') power = Math.min(1, power + POWER_STEP);
    else if (event.key === 'ArrowDown') power = Math.max(0.1, power - POWER_STEP);
    else if (event.key === 'Enter' || event.key === ' ') take(angle, power);
    else return;
    event.preventDefault();
    draw();
  });
  canvas.addEventListener('focus', draw);
  canvas.addEventListener('blur', draw);

  again.addEventListener('click', () => setUp(layout));
  const keepFocus = ({ detail }: MouseEvent) => {
    if (detail === 0) canvas.focus({ preventScroll: true });
  };
  next.addEventListener('click', (event) => {
    setUp(layout + 1);
    keepFocus(event);
  });
  show.addEventListener('click', (event) => {
    setUp(layout);
    keepFocus(event);
    wasShown = true;
    const pocket = bestPocket(table);
    angle = plannedAngle(table, pocket);
    draw();
    show.hidden = true;
    shownShot = setTimeout(() => take(angle, DEFAULT_POWER), isCalm() ? 0 : 700);
  });

  new ResizeObserver(fit).observe(canvas);
  portrait.addEventListener('change', fit);
  fit();
  setUp(0);
  stage.setAttribute('data-ready', '');
}
