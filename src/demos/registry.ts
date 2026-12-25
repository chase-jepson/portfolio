export type DemoSpec =
  | { kind: 'iframe'; src: string; phoneSrc?: string; title: string }
  | { kind: 'placeholder' };

const own = import.meta.glob<{ spec: DemoSpec }>('./*/spec.ts', { eager: true });
const ownSpecs = Object.fromEntries(
  Object.entries(own).map(([path, { spec }]) => [path.split('/')[1], spec]),
);

export const demos: Record<string, DemoSpec> = {
  ...ownSpecs,
  landrace: {
    kind: 'iframe',
    src: '/demos/landrace/academy/',
    title: 'Landrace Ops demo',
  },
  'use-ai': {
    kind: 'iframe',
    src: '/demos/use-ai/',
    title: 'Use AI widget demo (invented data)',
  },
  chido: { kind: 'iframe', src: '/demos/chido/', title: 'Chido Güey web demo' },
  corc: {
    kind: 'iframe',
    src: '/demos/corc/',
    phoneSrc: '/demos/corc/phone/',
    title: 'Corc the Cyborg: scripted agent grid',
  },
};

export function resolveDemo(
  key: string,
  slug: string,
): { src: string; phoneSrc?: string; title: string } {
  const spec = demos[key];
  if (!spec) throw new Error(`unknown demo key: ${key}`);
  if (spec.kind === 'placeholder') {
    return { src: `/demos/placeholder/${slug}/`, title: `${slug} demo (coming soon)` };
  }
  const { kind, ...demo } = spec;
  return demo;
}
