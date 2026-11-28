import { describe, expect, it } from 'vitest';
import { presignUrl } from './sigv4';

describe('presignUrl (AWS SigV4)', () => {
  // Official example: "Authenticating Requests: Using Query Parameters (AWS Signature Version 4)"
  it('matches the AWS documentation example exactly', () => {
    const url = presignUrl({
      method: 'GET',
      endpoint: 'https://examplebucket.s3.amazonaws.com',
      path: '/test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresInSeconds: 86400,
      now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toBe(
      'https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256' +
        '&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request' +
        '&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host' +
        '&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    );
  });

  it('signs extra headers (content-type) for uploads', () => {
    const url = presignUrl({
      method: 'PUT', endpoint: 'https://acc.r2.cloudflarestorage.com', path: '/r2t-public/profile_photo-x.jpg', region: 'auto',
      accessKeyId: 'k', secretAccessKey: 's', expiresInSeconds: 600, now: new Date('2026-11-17T10:00:00Z'),
      signedHeaders: { 'Content-Type': 'image/jpeg' },
    });
    expect(url).toContain('X-Amz-SignedHeaders=content-type%3Bhost');
    expect(url).toMatch(/^https:\/\/acc\.r2\.cloudflarestorage\.com\/r2t-public\/profile_photo-x\.jpg\?/);
  });
});
