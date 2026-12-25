import { isCalm } from '../lazy';
import { HOLDS, POSES, REST, between, figure, poseIndexOfHold, type Pose } from './route';

const MOVE_MS = 720;
const BUTTON_TEXT = ['Climb to the first hold', 'Next hold', 'Next hold', 'To the top', 'Climb down and start again'];

export function initClimb(wall: SVGSVGElement): void {
  const section = wall.closest('section')!;
  const limbs = wall.querySelector<SVGPathElement>('[data-limbs]')!;
  const torso = wall.querySelector<SVGPathElement>('[data-torso]')!;
  const head = wall.querySelector<SVGCircleElement>('[data-head]')!;
  const holds = [...wall.querySelectorAll<SVGGElement>('[data-hold]')];
  const steps = [...section.querySelectorAll<HTMLElement>('[data-step]')];
  const button = section.querySelector<HTMLButtonElement>('[data-climb]')!;

  let reached = -1;
  let pose: Pose = REST;
  let isMoving = false;

  const draw = (next: Pose) => {
    const { torso: body, limbs: d, head: point } = figure(next);
    torso.setAttribute('d', body);
    limbs.setAttribute('d', d);
    head.setAttribute('cx', point.x.toFixed(1));
    head.setAttribute('cy', point.y.toFixed(1));
    pose = next;
  };

  const showText = (hold: number) => {
    steps.forEach((step) => step.toggleAttribute('data-current', Number(step.dataset.step) === hold));
    holds.forEach((g, i) => g.toggleAttribute('data-next', i === reached + 1));
    button.textContent = BUTTON_TEXT[reached + 1]!;
  };

  const move = (to: Pose) =>
    new Promise<void>((resolve) => {
      if (isCalm()) {
        draw(to);
        resolve();
        return;
      }
      const from = pose;
      const start = performance.now();
      const frame = (now: number) => {
        const t = Math.min(1, (now - start) / MOVE_MS);
        draw(between(from, to, t));
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

  const climbTo = async (target: number) => {
    if (isMoving) return;
    isMoving = true;
    while (reached < target) {
      const hold = reached + 1;
      const first = hold === 0 ? 0 : poseIndexOfHold(hold - 1) + 1;
      for (let i = first; i <= poseIndexOfHold(hold); i++) await move(POSES[i]!);
      reached = hold;
      showText(reached);
    }
    isMoving = false;
  };

  const startAgain = async () => {
    if (isMoving) return;
    isMoving = true;
    await move(REST);
    reached = -1;
    showText(-1);
    isMoving = false;
  };

  holds.forEach((g, i) =>
    g.addEventListener('click', () => {
      if (i > reached) void climbTo(i);
      else showText(i);
    }),
  );
  button.addEventListener('click', () => {
    if (reached === HOLDS.length - 1) void startAgain();
    else void climbTo(reached + 1);
  });
  showText(-1);
  const watcher = new IntersectionObserver((entries) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    watcher.disconnect();
    wall.toggleAttribute('data-seen', true);
  }, { threshold: 0.6 });
  watcher.observe(wall);
  wall.setAttribute('data-ready', '');
}
