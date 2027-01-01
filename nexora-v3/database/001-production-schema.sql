-- NEXORA.TUBE & NEXORA DOMAIN SERVICES — PostgreSQL Production Schema (V3)
-- Compatible with PostgreSQL 15+ on Windows 10 and Linux.
-- Note: Live AI Studio preview runtime uses Firebase Firestore + Firebase Auth;
-- apply this DDL when deploying to a dedicated PostgreSQL server.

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

CREATE INDEX IF NOT EXISTS idx_videos_creator_status ON videos(creator_uid, status);

CREATE TABLE IF NOT EXISTS view_events (
  id VARCHAR(128) PRIMARY KEY,
  video_id VARCHAR(128) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid),
  viewer_uid VARCHAR(128) NOT NULL,
  watch_seconds INTEGER NOT NULL CHECK (watch_seconds BETWEEN 0 AND 86400),
  ip_hmac VARCHAR(128) NOT NULL,
  ua_hash VARCHAR(128) NOT NULL,
  risk_score SMALLINT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  risk_reason VARCHAR(300) NOT NULL DEFAULT '',
  fraud_status VARCHAR(24) NOT NULL CHECK (fraud_status IN ('clean', 'flagged_review', 'confirmed_fraud', 'cleared')),
  reviewed_by VARCHAR(128) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_view_events_fraud_status ON view_events(fraud_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_view_events_ip_hour ON view_events(ip_hmac, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_ledger_creator_status ON ledger_entries(creator_uid, status, created_at DESC);

CREATE TABLE IF NOT EXISTS kyc_profiles (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL UNIQUE REFERENCES users(uid) ON DELETE RESTRICT,
  legal_entity_type VARCHAR(24) NOT NULL CHECK (legal_entity_type IN ('individual', 'proprietorship', 'ltd')),
  business_name VARCHAR(140) NOT NULL,
  country_code VARCHAR(4) NOT NULL DEFAULT 'BD',
  payout_channel VARCHAR(24) NOT NULL CHECK (payout_channel IN ('bkash_manual', 'nagad_manual', 'bank_manual')),
  masked_reference VARCHAR(64) NOT NULL,
  compliance_ack BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_note VARCHAR(300) NOT NULL DEFAULT '',
  reviewed_by VARCHAR(128) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payout_requests (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  amount_bdt NUMERIC(12, 2) NOT NULL CHECK (amount_bdt BETWEEN 500 AND 500000),
  channel VARCHAR(24) NOT NULL CHECK (channel IN ('bkash_manual', 'nagad_manual', 'bank_manual')),
  masked_account_ref VARCHAR(64) NOT NULL,
  status VARCHAR(28) NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved_manual_batch', 'settled', 'rejected')),
  reviewer_note VARCHAR(300) NOT NULL DEFAULT '',
  reviewed_by VARCHAR(128) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS domains (
  id VARCHAR(128) PRIMARY KEY,
  owner_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  domain_name VARCHAR(253) NOT NULL UNIQUE,
  tld VARCHAR(24) NOT NULL,
  registrar_adapter VARCHAR(32) NOT NULL CHECK (registrar_adapter IN ('resellerclub_adapter', 'namecheap_adapter', 'btcl_bd_manual')),
  registration_mode VARCHAR(36) NOT NULL CHECK (registration_mode IN ('sandbox_quote', 'pending_registrar_provisioning', 'active_sandbox')),
  years SMALLINT NOT NULL CHECK (years BETWEEN 1 AND 10),
  annual_price_bdt NUMERIC(12, 2) NOT NULL CHECK (annual_price_bdt >= 100),
  auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
  epp_locked BOOLEAN NOT NULL DEFAULT TRUE,
  ssl_status VARCHAR(28) NOT NULL DEFAULT 'pending_validation' CHECK (ssl_status IN ('pending_validation', 'issued_sandbox', 'active_acme')),
  btcl_doc_type VARCHAR(28) NOT NULL DEFAULT 'not_required' CHECK (btcl_doc_type IN ('not_required', 'nid_ready', 'trade_license_ready', 'tin_ready')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_domains_owner ON domains(owner_uid, domain_name);

CREATE TABLE IF NOT EXISTS dns_records (
  id VARCHAR(128) PRIMARY KEY,
  domain_id VARCHAR(128) NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
  owner_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  record_type VARCHAR(8) NOT NULL CHECK (record_type IN ('A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV')),
  host VARCHAR(128) NOT NULL,
  value VARCHAR(512) NOT NULL,
  ttl INTEGER NOT NULL DEFAULT 3600 CHECK (ttl BETWEEN 60 AND 86400),
  priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 65535),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(128) PRIMARY KEY,
  actor_uid VARCHAR(128) NOT NULL,
  actor_role VARCHAR(20) NOT NULL CHECK (actor_role IN ('admin', 'ceo', 'creator', 'viewer')),
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  summary VARCHAR(400) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS music_releases (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  artist_name VARCHAR(120) NOT NULL,
  title VARCHAR(180) NOT NULL,
  title_bn VARCHAR(180) NOT NULL,
  genre VARCHAR(64) NOT NULL,
  rights_confirmed BOOLEAN NOT NULL CHECK (rights_confirmed = TRUE),
  distribution_status VARCHAR(36) NOT NULL DEFAULT 'draft_local' CHECK (distribution_status IN ('draft_local', 'pending_partner_onboarding')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rights_references (
  id VARCHAR(128) PRIMARY KEY,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  title VARCHAR(180) NOT NULL,
  sha256 CHAR(64) NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  media_type VARCHAR(16) NOT NULL CHECK (media_type IN ('audio', 'video')),
  rights_confirmed BOOLEAN NOT NULL CHECK (rights_confirmed = TRUE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rights_references_sha256 ON rights_references(sha256);

CREATE TABLE IF NOT EXISTS ad_placements (
  id VARCHAR(128) PRIMARY KEY,
  video_id VARCHAR(128) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  creator_uid VARCHAR(128) NOT NULL REFERENCES users(uid) ON DELETE RESTRICT,
  ad_format VARCHAR(24) NOT NULL CHECK (ad_format IN ('pre_roll', 'mid_roll', 'sponsor_card')),
  gam_tag_configured BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL DEFAULT 'integration_ready' CHECK (status IN ('integration_ready', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
