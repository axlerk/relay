import { Fraunces } from 'next/font/google';
import { redirect } from 'next/navigation';

import { Backdrop, CyclingWord } from '@/features/signin/cycling-word';
import { SignInForm } from '@/features/signin/signin-form';
import styles from '@/features/signin/signin.module.css';
import { getSession } from '@/lib/session';
import { Logo } from '@/ui/logo';

/*
 * The display face is used by one word on this page. Without `preload: false`
 * Next.js preloads it on every route (measured: 45.6 kB on each first load);
 * this way the browser fetches it only where the rule that names it applies.
 */
const fraunces = Fraunces({ subsets: ['latin'], style: 'italic', weight: 'variable', display: 'swap', preload: false });

/** "Understood" in seven languages that share the Latin subset already loaded. */
const WORDS = ['understood', 'entendido', 'compris', 'verstanden', 'capito', 'begrepen', 'förstått'];

export default async function SignInPage() {
  const session = await getSession();
  if (session) redirect(session.home);

  return (
    <div className={styles.stage}>
      <Backdrop />
      <main className={styles.layout}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <Logo />
          <h1 id="hero-title" className={styles.title}>
            Every conversation,{' '}
            <span className={fraunces.className}>
              <CyclingWord words={WORDS} />
            </span>
          </h1>
          <p className={styles.lede}>An interpreter on the line in under a minute, by voice or video.</p>
        </section>
        <section className={styles.card} aria-label="Sign in">
          <SignInForm />
          <p className={styles.note}>
            Relay is a demo. Nothing here is real: the accounts, the calls and the people are invented.
          </p>
        </section>
      </main>
    </div>
  );
}
