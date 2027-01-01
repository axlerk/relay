# Relay: audit and measurements

Measured on 2026-12-29 on the production build (`next build`, Next.js 16.5.3,
Turbopack) served by `next start` on an Apple-silicon Mac, in Playwright's
Chromium 1260 unless a row says otherwise. The first-load table, the CSS size
and the test counts were measured again on 2026-12-30 after the layout fixes
of that day; Lighthouse and the local CPU proxy were not. The app was
first deployed on 2026-12-30 as a Cloudflare Worker; the numbers from
Cloudflare are the CPU times under "CPU on the live Worker" and "Sustained
load on the live Worker". It moved to Vercel on 2027-01-01; what was checked
there is under Hosting.

Reproduce: `npm run build && npm start -- --port 4310`, then
`node scripts/measure.mjs`, `node scripts/cpu.mjs …`, `npm run test:e2e`.

## Summary

| What | Result |
|---|---|
| Lighthouse 13.9.1, 8 runs (4 routes × mobile and desktop presets) | Performance 100, Accessibility 100, Best Practices 100 on every run |
| First load, largest route (`/` with the display font) | 14 requests, 244.5 kB transferred |
| First load, call logs with 25 of 5,000 rows | 19 requests, 216.5 kB |
| CSS for the whole app | 2 files, 8.5 kB gzip (37.1 kB raw), from 2,004 source lines |
| Call kit, fetched on "Go online" | 1 request, 10.8 kB |
| Changing a filter over 5,000 rows | 54 ms from the click to new rows on screen |
| axe (WCAG 2.2 A/AA) on 11 screen states, light and dark | 0 violations |
| 375 px | No horizontal scroll on any page, in a call too |
| Tests | 86 unit and component, 34 end-to-end; e2e also passes on the local Worker and on the live URL (Vercel) |
| `npm audit` | 0 vulnerabilities |
| Escapes in source | 0 `any`, 0 `eslint-disable`, 0 `@ts-ignore`, 0 `!important`, 0 `useMemo`/`useCallback` |

## Speed

### First load per route

Empty cache, gzip from `next start` (Cloudflare serves Brotli, which is
smaller). kB is bytes on the wire.

| Route | Requests | Total kB | JS | CSS | Fonts | HTML |
|---|---|---|---|---|---|---|
| `/` (sign-in) | 14 | 244.5 | 155.1 | 9.6 | 74.4 | 5.5 |
| `/interpreter` | 17 | 205.0 | 154.2 | 9.6 | 29.2 | 7.0 |
| + go online (call kit) | +1 | +10.8 | +10.8 | 0 | | |
| `/interpreter/call` | 17 | 204.1 | 154.8 | 9.6 | 29.2 | 5.7 |
| `/interpreter/logs` | 21 | 219.8 | 158.9 | 9.6 | 29.2 | 12.5 |
| `/admin/logs` | 19 | 216.5 | 156.7 | 9.6 | 29.2 | 13.9 |
| + change a filter | +4 | +23.5 | | | | |
| `/admin/rates` | 16 | 240.7 | 191.1 | 9.6 | 29.2 | 8.3 |

Reading it:

- **About 154 kB of JavaScript is the framework** (React DOM and the Next.js
  client runtime). Relay's own client code is what is left: 1 to 5 kB per
  route, 10.8 kB for the call kit, and 36 kB on the rates page, which is Zod
  (see below).
- CSS is not split per route by Turbopack; the whole app's CSS is 8.5 kB.

### Before and after the fixes

Found by the first measurement and fixed:

| Finding | Before | After |
|---|---|---|
| The display font (one word on the sign-in page) was preloaded on every route | 74.4 kB of fonts everywhere | 29.2 kB; 74.4 kB on `/` only (`preload: false`) |
| The filter bar imported the URL parser, which pulled Zod into the logs pages | `/admin/logs` 188.3 kB JS, 293.3 kB total | 156.7 kB JS, 216.3 kB total (parser split into a server-only file) |
| Backdrop animated `scale` and `translate` as separate properties with `will-change: translate`, so the discs were re-rasterised | Sign-in, Lighthouse mobile: TBT 230 ms, score 96 | TBT 10 ms, score 100 (`transform` only) |
| Zod's compiled fast path probes `new Function`, which the CSP blocks and logs | Best Practices 96 on rates | 100 (`z.config({ jitless: true })`) |
| Unfiltered CSV export of 5,000 rows | 18.6 ms CPU | 8.0 ms, capped at 2,000 rows; the button says so |
| Search lower-cased four fields of 5,000 rows per request | 10.6 ms CPU | 9.3 ms (search text built once per row) |

### Lighthouse

Version 13.9.1, headless Chromium, default throttling, local server.

| Route | Preset | Perf | A11y | Best practices | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 100 | 100 | 0.9 s | 0.9 s | 10 ms | 0 |
| `/` | desktop | 100 | 100 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |
| `/admin/logs` | mobile | 100 | 100 | 100 | 0.7 s | 0.7 s | 10 ms | 0.006 |
| `/admin/logs` | desktop | 100 | 100 | 100 | 0.2 s | 0.5 s | 0 ms | 0.003 |
| `/admin/rates` | mobile | 100 | 100 | 100 | 0.8 s | 0.8 s | 0 ms | 0 |
| `/admin/rates` | desktop | 100 | 100 | 100 | 0.2 s | 0.6 s | 0 ms | 0 |
| `/interpreter` | mobile | 100 | 100 | 100 | 0.8 s | 0.8 s | 0 ms | 0 |
| `/interpreter` | desktop | 100 | 100 | 100 | 0.2 s | 0.2 s | 0 ms | 0 |

A local server has no network latency, so these say that the pages are light
and stable, not how fast the deployed site will be.

The sign-in backdrop was redrawn on 2026-12-30 (four discs on separate
orbits of 13 to 23 s, wider lightness and hue spread, a solid core in each
gradient; still `transform` and `opacity` only). Lighthouse mobile on `/`
after that, nine runs: eight at Performance 100 with TBT 10 ms and LCP 0.9 s,
and one at 77 with TBT 1,090 ms, taken while another browser job was still
finishing on the same machine. It was judged on frames 2.5 s apart at 1440 px
and 375 px, which differ visibly from one to the next.

### Server CPU per request

The hosting target allows 10 ms of CPU per request (Workers Free). CPU time
cannot be read from the local Worker runtime, so this is a proxy: CPU time of
the `next start` process over 200 requests sent 20 at a time
(`scripts/cpu.mjs`). Node and workerd both run V8; treat the figures as an
order of magnitude.

| Request | CPU ms |
|---|---|
| `/` | 1.9 |
| `/interpreter` | 2.6 |
| `/interpreter/call` | 2.1 |
| `/interpreter/logs` | 8.1 |
| `/admin/logs` | 9.2 |
| `/admin/logs` with filters, sort and page 3 | 8.7 |
| `/admin/logs?q=cedar` | 9.3 |
| `/admin/logs` with the drawer open | 8.9 |
| `/admin/rates` | 2.8 |
| CSV export, 2,000 rows | 8.0 |
| CSV export, one language (about 400 rows) | 2.0 |

**In Node the call-logs page is at the edge of the budget.** The data work is small
(filter, sort and count over 5,000 rows: 0.24 ms; the summary: 0.5 ms, timed
in isolation); the rest is rendering. With one row instead of 25 the page
still costs 7.0 ms, so the fixed part (shell, filter bar, the streamed tiles)
dominates and the rows add about 2.3 ms. The live Worker turned out to cost
two to four times these figures; see the next section.

An earlier sequential run reported 32 ms for this page. That was wrong: the
page waits 600 ms on a timer for the tiles, and the server's idle CPU (about
1.8% of a core) during that wait was charged to the request.

### CPU on the live Worker

Measured on 2026-12-30 at `https://relay.onegoodman.studio` (Workers Free,
version `ee1bb283`), `cpuTime` per invocation as reported by
`wrangler tail --format json`. One client sent the requests one at a time,
200 to 250 ms apart, 30 or 40 per route. The tail drops events under load,
so `n` is the number it logged.

| Request | n | min | median | p90 | max (ms) |
|---|---|---|---|---|---|
| `/` (sign-in) | 39 | 7 | 10 | 18 | 48 |
| `/admin/rates` | 17 | 9 | 14 | 28 | 77 |
| `/admin/logs`, 25 rows | 34 | 13 | 20 | 38 | 89 |
| `/admin/logs` with filters and sort, 25 rows | 37 | 13 | 23 | 31 | 46 |
| `/admin/logs`, search with one result | 25 | 11 | 17 | 28 | 94 |
| `/admin/logs`, search with no result | 23 | 12 | 20 | 26 | 58 |
| CSV export, 2,000 rows | 30 | 7 | 9 | 13 | 60 |
| CSV export, one language (about 400 rows) | 15 | 3 | 6 | 9 | 10 |

A second series of the 25-row logs page, interleaved with the two search
rows, gave a median of 30 ms (n = 21, 14 to 49), so the medians move by
about 10 ms between series. During the end-to-end run (four parallel
workers, minutes after the deploy) the tail logged 103 invocations with a
median of 44 ms for `/admin/logs` and single requests of 363 and 420 ms,
which is consistent with new isolates starting.

That first series ran clean: all 429 invocations the tail logged have
outcome `ok` and no request returned error 1102, although every rendered
page was at or over the 10 ms limit. The Node proxy above underestimated the
Worker by two to four times.

### Sustained load on the live Worker

Later on 2026-12-30, one signed-in admin session sent 1,220 requests in 129
seconds: 200 to `/admin/logs` one at a time, 300 four at a time (filters and
sort), 520 eight at a time (page 7, then a search), and 200 to
`/admin/rates` four at a time. The run was meant to take several minutes;
it was shorter because rejected requests return in about 50 ms.

| Phase | Requests | 200 | 503 (error 1102) |
|---|---|---|---|
| `/admin/logs`, one at a time | 200 | 81 | 119 |
| `/admin/logs`, 4 at a time | 300 | 228 | 72 |
| `/admin/logs`, 8 at a time | 520 | 297 | 223 |
| `/admin/rates`, 4 at a time | 200 | 171 | 29 |
| Total | 1,220 | 777 | 443 |

- **The Free limit is enforced.** The first rejection was the 47th request
  of the run, sent one at a time; several hundred requests had reached the Worker
  earlier that day. From then on 36% of requests got Cloudflare's error
  page with code 1102. Concurrency made no visible difference.
- `wrangler tail` logged 474 invocations in that window: 412 `ok` and 62
  `exceededCpu` with the exception "Worker exceeded CPU time limit" and a
  CPU time of 9 to 10 ms. Successful requests in the same window used a
  median of 30 to 39 ms.
- **It did not recover in the minutes that followed.** With no other
  traffic, plain requests to `/` (the lightest page) kept failing: 10 of 30
  six minutes after the run, 11 of 20 eight minutes after, 7 of 15 thirteen
  minutes after. How long this lasts was not measured.
- Cloudflare's limits page (read 2026-12-30) says an isolate has some
  flexibility for a Worker that runs over the limit infrequently and that
  execution is terminated when it hits the limit consistently. This is
  that: a few hundred requests were tolerated, then the limit was applied.

### Where the CPU goes

A CPU profile of `next start` (Node 22, `--cpu-prof`, 400 sequential
signed-in loads of `/admin/logs`, 2026-12-30) splits the busy time like
this. It includes server start-up and one redirect per load, so read the
shares, not the totals.

| Part | Share |
|---|---|
| Next.js server runtime, with React's server renderer inside it | 39% |
| Node internals (streams, crypto, `Intl`) | 23% |
| Garbage collection and unattributed | 10% |
| Relay's code: the query over 5,000 rows (filter, sort, status counts) | 16% |
| Relay's code: components and everything else | 12% |

- **About 70% is the framework and the runtime.** On the live Worker the
  lightest page, sign-in, which does no data work, already costs a median
  of 10 ms and never less than 7. No rendered page can sit safely under a
  10 ms limit.
- **The query is the one large item that is ours**: about 4.5 ms per page
  load in Node, far more than the 0.24 ms timed in isolation earlier. It
  runs the filter three times and sorts the result on every request.
  Keeping one pre-sorted array per sort key and counting in the same pass
  as the filter would remove most of it. Estimated saving on the Worker: 5
  to 10 ms of the logs page's 20 to 30. This is an estimate from the
  profile, not a measurement, and the page would still be over the limit.
- **A smaller page size would not fix it either.** The logs page costs a
  median of 17 to 20 ms on the Worker with one row or none. The page size
  is unchanged at 25.

Conclusion: server rendering with Next.js does not fit Workers Free for
more than a few hundred requests in a row. The options are a host without
a per-request CPU cap, or the static export described under Hosting.

## Security

- **CSP with a per-request nonce** from `src/proxy.ts`: `script-src 'self'
  'nonce-…' 'strict-dynamic'`, no `unsafe-inline` and no `unsafe-eval` for
  scripts in production; `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`, `frame-ancestors 'none'`. `style-src-attr
  'unsafe-inline'` is allowed for the five inline `style` attributes that
  carry sizes and custom properties. No violation is reported on any page
  (checked with a `securitypolicyviolation` listener).
- **Other headers** from `next.config.ts` for rendered pages and
  `public/_headers` for static files: HSTS (2 years, preload), `nosniff`,
  `Referrer-Policy`, COOP and CORP `same-origin`, `Permissions-Policy` that
  turns off camera, microphone, geolocation, payment and USB. Verified with
  `curl -I` on `next start` and on the local Worker.
- **Session:** an HMAC-SHA-256 signed, http-only, `SameSite=Lax` cookie
  (`Secure` in production), verified on the server on every request. The role
  is checked in layouts, pages, server actions and the route handler. The
  proxy is not part of authorisation.
- **Input:** URL parameters, cookies and server-action arguments are parsed
  with Zod before use. User text reaches the DOM only through React (no
  `dangerouslySetInnerHTML`). CSV cells that start with `=`, `+`, `-` or `@`
  are prefixed so a spreadsheet does not run them.
- **No third-party requests.** Fonts are self-hosted by `next/font` at build
  time; there are no analytics, no CDN scripts, no images from other hosts.
- **No secrets in git.** `SESSION_SECRET` is read from the environment. A
  production build refuses to sign or verify a session without it; the
  built-in fallback works under `npm run dev` and in unit tests only.
- **Cookies as storage have a size check.** Saved rates and recorded calls
  live in cookies, and a browser silently drops one over 4,096 bytes. Both
  stores measure the percent-encoded value, drop the oldest entries until it
  fits, and report a failed save if it still does not.
- **Server actions** are public POST endpoints by design. Each one checks the
  session and validates its arguments itself.

## Rendering and accessibility

- **375 px:** no horizontal scroll on sign-in, the three interpreter pages (in
  a live call too), call logs and rates, checked by the e2e run. The shell's
  sidebar becomes a top bar; the table drops columns by its own width
  (container query) and moves the start time under the call id; the call
  controls keep their names and drop their text.
- **Tables at every width:** a column is hidden while the table is narrower
  than the step the column names (40, 52, 60 or 70 rem of table width, not of
  viewport), so no column is ever cut off at the edge. The admin table shows
  all ten columns from 70 rem (a 1440 px window) and eight at 1280 px, where
  Type and Wait move to the row's drawer. The e2e run checks nine widths from
  375 to 1440 px and the view sorted by charge.
- **Call room:** tiles sit two to a row and an odd last tile is centred, so
  three people read as 2 + 1. Checked with 1, 2, 3 and 4 tiles at 375, 1280
  and 1440 px.
- **Light and dark** follow `prefers-color-scheme`. Every colour is one
  `light-dark()` token. The call stage and the docked call bar set
  `color-scheme: dark` and get the dark values in both themes.
- **Keyboard:** skip link first, then the navigation. Enter submits sign-in.
  Dialogs are native `<dialog>` (focus trap, Escape, inert page). The incoming
  call ignores Escape and focuses Accept. The drawer returns focus to the row
  that opened it. A failed save moves focus to the first invalid field; a new
  rule card takes focus; removing one returns it to "Add a rule".
- **Semantics:** one `main`, `nav`, `header`; real buttons and links; toggles
  expose `aria-pressed`; fields are labelled and their errors are linked with
  `aria-describedby` and `aria-invalid` by the `Field` wrapper; sortable
  headers report `aria-sort`.
- **Live regions** are used for results of an action (saved, failed,
  reconnecting, availability). Nothing announces on every keystroke; the call
  timer is not a live region.
- **Motion:** every decorative animation stops under
  `prefers-reduced-motion`, and the sign-in backdrop and cycling word also
  pause while the tab is hidden.
- **axe-core 4.14** through Playwright, tags WCAG 2.0 to 2.2 A/AA: 0
  violations on sign-in, interpreter home, device check, incoming call, room,
  docked call bar, rating, call logs, drawer, rates and rates with errors,
  light and dark where it matters.

**Design review.** Done on the built pages on 2026-12-29: 13 screen states at
375 px and 1440 px, light and dark (52 frames from `e2e/capture.mjs`). Found
and fixed: the call stage stayed light because `light-dark()` was being
polyfilled (fixed by targeting browsers that support it); tiles in the room
were small with the controls floating mid-stage; the Status column was
clipped on the phone table; tiles and filters stacked one per row on the
phone; icons in table cells collapsed to dots; date inputs overlapped; a
segmented label wrapped; the call bar said "On a call" while a call was only
ringing; "Accept" did not get focus.

Second round, owner's review on 2026-12-30: the Charge column was cut off at
1440 px (ten columns needed 1,161 px and the table had 1,134; the steps above
replace two fixed breakpoints that did not add up); the Type filter clipped
its longest option at 375 px (the e2e run now measures every option of every
select against its control); three tiles in the room left an empty fourth
cell.

**Code review.** Codex CLI 0.178.0 reviewed the whole repository on
2026-12-30 and returned 26 findings, each with a reproduction. All were
checked against the code; 25 were fixed, each with a test where one could be
written. The ones that mattered most: an interpreter could open any call's
drawer by putting its id in the URL (the rows were scoped, the drawer was
not); a production build fell back to a known signing secret when
`SESSION_SECRET` was missing; the 404 page is prerendered, so its scripts had
no nonce and the CSP blocked all of them (18 console errors, confirmed by
running the new test without the fix); saved rates could outgrow the cookie
and report success; switching scope in the rates form threw away unsaved
edits without asking. Not taken: requiring canonical base64url in the session
cookie, because the signature is checked over the body exactly as received
and a different spelling of the same signature changes nothing.

## Stack and dependencies

Vanilla would not do here: the point of the demo is how a React and Next.js
application is put together.

| Dependency | Why it is here |
|---|---|
| `next` 16.5.3 | The framework under review: App Router, server components, server actions, streaming |
| `react`, `react-dom` 19.3.1 | Required by Next.js; `useOptimistic`, `useActionState`, `useSyncExternalStore` are used directly |
| `zod` 4.6.7 | One schema validates the same data in the browser and in server actions; also parses URL parameters and cookies |
| `server-only` | Makes importing session or cookie code into a client component a build error |
| `typescript` 6.0.3 | Strict mode with `noUncheckedIndexedAccess`; 6.x because `eslint-config-next` does not accept 7 yet |
| `eslint`, `eslint-config-next` | Lint, including the React hooks and Core Web Vitals rules |
| `babel-plugin-react-compiler` | Build-time memoisation (see below) |
| `vitest`, `jsdom`, `@vitejs/plugin-react` | Unit and component tests |
| `@testing-library/react`, `/dom`, `/user-event`, `/jest-dom` | Component tests through roles and labels, as a user finds things |
| `@playwright/test`, `@axe-core/playwright` | End-to-end runs and automated accessibility checks |
| `@opennextjs/cloudflare`, `wrangler` | Build and run the Cloudflare Worker |
| `@types/*` | Types for Node and React |

Not in the project: a component library, Tailwind, a CSS-in-JS runtime, a
global store, a data-fetching library, a form library, a date library, an icon
package (25 icons are inline paths in `src/ui/icon.tsx`).

All versions are pinned, and each was at least five days old on 2026-12-29.
`terser` is overridden to 5.51.4 for GHSA-6jpm-p5cq-9q44; it comes in through
the OpenNext build tool and never ships to the browser.

**Zod on the client** costs about 31 kB gzip, on the rates page only. That is
the price of running the same schema on both sides. The alternative is to keep
Zod at the server boundary and share a plain validation function; I kept the
shared schema because it is the simpler thing to reason about.

## What is switched on, and why

| Setting | What it does here |
|---|---|
| Server components by default | 17 of 64 source modules are client modules. Tables, tiles, the drawer's content and page chrome render on the server and send no component code |
| Streaming with `Suspense` | The logs table is in the first flush; the summary tiles follow. Their skeleton has the same grid and tile sizes, so CLS stays at 0.006 |
| `loading.tsx` | A skeleton inside the shell while a page's data loads on navigation |
| `next/dynamic` for the call kit | Engine, dialogs, room and docked bar are one 10.8 kB chunk requested when the interpreter goes online |
| React Compiler (`reactCompiler: true`) | Memoises components at build time; the source has no `useMemo` or `useCallback` to maintain |
| `next/font` | Fonts are downloaded at build time and served from the same origin with a size-adjusted fallback (CLS 0 on sign-in). The display face is not preloaded, so only the page that uses it fetches it |
| `browserslist` for current browsers | No polyfills, and `light-dark()`, `@starting-style`, container queries and native `<dialog>` ship as written. Lightning CSS was otherwise rewriting `light-dark()` in a way that broke nested colour schemes |
| `Link` prefetch off for row links and export | 25 row links per page would each prefetch a drawer |
| Immutable caching for `/_next/static/*` | Hashed files are cached for a year (`public/_headers`) |
| `poweredByHeader: false` | One header less |

Not switched on:

- **Cache Components / Partial Prerendering.** Next.js recommends it for new
  apps. Two reasons against, both checked on 2026-12-29: a nonce-based CSP is
  incompatible with it (Next.js docs, "Content Security Policy": pages with a
  nonce must render dynamically), and the OpenNext Cloudflare adapter 1.21.2
  warns at build time that it is not fully supported
  ([opennextjs-cloudflare#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)).
  Every page here reads the session cookie anyway.
- **`experimental.inlineCss`.** It would remove two small render-blocking
  requests on first load and repeat 8.5 kB in every document afterwards.
- **`next/image`.** There are no raster images.

## What Next.js is criticised for, and what this project does about it

Sources were opened and checked on 2026-12-29. Some authors work for
competing hosts; that is marked.

| Criticism | Source | Here |
|---|---|---|
| A large client bundle even for mostly static pages; server components shrink it less than promised | Nadia Makarevich, ["React Server Components: do they really improve performance?"](https://www.developerway.com/posts/react-server-components-performance), 2025 | True here too: about 154 kB gzip is framework on every route. What can be controlled is controlled: 1 to 5 kB of own client code per route, the call kit on demand, the validation library on one route. The table above shows both parts |
| The page is sent twice, as HTML and as the RSC payload | [vercel/next.js discussion 42170](https://github.com/vercel/next.js/discussions/42170); ["One year with Next.js App Router"](https://paperclover.net/blog/webdev/one-year-next-app-router), 2025 | Not avoidable. Kept small by rendering one page of 25 rows: the logs document is 13.9 kB gzip |
| Caching was implicit and surprising | Next.js team, ["Our journey with caching"](https://nextjs.org/blog/our-journey-with-caching), 2024; [PropelAuth](https://propelauth.com/post/nextjs-challenges), 2024 | Nothing is cached. Every page is per-user and rendered on request; mock data is memoised in module scope and that is stated where it happens. No `use cache`, no `revalidate` |
| Navigation waits for the server | paperclover, above; ["Why we ditched Next.js"](https://dev.to/lindesvard/why-we-ditched-nextjs-for-tanstack-start-4bp7), 2025 | The filter bar shows the choice at once with `useOptimistic` and keeps the old rows, dimmed, until the new ones arrive (54 ms locally). Truly local state (the call, the form, the sidebar) never touches the server |
| Hard to run well outside Vercel | Eduardo Bouças (Netlify), ["You should know this before choosing Next.js"](https://eduardoboucas.com/posts/2025-03-25-you-should-know-this-before-choosing-nextjs/), 2025; Next.js, ["Next.js across platforms"](https://nextjs.org/blog/nextjs-across-platforms), 2026 | Tried, and partly confirmed. The app builds for a Cloudflare Worker through OpenNext with no storage bindings, and the whole e2e suite passes there. On the Workers Free plan it did not fit the CPU limit per request, so the live site runs on Vercel; the Worker build stays as a second target. Details under Hosting |
| The server/client component model is hard to keep straight | PropelAuth and paperclover, above | Twice during this build a constant exported from a `'use client'` file was read on the server and silently became a reference instead of a value. The rule that came out of it: client files export components only; shared constants live in plain modules (`src/ui/shell/nav.ts`, `src/lib/logs-params.ts`) |
| Server actions are public endpoints with non-obvious behaviour | [Next.js docs, server actions](https://nextjs.org/docs/app/guides/server-actions) | Each action calls `requireRole` and parses its arguments with Zod. Reads never go through actions |
| Middleware as an auth boundary: CVE-2025-29927 let a header skip it | [GHSA-f82v-jwr5-mffw](https://github.com/vercel/next.js/security/advisories/GHSA-f82v-jwr5-mffw); [the researchers' write-up](https://zhero-web-sec.github.io/research-and-things/nextjs-and-the-corrupt-middleware), 2025 | The proxy only sets the CSP header. Authorisation is `requireRole`, next to the data, on every entry point |
| RCE in React Server Components (CVE-2025-55182) | [React advisory](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components), 2025 | Patched versions, pinned; `npm audit` is part of the routine. A framework bug of this kind cannot be designed around, only updated |
| Churn and breaking changes | [Northflank](https://northflank.com/blog/why-we-ditched-next-js-and-never-looked-back) (hosting vendor), 2025 | Stable APIs only, one experimental exception named under Hosting (the adapter's Node proxy). Product code does not import from `next/*` outside routing, fonts and cookies: the call machine, the query layer and the design system are plain React and TypeScript |
| Slow dev server and builds | [vercel/next.js issue 48748](https://github.com/vercel/next.js/issues/48748) | Not a problem at this size with Turbopack: a clean production build takes about 6 s |
| Server rendering is slow under load | [Platformatic benchmark](https://blog.platformatic.dev/react-ssr-framework-benchmark-tanstack-start-react-router-nextjs) (their product is in the test), 2026 | Measured, not assumed: on the Cloudflare Worker (the first host) a median of 10 to 14 ms CPU for light pages and 20 to 30 ms for the logs page, over the Free plan's 10 ms. Under sustained load 36% of requests were rejected with error 1102; figures above. Not measured on Vercel |

## Hosting

Live at <https://relay.onegoodman.studio> on Vercel, Hobby plan, since
2027-01-01. The project is imported from this repository with the Next.js
preset and no overrides: `next build`, no adapter. One environment variable,
`SESSION_SECRET`, for Production. No storage, no cron, no paid add-on. A push
to `main` deploys. The domain is a `CNAME` to Vercel with Cloudflare's proxy
off, so Vercel terminates TLS.

Verified on 2027-01-01:

- The first build, from commit `f32ee7b`, took about 40 s and needed no
  change to the code or the configuration. The build log warns that
  `"engines": { "node": ">=22" }` will follow new Node.js majors.
- All 34 end-to-end tests pass against the custom domain
  (`E2E_BASE_URL=https://relay.onegoodman.studio npx playwright test`) and
  against the `vercel.app` address: sign-in as each role, the call flow, logs
  with filters and CSV export, the rates form, the 404 page, axe on every
  screen.
- One run, started right after the redeploy that added the secret, passed 32
  of 34: two admin tests got the error page at sign-in. The same tests then
  passed 12 of 12, and two further full runs passed 34 of 34. Likely cause,
  not confirmed: the first requests were still served by the deployment
  without the secret.
- `curl -I` shows the Content-Security-Policy with a per-request nonce and
  `Strict-Transport-Security`. Pages behind sign-in redirect to `/` without a
  session.
- Eight plain requests to `/` from one machine in Europe took 0.15 to 0.17 s
  each, all 200.
- After the DNS record changed, the certificate for the custom domain was
  issued in about 12 minutes.

Not verified on Vercel:

- Lighthouse on the live URL (the scores in this document are from the local
  production build).
- CPU time per request and behaviour under load. No load test was run: a
  Hobby project that exceeds its included usage is paused, not billed, and
  does not resume by itself.

### The first host: Cloudflare Workers Free

From 2026-12-30 to 2027-01-01 the same domain pointed at a Cloudflare Worker
named `relay` on the Free plan (10 ms CPU per request, 100,000 requests a
day; static asset requests are free and unlimited), built by
`@opennextjs/cloudflare` 1.21.2 and deployed with `wrangler deploy`. No KV,
R2, D1 or Durable Objects.

What held there: the upload was 6,336 KiB (1,349 KiB gzip) with 37 static
files and a startup time of 16 ms; all 34 end-to-end tests passed against
the live Worker; `proxy.ts`, which the adapter calls experimental, worked in
production; redirects after server actions worked.

What did not: CPU time. Every rendered page took a median of 10 to 30 ms
against the limit of 10 ms, and sustained traffic got error 1102 on 36% of
requests ("CPU on the live Worker" and "Sustained load on the live Worker"
above). About 70% of that time is the framework and runtime, so a smaller
page would not have brought it under the limit. The two ways to stay on the
Free plan were a static export, which would cost flow B its point
(server-rendered rows and streamed tiles), or another host. The Worker build
remains in the repository as a second target: `npm run cf:preview` runs it
locally. `wrangler.jsonc` no longer declares the domain.

## Known limits

- The unsaved-changes guard covers reload, tab close and clicks on in-app
  links. It does not intercept the browser's back button (the App Router has
  no navigation-blocking API) or the sign-out button.
- The cookie that stands in for a database holds the last 6 demo calls and
  rates for 3 scopes.
- Times are shown in UTC; there is no time-zone picker.
- Tested in Chromium only. Firefox and Safari were not run.
- The call room shows drawn placeholders, not video; no camera or microphone
  is requested.
- No Storybook. The components are covered by tests and by the screens that
  use them.
