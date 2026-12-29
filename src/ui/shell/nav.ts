import type { IconName } from '../icon';

export type NavItem = { href: string; label: string; icon: IconName };

/** Written by the browser on toggle, read by the server on render. */
export const SIDEBAR_COOKIE = 'relay_sidebar';
