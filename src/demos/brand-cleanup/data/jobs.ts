export type JobStatus = 'Queued' | 'In Progress' | 'Completed' | 'Failed' | 'Skipped';

export interface Job {
  id: number;
  type: 'Brand Reassignment' | 'Subcategory Reassignment';
  user: string;
  start: string;
  complete: string;
  products: number;
  before: string;
  after: string;
  progress: number;
  status: JobStatus;
  fromId?: string;
  toId?: string;
}

const past = (id: number, type: Job['type'], start: string, complete: string, products: number, before: string, after: string): Job => ({
  id, type, user: 'StoreAdmin', start, complete, products, before, after, progress: 1, status: 'Completed',
});

export const PAST_JOBS: readonly Job[] = [
  past(4, 'Brand Reassignment', 'Mon, Nov 30, 10:12 AM', 'Mon, Nov 30, 10:12 AM', 3, 'Nine Ketles', 'Nine Kettles'),
  past(3, 'Subcategory Reassignment', 'Wed, Nov 18, 4:41 PM', 'Wed, Nov 18, 4:42 PM', 57, 'Gummys', 'Gummies'),
  past(2, 'Subcategory Reassignment', 'Wed, Nov 18, 4:38 PM', 'Wed, Nov 18, 4:38 PM', 4, 'Lozenges', 'Lozenge'),
  past(1, 'Brand Reassignment', 'Thu, Nov 5, 9:03 AM', 'Thu, Nov 5, 9:04 AM', 11, 'Vesper Thyme', 'Vesper & Thyme'),
];
