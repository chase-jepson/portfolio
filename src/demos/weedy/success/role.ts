import type { Role } from '../ui/role';
import { lists, logic, notifications, placeholders, startWorld } from './logic';
import { accountList, accountPage, labelFor } from './page';

export const success: Role = {
  id: 'success',
  app: 'Customer Success',
  listName: 'Accounts',
  icon: 'account',
  searchIn: 'accounts',
  logic,
  startWorld,
  lists,
  words: placeholders,
  labelFor,
  recordName: (record) => String(record.name),
  notifications,
  listPage: accountList,
  recordPage: accountPage,
};
