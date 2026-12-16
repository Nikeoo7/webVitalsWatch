import dns from 'node:dns/promises';
import net from 'node:net';
import { AppError } from './AppError';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, includes cloud metadata services
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224 // multicast and reserved
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('fc') || v.startsWith('fd')) return true; // unique local
    if (/^fe[89ab]/.test(v)) return true; // link-local
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); // IPv4 inside IPv6
    if (mapped) return isPrivateIp(mapped[1]);
  }
  return false;
}

/**
 * Resolves the hostname and refuses to continue if ANY address is private.
 * Limitation: Chrome resolves the name again when it loads the page, so a hostile DNS server
 * could still answer differently. Fully closing that needs a network-level egress firewall.
 */
export async function assertPublicUrl(rawUrl: string): Promise<void> {
  const hostname = new URL(rawUrl).hostname.replace(/^\[|\]$/g, '');

  let addresses: string[];
  if (net.isIP(hostname)) {
    addresses = [hostname];
  } else {
    try {
      addresses = (await dns.lookup(hostname, { all: true })).map((a) => a.address);
    } catch {
      throw new AppError(422, 'Could not find this website (its address does not resolve)');
    }
  }

  if (addresses.some(isPrivateIp)) {
    throw new AppError(400, 'This address points to a private network and cannot be checked');
  }
}
