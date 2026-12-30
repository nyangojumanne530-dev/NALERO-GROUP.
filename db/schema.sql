-- NALERO website schema. Applied automatically when the server first touches the database.

CREATE TABLE IF NOT EXISTS admins (
  id            serial PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('general', 'normal')),
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  admin_id   int NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key   text NOT NULL UNIQUE,
  content_type text NOT NULL,
  size         bigint NOT NULL,
  ready        boolean NOT NULL DEFAULT false,
  uploaded_by  int REFERENCES admins(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS services (
  id         serial PRIMARY KEY,
  title_sw   text NOT NULL DEFAULT '',
  title_en   text NOT NULL DEFAULT '',
  summary_sw text NOT NULL DEFAULT '',
  summary_en text NOT NULL DEFAULT '',
  body_sw    text NOT NULL DEFAULT '',
  body_en    text NOT NULL DEFAULT '',
  image_id   uuid REFERENCES media(id) ON DELETE SET NULL,
  published  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id           serial PRIMARY KEY,
  title_sw     text NOT NULL DEFAULT '',
  title_en     text NOT NULL DEFAULT '',
  body_sw      text NOT NULL DEFAULT '',
  body_en      text NOT NULL DEFAULT '',
  completed_on date,
  media_ids    uuid[] NOT NULL DEFAULT '{}',
  published    boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Extra verified facts for the AI assistant (working hours, FAQs, ...)
CREATE TABLE IF NOT EXISTS knowledge (
  id         serial PRIMARY KEY,
  title      text NOT NULL,
  body       text NOT NULL,
  published  boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS requests (
  id         serial PRIMARY KEY,
  name       text NOT NULL,
  phone      text NOT NULL,
  email      text NOT NULL DEFAULT '',
  service    text NOT NULL DEFAULT '',
  message    text NOT NULL,
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_log (
  id         bigserial PRIMARY KEY,
  admin_id   int,
  admin_name text NOT NULL,
  action     text NOT NULL,
  detail     text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          text PRIMARY KEY,
  hits         int NOT NULL,
  window_start timestamptz NOT NULL
);

-- Database-level protections: these hold even if application code has a bug.
CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'activity_log is append-only';
END $$;

CREATE OR REPLACE TRIGGER activity_log_append_only
  BEFORE UPDATE OR DELETE ON activity_log FOR EACH ROW EXECUTE FUNCTION forbid_change();

CREATE OR REPLACE FUNCTION keep_general_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM admins WHERE role = 'general' AND active) THEN
    RAISE EXCEPTION 'At least one active General Admin is required';
  END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE TRIGGER admins_keep_general
  AFTER UPDATE OR DELETE ON admins FOR EACH STATEMENT EXECUTE FUNCTION keep_general_admin();
