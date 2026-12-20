CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE operation_statuses (
  code varchar(32) PRIMARY KEY,
  title varchar(100) NOT NULL UNIQUE,
  sort_order smallint NOT NULL UNIQUE
);

CREATE TABLE stage_statuses (
  code varchar(32) PRIMARY KEY,
  title varchar(100) NOT NULL UNIQUE,
  weight_percent smallint NOT NULL CHECK (weight_percent BETWEEN 0 AND 100),
  sort_order smallint NOT NULL UNIQUE
);

CREATE TABLE threat_levels (
  code varchar(32) PRIMARY KEY,
  title varchar(100) NOT NULL UNIQUE,
  sort_order smallint NOT NULL UNIQUE
);

CREATE TABLE secrecy_levels (
  code varchar(32) PRIMARY KEY,
  title varchar(100) NOT NULL UNIQUE,
  sort_order smallint NOT NULL UNIQUE
);

CREATE TABLE operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_name varchar(50) NOT NULL UNIQUE,
  title varchar(200) NOT NULL,
  description text NOT NULL,
  threat_level_code varchar(32) NOT NULL REFERENCES threat_levels(code),
  secrecy_code varchar(32) NOT NULL REFERENCES secrecy_levels(code),
  status_code varchar(32) NOT NULL REFERENCES operation_statuses(code),
  start_date date,
  planned_end_date date NOT NULL,
  actual_end_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (planned_end_date >= COALESCE(start_date, planned_end_date)),
  CHECK (actual_end_date IS NULL OR status_code IN ('COMPLETED', 'FAILED'))
);

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(320) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name varchar(200) NOT NULL,
  callsign varchar(50) NOT NULL UNIQUE,
  role varchar(16) NOT NULL CHECK (role IN ('USER', 'OPERATOR', 'ADMIN')),
  email_confirmed boolean NOT NULL DEFAULT false,
  is_logged_in boolean NOT NULL DEFAULT false,
  is_blocked boolean NOT NULL DEFAULT false,
  operation_id uuid REFERENCES operations(id) ON DELETE SET NULL,
  operation_assigned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (operation_id IS NULL OR role = 'USER'),
  CHECK ((operation_id IS NULL) = (operation_assigned_at IS NULL))
);

CREATE TABLE stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
  number smallint NOT NULL CHECK (number > 0),
  title varchar(200) NOT NULL,
  description text,
  status_code varchar(32) NOT NULL REFERENCES stage_statuses(code),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (operation_id, number)
);
