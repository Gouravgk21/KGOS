-- =============================================================================
-- KGOS — Single-User PostgreSQL Schema
-- =============================================================================
-- Canonical schema for the current KGOS application. This is intentionally
-- single-tenant: it contains no auth.users dependency, no user_id columns, and
-- no Row-Level Security policies. Run it against a new PostgreSQL 15+ database.
--
-- Storage convention: binary files live in object storage; `documents` stores
-- their object key and metadata, not the file bytes.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE task_status AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED');
CREATE TYPE priority_level AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE crm_stage AS ENUM ('LEAD', 'CONTACTED', 'QUALIFIED', 'SAMPLE_SENT', 'TRIAL', 'PROPOSAL', 'CUSTOMER', 'LOST');
CREATE TYPE document_status AS ENUM ('UPLOADED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED');
CREATE TYPE automation_status AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');
CREATE TYPE transaction_type AS ENUM ('INCOME', 'EXPENSE', 'INVESTMENT', 'TRANSFER');

-- One-row owner/settings record. All preferences and integration settings are
-- stored here; secrets must be stored outside the database (environment/secrets manager).
CREATE TABLE app_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  owner_name TEXT NOT NULL DEFAULT 'Kumar Gourav',
  owner_email TEXT,
  mission TEXT,
  vision TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  theme TEXT NOT NULL DEFAULT 'dark',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Planning and execution ------------------------------------------------------
CREATE TABLE goals (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  horizon TEXT NOT NULL CHECK (horizon IN ('DECADE', 'FIVE_YEAR', 'THREE_YEAR', 'ANNUAL', 'QUARTERLY', 'MONTHLY')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED')),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE projects (
  id BIGSERIAL PRIMARY KEY,
  goal_id BIGINT REFERENCES goals(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  status TEXT NOT NULL DEFAULT 'NOT_STARTED' CHECK (status IN ('NOT_STARTED', 'PLANNING', 'ACTIVE', 'WAITING', 'COMPLETED', 'ARCHIVED')),
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  start_date DATE,
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tasks (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status task_status NOT NULL DEFAULT 'TODO',
  priority priority_level NOT NULL DEFAULT 'MEDIUM',
  category TEXT,
  due_date DATE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CRM, sales, formulations, suppliers ---------------------------------------
CREATE TABLE companies (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  industry TEXT,
  website TEXT,
  location TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE leads (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  product_interest TEXT,
  stage crm_stage NOT NULL DEFAULT 'LEAD',
  opportunity_value NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (opportunity_value >= 0),
  probability SMALLINT NOT NULL DEFAULT 0 CHECK (probability BETWEEN 0 AND 100),
  next_follow_up DATE,
  product_sent_date DATE,
  source TEXT,
  notes TEXT,
  won_at TIMESTAMPTZ,
  lost_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contacts (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT REFERENCES companies(id) ON DELETE SET NULL,
  lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role TEXT,
  email TEXT,
  phone TEXT,
  linkedin_url TEXT,
  relationship_type TEXT NOT NULL DEFAULT 'BUSINESS',
  relationship_score SMALLINT NOT NULL DEFAULT 50 CHECK (relationship_score BETWEEN 0 AND 100),
  last_interaction_at TIMESTAMPTZ,
  notes TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contact_interactions (
  id BIGSERIAL PRIMARY KEY,
  contact_id BIGINT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  channel TEXT NOT NULL,
  summary TEXT NOT NULL,
  next_action TEXT,
  follow_up_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_code TEXT NOT NULL UNIQUE,
  product_name TEXT NOT NULL,
  commercial_name TEXT,
  category TEXT NOT NULL,
  product_family TEXT,
  product_type TEXT,
  description TEXT,
  industry TEXT[] NOT NULL DEFAULT '{}',
  dosage_min NUMERIC,
  dosage_recommended NUMERIC,
  dosage_max NUMERIC,
  dosage_unit TEXT,
  appearance TEXT,
  color TEXT,
  odor TEXT,
  "pH" NUMERIC,
  moisture_max NUMERIC,
  mesh_size TEXT,
  shelf_life_months INTEGER,
  packaging TEXT,
  storage_condition TEXT,
  halal BOOLEAN NOT NULL DEFAULT FALSE,
  kosher BOOLEAN NOT NULL DEFAULT FALSE,
  vegan BOOLEAN NOT NULL DEFAULT FALSE,
  fssai_compliant BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  version TEXT NOT NULL DEFAULT '1.0',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (dosage_min IS NULL OR dosage_min >= 0),
  CHECK (dosage_recommended IS NULL OR dosage_recommended >= 0),
  CHECK (dosage_max IS NULL OR dosage_max >= 0),
  CHECK (dosage_min IS NULL OR dosage_max IS NULL OR dosage_min <= dosage_max),
  CHECK (shelf_life_months IS NULL OR shelf_life_months >= 0)
);

CREATE TABLE quotations (
  id BIGSERIAL PRIMARY KEY,
  lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
  quotation_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED')),
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  subtotal NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  discount_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  terms TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (valid_until IS NULL OR valid_until >= issue_date)
);

CREATE TABLE quotation_line_items (
  id BIGSERIAL PRIMARY KEY,
  quotation_id BIGINT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity NUMERIC(12,3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  unit_price NUMERIC(15,2) NOT NULL CHECK (unit_price >= 0),
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 100),
  line_total NUMERIC(15,2) NOT NULL CHECK (line_total >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_code TEXT NOT NULL UNIQUE,
  ingredient_name TEXT NOT NULL,
  common_name TEXT,
  "INS_number" TEXT,
  "E_number" TEXT,
  "CAS_number" TEXT,
  ingredient_category TEXT,
  source TEXT,
  botanical_source TEXT,
  specification TEXT,
  food_grade BOOLEAN NOT NULL DEFAULT FALSE,
  pharma_grade BOOLEAN NOT NULL DEFAULT FALSE,
  industrial_grade BOOLEAN NOT NULL DEFAULT FALSE,
  mesh_size TEXT,
  viscosity TEXT,
  gel_strength TEXT,
  moisture NUMERIC,
  ash NUMERIC,
  "pH" TEXT,
  color TEXT,
  odor TEXT,
  supplier TEXT,
  country_origin TEXT,
  "FSSAI_status" TEXT,
  "FDA_status" TEXT,
  "EFSA_status" TEXT,
  halal BOOLEAN NOT NULL DEFAULT FALSE,
  kosher BOOLEAN NOT NULL DEFAULT FALSE,
  vegan BOOLEAN NOT NULL DEFAULT FALSE,
  allergen BOOLEAN NOT NULL DEFAULT FALSE,
  storage TEXT,
  shelf_life_months INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE suppliers (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  location TEXT,
  quality_rating SMALLINT CHECK (quality_rating BETWEEN 1 AND 5),
  lead_time_days INTEGER CHECK (lead_time_days >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE supplier_ingredients (
  supplier_id BIGINT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  supplier_sku TEXT,
  minimum_order_quantity NUMERIC(12,3),
  unit_price NUMERIC(15,2),
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  PRIMARY KEY (supplier_id, ingredient_id)
);

CREATE TABLE formulations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulation_code TEXT NOT NULL UNIQUE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  formulation_name TEXT NOT NULL,
  application TEXT,
  application_category TEXT,
  industry TEXT,
  process TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  customer_type TEXT,
  hydration_temperature NUMERIC,
  processing_temperature NUMERIC,
  mixing_speed_rpm INTEGER,
  hydration_time_min INTEGER,
  "pH_min" NUMERIC,
  "pH_max" NUMERIC,
  dosage_min NUMERIC,
  dosage_recommended NUMERIC,
  dosage_max NUMERIC,
  dosage_unit TEXT,
  shelf_life_months INTEGER,
  storage TEXT,
  remarks TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE formulation_ingredients (
  formulation_id UUID NOT NULL REFERENCES formulations(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  percentage NUMERIC(7,4) NOT NULL CHECK (percentage > 0 AND percentage <= 100),
  processing_notes TEXT,
  PRIMARY KEY (formulation_id, ingredient_id)
);

CREATE TABLE batch_records (
  id BIGSERIAL PRIMARY KEY,
  formulation_id UUID REFERENCES formulations(id) ON DELETE SET NULL,
  batch_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'FAILED')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  output_quantity NUMERIC(12,3),
  qa_result TEXT,
  process_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sample_requests (
  id BIGSERIAL PRIMARY KEY,
  lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
  formulation_id UUID REFERENCES formulations(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  application_category TEXT NOT NULL,
  quantity NUMERIC(12,3),
  status TEXT NOT NULL DEFAULT 'PLANNED',
  dispatch_date DATE,
  trial_outcome TEXT,
  next_step_action TEXT,
  technical_context JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Research, exams, knowledge, and documents ---------------------------------
CREATE TABLE research_papers (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  authors TEXT,
  journal TEXT,
  publication_year INTEGER CHECK (publication_year BETWEEN 1900 AND 2200),
  doi TEXT UNIQUE,
  abstract TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'TO_READ',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE research_projects (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  objective TEXT,
  methodology TEXT,
  status TEXT NOT NULL DEFAULT 'IDEA',
  target_outcome TEXT,
  started_on DATE,
  due_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE exams (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  authority TEXT,
  exam_date DATE,
  application_deadline DATE,
  total_marks INTEGER,
  target_score INTEGER,
  status TEXT NOT NULL DEFAULT 'PLANNING',
  focus_areas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE study_topics (
  id BIGSERIAL PRIMARY KEY,
  exam_id BIGINT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  importance SMALLINT NOT NULL DEFAULT 2 CHECK (importance BETWEEN 1 AND 3),
  status TEXT NOT NULL DEFAULT 'NOT_STARTED',
  last_revised_on DATE,
  next_revision_on DATE,
  UNIQUE (exam_id, subject, topic_name)
);

CREATE TABLE study_sessions (
  id BIGSERIAL PRIMARY KEY,
  exam_id BIGINT REFERENCES exams(id) ON DELETE SET NULL,
  study_topic_id BIGINT REFERENCES study_topics(id) ON DELETE SET NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE mock_tests (
  id BIGSERIAL PRIMARY KEY,
  exam_id BIGINT REFERENCES exams(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  correct_answers INTEGER NOT NULL CHECK (correct_answers BETWEEN 0 AND total_questions),
  time_taken_minutes INTEGER CHECK (time_taken_minutes >= 0),
  taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE knowledge_notes (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  note_type TEXT NOT NULL DEFAULT 'NOTE',
  tags TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE knowledge_edges (
  source_note_id BIGINT NOT NULL REFERENCES knowledge_notes(id) ON DELETE CASCADE,
  target_note_id BIGINT NOT NULL REFERENCES knowledge_notes(id) ON DELETE CASCADE,
  relation TEXT NOT NULL DEFAULT 'RELATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (source_note_id, target_note_id, relation),
  CHECK (source_note_id <> target_note_id)
);

CREATE TABLE documents (
  id BIGSERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL CHECK (byte_size >= 0),
  checksum_sha256 TEXT,
  status document_status NOT NULL DEFAULT 'UPLOADED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE document_extractions (
  id BIGSERIAL PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  extractor TEXT NOT NULL,
  status document_status NOT NULL DEFAULT 'PROCESSING',
  extracted_text TEXT,
  structured_data JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE document_chunks (
  id BIGSERIAL PRIMARY KEY,
  document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  -- Optional semantic-search embedding. Use a pgvector migration later if
  -- approximate nearest-neighbour search is needed; plain Postgres runs this
  -- schema without a custom database image.
  embedding REAL[],
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

-- Health, wealth, opportunities, and brand ----------------------------------
CREATE TABLE daily_logs (
  log_date DATE PRIMARY KEY DEFAULT CURRENT_DATE,
  weight_kg NUMERIC(5,2),
  sleep_hours NUMERIC(4,2) CHECK (sleep_hours BETWEEN 0 AND 24),
  sleep_quality SMALLINT CHECK (sleep_quality BETWEEN 1 AND 10),
  water_intake_ml INTEGER CHECK (water_intake_ml >= 0),
  exercise_minutes INTEGER CHECK (exercise_minutes >= 0),
  energy_level SMALLINT CHECK (energy_level BETWEEN 1 AND 10),
  mood_level SMALLINT CHECK (mood_level BETWEEN 1 AND 10),
  calorie_intake_kcal INTEGER CHECK (calorie_intake_kcal >= 0),
  protein_intake_g NUMERIC(7,2) CHECK (protein_intake_g >= 0),
  priorities JSONB NOT NULL DEFAULT '[]',
  wins JSONB NOT NULL DEFAULT '[]',
  challenges JSONB NOT NULL DEFAULT '[]',
  learnings JSONB NOT NULL DEFAULT '[]',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE habits (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  frequency TEXT NOT NULL DEFAULT 'DAILY',
  target_count INTEGER NOT NULL DEFAULT 1 CHECK (target_count > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE habit_completions (
  habit_id BIGINT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  completed_on DATE NOT NULL DEFAULT CURRENT_DATE,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count > 0),
  notes TEXT,
  PRIMARY KEY (habit_id, completed_on)
);

CREATE TABLE transactions (
  id BIGSERIAL PRIMARY KEY,
  occurred_on DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  type transaction_type NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  counterparty TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE budget_categories (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  month DATE NOT NULL,
  monthly_limit NUMERIC(15,2) NOT NULL CHECK (monthly_limit >= 0),
  UNIQUE (name, month)
);

CREATE TABLE opportunities (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  source TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'IDENTIFIED',
  roi_score SMALLINT CHECK (roi_score BETWEEN 0 AND 10),
  alignment_score SMALLINT CHECK (alignment_score BETWEEN 0 AND 10),
  effort_score SMALLINT CHECK (effort_score BETWEEN 0 AND 10),
  revenue_impact NUMERIC(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE content_pieces (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  content_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'IDEA',
  content TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  scheduled_for TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  impressions INTEGER NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  engagements INTEGER NOT NULL DEFAULT 0 CHECK (engagements >= 0),
  platform TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE newsletter_subscribers (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  company TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUBSCRIBED', 'UNSUBSCRIBED', 'BOUNCED')),
  source TEXT NOT NULL DEFAULT 'WEBSITE',
  consented_at TIMESTAMPTZ,
  unsubscribed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- AI, automations, webhooks, and observability ------------------------------
CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id TEXT NOT NULL,
  title TEXT,
  page_context TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ai_messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('SYSTEM', 'USER', 'ASSISTANT', 'TOOL')),
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE agent_memory (
  id BIGSERIAL PRIMARY KEY,
  agent_id TEXT NOT NULL,
  memory_type TEXT NOT NULL,
  content TEXT NOT NULL,
  related_entity_type TEXT,
  related_entity_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE automation_rules (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  trigger_event TEXT NOT NULL,
  conditions JSONB NOT NULL DEFAULT '[]',
  actions JSONB NOT NULL DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_run_at TIMESTAMPTZ,
  run_count INTEGER NOT NULL DEFAULT 0 CHECK (run_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE automation_executions (
  id BIGSERIAL PRIMARY KEY,
  automation_rule_id BIGINT NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
  trigger_payload JSONB NOT NULL DEFAULT '{}',
  status automation_status NOT NULL,
  action_results JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE webhook_endpoints (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  event TEXT NOT NULL,
  target_url TEXT NOT NULL,
  secret_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'SUCCESS', 'WARNING', 'ERROR')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id BIGINT,
  action TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  source TEXT NOT NULL DEFAULT 'APP',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for the active screens and background workers.
CREATE INDEX tasks_status_due_idx ON tasks (status, due_date);
CREATE INDEX leads_stage_follow_up_idx ON leads (stage, next_follow_up);
CREATE INDEX contacts_company_idx ON contacts (company_id);
CREATE INDEX quotations_status_issue_idx ON quotations (status, issue_date);
CREATE INDEX formulations_status_idx ON formulations (status);
CREATE INDEX sample_requests_status_idx ON sample_requests (status, dispatch_date);
CREATE INDEX study_sessions_exam_occurred_idx ON study_sessions (exam_id, occurred_at DESC);
CREATE INDEX mock_tests_exam_taken_idx ON mock_tests (exam_id, taken_at DESC);
CREATE INDEX document_extractions_document_status_idx ON document_extractions (document_id, status);
CREATE INDEX transactions_date_type_idx ON transactions (occurred_on DESC, type);
CREATE INDEX content_pieces_status_scheduled_idx ON content_pieces (status, scheduled_for);
CREATE INDEX automation_executions_rule_started_idx ON automation_executions (automation_rule_id, started_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (is_read, created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach the timestamp trigger to every mutable aggregate.
CREATE TRIGGER app_settings_updated BEFORE UPDATE ON app_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER goals_updated BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER projects_updated BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER tasks_updated BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER companies_updated BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER leads_updated BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER contacts_updated BEFORE UPDATE ON contacts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TABLE skills (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  level SMALLINT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 10),
  category TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE time_allocations (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  occurred_on DATE NOT NULL,
  category TEXT NOT NULL,
  hours_planned NUMERIC(6,2) NOT NULL DEFAULT 0,
  hours_actual NUMERIC(6,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE knowledge_nodes (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  node_type TEXT NOT NULL,
  content TEXT,
  tags TEXT,
  linked_ids TEXT NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE health_goals (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  metric TEXT NOT NULL UNIQUE,
  target NUMERIC(10,2) NOT NULL,
  unit TEXT NOT NULL,
  deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX time_allocations_occurred_on_idx ON time_allocations (occurred_on);
CREATE INDEX knowledge_nodes_type_idx ON knowledge_nodes (node_type);

CREATE TRIGGER products_updated BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER quotations_updated BEFORE UPDATE ON quotations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER ingredients_updated BEFORE UPDATE ON ingredients FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER suppliers_updated BEFORE UPDATE ON suppliers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER formulations_updated BEFORE UPDATE ON formulations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER batch_records_updated BEFORE UPDATE ON batch_records FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER sample_requests_updated BEFORE UPDATE ON sample_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER research_papers_updated BEFORE UPDATE ON research_papers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER research_projects_updated BEFORE UPDATE ON research_projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER exams_updated BEFORE UPDATE ON exams FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER knowledge_notes_updated BEFORE UPDATE ON knowledge_notes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER documents_updated BEFORE UPDATE ON documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER daily_logs_updated BEFORE UPDATE ON daily_logs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER habits_updated BEFORE UPDATE ON habits FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER opportunities_updated BEFORE UPDATE ON opportunities FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER content_pieces_updated BEFORE UPDATE ON content_pieces FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER newsletter_subscribers_updated BEFORE UPDATE ON newsletter_subscribers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER ai_conversations_updated BEFORE UPDATE ON ai_conversations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER agent_memory_updated BEFORE UPDATE ON agent_memory FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER automation_rules_updated BEFORE UPDATE ON automation_rules FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER webhook_endpoints_updated BEFORE UPDATE ON webhook_endpoints FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO app_settings (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

COMMIT;
