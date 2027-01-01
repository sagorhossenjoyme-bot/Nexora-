-- NEXORA Domain Services: additive registry/registrar foundation
-- PostgreSQL 15+. Internal domain-management layer only; not ICANN accreditation.
-- Apply only after provisioning PostgreSQL, taking a backup, and testing in staging.
BEGIN;
CREATE TABLE IF NOT EXISTS nexora_registrar_accounts (
 id BIGSERIAL PRIMARY KEY, provider_code VARCHAR(40) NOT NULL UNIQUE,
 display_name VARCHAR(120) NOT NULL,
 account_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (account_status IN ('pending','active','suspended','closed')),
 api_base_url TEXT, credentials_secret_ref TEXT,
 capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS nexora_registry_tlds (
 id BIGSERIAL PRIMARY KEY, tld VARCHAR(63) NOT NULL UNIQUE,
 registry_operator VARCHAR(160) NOT NULL,
 registry_type VARCHAR(24) NOT NULL CHECK (registry_type IN ('gtld','cctld','internal_test')),
 registration_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 registrar_provider_code VARCHAR(40) REFERENCES nexora_registrar_accounts(provider_code) ON DELETE RESTRICT,
 policy_url TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (tld = lower(tld) AND left(tld,1) = '.')
);
CREATE TABLE IF NOT EXISTS nexora_domain_contacts (
 id BIGSERIAL PRIMARY KEY, owner_uid VARCHAR(128) NOT NULL,
 contact_type VARCHAR(16) NOT NULL CHECK (contact_type IN ('registrant','admin','technical','billing')),
 encrypted_contact_payload TEXT NOT NULL, encryption_key_ref TEXT NOT NULL,
 verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','pending','verified','rejected')),
 verified_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS nexora_registered_domains (
 id BIGSERIAL PRIMARY KEY, domain_name VARCHAR(253) NOT NULL UNIQUE,
 tld_id BIGINT NOT NULL REFERENCES nexora_registry_tlds(id) ON DELETE RESTRICT,
 owner_uid VARCHAR(128) NOT NULL,
 registrar_account_id BIGINT REFERENCES nexora_registrar_accounts(id) ON DELETE RESTRICT,
 registrant_contact_id BIGINT REFERENCES nexora_domain_contacts(id) ON DELETE RESTRICT,
 domain_status VARCHAR(24) NOT NULL DEFAULT 'pending'
 CHECK (domain_status IN ('pending','active','client_hold','server_hold','expired','redemption','pending_transfer','transferred','cancelled')),
 registered_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
 transfer_locked BOOLEAN NOT NULL DEFAULT TRUE, auth_code_hash TEXT, external_registry_domain_id VARCHAR(160),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (domain_name = lower(domain_name)), CHECK (position(' ' in domain_name) = 0),
 CHECK (expires_at IS NULL OR registered_at IS NULL OR expires_at > registered_at)
);
CREATE INDEX IF NOT EXISTS idx_nexora_domains_owner ON nexora_registered_domains(owner_uid,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nexora_domains_expiry ON nexora_registered_domains(expires_at) WHERE domain_status='active';
CREATE TABLE IF NOT EXISTS nexora_dns_zones (
 id BIGSERIAL PRIMARY KEY, domain_id BIGINT NOT NULL UNIQUE REFERENCES nexora_registered_domains(id) ON DELETE RESTRICT,
 zone_status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (zone_status IN ('pending','active','disabled','error')),
 primary_nameserver VARCHAR(253), secondary_nameserver VARCHAR(253),
 serial_number BIGINT NOT NULL DEFAULT 1 CHECK (serial_number > 0),
 last_published_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS nexora_dns_records (
 id BIGSERIAL PRIMARY KEY, zone_id BIGINT NOT NULL REFERENCES nexora_dns_zones(id) ON DELETE RESTRICT,
 record_type VARCHAR(8) NOT NULL CHECK (record_type IN ('A','AAAA','CNAME','MX','TXT','NS','SRV','CAA','PTR')),
 host VARCHAR(253) NOT NULL, value TEXT NOT NULL,
 ttl_seconds INTEGER NOT NULL DEFAULT 3600 CHECK (ttl_seconds BETWEEN 60 AND 86400),
 priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 65535),
 is_managed BOOLEAN NOT NULL DEFAULT FALSE,
 record_status VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (record_status IN ('active','disabled')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_nexora_dns_records_zone ON nexora_dns_records(zone_id,host,record_type);
CREATE TABLE IF NOT EXISTS nexora_dnssec_ds_records (
 id BIGSERIAL PRIMARY KEY, domain_id BIGINT NOT NULL REFERENCES nexora_registered_domains(id) ON DELETE RESTRICT,
 key_tag INTEGER NOT NULL CHECK (key_tag BETWEEN 0 AND 65535),
 algorithm SMALLINT NOT NULL CHECK (algorithm BETWEEN 1 AND 255),
 digest_type SMALLINT NOT NULL CHECK (digest_type BETWEEN 1 AND 255),
 digest_hex VARCHAR(128) NOT NULL CHECK (digest_hex ~ '^[0-9A-Fa-f]+$'),
 active BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(domain_id,key_tag,algorithm,digest_type,digest_hex)
);
CREATE TABLE IF NOT EXISTS nexora_domain_events (
 id BIGSERIAL PRIMARY KEY, domain_id BIGINT REFERENCES nexora_registered_domains(id) ON DELETE RESTRICT,
 actor_uid VARCHAR(128) NOT NULL,
 actor_role VARCHAR(16) NOT NULL CHECK (actor_role IN ('owner','registrar','admin','ceo','system')),
 event_type VARCHAR(64) NOT NULL, event_summary VARCHAR(500) NOT NULL,
 request_id VARCHAR(128), ip_hash CHAR(64), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_nexora_domain_events_domain ON nexora_domain_events(domain_id,created_at DESC);
CREATE TABLE IF NOT EXISTS nexora_domain_idempotency (
 id BIGSERIAL PRIMARY KEY, idempotency_key VARCHAR(128) NOT NULL UNIQUE,
 operation VARCHAR(64) NOT NULL, request_hash CHAR(64) NOT NULL,
 response_status SMALLINT, response_body JSONB,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nexora_domain_idempotency_expiry ON nexora_domain_idempotency(expires_at);

ALTER TABLE nexora_domain_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexora_registered_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexora_dns_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexora_dns_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexora_dnssec_ds_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexora_domain_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nexora_contacts_owner_read ON nexora_domain_contacts;
CREATE POLICY nexora_contacts_owner_read ON nexora_domain_contacts FOR SELECT USING
(owner_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'));
DROP POLICY IF EXISTS nexora_domains_owner_read ON nexora_registered_domains;
CREATE POLICY nexora_domains_owner_read ON nexora_registered_domains FOR SELECT USING
(owner_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'));
DROP POLICY IF EXISTS nexora_zones_owner_read ON nexora_dns_zones;
CREATE POLICY nexora_zones_owner_read ON nexora_dns_zones FOR SELECT USING
(EXISTS (SELECT 1 FROM nexora_registered_domains d WHERE d.id=domain_id AND
(d.owner_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'))));
DROP POLICY IF EXISTS nexora_records_owner_read ON nexora_dns_records;
CREATE POLICY nexora_records_owner_read ON nexora_dns_records FOR SELECT USING
(EXISTS (SELECT 1 FROM nexora_dns_zones z JOIN nexora_registered_domains d ON d.id=z.domain_id
WHERE z.id=zone_id AND (d.owner_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'))));
DROP POLICY IF EXISTS nexora_dnssec_owner_read ON nexora_dnssec_ds_records;
CREATE POLICY nexora_dnssec_owner_read ON nexora_dnssec_ds_records FOR SELECT USING
(EXISTS (SELECT 1 FROM nexora_registered_domains d WHERE d.id=domain_id AND
(d.owner_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'))));
DROP POLICY IF EXISTS nexora_events_owner_read ON nexora_domain_events;
CREATE POLICY nexora_events_owner_read ON nexora_domain_events FOR SELECT USING
(actor_uid=current_setting('app.actor_uid',true) OR current_setting('app.actor_role',true) IN ('admin','ceo'));
COMMIT;
