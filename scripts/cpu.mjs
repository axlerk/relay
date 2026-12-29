/*
 * Server CPU per request, as a proxy for the Worker's 10 ms CPU budget.
 * It reads the CPU time of a running `next start` process before and after
 * 200 requests sent 20 at a time. Concurrency matters: a page that waits on
 * a timer (the streamed tiles) would otherwise be charged the server's idle
 * CPU for the whole wait. Node and workerd both run V8, so the order of
 * magnitude carries over; the absolute number does not.
 *
 *   node scripts/cpu.mjs <server-pid> <base-url> <cookie> <path> [<path>...]
 */
import { execSync } from 'node:child_process';

const [pid, base, cookie, ...paths] = process.argv.slice(2);
const BATCH = 20;
const BATCHES = 10;

function cpuMs() {
  // `ps` prints [[dd-]hh:]mm:ss.cc
  const parts = execSync(`ps -o cputime= -p ${pid}`).toString().trim().split(/[-:]/).map(Number);
  const seconds = parts.pop();
  const minutes = parts.pop() ?? 0;
  const hours = parts.pop() ?? 0;
  return ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

async function batch(path) {
  await Promise.all(
    Array.from({ length: BATCH }, async () => {
      const response = await fetch(base + path, { headers: { cookie }, redirect: 'manual' });
      // A redirect to sign-in would be timed as if it were the page.
      if (response.status !== 200) throw new Error(`${path} answered ${response.status}; pass a session cookie for its role.`);
      await response.arrayBuffer();
    }),
  );
}

const rows = [];
for (const path of paths) {
  await batch(path);
  const before = cpuMs();
  for (let i = 0; i < BATCHES; i++) await batch(path);
  rows.push({ path, 'CPU ms/request': ((cpuMs() - before) / (BATCH * BATCHES)).toFixed(1) });
}
console.table(rows);
