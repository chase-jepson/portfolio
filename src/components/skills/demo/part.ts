import type { Scene } from './scene';

export const partOf = (scene: Scene) => (name: string) => ({
  'data-part': name,
  'data-state': scene.steps[scene.start]!.parts[name],
});

export const firstTexts = (scene: Scene) => scene.steps[scene.start]!.texts;
