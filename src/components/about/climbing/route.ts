export interface Point {
  x: number;
  y: number;
}

export const WALL = { width: 420, height: 640 } as const;

export const BODY = {
  upperArm: 42,
  forearm: 40,
  thigh: 50,
  shin: 48,
  shoulder: 14,
  hip: 10,
  torso: 70,
  head: 15,
  neck: 9,
} as const;

export const ARM = BODY.upperArm + BODY.forearm;
export const LEG = BODY.thigh + BODY.shin;

export interface Hold {
  grade: string;
  at: Point;
  color: string;
}

export const HOLDS: readonly Hold[] = [
  { grade: 'START', at: { x: 150, y: 445 }, color: '#4f9a7f' },
  { grade: 'V2', at: { x: 262, y: 350 }, color: '#dba431' },
  { grade: 'V3', at: { x: 150, y: 250 }, color: '#c04a30' },
  { grade: 'V4', at: { x: 240, y: 135 }, color: '#3f73ad' },
];

export const CHIPS: readonly Point[] = [
  { x: 100, y: 590 },
  { x: 205, y: 600 },
  { x: 160, y: 520 },
  { x: 250, y: 540 },
  { x: 262, y: 430 },
  { x: 175, y: 335 },
];

export interface Pose {
  shoulders: Point;
  hands: readonly [Point, Point];
  feet: readonly [Point, Point];
}

const p = (x: number, y: number): Point => ({ x, y });
const [start, v2, v3, v4] = HOLDS.map(({ at }) => at);
const onTop = (hold: Point, dx: number) => p(hold.x + dx, hold.y - 4);

export const REST: Pose = {
  shoulders: p(205, 468),
  hands: [p(190, 540), p(222, 540)],
  feet: [p(194, 630), p(218, 630)],
};

export const POSES: readonly Pose[] = [
  { shoulders: p(150, 500), hands: [onTop(start, -18), onTop(start, 18)], feet: [CHIPS[0]!, CHIPS[1]!] },
  { shoulders: p(200, 400), hands: [onTop(start, -18), onTop(v2, -4)], feet: [CHIPS[2]!, CHIPS[3]!] },
  { shoulders: p(200, 305), hands: [onTop(v3, -4), onTop(v2, -4)], feet: [onTop(start, 0), CHIPS[4]!] },
  { shoulders: p(208, 200), hands: [onTop(v3, -4), onTop(v4, 14)], feet: [CHIPS[5]!, onTop(v2, 8)] },
  { shoulders: p(240, 200), hands: [onTop(v4, -14), onTop(v4, 14)], feet: [CHIPS[5]!, onTop(v2, 8)] },
];

export const poseIndexOfHold = (hold: number) => (hold < HOLDS.length - 1 ? hold : POSES.length - 1);

export const hips = (shoulders: Point): Point => p(shoulders.x, shoulders.y + BODY.torso);

export function joints(pose: Pose) {
  const h = hips(pose.shoulders);
  return {
    shoulders: [p(pose.shoulders.x - BODY.shoulder, pose.shoulders.y), p(pose.shoulders.x + BODY.shoulder, pose.shoulders.y)] as const,
    hips: [p(h.x - BODY.hip, h.y), p(h.x + BODY.hip, h.y)] as const,
  };
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function bend(from: Point, to: Point, first: number, second: number, side: -1 | 1): Point {
  const d = Math.min(distance(from, to), first + second - 1e-6);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const cos = (first * first + d * d - second * second) / (2 * first * d || 1);
  const turn = Math.acos(Math.max(-1, Math.min(1, cos))) * side;
  return p(from.x + first * Math.cos(angle - turn), from.y + first * Math.sin(angle - turn));
}

const mix = (a: Point, b: Point, t: number) => p(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const LIFT = 14;

function withinReach(joint: Point, end: Point, reach: number): Point {
  const d = distance(joint, end);
  return d <= reach ? end : mix(joint, end, reach / d);
}

export function between(from: Pose, to: Pose, t: number): Pose {
  const shoulders = mix(from.shoulders, to.shoulders, ease(t));
  const { shoulders: shoulderPoints, hips: hipPoints } = joints({ ...from, shoulders });
  const reach = ease(Math.min(1, t / 0.85));
  const step = ease(Math.max(0, (t - 0.15) / 0.85));
  const travel = (a: Point, b: Point, k: number, joint: Point, length: number) => {
    if (a.x === b.x && a.y === b.y) return a;
    const point = mix(a, b, k);
    return withinReach(joint, p(point.x, point.y - Math.sin(Math.PI * k) * LIFT), length - 0.5);
  };
  return {
    shoulders,
    hands: [0, 1].map((i) => travel(from.hands[i]!, to.hands[i]!, reach, shoulderPoints[i]!, ARM)) as [Point, Point],
    feet: [0, 1].map((i) => travel(from.feet[i]!, to.feet[i]!, step, hipPoints[i]!, LEG)) as [Point, Point],
  };
}

export function figure(pose: Pose): { torso: string; limbs: string; head: Point } {
  const { shoulders, hips: hipPoints } = joints(pose);
  const elbows = [0, 1].map((i) => bend(shoulders[i]!, pose.hands[i]!, BODY.upperArm, BODY.forearm, i === 0 ? 1 : -1));
  const knees = [0, 1].map((i) => bend(hipPoints[i]!, pose.feet[i]!, BODY.thigh, BODY.shin, i === 0 ? -1 : 1));
  const f = (point: Point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  const limb = (a: Point, b: Point, c: Point) => `M${f(a)}L${f(b)}L${f(c)}`;
  const torso = `M${f(shoulders[0])}L${f(shoulders[1])}L${f(hipPoints[1])}L${f(hipPoints[0])}Z`;
  const limbs = [
    ...[0, 1].map((i) => limb(shoulders[i]!, elbows[i]!, pose.hands[i]!)),
    ...[0, 1].map((i) => limb(hipPoints[i]!, knees[i]!, pose.feet[i]!)),
  ].join('');
  return { torso, limbs, head: p(pose.shoulders.x, pose.shoulders.y - BODY.neck - BODY.head) };
}
