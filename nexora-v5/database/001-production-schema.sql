-- NEXORA Platform V5 — PostgreSQL Production Schema (Public Platform + Private CEO Portal)
-- Compatible with PostgreSQL 15+ on Windows 10 and Linux.
-- Extends V4 schema with CEO credentials/2FA, complaints & appeals, admin permissions, copyright cases, and platform settings.

BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  uid VARCHAR(128) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('viewer', 'creator', 'admin', 'ceo')),
  account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'banned')),
  preferred_lang VARCHAR(4) NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'bn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ceo_credentials (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  totp_secret_encrypted TEXT NOT NULL,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS videos (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  creator_name VARCHAR(100) NOT NULL,
  title VARCHAR(180) NOT NULL,
  title_bn VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  description_bn TEXT NOT NULL,
  category VARCHAR(32) NOT NULL CHECK (category IN ('tech', 'music', 'education', 'documentary', 'business')),
  thumbnail_url VARCHAR(500) NOT NULL,
  stream_url VARCHAR(500) NOT NULL,
  duration_sec INTEGER NOT NULL CHECK (duration_sec BETWEEN 1 AND 43200),
  price_bdt NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_bdt >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft', 'flagged')),
  valid_views BIGINT NOT NULL DEFAULT 0 CHECK (valid_views >= 0),
  flagged_views BIGINT NOT NULL DEFAULT 0 CHECK (flagged_views >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  entry_type VARCHAR(32) NOT NULL CHECK (entry_type IN ('view_allocation', 'viewer_tip', 'channel_pass', 'payout_debit', 'tax_advisory')),
  gross_bdt NUMERIC(14, 2) NOT NULL,
  platform_fee_bdt NUMERIC(14, 2) NOT NULL CHECK (platform_fee_bdt >= 0),
  net_creator_bdt NUMERIC(14, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  status VARCHAR(28) NOT NULL CHECK (status IN ('pending_settlement', 'available', 'paid', 'held')),
  reference_id VARCHAR(128) NOT NULL,
  note VARCHAR(300) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaints_appeals (
  id VARCHAR(128) PRIMARY KEY,
  reporter_name VARCHAR(100) NOT NULL,
  reporter_email VARCHAR(254) NOT NULL,
  category VARCHAR(24) NOT NULL CHECK (category IN ('copyright', 'harassment', 'fraud', 'monetization', 'appeal')),
  subject VARCHAR(160) NOT NULL,
  details TEXT NOT NULL,
  target_ref VARCHAR(128) NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'rejected', 'escalated')),
  reviewer_note VARCHAR(400) NOT NULL DEFAULT '',
  reviewed_by VARCHAR(254) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints_appeals(status, created_at DESC);

CREATE TABLE IF NOT EXISTS copyright_cases (
  id VARCHAR(128) PRIMARY KEY,
  video_id VARCHAR(128) NOT NULL,
  title VARCHAR(180) NOT NULL,
  claimant VARCHAR(140) NOT NULL,
  reason TEXT NOT NULL,
  sha256_prefix CHAR(12) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open_review' CHECK (status IN ('open_review', 'cleared', 'takedown_pending', 'removed')),
  reviewer_note VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_permissions (
  id VARCHAR(128) PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  title VARCHAR(100) NOT NULL,
  permissions TEXT[] NOT NULL DEFAULT ARRAY['support']::TEXT[],
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  assigned_by VARCHAR(254) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_settings (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  platform_name VARCHAR(80) NOT NULL DEFAULT 'NEXORA.TUBE',
  public_domain VARCHAR(160) NOT NULL DEFAULT 'https://nexora.tube',
  ceo_portal_path VARCHAR(40) NOT NULL DEFAULT '/ceo',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  allow_new_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  require_ceo_two_factor BOOLEAN NOT NULL DEFAULT TRUE CHECK (require_ceo_two_factor = TRUE),
  enable_public_monetization BOOLEAN NOT NULL DEFAULT TRUE,
  tip_platform_fee_pct SMALLINT NOT NULL DEFAULT 10 CHECK (tip_platform_fee_pct BETWEEN 0 AND 35),
  channel_pass_fee_pct SMALLINT NOT NULL DEFAULT 15 CHECK (channel_pass_fee_pct BETWEEN 0 AND 40),
  min_payout_bdt INTEGER NOT NULL DEFAULT 500 CHECK (min_payout_bdt >= 100),
  max_upload_mb INTEGER NOT NULL DEFAULT 250 CHECK (max_upload_mb BETWEEN 25 AND 4096),
  updated_by VARCHAR(254) NOT NULL DEFAULT 'system_bootstrap',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(128) PRIMARY KEY,
  actor_uid VARCHAR(254) NOT NULL,
  actor_role VARCHAR(20) NOT NULL CHECK (actor_role IN ('admin', 'ceo', 'creator', 'viewer')),
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  summary VARCHAR(400) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
