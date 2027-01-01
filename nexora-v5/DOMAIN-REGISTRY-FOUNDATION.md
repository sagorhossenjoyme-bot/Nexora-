# NEXORA Domain Registry Foundation

## Scope
This additive PostgreSQL migration creates internal records for registrar connections, TLD inventory, domain ownership, encrypted contacts, DNS zones and records, DNSSEC DS metadata, idempotency, and audit events. It is not an authoritative public DNS network and does not make NEXORA an ICANN-accredited registry or registrar.

## Operating model
1. NEXORA stores domain orders and ownership metadata.
2. A contracted registrar adapter performs availability checks, registrations, renewals, transfers, and registry updates.
3. Public DNS answers require a real authoritative DNS provider or NEXORA-operated nameserver fleet. Database rows alone do not answer DNS queries.
4. Browser-trusted HTTPS requires certificates from a trusted Certificate Authority and deployment/renewal at the edge or origin.
5. Registry operation for a TLD requires the relevant agreements, technical compliance, and approvals.

## Security included
- PostgreSQL Row Level Security (RLS) for owner/admin/CEO read isolation.
- Transfer lock on by default.
- Contact PII stored as encrypted payload plus external key reference.
- Registrar credentials stored only as external secret-manager references.
- DNSSEC DS metadata, event audit trail, idempotency keys, TTL bounds, and restrictive foreign keys.
- No direct client database access; server APIs must authenticate every mutation.

## Required before production
- Provision PostgreSQL, back up, and apply migration in staging first.
- Runtime DB role must not be superuser and must not have BYPASSRLS.
- In each transaction, server code must set transaction-local app.actor_uid and app.actor_role only from verified authentication context. Never accept these from request JSON.
- Add IDNA2008/punycode and public-suffix validation, DNS record semantics, registrar response verification, transfer-state checks, and mutation audit logging.
- Integrate a contracted registrar and authoritative DNS provider. Keep TLD registration disabled until provider permissions and credentials are verified.
- Add KMS-backed encryption, key rotation, backup/PITR, monitoring, abuse handling, and security tests.

## Migration
Apply database/002-nexora-domain-registry-foundation.sql only after a backup and staging validation. Existing V5 schema is unchanged.
