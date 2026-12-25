const UNKNOWN = 'unknown';
const IPV6_GROUPS = 8;
const WHOLE_GROUPS = 3;
const HALF_GROUP = 0xff00;

function ipv6Groups(address: string): string[] | null {
  const url = `http://[${address}]/`;
  if (!URL.canParse(url)) return null;
  const [start, end = ''] = new URL(url).hostname.slice(1, -1).split('::');
  const [first, last] = [start!, end].map((part) => part.split(':').filter(Boolean));
  const zeros = Array<string>(IPV6_GROUPS - first!.length - last!.length).fill('0');
  return [...first!, ...zeros, ...last!];
}

function mappedIpv4(groups: string[]): string | null {
  const isMapped = groups.slice(0, 5).every((group) => group === '0') && groups[5] === 'ffff';
  if (!isMapped) return null;
  return groups
    .slice(6)
    .map((group) => parseInt(group, 16))
    .flatMap((value) => [value >> 8, value & 255])
    .join('.');
}

export function visitorKey(address: string): string {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(address)) return address;
  const groups = ipv6Groups(address);
  if (!groups) return UNKNOWN;
  const half = (parseInt(groups[WHOLE_GROUPS]!, 16) & HALF_GROUP).toString(16);
  return mappedIpv4(groups) ?? `${[...groups.slice(0, WHOLE_GROUPS), half].join(':')}::/56`;
}
