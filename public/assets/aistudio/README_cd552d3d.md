# NEXORA.TUBE — Pre-production Preparation V2

An additive continuation of the NEXORA.TUBE local foundation. This package does not modify or replace any previous archive or project folder. It is **not production-ready** and must not be exposed publicly with real creator data.

## Windows setup
1. Extract this ZIP into a NEW folder. Keep all previous folders and ZIP backups unchanged.
2. Copy `.env.example` to `.env` and set unique secrets. Never share `.env`.
3. In CMD, run:
   ```cmd
   npm.cmd install
   npm.cmd run check
   npm.cmd test
   npm.cmd start
   ```
4. Open `http://localhost:4000`.

Founder credentials are created on first start if no Founder exists. Change `FOUNDER_EMAIL` and `FOUNDER_PASSWORD` before first run. Production startup now refuses the default development secret and default Founder password.

## V2 work included
- Responsive Creator Dashboard UI with sign-in/register, wallet totals, video summary, ledger view and payout-profile form.
- Account status is checked on each authenticated API request, so a suspended/disabled account cannot continue using an old JWT.
- Fraud-risk heuristics: minimum watch-time signal, per-viewer hourly volume, same-IP volume, HMAC'd IP key and hashed user-agent. Risk flags go to a human-review queue; they do not automatically punish creators.
- Revenue allocation now excludes flagged views and legacy view rows that have not passed the V2 signal checks.
- KYC workflow metadata and admin review endpoints. This does not verify NID, biometrics, bank ownership or tax status. The UI explicitly tells creators not to submit NID or sensitive account data to this prototype.
- Provider-readiness endpoint for ad configuration, SSLCOMMERZ credentials, creator payout status and database mode.
- PostgreSQL schema blueprint under `database/001-production-schema.sql`.
- Smoke test under `tests/smoke.test.js`.

## Provider integration status — honest status

| Area | Current status | What is still required |
|---|---|---|
| Google Ad Manager / IMA | Readiness/configuration flag only; no ads served | Approved publisher account, inventory/ad units, VAST/video tag, IMA player integration, consent/privacy setup, network reporting and payment reconciliation |
| SSLCOMMERZ | Credential readiness flag only; no checkout flow | Merchant onboarding, sandbox UAT, server-side session creation, IPN + transaction validation, refunds/disputes and live credentials |
| bKash | Not connected | Merchant Integration Portal onboarding, approved API credentials, sandbox UAT, production approval |
| Nagad / Rocket / bank payout | Manual workflow only | Direct partner/acquirer agreement, payout API specification, settlement and reconciliation access |
| KYC / tax | Profile metadata and manual workflow only | Approved KYC/e-KYC provider, consent/privacy/legal basis, identity verification, sanctions/risk process, tax advisor-approved withholding/invoice/reporting rules |
| PostgreSQL | Schema blueprint only; runtime still uses local JSON | Implement and review a DB adapter, migrations, connection pooling, transactions, backups/restore and load testing |
| Production security/deployment | Not complete | TLS, secrets manager, WAF, object storage/CDN, malware scanning, transcoding workers, monitoring, incident response, independent security audit and penetration test |

The provider endpoint reports configuration presence only. It must never be interpreted as proof of an active partner contract, approved merchant account, actual ad revenue or a successful payment.

## API additions
- `GET /api/platform/providers`
- `GET /api/creator/kyc`
- `POST /api/creator/kyc`
- `GET /api/admin/kyc`
- `POST /api/admin/kyc/:id/review`
- `GET /api/admin/fraud`
- `POST /api/admin/fraud/:id/review`

Existing V1 auth, video, music, rights, wallet, revenue-batch and payout routes remain.

## Fraud limitations
The V2 fraud logic is a small heuristic signal layer, not a complete anti-fraud engine. It can produce false positives and false negatives; it does not reliably detect bots, device farms, proxy networks, ad stacking, invalid ad impressions, collusion or sophisticated automation. Use it for human review only. Do not credit earnings from these signals until server-side playback measurement and the ad network's invalid-traffic reports are integrated.

## KYC and privacy warning
This prototype intentionally does not collect NID numbers, NID scans, selfies, biometrics, bank account numbers, TIN or tax documents. Do not add such fields without a legal/privacy review, encryption/key-management design, retention/deletion policy, access audit and an approved verification provider. A reviewer clicking “approved” here is not a regulated identity verification.

## Production database warning
`DATABASE_URL` is reserved for the migration plan. The active application still uses local JSON storage. Do not set a production `DATABASE_URL` expecting it to switch the database; it does not yet do that. The SQL file is a reviewed-starting-point draft, not an applied migration.

## Bangladesh compliance starting points
- Bangladesh Bank e-KYC guideline and circular: https://www.bb.org.bd/aboutus/regulationguideline/brpd/ekyc2026.pdf
- Bangladesh Bank Payment Systems Report 2025: https://www.bb.org.bd/pub/annual/psdreport/paymentreport_dec2025.pdf
- NBR official Income Tax Act and rules: https://nbr.gov.bd/regulations/rules/income-tax-rules/eng
- NBR FAQ / tax and VAT: https://nbr.gov.bd/faq/income-tax-faq/eng
- SSLCOMMERZ integration and transaction validation: https://developer.sslcommerz.com/docs
- bKash developer portal: https://developer.bka.sh/docs/checkout-url-process-overview
- Google IMA / Ad Manager video guidance: https://support.google.com/admanager/answer/2443781

Tax treatment depends on the legal entity, source and character of each payment, creator residence, applicable withholding rules and current NBR instruments. Have a Bangladesh tax professional review the model before calculating or withholding tax.

## Before public launch
See `deployment/production-checklist.md`. A real security audit, legal review, provider contracts and production UAT are mandatory; passing local smoke tests is not a launch approval.
