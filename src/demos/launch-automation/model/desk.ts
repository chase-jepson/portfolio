import { addDays } from '../../salesforce/dates';
import { ACCEPTED_AT_FIRST, DATES, STORE, type MigrationStatus, type RequestStatus } from '../data/story';
import type { RequestType } from '../data/requests';

export interface Desk {
  request: Request | null;
  salesforce: {
    requestStatus: string | null;
    ticketLink: string | null;
    delivery: string | null;
    address: string | null;
    goLive: string;
    migration: string;
    migrationStatus: string;
    accepted: readonly string[];
    notice: string | null;
  };
  requestTicket: { status: RequestStatus; recordId: string } | null;
  migrationTicket: { status: MigrationStatus; goLive: string; migration: string; note: string };
  posts: readonly Post[];
  projectGoLive: string;
  calendarGoLive: string;
  email: string | null;
}

export interface Request {
  type: RequestType;
  dueDate: string;
  store: string;
  address: string;
  answers: readonly (readonly [string, string])[];
}

export interface Post {
  kind: 'asked' | 'finished';
  text: string;
  confirm?: string;
}

export const migrationDay = (goLive: string) => addDays(goLive, -1);

export const START: Desk = {
  request: null,
  salesforce: {
    requestStatus: null,
    ticketLink: null,
    delivery: null,
    address: null,
    goLive: DATES.goLive,
    migration: migrationDay(DATES.goLive),
    migrationStatus: 'In progress',
    accepted: ACCEPTED_AT_FIRST,
    notice: null,
  },
  requestTicket: null,
  migrationTicket: {
    status: 'In progress',
    goLive: DATES.goLive,
    migration: migrationDay(DATES.goLive),
    note: 'Waiting for a barcode sample.',
  },
  posts: [],
  projectGoLive: DATES.goLive,
  calendarGoLive: DATES.goLive,
  email: null,
};

export const DEFAULT_REQUEST: Request = {
  type: 'new',
  dueDate: DATES.delivery,
  store: STORE.name,
  address: STORE.address,
  answers: [
    ['Account Name', STORE.name],
    ['Treez URL', STORE.address],
    ['City', STORE.city],
    ['State', STORE.state],
    ['Timezone', STORE.timezone],
    ['Central Catalog Enabled', 'Yes'],
    ['Central Discounts Enabled', 'Yes'],
    ['Additional Notes', STORE.notes],
  ],
};

export const isDelivered = ({ requestTicket }: Desk) => requestTicket?.status === 'Done' || requestTicket?.status === 'External Review';
