// IPv4 written as IPv6, as a dual-stack socket can report it.
const MAPPED_IPV4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

/**
 * Only `wrangler dev` sees a loopback address: on Cloudflare, CF-Connecting-IP
 * is the client's own address, and a value the client sends is overwritten.
 */
export function isLoopback(ip: string): boolean {
  return ip === '::1' || addressKey(ip).startsWith('127.');
}

/**
 * Who an address counts as for the relay's caps and limits: an IPv4 address,
 * or an IPv6 address's /64, since one network is usually handed a whole /64.
 */
export function addressKey(ip: string): string {
  const mapped = MAPPED_IPV4.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(':')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0');
  const groups = ip.includes('::') ? [...left, ...zeros, ...right] : left;
  const network = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ''));
  return `${network.join(':')}::/64`;
}
