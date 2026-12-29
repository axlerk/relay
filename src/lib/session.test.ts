import { afterEach, describe, expect, it, vi } from 'vitest';

import { seal, unseal } from './session';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const payload = { role: 'admin' as const, email: 'tomas@relay.example', exp: Math.floor(Date.now() / 1000) + 600 };
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('session cookie', () => {
  afterEach(() => void vi.unstubAllEnvs());

  it('round-trips a signed payload', async () => {
    expect(await unseal(await seal(payload))).toEqual(payload);
  });

  it('rejects a body that was edited after signing', async () => {
    const [, signature] = (await seal({ ...payload, role: 'interpreter' })).split('.');
    expect(await unseal(`${encode(payload)}.${signature}`)).toBeNull();
  });

  it('rejects an envelope with anything but two parts', async () => {
    const valid = await seal(payload);
    expect(await unseal(`${valid}.extra`)).toBeNull();
    expect(await unseal(valid.split('.')[0])).toBeNull();
    expect(await unseal('')).toBeNull();
  });

  it('rejects an expired session', async () => {
    expect(await unseal(await seal({ ...payload, exp: Math.floor(Date.now() / 1000) - 1 }))).toBeNull();
  });

  it('refuses to sign or verify in production without SESSION_SECRET', async () => {
    const valid = await seal(payload);
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    await expect(seal(payload)).rejects.toThrow('SESSION_SECRET');
    await expect(unseal(valid)).rejects.toThrow('SESSION_SECRET');
  });
});
