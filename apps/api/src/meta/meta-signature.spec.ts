import { createHmac } from 'crypto';
import { parseSignedRequest, verifyMetaSignature } from './meta-signature';

const SECRET = 'test-secret';

function sign(payload: object, secret = SECRET): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${sig}.${body}`;
}

describe('meta-signature', () => {
  beforeEach(() => {
    process.env.META_APP_SECRET = SECRET;
  });

  it('geçerli signed_request çözülür', () => {
    expect(parseSignedRequest(sign({ user_id: '42' }))?.user_id).toBe('42');
  });

  it('yanlış secret ile imzalanmış istek reddedilir', () => {
    expect(parseSignedRequest(sign({ user_id: '42' }, 'baska'))).toBeNull();
  });

  it('bozuk biçim reddedilir', () => {
    expect(parseSignedRequest('abc')).toBeNull();
    expect(parseSignedRequest(undefined)).toBeNull();
  });

  it('webhook imzası: doğru kabul, yanlış/eksik ret', () => {
    const rawBody = Buffer.from('{"object":"instagram"}');
    const good = 'sha256=' + createHmac('sha256', SECRET).update(rawBody).digest('hex');
    const req = (h?: string) => ({ headers: h ? { 'x-hub-signature-256': h } : {}, rawBody }) as never;
    expect(verifyMetaSignature(req(good))).toBe(true);
    expect(verifyMetaSignature(req('sha256=' + '0'.repeat(64)))).toBe(false);
    expect(verifyMetaSignature(req())).toBe(false);
  });
});
