export interface Action {
  label: string;
  to: string;
}

export interface Step {
  status: string;
  tone?: 'stop' | 'ok';
  parts: Readonly<Record<string, string>>;
  texts: Readonly<Record<string, string>>;
  actions: readonly Action[];
  controls?: Readonly<Record<string, string>>;
}

export interface Scene {
  start: string;
  steps: Readonly<Record<string, Step>>;
}

const exits = ({ actions, controls = {} }: Step) => [...actions.map(({ to }) => to), ...Object.values(controls)];

export const stepAfter = (scene: Scene, at: string, to: string) => (exits(scene.steps[at]!).includes(to) ? to : at);

export function reachable(scene: Scene): string[] {
  const visit = (seen: readonly string[], at: string): readonly string[] =>
    seen.includes(at) ? seen : exits(scene.steps[at]!).reduce(visit, [...seen, at]);
  return [...visit([], scene.start)];
}
