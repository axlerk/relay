'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { PERSONAS, ROLES } from '@/lib/roles';
import { endSession, startSession } from '@/lib/session';

const signInSchema = z.object({
  role: z.enum(ROLES),
  email: z.email('Enter an email address, like name@example.com.').max(120),
  password: z.string().min(1, 'Enter a password. Any password works in this demo.'),
});

export type SignInState = {
  values: { role: string; email: string };
  errors: { email?: string; password?: string };
};

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const input = {
    role: String(formData.get('role') ?? ''),
    email: String(formData.get('email') ?? '').trim(),
    password: String(formData.get('password') ?? ''),
  };
  const result = signInSchema.safeParse(input);
  if (!result.success) {
    const errors = z.flattenError(result.error).fieldErrors;
    // The password is never sent back.
    return { values: { role: input.role, email: input.email }, errors: { email: errors.email?.[0], password: errors.password?.[0] } };
  }
  await startSession(result.data.role, result.data.email);
  redirect(PERSONAS[result.data.role].home);
}

export async function signOut() {
  await endSession();
  redirect('/');
}
