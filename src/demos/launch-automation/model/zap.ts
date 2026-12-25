export interface ZapStep {
  app: 'Jira Software Cloud' | 'Filter by Zapier' | 'Salesforce';
  title: string;
  does: string;
}

export const ZAP: readonly ZapStep[] = [
  { app: 'Jira Software Cloud', title: 'Updated Issue', does: 'Starts when a migration ticket changes. It looks every minute.' },
  { app: 'Filter by Zapier', title: 'Parent Issue', does: 'Goes on only for the main ticket. Its three subtasks can’t change the case.' },
  { app: 'Salesforce', title: 'Find User Record in Salesforce', does: 'Finds the person in Salesforce.' },
  { app: 'Salesforce', title: 'Find Case Record in Salesforce', does: 'Finds the store’s case.' },
  { app: 'Filter by Zapier', title: 'Status Match Filter', does: 'Stops if Salesforce already has the same status.' },
  { app: 'Salesforce', title: 'Update Record', does: 'Writes the new status on the case.' },
];

export const FILTER_STEP = 5;

export interface Sides {
  jira: string;
  salesforce: string;
}

export interface ZapRun {
  last: number;
  result: 'Updated' | 'Filtered';
  after: Sides;
}

export function runZap(before: Sides, hasFilter = true): ZapRun {
  if (hasFilter && before.jira === before.salesforce) return { last: FILTER_STEP, result: 'Filtered', after: before };
  return { last: ZAP.length, result: 'Updated', after: { ...before, salesforce: before.jira } };
}

export function runUntilQuiet(start: Sides, hasFilter: boolean, limit: number): readonly ZapRun[] {
  const runs: ZapRun[] = [];
  let sides = start;
  while (runs.length < limit) {
    const run = runZap(sides, hasFilter);
    runs.push(run);
    if (run.result === 'Filtered') break;
    sides = run.after;
  }
  return runs;
}
