import { cookies } from 'next/headers';
import type { ReactNode } from 'react';

import { signOut } from '@/features/signin/actions';
import { PERSONAS } from '@/lib/roles';
import type { Role } from '@/lib/roles';
import type { Session } from '@/lib/session';

import { Avatar } from '../bits';
import { Button } from '../button';
import { Icon } from '../icon';
import { SIDEBAR_COOKIE } from './nav';
import type { NavItem } from './nav';
import { ShellFrame } from './shell-frame';
import styles from './shell.module.css';

/** Navigation is data keyed by role, not a switch on the pathname. */
const NAV: Record<Role, readonly NavItem[]> = {
  interpreter: [
    { href: '/interpreter', label: 'Home', icon: 'home' },
    { href: '/interpreter/call', label: 'Call', icon: 'video' },
    { href: '/interpreter/logs', label: 'Call logs', icon: 'logs' },
  ],
  admin: [
    { href: '/admin/logs', label: 'Call logs', icon: 'logs' },
    { href: '/admin/rates', label: 'Rates', icon: 'rates' },
  ],
};

export async function AppShell({ session, children }: { session: Session; children: ReactNode }) {
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === 'collapsed';

  return (
    <ShellFrame
      nav={NAV[session.role]}
      initialCollapsed={collapsed}
      user={
        <div className={styles.user}>
          <Avatar name={session.name} />
          <span className={styles.who}>
            <span className={styles.name}>{session.name}</span>
            <span className={styles.role}>{PERSONAS[session.role].label}</span>
          </span>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="small" iconOnly aria-label="Sign out" title="Sign out">
              <Icon name="signOut" />
            </Button>
          </form>
        </div>
      }
    >
      {children}
    </ShellFrame>
  );
}

type PageHeaderProps = { title: string; lede?: ReactNode; actions?: ReactNode };

export function PageHeader({ title, lede, actions }: PageHeaderProps) {
  return (
    <div className={styles.pageHeader}>
      <div>
        <h1 className={styles.pageTitle}>{title}</h1>
        {lede && <p className={styles.pageLede}>{lede}</p>}
      </div>
      {actions && <div className={styles.pageActions}>{actions}</div>}
    </div>
  );
}
