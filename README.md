# AgencyOS — Marketing Agency Management System

An operating system for marketing agencies: clients, projects, campaigns, a dependency-aware task engine with SLAs and emergencies, content and creative workspaces, approvals, calendars, team capacity, attendance, leave, payroll, quotes, invoices, payments, expenses, profitability and analytics — all permission-driven and multi-tenant ready.

The frontend is React 18 + Vite (JavaScript / JSX). Data is persisted in the browser (localStorage) behind a repository layer so the same services can be pointed at the HTTP API backed by [`database/schema.sql`](database/schema.sql).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine unit tests (vitest)
npm run build
```

Sign in with any seeded employee on the login screen to see the product from that role's point of view (Owner, Project Manager, Account Manager, Content Creator, Creative, HR & Finance, Finance, …).

## Configuration — the only place to change identity, rules and roles

| File | Controls |
| --- | --- |
| `src/config/brand.js` | Name, logo, colors, fonts, radius. Projected onto CSS custom properties by `lib/theme.js`; no component hard-codes a color or the product name. |
| `src/config/system.js` | Organization, timezone, currency, working hours and days, SLA warning thresholds, capacity thresholds, payroll and finance rules, worker intervals. |
| `src/config/permissions.js` | Every permission key (supports `*` and `namespace.*` wildcards). |
| `src/config/roles.js` | Roles → permissions and default dashboard. Add a role here; no UI changes are needed. |
| `src/config/navigation.js` | Sidebar groups and the permissions each item requires (also used by route guards). |
| `src/config/taskTypes.js` | Task types, SLA hours, default estimates, platforms. |
| `src/config/statuses.js` | Every status with label and tone. |
| `src/config/notifications.js` | Notification types and channels. |

The Settings screen renders all of this read-only, including a full role × permission matrix.


## Algorithm — dependency-aware task engine

```
Create/update task
  → resolve dependencies (blocked until preds done)
  → compute deadline from task type SLA hours
  → capacity engine checks assignee load vs working hours
  → conflict / emergency flags if SLA breach risk
  → notifications from config/notifications.js
Payroll / finance / profitability engines are pure functions over the same repository layer (localStorage now → HTTP later via database/schema.sql).
```

Permissions: every route and nav item checks `RequirePermission` against `config/roles.js` × `config/permissions.js` (supports `*` and `namespace.*`).

## Architecture

```
src/
├── config/        central brand, system, roles, permissions, navigation, statuses
├── routes/        AppRoutes (lazy routes) + RequirePermission guard
├── layouts/       AppLayout (sidebar, topbar, ⌘K palette, global modals, task drawer)
├── modules/       one folder per page; page-only components live in modules/<page>/components
├── components/    reusable UI (tables, charts, drawers, finance documents, people widgets…)
├── hooks/         data subscriptions and derived insights (capacity, health, profitability…)
├── services/      business operations — the only code that writes data
│   ├── engines/   pure functions: dependency, deadline, SLA, capacity, conflicts, payroll, finance, profitability, performance
│   └── workers/   SLA and finance sweeps (overdue escalation, invoice aging)
├── lib/           db (store + repositories), auth helpers, realtime, session, theme
├── data/seed/     demo organization
└── styles/        variables.css, global.css, animations.css
```

Layering mirrors the intended backend:

1. **UI** (modules/components) reads through hooks and calls services. It asks `can(permission)`, never "is this a PM?".
2. **Services** authorize the actor (`authorize(actorId, permission)`), validate state transitions, write through repositories, append an activity log entry and emit notifications.
3. **Engines** are pure and unit-tested; they compute deadlines, SLA state, capacity, conflicts, payroll, totals and margins.
4. **Repositories** stamp `organizationId`, timestamps and soft-delete; the activity repository is append-only.
5. **Workers** run on intervals (in production: a job queue) to escalate overdue tasks to emergencies and age invoices.

### Task engine highlights

- Dependencies block a task until predecessors complete; cycles are rejected.
- Dynamic deadlines: when a dependency finishes late or early, downstream due dates shift by each task's SLA from the actual handoff (`plannedDueAt` keeps the original plan).
- SLA warnings at configured hours-before-due, then overdue, then automatic emergency escalation.
- Emergencies jump queues, notify owners and are visible on every dashboard.

## Security model

- **RBAC from config.** Route guards use the navigation permissions; services re-check permissions on every write, so hiding a button is never the only protection.
- **Client scoping.** Users without an agency-wide permission (`tasks.view.all`, `projects.view` or `invoices.view`) only see clients they have assigned tasks or campaigns for, and only those clients' files (`hooks/useScopedData.js`). Content creators and creatives see assigned work unless granted wider access.
- **Payroll and salary.** Salary is only rendered for `salary.view`. Regular employees never see the Compensation tab, not even on their own profile (being the profile owner does not grant it), and payroll periods lock once approved. **Server-side, the API must strip salary from employee payloads for anyone without `salary.view`;** the schema enforces this by storing salary in `employee_compensation`, which the application database role cannot read.
- **Immutable audit trail.** Activity is append-only in the app; in PostgreSQL an UPDATE/DELETE/TRUNCATE trigger rejects mutation even for superusers, and the app role has no UPDATE/DELETE grant.
- **Tenant isolation.** Every organization-owned row carries `organization_id`, and PostgreSQL row-level security restricts each request to `app.organization_id` (set with `SET LOCAL` from the verified token).
- **Public quote links** use an unguessable token; only its hash is stored. The page exposes that single quote and records the client's response in the activity log.
- **Uploads** are type- and size-checked; in production files live in private object storage served via short-lived signed URLs.
- **Separation of duties.** You cannot approve your own leave or expense; payments must be verified before reconciliation; invoices with payments cannot be cancelled.

### Production checklist (backend)

- Authentication: argon2id password hashes, short-lived JWT access tokens, rotating refresh tokens (`refresh_tokens`), optional MFA, lockout after failed attempts.
- Set `app.organization_id` and `app.employee_id` per request transaction; connect as `agencyos_app`, and use `agencyos_payroll` only inside the payroll service.
- Validate every request body server-side with the same rules the services apply here.
- Rate-limit login and the public quote endpoint; send security headers (CSP, HSTS).
- Ship email/WhatsApp notifications through a queue with retries.

## Database

[`database/schema.sql`](database/schema.sql) targets PostgreSQL 15+: 38 tables with foreign keys, CHECK constraints that mirror the status config, partial indexes for hot queries (open tasks per assignee, unread notifications, receivables), a GiST index for meeting-overlap detection, soft-delete columns, `updated_at` triggers, row-level security on every tenant table, and the payroll-period lock enforced in the database.

```bash
createdb agencyos && psql -d agencyos -f database/schema.sql
```
