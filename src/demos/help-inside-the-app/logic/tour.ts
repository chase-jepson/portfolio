export type AppEvent = 'proceed' | 'add-collection' | 'create' | 'details' | 'rule' | 'save';
export type Side = 'left' | 'right' | 'top' | 'bottom';

export interface TourStep {
  waitsFor: AppEvent;
  target: string;
  point?: string;
  sides: readonly Side[];
  text: string;
}

export const TOUR: readonly TourStep[] = [
  { waitsFor: 'proceed', target: '', sides: [], text: 'Would you like to launch the **Add an Automated Collection** guide?' },
  {
    waitsFor: 'add-collection',
    target: 'add',
    sides: ['left', 'bottom'],
    text: 'Welcome to Collections! Here, you can add, edit, and deactivate collections. Click **Add Collection** to get started.',
  },
  { waitsFor: 'create', target: 'window', point: 'create', sides: ['top', 'bottom'], text: 'Next, choose the **Automated** collection type, enter the **Product collection name**, and click **Create**.' },
  { waitsFor: 'details', target: 'details', point: 'categories', sides: ['bottom', 'top'], text: 'First, choose the relevant product category. If your collection isn’t restricted to a specific category, select **Global** instead.' },
  { waitsFor: 'rule', target: 'rules', point: 'filter', sides: ['top', 'bottom'], text: 'Next, add Product Collection Rules by selecting a filter and specifying its values.' },
  { waitsFor: 'save', target: 'save', sides: ['left', 'top'], text: 'When you’re done, click **Save** to save your collection.' },
];

export const nextStep = (step: number, event: AppEvent): number => (TOUR[step]?.waitsFor === event ? step + 1 : step);

export const isOver = (step: number): boolean => step >= TOUR.length;

export const boldParts = (text: string): string[] => text.split('**');
