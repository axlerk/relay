'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { Button } from '../button';
import { Icon } from '../icon';
import { Logo } from '../logo';
import { SIDEBAR_COOKIE } from './nav';
import type { NavItem } from './nav';
import styles from './shell.module.css';

type ShellFrameProps = {
  nav: readonly NavItem[];
  /** Read from the cookie on the server, so the first paint has the right width. */
  initialCollapsed: boolean;
  user: ReactNode;
  children: ReactNode;
};

/**
 * The interactive part of the app shell: the collapse control and the
 * current-page mark. Page content and the user block arrive as server-rendered
 * children.
 */
export function ShellFrame({ nav, initialCollapsed, user, children }: ShellFrameProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const pathname = usePathname();

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 'collapsed' : 'open'}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className={styles.shell} data-collapsed={collapsed}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <header className={styles.sidebar}>
        <div className={styles.top}>
          <span className={styles.brand}>
            <Logo wordClassName={styles.brandWord} />
          </span>
          <Button
            className={styles.toggle}
            variant="ghost"
            size="small"
            iconOnly
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="main-nav"
            onClick={toggle}
          >
            <Icon name="sidebar" />
          </Button>
        </div>
        <nav id="main-nav" className={styles.nav} aria-label="Main">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={styles.link}
              aria-current={pathname === item.href ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
            >
              <Icon name={item.icon} />
              <span className={styles.label}>{item.label}</span>
            </Link>
          ))}
        </nav>
        {user}
      </header>
      <main id="main" className={styles.main} tabIndex={-1}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}
