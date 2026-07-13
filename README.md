# Atlas OS

A modular business operating system. Ships empty; you install the capabilities you need.

Sprint 1 is complete: the module system, the marketplace, the install engine, the shell.

---

## Run it

```bash
npm install
cp .env.example .env        # add your Neon DATABASE_URL + AUTH_SECRET
npx prisma db push
npm run db:seed
npm run dev
```

Sign in, go to `/marketplace`, and try installing **Billing** first. It will refuse, and tell you why. That refusal is the product.

---

## The one thing to understand

`src/core/modules/types.ts` is the whole architecture. Everything else is an implementation of it.

The core knows three things about modules: they have a **manifest**, they **provide** capabilities, and they **need** capabilities. It knows nothing about what a CRM or an invoice is, and it never will.

**The test:** adding a module must require zero changes to any file in `src/core/` or `src/components/`. If you ever edit the sidebar to add a nav item, the abstraction has failed — fix the contract, not the symptom.

```
src/
  core/          the platform. Never imports from modules/.
    modules/     the contract + registry + capability graph
    containers/  ContainerProvider seam (in-process today, Docker later)
    auth/        requireOrg() — the ONLY tenancy chokepoint
  modules/       the apps. Never import each other.
  server/        lifecycle actions
  app/           routes. `(app)/m/[slug]/[[...segments]]` hosts every module.
```

---

## Decisions I made against the PRD, and why

**Dropped FastAPI, SQLAlchemy, Celery, Meilisearch, MinIO from Phase 1.**
The PRD's stack is two languages, two ORMs, and five infra services before the first user. Every one is a place to get stuck. Atlas OS runs on Next.js + Prisma + Postgres — the stack Atlas CRM already runs on — which means **the CRM becomes your first module instead of a rewrite.** That is the single decision that makes this project survivable. Python services can return later as an out-of-process capability provider; the contract already allows it.

**Dropped Better Auth for Auth.js v5.** Same reason: you run Auth.js in production today. A second auth system buys zero user-visible value.

**The marketplace is a dependency graph, not a card grid.** Billing declares `needs: ["crm.customer.lookup"]`. The core refuses to install it without a provider, and refuses to uninstall CRM while Billing is live. This is what stops Atlas OS from becoming a monolith with a nice sidebar. It is also the honest answer to *"why is this not just an ERP?"*

**No revenue/customer/storage widgets on the dashboard.** They'd show `$0` because Billing isn't installed, which teaches people to distrust the dashboard. The dashboard reports on the system; modules contribute their own widgets when they exist.

**Uninstall removes the app, not the data.** Deleting a customer's CRM records because they toggled a button is hostile. A separate, explicit erase flow comes later.

---

## Two risks you should hold in your head

**1. Prisma bypasses RLS.** There is no database-level net. Tenancy lives entirely in `requireOrg()` and the discipline of threading `organizationId` into every where-clause. One missed clause leaks one customer's data into another's dashboard. Enforce it in review; consider an ESLint rule that bans raw `prisma.` calls outside `src/server/`.

**2. The marketplace is still theatre until something third-party can install.** Right now "install" means flipping a row and lazily importing TypeScript that already shipped in your repo. That's honest and useful — but the CasaOS comparison only becomes true when `ContainerProvider` has a Docker implementation and modules ship independently of core deploys. The interface is built so that day costs you one file, not a rewrite. Don't kid yourself that it's already here.

---

## Sprint 2

1. **Port Atlas CRM into `src/modules/crm/`.** This is the real test of the contract and the highest-value thing you can do. If the port is clean, the architecture is real. If you have to bend the core to make it fit, the contract has a bug — fix the contract.
2. Command palette + global search (search is a *capability* modules register into, not a core feature that reaches into module tables).
3. Onboarding + org creation flow.
4. Settings, including per-module settings rendered from `ModuleSetting`.

Do not build Docker, AI, or monitoring until the CRM port is done and someone other than you has logged in.
