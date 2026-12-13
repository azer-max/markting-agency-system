-- =============================================================================
-- AgencyOS — PostgreSQL schema (PostgreSQL 15+)
--
-- Conventions
--   * Every organization-owned table carries organization_id and is protected
--     by row-level security bound to the `app.organization_id` session setting.
--   * Audit columns: created_at, updated_at, deleted_at (soft delete).
--   * Status / type columns are TEXT validated by CHECK constraints that mirror
--     src/config/statuses.js and src/types/*.js. Roles and permissions mirror
--     src/config/roles.js and src/config/permissions.js.
--   * Salary lives in employee_compensation, readable only by the payroll role.
--   * activity_logs is append-only: UPDATE and DELETE are rejected by trigger.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION current_org_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION current_employee_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.employee_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- -----------------------------------------------------------------------------
-- Tenancy, identity and access
-- -----------------------------------------------------------------------------

CREATE TABLE organizations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text NOT NULL,
  slug             text NOT NULL UNIQUE,
  timezone         text NOT NULL DEFAULT 'UTC',
  currency         char(3) NOT NULL,
  settings         jsonb NOT NULL DEFAULT '{}'::jsonb,   -- working hours, SLA warnings, thresholds
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);

CREATE TABLE roles (
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  key              text NOT NULL,                        -- OWNER, PM, AM, COPYWRITER, ...
  label            text NOT NULL,
  description      text NOT NULL DEFAULT '',
  dashboard        text NOT NULL,
  PRIMARY KEY (organization_id, key)
);

CREATE TABLE role_permissions (
  organization_id  uuid NOT NULL,
  role_key         text NOT NULL,
  permission       text NOT NULL,                        -- "tasks.view.all", "finance.*", "*"
  PRIMARY KEY (organization_id, role_key, permission),
  FOREIGN KEY (organization_id, role_key) REFERENCES roles(organization_id, key) ON DELETE CASCADE
);

CREATE TABLE departments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  name             text NOT NULL,
  head_id          uuid,                                 -- FK added after employees
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  UNIQUE (organization_id, name)
);

CREATE TABLE employees (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       uuid NOT NULL REFERENCES organizations(id),
  name                  text NOT NULL,
  email                 text NOT NULL,
  phone                 text NOT NULL DEFAULT '',
  role_key              text NOT NULL,
  title                 text NOT NULL DEFAULT '',
  department_id         uuid NOT NULL REFERENCES departments(id),
  manager_id            uuid REFERENCES employees(id),
  joining_date          date NOT NULL,
  skills                text[] NOT NULL DEFAULT '{}',
  daily_capacity_hours  numeric(4,2) NOT NULL DEFAULT 8 CHECK (daily_capacity_hours BETWEEN 0 AND 24),
  status                text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ON_LEAVE','PROBATION','INACTIVE')),
  work_mode             text NOT NULL DEFAULT 'OFFICE' CHECK (work_mode IN ('OFFICE','REMOTE')),
  location              text NOT NULL DEFAULT '',
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  FOREIGN KEY (organization_id, role_key) REFERENCES roles(organization_id, key)
);
CREATE UNIQUE INDEX employees_org_email_uq ON employees (organization_id, lower(email)) WHERE deleted_at IS NULL;
CREATE INDEX employees_department_idx ON employees (department_id);
CREATE INDEX employees_manager_idx ON employees (manager_id);

ALTER TABLE departments ADD CONSTRAINT departments_head_fk FOREIGN KEY (head_id) REFERENCES employees(id);

-- Salary is isolated so column-level access can be revoked from every role but payroll.
CREATE TABLE employee_compensation (
  employee_id       uuid PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES organizations(id),
  monthly_salary    numeric(12,2) NOT NULL CHECK (monthly_salary >= 0),
  effective_from    date NOT NULL,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_accounts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id),
  employee_id       uuid NOT NULL UNIQUE REFERENCES employees(id),
  password_hash     text NOT NULL,                       -- argon2id
  mfa_secret        text,
  last_login_at     timestamptz,
  failed_attempts   int NOT NULL DEFAULT 0,
  locked_until      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  disabled_at       timestamptz
);

CREATE TABLE refresh_tokens (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_account_id   uuid NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
  token_hash        text NOT NULL UNIQUE,
  user_agent        text,
  ip_address        inet,
  expires_at        timestamptz NOT NULL,
  revoked_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_account_idx ON refresh_tokens (user_account_id) WHERE revoked_at IS NULL;

-- -----------------------------------------------------------------------------
-- Clients
-- -----------------------------------------------------------------------------

CREATE TABLE clients (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     uuid NOT NULL REFERENCES organizations(id),
  company_name        text NOT NULL,
  company_type        text NOT NULL DEFAULT '',
  industry            text NOT NULL DEFAULT '',
  website             text NOT NULL DEFAULT '',
  phone               text NOT NULL DEFAULT '',
  email               text NOT NULL DEFAULT '',
  address             text NOT NULL DEFAULT '',
  country             text NOT NULL DEFAULT '',
  city                text NOT NULL DEFAULT '',
  account_manager_id  uuid NOT NULL REFERENCES employees(id),
  contract_type       text NOT NULL CHECK (contract_type IN ('RETAINER','PROJECT','HYBRID')),
  monthly_retainer    numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_retainer >= 0),
  contract_start      date,
  contract_end        date,
  billing_cycle       text NOT NULL CHECK (billing_cycle IN ('MONTHLY','QUARTERLY','MILESTONE')),
  payment_terms_days  int NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0),
  status              text NOT NULL CHECK (status IN ('LEAD','ONBOARDING','ACTIVE','PAUSED','CHURNED')),
  notes               text NOT NULL DEFAULT '',
  brand               jsonb NOT NULL DEFAULT '{}'::jsonb, -- client palette, fonts, tone, guidelines (client data)
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CHECK (contract_end IS NULL OR contract_start IS NULL OR contract_end >= contract_start)
);
CREATE INDEX clients_org_status_idx ON clients (organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX clients_account_manager_idx ON clients (account_manager_id);

CREATE TABLE client_contacts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  client_id        uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name             text NOT NULL,
  title            text NOT NULL DEFAULT '',
  email            text NOT NULL DEFAULT '',
  phone            text NOT NULL DEFAULT '',
  is_primary       boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX client_contacts_primary_uq ON client_contacts (client_id) WHERE is_primary;

CREATE TABLE client_social_accounts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  client_id        uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  platform         text NOT NULL,
  handle           text NOT NULL,
  UNIQUE (client_id, platform, handle)
);

-- -----------------------------------------------------------------------------
-- Projects and campaigns
-- -----------------------------------------------------------------------------

CREATE TABLE projects (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     uuid NOT NULL REFERENCES organizations(id),
  client_id           uuid NOT NULL REFERENCES clients(id),
  name                text NOT NULL,
  code                text NOT NULL,
  project_manager_id  uuid NOT NULL REFERENCES employees(id),
  account_manager_id  uuid NOT NULL REFERENCES employees(id),
  description         text NOT NULL DEFAULT '',
  start_date          date NOT NULL,
  end_date            date NOT NULL,
  budget              numeric(14,2) NOT NULL DEFAULT 0,
  revenue             numeric(14,2) NOT NULL DEFAULT 0,
  estimated_cost      numeric(14,2) NOT NULL DEFAULT 0,
  status              text NOT NULL CHECK (status IN ('PLANNING','ACTIVE','ON_HOLD','COMPLETED','CANCELLED')),
  priority            text NOT NULL CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT','EMERGENCY')),
  health_override     text CHECK (health_override IN ('ON_TRACK','AT_RISK','BLOCKED','EMERGENCY','COMPLETED','CANCELLED')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  UNIQUE (organization_id, code),
  CHECK (end_date >= start_date)
);
CREATE INDEX projects_client_idx ON projects (client_id) WHERE deleted_at IS NULL;
CREATE INDEX projects_pm_idx ON projects (project_manager_id);

CREATE TABLE project_members (
  project_id       uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id      uuid NOT NULL REFERENCES employees(id),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (project_id, employee_id)
);
CREATE INDEX project_members_employee_idx ON project_members (employee_id);

CREATE TABLE campaigns (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  client_id        uuid NOT NULL REFERENCES clients(id),
  project_id       uuid REFERENCES projects(id),
  name             text NOT NULL,
  objective        text NOT NULL DEFAULT '',
  platforms        text[] NOT NULL DEFAULT '{}',
  budget           numeric(14,2) NOT NULL DEFAULT 0,
  start_date       date NOT NULL,
  end_date         date NOT NULL,
  target_audience  text NOT NULL DEFAULT '',
  kpi              text NOT NULL DEFAULT '',
  kpi_target       numeric(14,2) NOT NULL DEFAULT 0,
  kpi_actual       numeric(14,2) NOT NULL DEFAULT 0,
  status           text NOT NULL CHECK (status IN ('DRAFT','PLANNED','LIVE','PAUSED','COMPLETED')),
  owner_id         uuid NOT NULL REFERENCES employees(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CHECK (end_date >= start_date)
);
CREATE INDEX campaigns_client_idx ON campaigns (client_id) WHERE deleted_at IS NULL;
CREATE INDEX campaigns_project_idx ON campaigns (project_id);

CREATE TABLE campaign_members (
  campaign_id      uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  employee_id      uuid NOT NULL REFERENCES employees(id),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (campaign_id, employee_id)
);

-- -----------------------------------------------------------------------------
-- Task engine
-- -----------------------------------------------------------------------------

CREATE TABLE tasks (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    uuid NOT NULL REFERENCES organizations(id),
  code               text NOT NULL,
  title              text NOT NULL,
  description        text NOT NULL DEFAULT '',
  client_id          uuid NOT NULL REFERENCES clients(id),
  project_id         uuid REFERENCES projects(id),
  campaign_id        uuid REFERENCES campaigns(id),
  type               text NOT NULL,                      -- config/taskTypes.js key
  priority           text NOT NULL CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT','EMERGENCY')),
  status             text NOT NULL CHECK (status IN ('BACKLOG','TODO','IN_PROGRESS','WAITING','BLOCKED','IN_REVIEW','REVISION','APPROVED','COMPLETED','CANCELLED')),
  assignee_id        uuid REFERENCES employees(id),
  created_by_id      uuid NOT NULL REFERENCES employees(id),
  reviewer_id        uuid REFERENCES employees(id),
  due_at             timestamptz NOT NULL,
  planned_due_at     timestamptz NOT NULL,              -- original plan before dynamic recalculation
  estimated_hours    numeric(6,2) NOT NULL DEFAULT 0 CHECK (estimated_hours >= 0),
  actual_hours       numeric(6,2) NOT NULL DEFAULT 0 CHECK (actual_hours >= 0),
  started_at         timestamptz,
  completed_at       timestamptz,
  approval_status    text NOT NULL DEFAULT 'NOT_SUBMITTED' CHECK (approval_status IN ('NOT_SUBMITTED','PENDING_INTERNAL','PENDING_CLIENT','CHANGES_REQUESTED','APPROVED','REJECTED')),
  deliverable_stage  text NOT NULL DEFAULT 'BRIEF' CHECK (deliverable_stage IN ('BRIEF','PRODUCTION','INTERNAL_REVIEW','CLIENT_REVIEW','REVISION','APPROVED','DELIVERED')),
  revision_count     int NOT NULL DEFAULT 0 CHECK (revision_count >= 0),
  sla_hours          numeric(6,2) NOT NULL CHECK (sla_hours > 0),
  is_emergency       boolean NOT NULL DEFAULT false,
  pinned             boolean NOT NULL DEFAULT false,
  platform           text,
  publish_at         timestamptz,
  required_size      text NOT NULL DEFAULT '',
  "references"       text[] NOT NULL DEFAULT '{}',
  content            jsonb NOT NULL DEFAULT '{}'::jsonb, -- hooks, script, caption, post, ad, ...
  sla_log            jsonb NOT NULL DEFAULT '{"thresholds":[],"overdue":false,"emergency":false}'::jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,
  UNIQUE (organization_id, code)
);
CREATE INDEX tasks_assignee_open_idx ON tasks (assignee_id, due_at) WHERE deleted_at IS NULL AND status NOT IN ('COMPLETED','CANCELLED');
CREATE INDEX tasks_client_idx ON tasks (client_id) WHERE deleted_at IS NULL;
CREATE INDEX tasks_project_idx ON tasks (project_id) WHERE deleted_at IS NULL;
CREATE INDEX tasks_campaign_idx ON tasks (campaign_id) WHERE deleted_at IS NULL;
CREATE INDEX tasks_emergency_idx ON tasks (organization_id) WHERE is_emergency AND deleted_at IS NULL;
CREATE INDEX tasks_publish_idx ON tasks (organization_id, publish_at) WHERE publish_at IS NOT NULL;

CREATE TABLE task_dependencies (
  task_id            uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (task_id, depends_on_task_id),
  CHECK (task_id <> depends_on_task_id)                  -- longer cycles are rejected by the dependency engine
);
CREATE INDEX task_dependencies_reverse_idx ON task_dependencies (depends_on_task_id);

CREATE TABLE task_checklist_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  task_id          uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label            text NOT NULL,
  done             boolean NOT NULL DEFAULT false,
  position         int NOT NULL DEFAULT 0
);
CREATE INDEX task_checklist_task_idx ON task_checklist_items (task_id, position);

CREATE TABLE task_comments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  task_id          uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id        uuid NOT NULL REFERENCES employees(id),
  body             text NOT NULL,
  internal         boolean NOT NULL DEFAULT true,       -- hidden from client-facing views
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE INDEX task_comments_task_idx ON task_comments (task_id, created_at);

CREATE TABLE revisions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  task_id          uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  number           int NOT NULL CHECK (number > 0),
  reason           text NOT NULL,
  comment          text NOT NULL DEFAULT '',
  priority         text NOT NULL CHECK (priority IN ('LOW','NORMAL','HIGH','URGENT','EMERGENCY')),
  deadline         timestamptz NOT NULL,
  requested_by_id  uuid NOT NULL REFERENCES employees(id),
  source           text NOT NULL CHECK (source IN ('INTERNAL','CLIENT')),
  resolved_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, number)
);

-- -----------------------------------------------------------------------------
-- Files and approvals
-- -----------------------------------------------------------------------------

CREATE TABLE files (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  client_id        uuid NOT NULL REFERENCES clients(id), -- access is always scoped through the client
  project_id       uuid REFERENCES projects(id),
  task_id          uuid REFERENCES tasks(id),
  name             text NOT NULL,
  kind             text NOT NULL,
  category         text NOT NULL CHECK (category IN ('DELIVERABLE','SOURCE','REFERENCE','BRAND','DOCUMENT','RECEIPT')),
  is_final         boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE INDEX files_client_idx ON files (client_id) WHERE deleted_at IS NULL;
CREATE INDEX files_task_idx ON files (task_id) WHERE deleted_at IS NULL;

CREATE TABLE file_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  file_id          uuid NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  version          int NOT NULL CHECK (version > 0),
  label            text NOT NULL DEFAULT '',
  storage_key      text NOT NULL,                       -- private object storage key; served via signed URLs
  size_kb          int NOT NULL CHECK (size_kb >= 0),
  checksum_sha256  text NOT NULL,
  uploaded_by_id   uuid NOT NULL REFERENCES employees(id),
  uploaded_at      timestamptz NOT NULL DEFAULT now(),
  note             text NOT NULL DEFAULT '',
  UNIQUE (file_id, version)
);

CREATE TABLE approval_events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  task_id          uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  action           text NOT NULL CHECK (action IN ('SUBMITTED','APPROVED','REVISION_REQUESTED','REJECTED','SENT_TO_CLIENT','CLIENT_APPROVED','CLIENT_CHANGES','DELIVERED')),
  actor_id         uuid NOT NULL REFERENCES employees(id),
  note             text NOT NULL DEFAULT '',
  file_version_id  uuid REFERENCES file_versions(id),
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX approval_events_task_idx ON approval_events (task_id, created_at);

-- -----------------------------------------------------------------------------
-- Scheduling, time and attendance
-- -----------------------------------------------------------------------------

CREATE TABLE meetings (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     uuid NOT NULL REFERENCES organizations(id),
  title               text NOT NULL,
  type                text NOT NULL CHECK (type IN ('CLIENT_CALL','INTERNAL','REVIEW','DEEP_WORK','STANDUP')),
  start_at            timestamptz NOT NULL,
  end_at              timestamptz NOT NULL,
  organizer_id        uuid NOT NULL REFERENCES employees(id),
  client_id           uuid REFERENCES clients(id),
  project_id          uuid REFERENCES projects(id),
  location            text NOT NULL DEFAULT '',
  overrode_conflicts  boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  CHECK (end_at > start_at)
);
CREATE INDEX meetings_range_idx ON meetings USING gist (organization_id, tstzrange(start_at, end_at)) WHERE deleted_at IS NULL;

CREATE TABLE meeting_attendees (
  meeting_id       uuid NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  employee_id      uuid NOT NULL REFERENCES employees(id),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (meeting_id, employee_id)
);
CREATE INDEX meeting_attendees_employee_idx ON meeting_attendees (employee_id);

CREATE TABLE time_entries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  employee_id      uuid NOT NULL REFERENCES employees(id),
  task_id          uuid REFERENCES tasks(id),
  project_id       uuid REFERENCES projects(id),
  started_at       timestamptz NOT NULL,
  ended_at         timestamptz,
  hours            numeric(6,2) NOT NULL DEFAULT 0 CHECK (hours >= 0),
  note             text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CHECK (ended_at IS NULL OR ended_at >= started_at)
);
CREATE INDEX time_entries_employee_idx ON time_entries (employee_id, started_at);
CREATE INDEX time_entries_project_idx ON time_entries (project_id);
CREATE INDEX time_entries_task_idx ON time_entries (task_id);
CREATE UNIQUE INDEX time_entries_one_running_uq ON time_entries (employee_id) WHERE ended_at IS NULL AND deleted_at IS NULL;

CREATE TABLE attendance_records (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id        uuid NOT NULL REFERENCES organizations(id),
  employee_id            uuid NOT NULL REFERENCES employees(id),
  date                   date NOT NULL,
  check_in               timestamptz,
  check_out              timestamptz,
  status                 text NOT NULL CHECK (status IN ('PRESENT','LATE','ABSENT','ON_LEAVE','HOLIDAY')),
  mode                   text NOT NULL CHECK (mode IN ('OFFICE','REMOTE')),
  late_minutes           int NOT NULL DEFAULT 0,
  early_leave_minutes    int NOT NULL DEFAULT 0,
  overtime_minutes       int NOT NULL DEFAULT 0,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, date),
  CHECK (check_out IS NULL OR check_in IS NULL OR check_out >= check_in)
);

CREATE TABLE holidays (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  name             text NOT NULL,
  date             date NOT NULL,
  UNIQUE (organization_id, date)
);

CREATE TABLE leave_requests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  employee_id      uuid NOT NULL REFERENCES employees(id),
  type             text NOT NULL CHECK (type IN ('ANNUAL','SICK','UNPAID','EMERGENCY','PARENTAL')),
  start_date       date NOT NULL,
  end_date         date NOT NULL,
  reason           text NOT NULL DEFAULT '',
  status           text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  reviewed_by_id   uuid REFERENCES employees(id),
  reviewed_at      timestamptz,
  review_note      text NOT NULL DEFAULT '',
  conflicts        jsonb NOT NULL DEFAULT '{}'::jsonb,  -- snapshot at request time; reviewers see live conflicts
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date),
  CHECK (reviewed_by_id IS NULL OR reviewed_by_id <> employee_id)
);
CREATE INDEX leave_requests_employee_idx ON leave_requests (employee_id, start_date);
CREATE INDEX leave_requests_pending_idx ON leave_requests (organization_id) WHERE status = 'PENDING';

-- -----------------------------------------------------------------------------
-- Payroll (restricted)
-- -----------------------------------------------------------------------------

CREATE TABLE payroll_runs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  period           char(7) NOT NULL CHECK (period ~ '^\d{4}-\d{2}$'),
  status           text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED','PAID')),
  approved_by_id   uuid REFERENCES employees(id),
  approved_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, period)
);

CREATE TABLE payroll_adjustments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  employee_id      uuid NOT NULL REFERENCES employees(id),
  period           char(7) NOT NULL CHECK (period ~ '^\d{4}-\d{2}$'),
  type             text NOT NULL CHECK (type IN ('OVERTIME','DEDUCTION','PENALTY','UNPAID_LEAVE','BONUS')),
  quantity         numeric(12,2) NOT NULL CHECK (quantity > 0), -- hours / days / amount depending on type
  note             text NOT NULL DEFAULT '',
  approved         boolean NOT NULL DEFAULT false,
  created_by_id    uuid NOT NULL REFERENCES employees(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payroll_adjustments_period_idx ON payroll_adjustments (organization_id, period, employee_id);

-- Adjustments cannot change once the period's run is approved.
CREATE OR REPLACE FUNCTION assert_payroll_period_open() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  rec payroll_adjustments := COALESCE(NEW, OLD);
BEGIN
  IF EXISTS (SELECT 1 FROM payroll_runs r WHERE r.organization_id = rec.organization_id AND r.period = rec.period AND r.status <> 'DRAFT') THEN
    RAISE EXCEPTION 'Payroll period % is locked', rec.period;
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER payroll_adjustments_period_open BEFORE INSERT OR UPDATE OR DELETE ON payroll_adjustments
  FOR EACH ROW EXECUTE FUNCTION assert_payroll_period_open();

-- -----------------------------------------------------------------------------
-- Finance
-- -----------------------------------------------------------------------------

CREATE TABLE quotes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id),
  number            text NOT NULL,
  title             text NOT NULL,
  client_id         uuid NOT NULL REFERENCES clients(id),
  project_id        uuid REFERENCES projects(id),
  status            text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','CHANGES_REQUESTED','APPROVED','REJECTED','CONVERTED')),
  share_token_hash  text NOT NULL UNIQUE,               -- only the hash is stored; the raw token is in the link
  issue_date        date NOT NULL,
  valid_until       date NOT NULL,
  notes             text NOT NULL DEFAULT '',
  created_by_id     uuid NOT NULL REFERENCES employees(id),
  client_response   jsonb,                              -- {action, note, at}
  invoice_id        uuid,                               -- FK added after invoices
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  UNIQUE (organization_id, number),
  CHECK (valid_until >= issue_date)
);
CREATE INDEX quotes_client_idx ON quotes (client_id);

CREATE TABLE invoices (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  number           text NOT NULL,
  client_id        uuid NOT NULL REFERENCES clients(id),
  project_id       uuid REFERENCES projects(id),
  quote_id         uuid REFERENCES quotes(id),
  issue_date       date NOT NULL,
  due_date         date NOT NULL,
  status           text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','PARTIALLY_PAID','PAID','OVERDUE','CANCELLED')),
  notes            text NOT NULL DEFAULT '',
  reminders_sent   int NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  UNIQUE (organization_id, number),
  CHECK (due_date >= issue_date)
);
CREATE INDEX invoices_client_idx ON invoices (client_id);
CREATE INDEX invoices_open_due_idx ON invoices (organization_id, due_date) WHERE status IN ('SENT','PARTIALLY_PAID','OVERDUE');

ALTER TABLE quotes ADD CONSTRAINT quotes_invoice_fk FOREIGN KEY (invoice_id) REFERENCES invoices(id);

CREATE TABLE document_line_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  quote_id         uuid REFERENCES quotes(id) ON DELETE CASCADE,
  invoice_id       uuid REFERENCES invoices(id) ON DELETE CASCADE,
  position         int NOT NULL DEFAULT 0,
  service          text NOT NULL,
  quantity         numeric(10,2) NOT NULL CHECK (quantity > 0),
  unit_price       numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  discount_pct     numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_pct BETWEEN 0 AND 100),
  tax_pct          numeric(5,2) NOT NULL DEFAULT 0 CHECK (tax_pct BETWEEN 0 AND 100),
  CHECK ((quote_id IS NULL) <> (invoice_id IS NULL))
);
CREATE INDEX document_line_items_quote_idx ON document_line_items (quote_id, position);
CREATE INDEX document_line_items_invoice_idx ON document_line_items (invoice_id, position);

CREATE TABLE payments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id),
  invoice_id        uuid NOT NULL REFERENCES invoices(id),
  amount            numeric(14,2) NOT NULL CHECK (amount > 0),
  method            text NOT NULL CHECK (method IN ('BANK_TRANSFER','CARD','CASH','CHEQUE','WALLET')),
  reference         text NOT NULL DEFAULT '',
  receipt_file_id   uuid REFERENCES files(id),
  received_at       timestamptz NOT NULL,
  status            text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','VERIFIED','RECONCILED','REJECTED')),
  verified_by_id    uuid REFERENCES employees(id),
  reconciled_by_id  uuid REFERENCES employees(id),
  note              text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_invoice_idx ON payments (invoice_id);
CREATE INDEX payments_queue_idx ON payments (organization_id, status) WHERE status IN ('PENDING','VERIFIED');

CREATE TABLE expenses (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  category         text NOT NULL CHECK (category IN ('MEDIA_SPEND','SOFTWARE','FREELANCER','PRODUCTION','TRAVEL','OFFICE','OTHER')),
  description      text NOT NULL,
  vendor           text NOT NULL DEFAULT '',
  amount           numeric(14,2) NOT NULL CHECK (amount > 0),
  date             date NOT NULL,
  project_id       uuid REFERENCES projects(id),
  client_id        uuid REFERENCES clients(id),
  status           text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  submitted_by_id  uuid NOT NULL REFERENCES employees(id),
  reviewed_by_id   uuid REFERENCES employees(id),
  reviewed_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CHECK (reviewed_by_id IS NULL OR reviewed_by_id <> submitted_by_id)
);
CREATE INDEX expenses_project_idx ON expenses (project_id);
CREATE INDEX expenses_org_date_idx ON expenses (organization_id, date);

-- -----------------------------------------------------------------------------
-- Notifications and immutable activity log
-- -----------------------------------------------------------------------------

CREATE TABLE notifications (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  recipient_id     uuid NOT NULL REFERENCES employees(id),
  type             text NOT NULL,
  title            text NOT NULL,
  body             text NOT NULL DEFAULT '',
  link             text,
  channels         text[] NOT NULL DEFAULT '{IN_APP}',
  read_at          timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_recipient_unread_idx ON notifications (recipient_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE activity_logs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid NOT NULL REFERENCES organizations(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  actor_id         uuid REFERENCES employees(id),       -- NULL = system worker or client via share link
  action           text NOT NULL,                       -- e.g. task.status_changed, invoice.paid
  entity_type      text NOT NULL,
  entity_id        uuid NOT NULL,
  client_id        uuid REFERENCES clients(id),
  summary          text NOT NULL,
  metadata         jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address       inet
);
CREATE INDEX activity_logs_entity_idx ON activity_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX activity_logs_org_time_idx ON activity_logs (organization_id, created_at DESC);
CREATE INDEX activity_logs_client_idx ON activity_logs (client_id, created_at DESC) WHERE client_id IS NOT NULL;

CREATE OR REPLACE FUNCTION reject_activity_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'activity_logs is append-only';
END $$;
CREATE TRIGGER activity_logs_immutable BEFORE UPDATE OR DELETE ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION reject_activity_mutation();
CREATE TRIGGER activity_logs_no_truncate BEFORE TRUNCATE ON activity_logs
  FOR EACH STATEMENT EXECUTE FUNCTION reject_activity_mutation();

-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations','departments','employees','employee_compensation','user_accounts','clients','projects','campaigns',
    'tasks','task_comments','revisions','files','meetings','time_entries','attendance_records','leave_requests',
    'payroll_runs','payroll_adjustments','quotes','invoices','payments','expenses'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I_touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', t, t);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- Row-level security: tenant isolation on every organization-owned table.
-- The API sets `app.organization_id` and `app.employee_id` per request
-- (SET LOCAL inside the request transaction) from the verified access token.
-- Permission checks (RBAC, client scoping) are enforced in the service layer;
-- RLS is the backstop that makes cross-tenant reads impossible.
-- -----------------------------------------------------------------------------

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'roles','role_permissions','departments','employees','employee_compensation','user_accounts','clients','client_contacts',
    'client_social_accounts','projects','project_members','campaigns','campaign_members','tasks','task_dependencies',
    'task_checklist_items','task_comments','revisions','files','file_versions','approval_events','meetings',
    'meeting_attendees','time_entries','attendance_records','holidays','leave_requests','payroll_runs',
    'payroll_adjustments','quotes','invoices','document_line_items','payments','expenses','notifications','activity_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I_tenant ON %I USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t, t);
  END LOOP;
END $$;

-- Notifications: recipients only.
CREATE POLICY notifications_recipient ON notifications AS RESTRICTIVE USING (recipient_id = current_employee_id());

-- -----------------------------------------------------------------------------
-- Database roles
--   agencyos_app      — the API connection role (no salary access)
--   agencyos_payroll  — used only by the payroll service for SALARY_VIEW users
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agencyos_app') THEN CREATE ROLE agencyos_app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agencyos_payroll') THEN CREATE ROLE agencyos_payroll NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO agencyos_app, agencyos_payroll;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO agencyos_app;
REVOKE ALL ON employee_compensation FROM agencyos_app;
REVOKE UPDATE, DELETE, TRUNCATE ON activity_logs FROM agencyos_app;
GRANT SELECT, INSERT, UPDATE ON employee_compensation, payroll_runs, payroll_adjustments TO agencyos_payroll;
GRANT SELECT ON employees, departments, attendance_records, leave_requests, holidays TO agencyos_payroll;
GRANT INSERT ON activity_logs TO agencyos_payroll;
