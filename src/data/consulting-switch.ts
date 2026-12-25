const SHOWN_BY_DEFAULT = true;

export function isShown(setting: string | undefined, byDefault: boolean): boolean {
  if (setting === undefined || setting === '') return byDefault;
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  throw new Error(`CONSULTING must be "on" or "off", not "${setting}"`);
}

export const SHOW_CONSULTING = isShown(process.env.CONSULTING, SHOWN_BY_DEFAULT);
