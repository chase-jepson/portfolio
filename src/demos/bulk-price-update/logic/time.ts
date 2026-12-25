const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });

const short = format({ weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = format({ month: '2-digit', day: '2-digit', year: 'numeric' });
const clock = format({ hour: '2-digit', minute: '2-digit', second: '2-digit' });

const plain = (text: string) => text.replace(/\u202f/g, ' ');

export const showTime = (time: number) => plain(short.format(time));

export const showUpdated = (time: number) => plain(`${day.format(time)}, ${clock.format(time)}`);
