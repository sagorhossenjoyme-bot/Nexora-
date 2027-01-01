# NEXORA.TUBE & NEXORA DOMAIN SERVICES — V3 Platform Foundation

Additive, Windows 10 & Node.js 20+ compatible full-stack foundation for **NEXORA.TUBE** (video streaming, creator wallet, double-entry ledger, fraud-risk review, Creator Studio, Admin & CEO consoles) and **NEXORA DOMAIN SERVICES** (RDAP domain availability, `.bd` / `.com.bd` BTCL readiness, DNS zone manager, SSL lifecycle, and renewal tracking).

> **Important Honesty & Compliance Notice**: No legacy files or backups in `public/assets/aistudio/` or `backups/` were deleted or overwritten. Payment gateways (`SSLCOMMERZ`, `bKash`, `Nagad`), ad tags (`Google Ad Manager / IMA`), and domain registrars (`ResellerClub`, `Namecheap`, `BTCL .bd`) run in **integration-ready / sandbox mode** until real merchant/reseller API credentials are configured in `.env`.

## Windows 10 Quick Start
1. Ensure **Node.js 20+** is installed.
2. Copy `.env.example` to `.env` and fill in secrets when ready.
3. Run the Windows setup helper or run commands manually in Command Prompt (`cmd.exe`):
   ```cmd
   nexora-v3\scripts\windows-setup.cmd
   ```
   Or manually:
   ```cmd
   npm.cmd install
   npm.cmd run lint
   npm.cmd test
   npm.cmd run build
   npm.cmd start
   ```
4. Open `http://localhost:3000`.

## PostgreSQL Schema Blueprint
- Production DDL schema: `nexora-v3/database/001-production-schema.sql`
- Apply to PostgreSQL 15+ (`psql -U postgres -d nexora -f nexora-v3\database\001-production-schema.sql`) when deploying outside AI Studio.
- Live AI Studio preview persistence uses Firebase Firestore + Firebase Authentication with strict Eight Pillars security rules (`firestore.rules`).

## Honest Provider & Integration Matrix

| Area | Current State | Required Before Live Production |
|---|---|---|
| Viewer Checkout (SSLCOMMERZ / bKash) | Integration-ready split & `pending_settlement` workflow | Merchant onboarding, sandbox UAT, server-side session creation & IPN verification |
| Creator Payouts (bKash / Nagad / Bank) | Manual finance batch review + masked reference only | Bank/MFS disbursement API contract & NBR withholding tax sign-off |
| KYC / e-KYC | Non-sensitive metadata only (no NID/selfies stored) | Bangladesh Bank-compliant e-KYC vendor, consent & retention policy |
| Domain Availability | Real RDAP lookup (`rdap.org`) + DNS NS check for `.bd` | Live ResellerClub/Namecheap deposit + BTCL `.bd` partner workflow |
| Advertising (GAM / IMA) | Configuration readiness flag only | Approved GAM publisher inventory, VAST tag & IVT reporting |

## Incomplete / Pre-Production Items Explicitly Marked
- Automated bKash/Nagad payout disbursement requires direct partner API contracts.
- Live domain purchasing requires funded reseller API credentials and BTCL document verification for `.bd`/`.com.bd`.
- Automated video transcoding workers (HLS/DASH) and malware scanning require cloud object storage + worker pipeline before public uploads.
