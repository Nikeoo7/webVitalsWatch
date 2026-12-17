import { z } from 'zod';
import { STRATEGIES } from '../models/Site';

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

// Blocks addresses that point inside a network. Without this, a user could make OUR server
// request internal services (this attack is called SSRF). Step 5 will also re-check at run time.
const PRIVATE_HOSTS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1?\]?$/,
];
const isPrivateHost = (hostname: string) => PRIVATE_HOSTS.some((re) => re.test(hostname));

const urlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => parseHttpUrl(v) !== null, 'Enter a valid URL starting with http:// or https://')
  .refine((v) => {
    const url = parseHttpUrl(v);
    return url !== null && !isPrivateHost(url.hostname);
  }, 'Private or local addresses are not allowed')
  .transform((v) => {
    const url = new URL(v);
    url.hash = ''; // #section never changes the page we measure
    return url.toString();
  });

const nameSchema = z.string().trim().min(1, 'Name is required').max(80);

export const createSiteSchema = z.object({
  name: nameSchema,
  url: urlSchema,
  strategy: z.enum(STRATEGIES).default('mobile'),
});

// The URL can't be edited: its measurement history belongs to that exact URL.
export const updateSiteSchema = z
  .object({
    name: nameSchema,
    strategy: z.enum(STRATEGIES),
    isActive: z.boolean(),
    alertsEnabled: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Send at least one field to update');
