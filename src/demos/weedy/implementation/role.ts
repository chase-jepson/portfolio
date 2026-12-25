import type { Role } from '../ui/role';
import { lists, logic, placeholders, startWorld } from './logic';
import { caseList, casePage, labelFor } from './page';

export const implementation: Role = {
  id: 'implementation',
  app: 'Implementation',
  listName: 'Cases',
  icon: 'case',
  searchIn: 'cases',
  logic,
  startWorld,
  lists,
  words: placeholders,
  labelFor,
  recordName: (record) => String(record.case_name),
  notifications: () => [],
  listPage: caseList,
  recordPage: casePage,
};
