# Relay

A demo of tables, forms and a call interface: an interpreter takes a call in
the browser, an admin reviews the call logs and sets the rates. Everything in it is
mock data. There is no backend, no database and no media SDK.

**Live: <https://relay.onegoodman.studio>**

Built with Next.js 16 (App Router), React 19, TypeScript and CSS Modules.

## What to look at

| Flow | Where | What it shows |
|---|---|---|
| **A. Interpreter on call** | sign in as *Interpreter* → **Go online** | A call as an explicit state machine driven by a mock media engine. The call survives navigation as a docked bar. The call kit is downloaded only when you go online. |
| **B. Call logs** | sign in as *Admin* | 5,000 rows, one page rendered on the server per request. Filters, sort, page and the open row are the URL. Summary tiles stream separately. CSV export. |
| **C. Rates** | *Admin* → **Rates** | One form with modes. Repeatable rule cards, errors after the first submit, optimistic save with rollback, unsaved-changes guard. |

Any email and password sign you in. The role picker chooses the account.

## Run it

```bash
npm install
npm run dev
```

Node 22 or newer.

| Command | What it does |
|---|---|
| `npm run build` / `SESSION_SECRET=… npm start` | Production build and server. A production build will not sign sessions without a secret; any long string does locally |
| `npm test` | Unit and component tests (Vitest, Testing Library) |
| `npm run test:e2e` | Playwright against the production build: the three flows, layout from 375 to 1440 px, axe |
| `npm run lint` / `npm run typecheck` | ESLint, `tsc --noEmit` |
| `npm run cf:preview` | Build the app as a Cloudflare Worker and run it locally: the second build target, kept from the first deployment (copy `.dev.vars.example` to `.dev.vars` and fill it in first) |
| `node scripts/measure.mjs` | First-load requests and bytes per route |

The first `npm run test:e2e` needs a browser: `npx playwright install chromium`.

## Map

```
src/
  app/                       routes only: thin pages, layouts, one route handler
    (public)/page.tsx          sign-in
    (interpreter)/interpreter  home, call room, own call logs   ← requireRole('interpreter')
    (admin)/admin              call logs (+ CSV export), rates  ← requireRole('admin')
  proxy.ts                   per-request CSP nonce (not an auth boundary)

  ui/                        the design system; knows nothing about the product
    styles/tokens.css          colours (light-dark), space, type, motion
    button, field, choice,     primitives; Field wires label, description,
    bits, modal, data-table    error and aria into any control
    shell/                     app shell, collapsible sidebar (state in a cookie)

  call/                      flow A
    machine.ts                 pure reducer: every call state and transition
    store.ts                   external store at module scope (outside React)
    engine.ts                  MediaEngine: the interface a real SDK would implement
    kit/                       loaded on demand: mock engine, controller, dialogs, room

  features/                  product screens composed from ui/
    signin/  logs/  rates/  call/
  data/                      seeded mock calls and the query layer
  lib/                       session, URL params, rates schema, CSV, formatting
```

Rules the code follows:

- **Server by default.** A component is a client component only if it handles
  an event or holds state. The table, its pagination and its sort headers are
  server components: sorting and paging are links.
- **The URL is the state** of the logs screen. One typed parser reads it; a bad
  value resets that field only.
- **Validation is written once.** The rates schema runs in the browser for
  inline errors and again in the server action.
- **The session is checked next to the data** (`requireRole` in layouts, pages,
  actions and the route handler), not in the proxy.
- **CSS:** tokens as custom properties, `@layer` for order, container queries
  for components, no utility framework, no runtime styling.

Measurements, the dependency list with reasons, and what was switched on and
why are in [docs/audit.md](docs/audit.md).

## Where this comes from

Relay is a demo of tables, forms and a call interface, inspired by tasks from
a closed product whose frontend I led. That code is under NDA, and nothing
here is taken from it: no code, text, styles, assets or data. Every name and
number in Relay is invented.

## What differs from the original

Relay uses a different stack from the product that inspired it, chosen for
what a small demo needs.

| Original | Relay | Why |
|---|---|---|
| Pages Router | App Router with Server Components | To show current Next.js |
| PrimeReact | Own primitives on CSS Modules | The demo is meant to show CSS and markup |
| Redux Toolkit | State in the URL, plus one small external store for the call | The demo has little client state: filters, sort and page belong in the link, and only the call outlives a page |
| tRPC and a database | Generated mock data, Server Actions and one route handler | There is no backend here |
| A video call SDK | A mock engine behind an interface | No camera, network or keys are needed |

## How it was built

With AI coding agents (Claude Code). The architecture, the scope, the review
and the decisions are mine; the agents wrote most of the code and ran the
builds, tests and measurements under that direction. I am saying so because a
reader of this repository should know how to weigh it: judge the structure,
the trade-offs and what the measurements show.

## Deployment

Live at <https://relay.onegoodman.studio> on Vercel (Hobby plan), built from
this repository with the Next.js defaults. It needs one environment variable,
`SESSION_SECRET`, and no storage. A push to `main` deploys.

The first deployment, on 2026-12-30, was a Cloudflare Worker on the Free plan
through the OpenNext adapter. It worked, but rendering a page took 10 to 30 ms
of CPU against that plan's limit of 10 ms per request, and under sustained
traffic the Worker was throttled. The app moved to Vercel on 2027-01-01; the
Worker build still works and stays in the repository (`npm run cf:preview`).
See [docs/audit.md](docs/audit.md#hosting) for the measurements and for what
was verified on the live URL.
