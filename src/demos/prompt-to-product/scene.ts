import type { Action, State } from './store';

export interface SceneProps {
  state: State;
  send: (action: Action) => void;
  minutes: () => number;
}

export interface FirstSceneProps extends SceneProps {
  onPicture: (name: string) => void;
}
