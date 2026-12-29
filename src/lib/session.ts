import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';

import { PERSONAS, ROLES } from './roles';
import type { Role } from './roles';

const COOKIE = 'relay_session';
const MAX_AGE = 60 * 60 * 8;

const payloadSchema = z.object({
  role: z.enum(ROLES),
  email: z.email().max(120),
  exp: z.number().int(),
});

export type Session = { role: Role; email: string; name: string; home: string };

const encoder = new TextEncoder();

/**
 * The cookie is signed so the role cannot be edited in the browser. A
 * production build refuses to run without SESSION_SECRET; the fallback only
 * keeps `npm run dev` and the unit tests zero-config.
 */
async function key() {
  const secret = process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? null : 'relay-local-development-secret');
  if (!secret) throw new Error('SESSION_SECRET is not set.');
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

const toBase64Url = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

export async function seal(payload: z.infer<typeof payloadSchema>): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await key(), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function unseal(value: string | undefined): Promise<z.infer<typeof payloadSchema> | null> {
  if (!value) return null;
  const [body, signature, ...rest] = value.split('.');
  if (!body || !signature || rest.length) return null;
  // Outside the try: a missing secret is a server fault, not a bad cookie.
  const secret = await key();
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      secret,
      Buffer.from(signature, 'base64url'),
      encoder.encode(body),
    );
    if (!valid) return null;
    const parsed = payloadSchema.safeParse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
    if (!parsed.success || parsed.data.exp < Date.now() / 1000) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

/** Reads the session once per request, however many components ask. */
export const getSession = cache(async (): Promise<Session | null> => {
  const payload = await unseal((await cookies()).get(COOKIE)?.value);
  if (!payload) return null;
  const persona = PERSONAS[payload.role];
  return { role: payload.role, email: payload.email, name: persona.name, home: persona.home };
});

/**
 * The authorisation check. Layouts, pages, actions and route handlers each
 * call it, because a layout does not run again on a client navigation.
 */
export async function requireRole(role: Role): Promise<Session> {
  const session = await getSession();
  if (!session) redirect('/');
  if (session.role !== role) redirect(session.home);
  return session;
}

export async function startSession(role: Role, email: string) {
  const value = await seal({ role, email, exp: Math.floor(Date.now() / 1000) + MAX_AGE });
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
