# NEXORA Platform V5 — Separated Public & CEO Architecture

Version **V5** separates the platform into **two independent experiences** under one codebase and one **Navy Blue (`#0F1E36` / `#162945`) + Gold (`#C89F45` / `#DFB967`)** brand identity:

## 1. Public Platform (`/` — `https://nexora.tube`)
- `/` — Homepage
- `/explore` — Video Explore & Search
- `/channels` — Featured Channels & Passes
- `/creator` — Creator Studio (local `.mp4`/`.webm` upload + Gemini AI Video Assistant + BDT wallet/KYC/payout metadata)
- `/music` — NEXORA Music
- `/copyright` — Copyright & Rights (exact-file SHA-256 registry)
- `/domains` — NEXORA Domains (real RDAP lookup + DNS zone editor + BTCL `.bd` rules)
- `/account` — Viewer Account, Subscriptions/Paid Content history, and Complaint/Appeal submission (`POST /api/complaints`)

**Security boundary:** Public navigation, dropdowns, mobile menu, cards, and footer contain **zero links** to `/ceo` or `CEO Dashboard`.

## 2. Private CEO Dashboard (`/ceo` — `https://nexora.tube/ceo`)
Completely separate portal with its own Navy+Gold sidebar, header, and authentication gate:
1. CEO Overview (`/ceo`)
2. User Management (`/ceo/users`)
3. Creator Management (`/ceo/creators`)
4. Revenue & Financial Reports (`/ceo/revenue`)
5. Payment Management (`/ceo/payments`)
6. Copyright & Legal (`/ceo/copyright`)
7. Complaints & Appeals (`/ceo/complaints`)
8. Security & Audit Logs (`/ceo/audit`)
9. Admin Permission Management (`/ceo/admins`)
10. Platform Settings (`/ceo/settings`)

## 3. CEO Authentication & 2FA Setup
No passwords or TOTP secrets are hardcoded in source code.
- **Option A — First-run setup:** Visit `/ceo`. When `CEO_PASSCODE` is unset, claim the portal with your chosen password (hashed via `bcryptjs`) and enroll your Authenticator app (Google Authenticator / Authy / 1Password) using the generated RFC 6238 Base32 secret.
- **Option B — Environment Secrets (recommended for production):** Set `CEO_EMAIL`, `CEO_PASSCODE`, `CEO_TOTP_SECRET`, and `CEO_SESSION_SECRET` in your hosting environment / `.env`.

All `/api/ceo/*` endpoints enforce server-side `requireCeoSession` middleware (verified HMAC-signed bearer token stored strictly in React memory with `role === 'ceo'` and `twoFactorVerified === true`).

## 4. Honest Pre-Production Status
- Payment gateways (SSLCOMMERZ, bKash, Nagad), automated payouts, Google Ad Manager video ads, external DSPs (Spotify/Apple Music/Content ID), and live domain registrars (ResellerClub, Namecheap, BTCL `.bd`) operate in **sandbox / integration-ready mode** until live merchant credentials and onboarding agreements are added.
- Live preview uses Firebase Firestore/Auth alongside the in-memory V5 CEO governance store; apply `nexora-v5/database/001-production-schema.sql` when migrating to a dedicated PostgreSQL 15+ server.

## 5. Preserved Backups
Previous versions are untouched under `/nexora-v3/`, `/nexora-v4/`, and `/backups/`.
