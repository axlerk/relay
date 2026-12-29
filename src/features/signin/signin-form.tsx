'use client';

import { useActionState, useState } from 'react';

import { PERSONAS, ROLES } from '@/lib/roles';
import type { Role } from '@/lib/roles';
import { Button } from '@/ui/button';
import { Field, Input } from '@/ui/field';

import { signIn } from './actions';
import type { SignInState } from './actions';
import styles from './signin.module.css';

const initial: SignInState = { values: { role: 'interpreter', email: PERSONAS.interpreter.email }, errors: {} };

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, initial);
  const [role, setRole] = useState<Role>(state.values.role === 'admin' ? 'admin' : 'interpreter');
  // After a failed submit keep what was typed; otherwise follow the role.
  const email = state.values.role === role ? state.values.email : PERSONAS[role].email;

  return (
    <form action={action} className={styles.form} noValidate>
      <fieldset className={styles.roles}>
        <legend className={styles.legend}>Sign in as</legend>
        {ROLES.map((value) => (
          <label key={value} className={styles.role}>
            <input
              type="radio"
              name="role"
              value={value}
              checked={role === value}
              onChange={() => setRole(value)}
              className={styles.roleInput}
            />
            <span className={styles.roleName}>{PERSONAS[value].label}</span>
            <span className={styles.roleBlurb}>{PERSONAS[value].blurb}</span>
          </label>
        ))}
      </fieldset>

      <Field label="Email" error={state.errors.email}>
        <Input key={role} name="email" type="email" autoComplete="username" defaultValue={email} required />
      </Field>
      <Field label="Password" error={state.errors.password} description="Mock accounts: any password signs you in.">
        <Input name="password" type="password" autoComplete="current-password" defaultValue="relay-demo" required />
      </Field>

      <Button type="submit" variant="primary" disabled={pending} className={styles.submit}>
        {pending ? 'Signing in…' : `Sign in as ${PERSONAS[role].name}`}
      </Button>
    </form>
  );
}
