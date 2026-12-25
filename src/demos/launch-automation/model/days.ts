const format = (options: Intl.DateTimeFormatOptions) => {
  const words = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
  return (iso: string) => words.format(new Date(`${iso}T00:00:00Z`));
};

export const shortDay = format({ month: 'short', day: 'numeric' });
export const longDay = format({ month: 'long', day: 'numeric' });
export const weekday = format({ weekday: 'short', month: 'short', day: 'numeric' });
export const dated = format({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
export const fullDay = format({ weekday: 'long', month: 'long', day: 'numeric' });
