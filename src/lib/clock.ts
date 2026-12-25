const cdmxFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Mexico_City',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatCdmxTime(date: Date): string {
  return cdmxFormat.format(date);
}
