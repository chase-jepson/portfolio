const TIME = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } as const;

export const jobTime = (date: Date): string => date.toLocaleString('en-US', TIME);

export const fullTime = (date: Date): string => date.toLocaleString('en-US');
