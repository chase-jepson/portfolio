import type { Html } from '../../salesforce/html';
import type { IconName } from '../../salesforce/icons';
import type { Flow, Logic } from '../engine/flow';
import type { Lists } from '../engine/lists';
import type { Values } from '../engine/types';
import type { World } from '../engine/world';
import type { RoleId } from './scenarios';

export interface Role {
  id: RoleId;
  app: string;
  listName: string;
  icon: IconName;
  searchIn: string;
  logic: Logic;
  startWorld(): World;
  lists(flow: Flow): Lists;
  words(flow: Flow): Values;
  labelFor(field: string): string;
  recordName(record: Values): string;
  notifications(world: World): readonly string[];
  listPage(world: World): Html;
  recordPage(world: World, id: string, picked: string | null, details?: Html): Html;
}
