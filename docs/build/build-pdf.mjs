/**
 * Builds docs/<Brand>-Technical-Documentation.pdf.
 *
 * 1. Loads the live configuration (brand, system, roles, permissions, navigation, task types) through Vite.
 * 2. Parses database/schema.sql into ERDs, a relationship catalogue and a data dictionary.
 * 3. Generates the repository path index, role matrix, route map and screen walkthrough.
 * 4. Fills docs/source/document.html, renders Mermaid diagrams, paginates with Paged.js and prints with Chrome.
 */
import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";
import { SCREENS } from "./screens.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "../..");
const docsDir = path.resolve(here, "..");
const cacheDir = path.join(here, ".cache");
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const VERSION = "1.0";
const AUTHOR = "Azer El-Said";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fileUrl = (p) => pathToFileURL(p).href;
const nm = (p) => path.join(here, "node_modules", p);
/** Mixes a #rrggbb color with white; `amount` is the share of the original color (0–1). */
const tint = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c * amount + 255 * (1 - amount));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, "0")).join("")}`;
};
const longDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/* ------------------------------------------------------------------ config */

async function loadConfig() {
  const vite = await createServer({
    root: projectRoot,
    configFile: path.join(projectRoot, "vite.config.js"),
    logLevel: "error",
    appType: "custom",
    server: { middlewareMode: true, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const load = (p) => vite.ssrLoadModule(p);
    const [brand, system, roles, permissions, navigation, taskTypes, auth] = await Promise.all([
      load("/src/config/brand.js"),
      load("/src/config/system.js"),
      load("/src/config/roles.js"),
      load("/src/config/permissions.js"),
      load("/src/config/navigation.js"),
      load("/src/config/taskTypes.js"),
      load("/src/lib/auth/permissions.js"),
    ]);
    return {
      BRAND: brand.BRAND,
      SYSTEM: system.SYSTEM_CONFIG,
      ROLES: roles.ROLES,
      PERMISSIONS: permissions.PERMISSIONS,
      NAVIGATION: navigation.NAVIGATION,
      TASK_TYPES: taskTypes.TASK_TYPES,
      SUPPORTED_FILE_TYPES: taskTypes.SUPPORTED_FILE_TYPES,
      roleHasPermission: auth.roleHasPermission,
    };
  } finally {
    await vite.close();
  }
}

/* ------------------------------------------------------------------ repository index */

const TREE_EXCLUDE = new Set(["node_modules", ".git", "dist", ".cache", ".DS_Store", ".cursor"]);
const TREE_NOTES = {
  database: "PostgreSQL schema",
  docs: "this documentation",
  "docs/build": "PDF + screenshot pipeline",
  "docs/screenshots": "annotated screens",
  "docs/source": "document content + print CSS",
  scripts: "tooling",
  src: "application source",
  "src/components": "reusable UI",
  "src/config": "central configuration",
  "src/data/seed": "demo organization",
  "src/hooks": "data + derived insights",
  "src/layouts": "app shell",
  "src/lib": "infrastructure",
  "src/modules": "one folder per page",
  "src/routes": "routing + guards",
  "src/services": "business operations",
  "src/services/engines": "pure business logic",
  "src/services/workers": "background sweeps",
  "src/styles": "global CSS + tokens",
};

async function walk(dir, rel = "") {
  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => !TREE_EXCLUDE.has(e.name));
  entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const out = [];
  for (const e of entries) {
    const relPath = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push({ name: e.name, relPath, dir: true, children: await walk(path.join(dir, e.name), relPath) });
    else out.push({ name: e.name, relPath, dir: false });
  }
  return out;
}

function renderTree(nodes, extraFiles) {
  let files = 0;
  const lines = [`<span class="d">${esc(path.basename(projectRoot))}/</span>`];
  const visit = (list, prefix) =>
    list.forEach((n, i) => {
      const last = i === list.length - 1;
      const branch = `${prefix}${last ? "└── " : "├── "}`;
      if (n.dir) {
        const note = TREE_NOTES[n.relPath] ? `  <span class="c">${esc(TREE_NOTES[n.relPath])}</span>` : "";
        lines.push(`${esc(branch)}<span class="d">${esc(n.name)}/</span>${note}`);
        visit(n.children, `${prefix}${last ? "    " : "│   "}`);
      } else {
        files += 1;
        lines.push(`${esc(branch)}${esc(n.name)}`);
      }
    });
  const docs = nodes.find((n) => n.relPath === "docs");
  extraFiles.forEach((f) => {
    if (docs && !docs.children.some((c) => c.name === f)) docs.children.unshift({ name: f, relPath: `docs/${f}`, dir: false });
  });
  visit(nodes, "");
  return { html: `<div class="repo-tree">${lines.join("\n")}</div>`, files };
}

/* ------------------------------------------------------------------ schema */

const DOMAINS = [
  {
    id: "identity",
    title: "Organization, identity & access",
    tables: ["organizations", "roles", "role_permissions", "departments", "employees", "employee_compensation", "user_accounts", "refresh_tokens"],
  },
  { id: "clients", title: "Clients, projects & campaigns", tables: ["clients", "client_contacts", "client_social_accounts", "projects", "project_members", "campaigns", "campaign_members"] },
  { id: "tasks", title: "Task engine, files & approvals", tables: ["tasks", "task_dependencies", "task_checklist_items", "task_comments", "revisions", "files", "file_versions", "approval_events"] },
  { id: "people", title: "Scheduling, time, attendance & leave", tables: ["meetings", "meeting_attendees", "time_entries", "attendance_records", "holidays", "leave_requests"] },
  { id: "payroll", title: "Payroll (restricted)", tables: ["payroll_runs", "payroll_adjustments", "employee_compensation", "employees"] },
  { id: "finance", title: "Finance", tables: ["quotes", "invoices", "document_line_items", "payments", "expenses"] },
  { id: "audit", title: "Notifications & audit", tables: ["notifications", "activity_logs"] },
];

const PURPOSE = {
  organizations: "Tenant root. One row per agency; settings hold working hours, SLA warnings and thresholds.",
  roles: "Role catalogue per organization (mirrors src/config/roles.js).",
  role_permissions: "Permission grants per role, including wildcards.",
  departments: "Organizational units with a head employee.",
  employees: "Staff directory: role, department, manager, capacity, status and work mode. No salary here.",
  employee_compensation: "Salary, isolated so only the payroll database role can read it.",
  user_accounts: "Login credentials (argon2id hash), MFA secret, lockout state.",
  refresh_tokens: "Hashed, revocable refresh tokens per session.",
  clients: "Client companies with contract, retainer, billing terms, status and brand kit.",
  client_contacts: "Client contact people; one primary per client.",
  client_social_accounts: "Client social handles per platform.",
  projects: "Client projects with PM, AM, dates, budget, revenue and health override.",
  project_members: "Employees assigned to a project (N:M).",
  campaigns: "Marketing campaigns with objective, platforms, budget and KPI target/actual.",
  campaign_members: "Employees assigned to a campaign (N:M).",
  tasks: "Unit of work: type, SLA, priority, status, assignee, reviewer, dynamic deadline, approval state and content.",
  task_dependencies: "Directed dependency edges between tasks (self-loops rejected; cycles rejected by the engine).",
  task_checklist_items: "Ordered checklist per task.",
  task_comments: "Task discussion; internal comments hidden from client-facing views.",
  revisions: "Numbered revision requests with reason, deadline and source (internal/client).",
  files: "Files scoped to a client (and optionally project/task) with category and final flag.",
  file_versions: "Immutable versions of a file stored in private object storage.",
  approval_events: "Approval history: submitted, approved, revision, rejected, sent to client, client decision, delivered.",
  meetings: "Meetings with organiser, type and time range (GiST overlap index).",
  meeting_attendees: "Meeting participants (N:M).",
  time_entries: "Tracked time per employee and task; at most one running timer per employee.",
  attendance_records: "Daily check-in/out with status, mode, lateness and overtime; one per employee per day.",
  holidays: "Organization holidays.",
  leave_requests: "Leave with type, range, review and conflict snapshot; reviewer cannot be the requester.",
  payroll_runs: "Monthly payroll run per period: DRAFT → APPROVED → PAID.",
  payroll_adjustments: "Overtime, bonus, deduction, penalty and unpaid-leave lines; locked once the run is approved.",
  quotes: "Quotations with hashed share token, validity and client response.",
  invoices: "Invoices with due date, derived status and reminder count.",
  document_line_items: "Line items for either a quote or an invoice (exactly one).",
  payments: "Incoming payments: pending → verified → reconciled (or rejected).",
  expenses: "Agency expenses by category, project and client; reviewer cannot be the submitter.",
  notifications: "Per-recipient notifications with delivery channels and read state.",
  activity_logs: "Append-only audit trail of critical actions (trigger-protected).",
};

function parseSchema(sql) {
  const tables = new Map();
  const tableRe = /CREATE TABLE (\w+) \(([\s\S]*?)\n\);/g;
  let m;
  while ((m = tableRe.exec(sql))) {
    const [, name, body] = m;
    const table = { name, columns: [], constraints: [], indexes: [], uniques: [] };
    for (const raw of body.split("\n")) {
      const commentAt = raw.indexOf("--");
      const comment = commentAt >= 0 ? raw.slice(commentAt + 2).trim() : "";
      const line = (commentAt >= 0 ? raw.slice(0, commentAt) : raw).trim().replace(/,$/, "");
      if (!line) continue;
      if (/^(PRIMARY KEY|UNIQUE|CHECK|FOREIGN KEY)/.test(line)) {
        table.constraints.push(line);
        continue;
      }
      const nameMatch = line.match(/^("?)(\w+)\1\s+(.*)$/);
      if (!nameMatch) continue;
      const [, , col, def] = nameMatch;
      const type = def.split(/\s+(?=NOT NULL|NULL|DEFAULT|PRIMARY|REFERENCES|CHECK|UNIQUE)/)[0].trim();
      const ref = def.match(/REFERENCES (\w+)\((\w+)\)(?: ON DELETE (CASCADE|SET NULL))?/);
      const check = def.match(/CHECK \((.*)\)$/)?.[1] ?? def.match(/CHECK \((.*?)\)(?:\s|$)/)?.[1] ?? null;
      const dflt = def.match(/DEFAULT (.+?)(?=\s+(?:NOT NULL|CHECK|REFERENCES|UNIQUE|PRIMARY)|$)/)?.[1] ?? null;
      table.columns.push({
        name: col,
        type,
        nullable: !/NOT NULL|PRIMARY KEY/.test(def),
        pk: /PRIMARY KEY/.test(def),
        unique: /UNIQUE/.test(def),
        ref: ref ? { table: ref[1], column: ref[2], onDelete: ref[3] ?? null } : null,
        check,
        dflt,
        comment,
      });
    }
    for (const c of table.constraints) {
      const pk = c.match(/^PRIMARY KEY \(([^)]+)\)/);
      if (pk)
        pk[1].split(",").forEach((k) => {
          const col = table.columns.find((x) => x.name === k.trim());
          if (col) col.pk = true;
        });
      const uq = c.match(/^UNIQUE \(([^)]+)\)/);
      if (uq) table.uniques.push(`(${uq[1]})`);
      const fk = c.match(/^FOREIGN KEY \(([^)]+)\) REFERENCES (\w+)\(([^)]+)\)/);
      if (fk) {
        const cols = fk[1].split(",").map((s) => s.trim());
        const target = cols.find((x) => x !== "organization_id") ?? cols[0];
        const col = table.columns.find((x) => x.name === target);
        if (col && !col.ref) col.ref = { table: fk[2], column: fk[3].split(",").pop().trim(), onDelete: /CASCADE/.test(c) ? "CASCADE" : null, composite: fk[1] };
      }
    }
    tables.set(name, table);
  }

  const alterRe = /ALTER TABLE (\w+) ADD CONSTRAINT \w+ FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)/g;
  while ((m = alterRe.exec(sql))) {
    const col = tables.get(m[1])?.columns.find((c) => c.name === m[2]);
    if (col) col.ref = { table: m[3], column: m[4], onDelete: null };
  }
  const indexRe = /CREATE (UNIQUE )?INDEX (\w+) ON (\w+)(?: USING (\w+))? \((.+?)\)(?: WHERE (.+?))?;/g;
  while ((m = indexRe.exec(sql))) {
    const table = tables.get(m[3]);
    if (!table) continue;
    const desc = `${m[4] ? `${m[4]} ` : ""}(${m[5]})${m[6] ? ` where ${m[6]}` : ""}`;
    if (m[1]) {
      table.uniques.push(desc);
      const single = m[5].trim();
      const col = table.columns.find((c) => c.name === single);
      if (col && !m[6]) col.unique = true;
      if (col && m[6]) col.uniqueWhere = m[6];
    } else table.indexes.push(desc);
  }
  return tables;
}

const checkValues = (check) => check?.match(/IN \(([^)]+)\)/)?.[1].replace(/'/g, "").split(",").map((s) => s.trim()) ?? null;
const mermaidType = (t) => t.replace(/\(.*?\)/g, "").replace(/\[\]/g, "_array").replace(/\s+/g, "_");
const IMPORTANT = /^(name|title|code|number|status|type|period|amount|due_at|start_at|end_at|date|action|category|key|email|priority|approval_status|summary|monthly_salary|platform|version)$/;

function erdFor(domain, tables) {
  const inDomain = new Set(domain.tables);
  const lines = ["erDiagram"];
  const external = new Set();
  const rels = [];
  for (const tName of domain.tables) {
    const t = tables.get(tName);
    for (const c of t.columns) {
      if (!c.ref) continue;
      if (c.ref.table === "organizations" && domain.id !== "identity") continue;
      if (!inDomain.has(c.ref.table)) external.add(c.ref.table);
      const childSide = c.unique || (c.pk && t.columns.filter((x) => x.pk).length === 1) ? "o|" : "o{";
      rels.push(`  ${c.ref.table} ${c.nullable ? "|o" : "||"}--${childSide} ${t.name} : "${c.name}"`);
    }
  }
  for (const tName of domain.tables) {
    const t = tables.get(tName);
    const keep = t.columns.filter((c) => c.pk || c.ref || c.unique || IMPORTANT.test(c.name)).filter((c) => domain.id === "identity" || c.name !== "organization_id" || c.pk);
    lines.push(`  ${t.name} {`);
    keep.slice(0, 11).forEach((c) => {
      const keys = [c.pk && "PK", c.ref && "FK", c.unique && !c.pk && "UK"].filter(Boolean).join(",");
      lines.push(`    ${mermaidType(c.type)} ${c.name}${keys ? ` ${keys}` : ""}`);
    });
    lines.push("  }");
  }
  external.forEach((name) => lines.push(`  ${name} {`, "    uuid id PK", "  }"));
  lines.push(...rels);
  if (external.size) lines.push("  classDef external fill:#f1f5f9,stroke:#cbd5e1,color:#94a3b8", `  class ${[...external].join(",")} external`);
  return lines.join("\n");
}

function renderErds(tables) {
  return DOMAINS.map(
    (d, i) => `
      <h3><span class="num">4.3.${i + 1}</span>${esc(d.title)}</h3>
      <figure>
        <div class="diagram tall"><div class="mermaid">${esc(erdFor(d, tables))}</div></div>
        <figcaption><strong>Figure 4.${i + 2}</strong> — ERD: ${esc(d.title)} (${d.tables.length} tables).</figcaption>
      </figure>`,
  ).join("\n");
}

function renderRelationships(tables) {
  const rows = [];
  for (const t of tables.values())
    for (const c of t.columns) {
      if (!c.ref || c.name === "organization_id") continue;
      const one = c.unique || (c.pk && t.columns.filter((x) => x.pk).length === 1);
      rows.push(
        `<tr><td><code>${t.name}.${c.name}</code></td><td><code>${c.ref.table}.${c.ref.column}</code></td><td>${one ? "1 : 1" : "N : 1"}</td><td>${c.nullable ? "optional" : "required"}</td><td>${c.ref.onDelete ? `ON DELETE ${c.ref.onDelete}` : "restrict"}</td></tr>`,
      );
    }
  return `<p class="small muted">Every organization-owned table additionally has <code>organization_id → organizations.id</code> (N : 1, required). Junction tables (<code>project_members</code>, <code>campaign_members</code>, <code>meeting_attendees</code>, <code>task_dependencies</code>) realise N : M relationships.</p>
  <table class="compact"><thead><tr><th>Foreign key (child)</th><th>References (parent)</th><th style="width:16mm">Cardinality</th><th style="width:18mm">Participation</th><th style="width:30mm">Delete rule</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function renderDictionary(tables) {
  const seen = new Set();
  const blocks = [];
  for (const d of DOMAINS)
    for (const tName of d.tables) {
      if (seen.has(tName)) continue;
      seen.add(tName);
      const t = tables.get(tName);
      const rows = t.columns
        .map((c) => {
          const keys = [c.pk && '<span class="key pk">PK</span>', c.ref && '<span class="key fk">FK</span>', c.unique && !c.pk && '<span class="key uk">UK</span>'].filter(Boolean).join("");
          const values = checkValues(c.check);
          const notes = [
            c.ref && `→ <code>${c.ref.table}.${c.ref.column}</code>${c.ref.onDelete ? ` (on delete ${c.ref.onDelete.toLowerCase()})` : ""}`,
            values && `values: ${values.map((v) => `<code>${esc(v)}</code>`).join(" ")}`,
            c.check && !values && `check: <code>${esc(c.check)}</code>`,
            c.comment && esc(c.comment),
          ]
            .filter(Boolean)
            .join("<br/>");
          return `<tr><td>${keys}${esc(c.name)}</td><td>${esc(c.type)}</td><td>${c.nullable ? "yes" : "no"}</td><td>${c.dflt ? `<code>${esc(c.dflt)}</code>` : ""}</td><td>${notes}</td></tr>`;
        })
        .join("");
      const extras = [
        t.constraints.filter((c) => c.startsWith("CHECK")).map((c) => `Constraint: <code>${esc(c)}</code>`),
        t.uniques.map((u) => `Unique: <code>${esc(u)}</code>`),
        t.indexes.map((u) => `Index: <code>${esc(u)}</code>`),
      ]
        .flat()
        .join("<br/>");
      blocks.push(`
        <div class="dict-table">
          <h3><code>${t.name}</code><span class="pill">${esc(d.title)}</span></h3>
          <div class="purpose">${esc(PURPOSE[t.name] ?? "")}</div>
          <table class="compact"><thead><tr><th style="width:36mm">Column</th><th style="width:26mm">Type</th><th style="width:9mm">Null</th><th style="width:26mm">Default</th><th>Keys, references &amp; rules</th></tr></thead><tbody>${rows}</tbody></table>
          ${extras ? `<p class="small muted">${extras}</p>` : ""}
        </div>`);
    }
  return blocks.join("\n");
}

function renderDomainTable(tables) {
  const seen = new Set();
  const rows = DOMAINS.map((d) => {
    const own = d.tables.filter((t) => !seen.has(t));
    own.forEach((t) => seen.add(t));
    return `<tr><td>${esc(d.title)}</td><td>${d.tables.map((t) => `<code>${t}</code>`).join(", ")}</td><td>${own.length}</td></tr>`;
  });
  return `<table><thead><tr><th style="width:48mm">Domain</th><th>Tables</th><th style="width:14mm">New</th></tr></thead><tbody>${rows.join("")}</tbody></table>
  <p class="small muted">${tables.size} tables in total. The payroll domain re-uses <code>employees</code> and <code>employee_compensation</code> from the identity domain.</p>`;
}

/* ------------------------------------------------------------------ config-driven sections */

const ROLE_SHORT = { OWNER: "Owner", PM: "PM", AM: "AM", COPY: "Content", CREATIVE: "Creative", SOCIAL_MEDIA: "Social", PERFORMANCE_MARKETER: "Perf.", DEVELOPER: "Dev", HR: "HR", FINANCE: "Finance", EMPLOYEE: "Employee" };

function renderRolesTable(cfg) {
  const perms = Object.values(cfg.PERMISSIONS);
  const rows = Object.entries(cfg.ROLES).map(([key, r]) => {
    const count = perms.filter((p) => cfg.roleHasPermission(key, p)).length;
    return `<tr><td><code>${key}</code></td><td><strong>${esc(r.label)}</strong></td><td>${esc(r.department ?? "")}</td><td>${esc(r.dashboard)}</td><td>${esc(r.description)}</td><td>${count}/${perms.length}</td></tr>`;
  });
  return `<table class="compact"><thead><tr><th style="width:30mm">Key</th><th style="width:28mm">Role</th><th style="width:24mm">Department</th><th style="width:18mm">Dashboard</th><th>Responsibilities</th><th style="width:13mm">Perms</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function renderRoleMatrix(cfg) {
  const roles = Object.keys(cfg.ROLES);
  const groups = new Map();
  Object.values(cfg.PERMISSIONS).forEach((p) => {
    const ns = p.split(".")[0];
    if (!groups.has(ns)) groups.set(ns, []);
    groups.get(ns).push(p);
  });
  const head = `<tr><th style="width:38mm">Permission</th>${roles.map((r) => `<th class="rot">${esc(ROLE_SHORT[r] ?? r)}</th>`).join("")}</tr>`;
  const body = [...groups.entries()]
    .map(
      ([ns, list]) =>
        `<tr><td class="group" colspan="${roles.length + 1}">${esc(ns)}</td></tr>` +
        list.map((p) => `<tr><td><code>${esc(p)}</code></td>${roles.map((r) => (cfg.roleHasPermission(r, p) ? '<td class="y">●</td>' : '<td class="n">·</td>')).join("")}</tr>`).join(""),
    )
    .join("");
  return `<table class="compact matrix"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function renderRouteMap(cfg) {
  const roles = Object.keys(cfg.ROLES);
  const rows = cfg.NAVIGATION.flatMap((g) =>
    g.items.map((i) => {
      const who = roles.filter((r) => i.anyOf.some((p) => cfg.roleHasPermission(r, p))).map((r) => ROLE_SHORT[r] ?? r);
      return `<tr><td>${esc(g.label ?? "Home")}</td><td>${esc(i.label)}</td><td><code>${esc(i.path)}</code></td><td>${i.anyOf.map((p) => `<code>${esc(p)}</code>`).join(" or ")}</td><td>${esc(who.join(", "))}</td></tr>`;
    }),
  );
  rows.push(
    `<tr><td>Public</td><td>Login</td><td><code>/login</code></td><td>none</td><td>Everyone</td></tr>`,
    `<tr><td>Public</td><td>Quote share page</td><td><code>/share/quote/:token</code></td><td>valid token</td><td>Client</td></tr>`,
    `<tr><td>Detail</td><td>Client / project / quote / invoice detail</td><td><code>/clients/:id</code> …</td><td>same as list route</td><td>—</td></tr>`,
    `<tr><td>Detail</td><td>Employee profile</td><td><code>/team/:employeeId</code></td><td>own profile, or <code>team.view</code>; salary needs <code>salary.view</code></td><td>—</td></tr>`,
  );
  return `<table class="compact"><thead><tr><th style="width:18mm">Group</th><th style="width:26mm">Screen</th><th style="width:34mm">Route</th><th>Requires any of</th><th style="width:44mm">Roles with access</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function renderSystemTable(cfg) {
  const s = cfg.SYSTEM;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows = [
    ["Organization", `${s.organizationName} (<code>${s.organizationId}</code>)`],
    ["Timezone · currency · locale", `${s.defaultTimezone} · ${s.currency} · ${s.locale}`],
    ["Working hours / days", `${s.workingHours.start}–${s.workingHours.end} · ${s.workingDays.map((d) => days[d]).join(", ")}`],
    ["Default daily capacity", `${s.defaultDailyCapacityHours} h`],
    ["SLA warnings", `${s.slaWarnings.firstWarningHours} h, ${s.slaWarnings.secondWarningHours} h, ${s.slaWarnings.criticalWarningHours} h before due · emergency after ${s.slaWarnings.emergencyAfterOverdueHours} h overdue`],
    ["Capacity bands (booked ÷ available)", `available &lt; ${s.capacityThresholds.available * 100}% · normal ≤ ${s.capacityThresholds.normal * 100}% · busy ≤ ${s.capacityThresholds.busy * 100}% · overloaded above`],
    ["Attendance", `late after ${s.attendance.lateAfterMinutes} min`],
    ["Payroll", `overtime × ${s.payroll.overtimeMultiplier} · ${s.payroll.workingDaysPerMonth} working days / month`],
    ["Finance", `default tax ${s.finance.defaultTaxPct}% · low-margin alert below ${s.finance.lowMarginThresholdPct}% · loaded cost × ${s.finance.loadedCostMultiplier}`],
    ["Workers", `SLA sweep every ${s.workers.slaSweepIntervalMs / 1000} s · finance &amp; leave sweep every ${s.workers.financeSweepIntervalMs / 1000} s`],
    ["Meeting conflict window", `${s.meetingConflictWindowMinutes} min`],
    ["Uploads", `${cfg.SUPPORTED_FILE_TYPES.map((t) => t.toUpperCase()).join(", ")} · max 2 GB`],
  ];
  return `<table class="kv"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</tbody></table>`;
}

function renderTaskTypes(cfg) {
  const rows = Object.entries(cfg.TASK_TYPES).map(
    ([k, t]) => `<tr><td><code>${k}</code></td><td>${esc(t.label)}</td><td>${t.slaHours} h</td><td>${t.defaultEstimateHours} h</td><td>${esc(t.workspace)}</td></tr>`,
  );
  return `<table class="compact"><thead><tr><th>Key</th><th>Label</th><th>SLA</th><th>Default estimate</th><th>Workspace</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

/* ------------------------------------------------------------------ screens */

function renderScreens(manifest) {
  const captured = new Map(manifest.screens.map((s) => [s.id, s]));
  const list = SCREENS.filter((s) => captured.has(s.id));
  const index = `<table class="compact"><thead><tr><th style="width:16mm">ID</th><th>Screen</th><th style="width:40mm">Actor</th><th style="width:52mm">Route</th></tr></thead><tbody>${list
    .map((s) => `<tr><td><a href="#${s.id.toLowerCase()}"><code>${s.id}</code></a></td><td>${esc(s.title)}</td><td>${esc(s.actor)}</td><td><code>${esc(s.route)}</code></td></tr>`)
    .join("")}</tbody></table>`;

  const sections = list
    .map((s) => {
      const placed = captured.get(s.id).placed.filter((p) => p.found);
      const shotClass = s.viewport && s.viewport.width < 600 ? "portrait" : s.fullPage ? "tall" : "";
      const markers = placed
        .map((p) => {
          const m = s.markers[p.index];
          return `<tr><td><span class="marker-num">${p.number}</span></td><td>${esc(m.label)}</td><td>${esc(m.detail)}</td></tr>`;
        })
        .join("");
      return `
      <section class="screen" id="${s.id.toLowerCase()}">
        <div class="screen__head"><span class="screen__id">${s.id}</span><h2 class="no-toc">${esc(s.title)}</h2></div>
        <div class="screen__meta"><span><b>Actor:</b> ${esc(s.actor)}</span><span><b>Route:</b> <code>${esc(s.route)}</code></span>${s.user ? `<span><b>Captured as:</b> ${esc(s.user)}</span>` : ""}</div>
        <p>${esc(s.purpose)}</p>
        <figure class="screen__shot ${shotClass}"><img src="${fileUrl(path.join(docsDir, "screenshots", s.file))}" alt="${esc(`${s.id} ${s.title}`)}" /></figure>
        <table class="markers"><thead><tr><th>#</th><th>Element</th><th>Description</th></tr></thead><tbody>${markers}</tbody></table>
      </section>`;
    })
    .join("\n");
  return { index, sections, count: list.length };
}

/* ------------------------------------------------------------------ TOC */

function buildToc(html) {
  const marker = "<!--@TOC-->";
  const start = html.indexOf(marker);
  const before = html.slice(0, start);
  let after = html.slice(start + marker.length);
  const entries = [];
  const used = new Set();
  after = after.replace(/<h([12])((?:\s+[a-z-]+="[^"]*")*)>([\s\S]*?)<\/h\1>/g, (full, level, attrs, inner) => {
    if (/no-toc/.test(attrs)) return full;
    if (level === "1" && !/chapter/.test(attrs)) return full;
    let id = attrs.match(/id="([^"]+)"/)?.[1];
    if (!id) {
      const slug = inner
        .replace(/<[^>]+>/g, " ")
        .replace(/&[a-z]+;/g, " ")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const base = `sec-${slug || "section"}`;
      id = base;
      let n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    entries.push({ level: Number(level), id, inner });
    return attrs.includes("id=") ? full : `<h${level} id="${id}"${attrs}>${inner}</h${level}>`;
  });
  const toc = `<ol>${entries.map((e) => `<li class="lvl-${e.level}"><a href="#${e.id}"><span class="t">${e.inner}</span><span class="dots"></span></a></li>`).join("")}</ol>`;
  return before + toc + after;
}

/* ------------------------------------------------------------------ main */

async function gitInfo() {
  try {
    const branch = execFileSync("git", ["-C", projectRoot, "branch", "--show-current"], { encoding: "utf8" }).trim();
    let head = "";
    try {
      head = execFileSync("git", ["-C", projectRoot, "rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
      head = "";
    }
    return `Git repository · branch <code>${esc(branch || "detached")}</code> · ${head ? `commit <code>${esc(head)}</code>` : "no commits yet"}`;
  } catch {
    return "Not under version control";
  }
}

async function countTests() {
  const read = async (p) => (await readFile(path.join(projectRoot, p), "utf8")).match(/^\s*it\(/gm)?.length ?? 0;
  const engine = await read("src/services/engines/engines.test.js");
  const service = await read("src/services/services.test.js");
  return { engine, service, total: engine + service };
}

async function main() {
  const now = new Date();
  const cfg = await loadConfig();
  const PDF_NAME = `${cfg.BRAND.name}-Technical-Documentation.pdf`;
  const [template, css, sql, manifest, tree, tests, git] = await Promise.all([
    readFile(path.join(docsDir, "source/document.html"), "utf8"),
    readFile(path.join(docsDir, "source/document.css"), "utf8"),
    readFile(path.join(projectRoot, "database/schema.sql"), "utf8"),
    readFile(path.join(docsDir, "screenshots/manifest.json"), "utf8")
      .then(JSON.parse)
      .catch(() => ({ screens: [] })),
    walk(projectRoot),
    countTests(),
    gitInfo(),
  ]);

  const tables = parseSchema(sql);
  const repo = renderTree(tree, [PDF_NAME]);
  const srcFiles = (function count(nodes) {
    return nodes.reduce((n, x) => n + (x.dir ? count(x.children) : 1), 0);
  })(tree.find((n) => n.relPath === "src")?.children ?? []);
  const screens = renderScreens(manifest);

  const { BRAND } = cfg;
  const font = (family, file, weight) => `@font-face{font-family:'${family}';src:url('${fileUrl(nm(file))}') format('woff2');font-weight:${weight};font-style:normal;font-display:block}`;
  const head = `
    <style>
      ${font("Inter", "@fontsource/inter/files/inter-latin-400-normal.woff2", 400)}
      ${font("Inter", "@fontsource/inter/files/inter-latin-500-normal.woff2", 500)}
      ${font("Inter", "@fontsource/inter/files/inter-latin-600-normal.woff2", 600)}
      ${font("Inter", "@fontsource/inter/files/inter-latin-700-normal.woff2", 700)}
      ${font("JetBrains Mono", "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2", 400)}
      ${font("JetBrains Mono", "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2", 500)}
      :root {
        --brand-primary: ${BRAND.colors.primary};
        --brand-accent: ${BRAND.colors.accent};
        --brand-background: ${BRAND.colors.background};
        --brand-gradient: ${BRAND.gradients.primary};
        --font-body: '${BRAND.typography.fontFamily}', 'Inter', system-ui, sans-serif;
        --font-mono: '${BRAND.typography.monoFontFamily}', 'JetBrains Mono', ui-monospace, monospace;
      }
      ${css}
    </style>
    <script src="${fileUrl(nm("mermaid/dist/mermaid.min.js"))}"></script>
    <script>
      window.__diagramErrors = [];
      window.__renderDiagrams = async () => {
        await document.fonts.ready;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "loose",
          fontFamily: "Inter, system-ui, sans-serif",
          themeVariables: {
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: "13px",
            primaryColor: "${tint(BRAND.colors.primary, 0.1)}",
            primaryBorderColor: "${BRAND.colors.primary}",
            primaryTextColor: "#0f172a",
            secondaryColor: "#f5f3ff",
            tertiaryColor: "#f8fafc",
            lineColor: "#64748b",
            noteBkgColor: "#fef9c3",
            actorBkg: "${tint(BRAND.colors.primary, 0.12)}",
            actorBorder: "${BRAND.colors.primary}",
            signalColor: "#334155",
            labelBoxBkgColor: "${tint(BRAND.colors.primary, 0.12)}",
            clusterBkg: "#f8fafc",
            clusterBorder: "#cbd5e1",
            attributeBackgroundColorOdd: "#ffffff",
            attributeBackgroundColorEven: "#f8fafc"
          },
          flowchart: { curve: "basis", useMaxWidth: true, htmlLabels: true },
          sequence: { useMaxWidth: true, mirrorActors: false },
          er: { useMaxWidth: true },
          state: { useMaxWidth: true }
        });
        const nodes = [...document.querySelectorAll(".mermaid")];
        for (const [i, node] of nodes.entries()) {
          try {
            await mermaid.run({ nodes: [node] });
          } catch (err) {
            window.__diagramErrors.push("diagram " + i + ": " + (err && err.message ? err.message : err));
            node.textContent = "Diagram failed to render";
          }
        }
      };
      window.PagedConfig = {
        auto: true,
        before: async () => { await window.__renderDiagrams(); },
        after: () => { window.__pagedDone = true; }
      };
    </script>
    <script src="${fileUrl(nm("pagedjs/dist/paged.polyfill.js"))}"></script>`;

  const values = {
    BRAND_NAME: esc(BRAND.name),
    BRAND_SHORT: esc(BRAND.shortName),
    BRAND_TAGLINE: esc(BRAND.tagline),
    BRAND_DESCRIPTION: esc(BRAND.description),
    ORG_NAME: esc(cfg.SYSTEM.organizationName),
    AUTHOR: esc(AUTHOR),
    VERSION,
    DATE: longDate(now),
    DATE_DRAFT: longDate(new Date(now.getTime() - 86_400_000)),
    GENERATED_AT: esc(now.toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })),
    REPO_PATH: esc(projectRoot),
    GIT_INFO: git,
    FILE_COUNT: String(repo.files),
    SRC_FILE_COUNT: String(srcFiles),
    TABLE_COUNT: String(tables.size),
    ROLE_COUNT: String(Object.keys(cfg.ROLES).length),
    PERMISSION_COUNT: String(Object.keys(cfg.PERMISSIONS).length),
    TEST_COUNT: String(tests.total),
    ENGINE_TEST_COUNT: String(tests.engine),
    SERVICE_TEST_COUNT: String(tests.service),
    PDF_NAME: esc(PDF_NAME),
  };
  const sections = {
    HEAD: head,
    ROLES_TABLE: renderRolesTable(cfg),
    SYSTEM_TABLE: renderSystemTable(cfg),
    TASK_TYPES_TABLE: renderTaskTypes(cfg),
    DOMAIN_TABLE: renderDomainTable(tables),
    ERD_DIAGRAMS: renderErds(tables),
    RELATIONSHIPS: renderRelationships(tables),
    DATA_DICTIONARY: renderDictionary(tables),
    ROLE_MATRIX: renderRoleMatrix(cfg),
    ROUTE_MAP: renderRouteMap(cfg),
    SCREEN_INDEX: screens.index,
    SCREENS: screens.sections,
    REPO_TREE: repo.html,
  };

  let html = template.replace(/<!--@([A-Z_]+)-->/g, (m, key) => (key === "TOC" ? m : (sections[key] ?? m)));
  html = html.replace(/\{\{([A-Z_]+)\}\}/g, (m, key) => values[key] ?? m);
  html = html.replace(/(<span class="num">[^<]*<\/span>)(?! )/g, "$1 ");
  html = buildToc(html);
  const leftover = [...html.matchAll(/\{\{([A-Z_]+)\}\}|<!--@([A-Z_]+)-->/g)].map((x) => x[1] ?? x[2]);
  if (leftover.length) throw new Error(`Unfilled placeholders: ${[...new Set(leftover)].join(", ")}`);

  await mkdir(cacheDir, { recursive: true });
  const htmlPath = path.join(cacheDir, "document.html");
  await writeFile(htmlPath, html);

  const pdfPath = path.join(docsDir, PDF_NAME);
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    protocolTimeout: 900_000,
    args: ["--allow-file-access-from-files", "--font-render-hinting=none"],
  });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.log(`[page error] ${e.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.log(`[page console] ${msg.text()}`);
    });
    await page.goto(fileUrl(htmlPath), { waitUntil: "load", timeout: 180_000 });
    await page.waitForFunction(() => window.__pagedDone === true, { timeout: 600_000, polling: 1000 });
    const { pages, errors } = await page.evaluate(() => ({ pages: document.querySelectorAll(".pagedjs_page").length, errors: window.__diagramErrors }));
    errors.forEach((e) => console.log(`[mermaid] ${e}`));
    await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true, tagged: true, outline: true, timeout: 600_000 });

    const previewArg = process.argv.find((a) => a.startsWith("--preview="));
    if (previewArg) {
      const previewDir = path.join(cacheDir, "preview");
      await mkdir(previewDir, { recursive: true });
      const handles = await page.$$(".pagedjs_page");
      for (const n of previewArg.slice(10).split(",").map(Number)) {
        await handles[n - 1]?.screenshot({ path: path.join(previewDir, `page-${String(n).padStart(3, "0")}.png`) });
      }
      console.log(`Preview pages written to ${path.relative(projectRoot, previewDir)}/`);
    }
    console.log(`✓ ${path.relative(projectRoot, pdfPath)} — ${pages} pages, ${tables.size} tables, ${screens.count} screens, ${repo.files} files indexed${errors.length ? `, ${errors.length} diagram error(s)` : ""}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
