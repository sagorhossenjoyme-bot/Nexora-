# NEXORA.TUBE — Local Foundation

A separate, additive starter project for NEXORA.TUBE. It does not modify or replace any existing SAGOR or AI TEAM folders.

## Requirements
- Windows 10/11
- Node.js 20+
- npm

## Run on Windows
1. Copy `.env.example` to `.env`.
2. Change `JWT_SECRET`, `FOUNDER_EMAIL`, and `FOUNDER_PASSWORD` in `.env` before first run.
3. Open CMD in this folder and run:
   ```cmd
   npm.cmd install
   npm.cmd run check
   npm.cmd start
   ```
4. Visit `http://localhost:4000`.

The Founder account is bootstrapped on first start. The credentials in `.env` are used only when no Founder account exists in `data/db.json`. Keep `.env` private.

## Included in this foundation
- Premium Light NEXORA landing page
- Express API, health endpoint, rate limiting and security headers
- Creator registration/login with password hashing and JWT
- Local video file upload and creator summary endpoints
- Music release draft submission with rights confirmation
- Rights-reference registry and exact-file SHA-256 matching
- Admin overview, user suspension/ban endpoints and audit trail
- JSON-backed local persistence for initial development

## Important limitations — not production-ready
- JSON storage is for local prototyping only. Production needs PostgreSQL, backups, migrations and access controls.
- Uploads are stored locally. No transcoding, adaptive streaming, CDN, malware scanning or moderation worker is included.
- Rights matching is exact-file SHA-256 only. It does not detect re-encoded, clipped, remixed or acoustically similar audio/video. It must not automatically create claims or takedowns.
- YouTube Content ID, Spotify/Apple/Amazon/Deezer/TIDAL delivery, Meta Rights Manager, payments and royalty collection are not connected. They require partner onboarding, contracts, credentials and rights verification.
- Live streaming, recommendations, search indexing, notifications, creator appeals UI, payout rails and production-grade CEO controls require further implementation and testing.
- Do not expose this server publicly or use real customer data until a security review and production deployment are completed.

## API overview
- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/me` (Bearer token)
- `POST /api/videos` (Bearer token, multipart `video`)
- `GET /api/videos`
- `GET /api/creator/summary` (Bearer token)
- `POST /api/music/releases` (Bearer token)
- `GET /api/music/releases` (Bearer token)
- `POST /api/rights/register` (Bearer token, multipart `audio`, `rightsConfirmed=true`)
- `POST /api/rights/check` (Bearer token, multipart `media`)
- `GET /api/admin/overview` (admin/founder Bearer token)
- `GET /api/admin/users` (admin/founder Bearer token)
- `POST /api/admin/users/:id/suspend` (admin/founder Bearer token)
- `POST /api/admin/users/:id/ban` (admin/founder Bearer token)
- `GET /api/admin/audit` (admin/founder Bearer token)

## Safety note
A copyright match is only a review signal. A match does not itself prove infringement or ownership. Always review evidence and provide an appeal process before restricting a creator.
