export type ModuleId = 'catalog' | 'discounts' | 'organization';

export interface Task {
  name: string;
  video: string;
}

export interface HelpMenu {
  name: string;
  tasks: readonly Task[];
}

const task = (name: string, video = name): Task => ({ name, video });

export const MENUS: Record<ModuleId, HelpMenu> = {
  organization: {
    name: 'Organization Settings',
    tasks: [
      task('User Management Overview'),
      task('Add a User'),
      task('Edit a User'),
      task('Deactivate a User', 'Deactivate and Reactivate a User'),
      task('Reactivate a User', 'Deactivate and Reactivate a User'),
      task('Role Management Overview'),
      task('Edit a User Role', 'Edit a Role'),
      task('Tag Management Overview'),
      task('Add a Discount Reason'),
      task('Edit a Customer Group'),
    ],
  },
  catalog: {
    name: 'Catalog',
    tasks: [
      task('Catalog Overview'),
      task('Add a Product', 'Create and Edit a Product'),
      task('Edit a Product', 'Create and Edit a Product'),
      task('Deactivate a product', 'Activate and Deactivate Products'),
      task('Activate a product', 'Activate and Deactivate Products'),
      task('Edit Catalog Pricing'),
      task('Add an Automated Collection', 'Create an Automated Collection'),
      task('Add a Manual Collection', 'Create a Manual Collection'),
    ],
  },
  discounts: {
    name: 'Discounts',
    tasks: [
      task('Discount Management Overview'),
      task('Create an Automated Discount'),
      task('Create a BOGO Discount'),
      task('Create a Bundle Discount'),
      task('Schedule a Discount'),
      task('Deactivate a Discount'),
      task('Create a Manual Discount'),
      task('Create a Coupon', 'Coupons Overview'),
    ],
  },
};

export const MODULE_ORDER: readonly ModuleId[] = ['organization', 'catalog', 'discounts'];

export const TOUR_TASK = 'Add an Automated Collection';

export const videosOf = (module: ModuleId): string[] => [...new Set(MENUS[module].tasks.map(({ video }) => video))];

export function nextVideo(module: ModuleId, video: string): string {
  const videos = videosOf(module);
  return videos[(videos.indexOf(video) + 1) % videos.length]!;
}
