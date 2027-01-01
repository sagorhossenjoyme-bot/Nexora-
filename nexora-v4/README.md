# NEXORA.TUBE & NEXORA DOMAIN SERVICES — V4 Foundation

Corporate **Navy Blue (`#0B1E3B`) + Gold (`#C89F45`)** edition for Windows 10 and Node.js 20+.

## Preserved Versions & Backups
- `backups/v0-initial-backup/` — Original starter files
- `backups/v3-pre-v4-snapshot/` — Complete V3 snapshot prior to V4 UI/architecture upgrade
- `nexora-v3/` — V3 docs, schema, scripts, and `dist-export/nexora-platform-v3.zip`
- `nexora-v4/` — V4 docs, schema (`database/001-production-schema.sql`), Windows setup (`scripts/windows-setup.cmd`), backup utility (`scripts/backup-snapshot.mjs`), and `dist-export/nexora-platform-v4.zip`

## Implemented Modules
1. **Explore & Video Platform (`VideoPlatformView.tsx`)**: Navy + Gold corporate hero, ecosystem navigation cards, featured channels & Channel Pass sandbox checkout, category & search filters, `<video>` player, GAM/IMA ad readiness notice, and fraud-signal testing (`<15s` & hourly velocity heuristics).
2. **Creator Studio (`CreatorStudioView.tsx`)**: BDT wallet KPIs, video publishing, channel video management & analytics table, GAM/IMA ad placement readiness, masked-only KYC metadata, manual payout requests, and immutable double-entry ledger.
3. **NEXORA Music (`MusicServicesView.tsx`)**: Independent artist profiles, music release draft workflow with mandatory `rightsConfirmed` gate, and distribution queue.
4. **Copyright & Rights Management (`CopyrightRightsView.tsx`)**: Local WebCrypto SHA-256 media file hashing, `/api/rights/hash` exact-file byte matching, and explicit human-review safety notice (does not detect re-encoded/remixed media or issue automated takedowns).
5. **NEXORA Domain Services (`DomainServicesView.tsx`)**: Real RDAP/DNS lookup (`/api/domains/check`), TLD pricing catalog, BTCL `.bd`/`.com.bd` compliance checks, customer portfolio, DNS zone record editor (`A`, `AAAA`, `CNAME`, `MX`, `TXT`, `NS`, `SRV`), ACME SSL sandbox status, and EPP lock.
6. **Admin & CEO Consoles (`AdminDashboardView.tsx`, `CeoDashboardView.tsx`)**: View-fraud review queue, KYC review, manual payout batch review, user moderation (`active` / `suspended` / `banned`), Bangladesh compliance overview, audit logs, JSON backup, and V4 ZIP download.
7. **Bilingual EN / বাংলা (`src/core/i18n.ts`)**: Full English and Bengali interface switching.

## Windows 10 Setup
```cmd
copy .env.example .env
nexora-v4\scripts\windows-setup.cmd
npm run dev
```
Open `http://localhost:3000`.

Apply `nexora-v4/database/001-production-schema.sql` when provisioning a standalone PostgreSQL 15+ database.

## Honest Pre-Production Status
- **Live Credentials Required**: Payment gateways (`SSLCOMMERZ`, `bKash`, `Nagad`), Google Ad Manager (`GAM_VIDEO_AD_TAG`), domain registrars (`ResellerClub`, `Namecheap`, `BTCL`), licensed Bangladesh Bank e-KYC API, and external music DSPs (`Spotify`, `Apple Music`, `Content ID`) run in honest sandbox/integration-ready mode until live merchant/partner credentials are added.
