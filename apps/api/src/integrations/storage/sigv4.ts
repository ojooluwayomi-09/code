import { createHash, createHmac } from 'node:crypto';

/**
 * AWS Signature V4 query-string presigning (works for Cloudflare R2 and any S3-compatible store).
 * Small and dependency-free instead of pulling in the AWS SDK. Verified against the official
 * AWS example in sigv4.spec.ts.
 */
export interface PresignInput {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  /** e.g. https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  /** Path including bucket for path-style, e.g. /bucket/key.jpg (unencoded). */
  path: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresInSeconds: number;
  now: Date;
  /** Extra headers the client must send exactly (e.g. content-type). */
  signedHeaders?: Record<string, string>;
  service?: string;
}

/** RFC 3986 encoding as AWS expects (everything except A-Z a-z 0-9 - _ . ~). */
export const awsEncode = (s: string): string =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const hmac = (key: Buffer | string, s: string) => createHmac('sha256', key).update(s).digest();

export function presignUrl(input: PresignInput): string {
  const service = input.service ?? 's3';
  const url = new URL(input.endpoint);
  const host = url.host;
  const amzDate = input.now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${input.region}/${service}/aws4_request`;

  const headers: Record<string, string> = { host, ...Object.fromEntries(Object.entries(input.signedHeaders ?? {}).map(([k, v]) => [k.toLowerCase(), v.trim()])) };
  const headerNames = Object.keys(headers).sort();
  const signedHeaderList = headerNames.join(';');

  const query: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${input.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(input.expiresInSeconds),
    'X-Amz-SignedHeaders': signedHeaderList,
  };
  const canonicalQuery = Object.keys(query).sort().map((k) => `${awsEncode(k)}=${awsEncode(query[k]!)}`).join('&');
  const canonicalUri = input.path.split('/').map(awsEncode).join('/');
  const canonicalHeaders = headerNames.map((h) => `${h}:${headers[h]}\n`).join('');
  const canonicalRequest = [input.method, canonicalUri, canonicalQuery, canonicalHeaders, signedHeaderList, 'UNSIGNED-PAYLOAD'].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${input.secretAccessKey}`, date);
  const kSigning = hmac(hmac(hmac(kDate, input.region), service), 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return `${url.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
