# NEXORA Platform Security Specification (Phase 0)

## 1. Data Invariants
1. A user document in `/users/{userId}` can only be read or created by the authenticated owner (`request.auth.uid == userId`) or an Admin/CEO. Users cannot self-assign `role: "admin"` or `role: "ceo"` on creation or update.
2. PII (`email`, private payout metadata) is isolated into `/users/{userId}/private/{docId}` and never exposed to blanket `isSignedIn()` reads.
3. Videos in `/videos/{videoId}` are publicly readable only when `status == 'published'`, or by their verified `creatorUid`, or by an Admin/CEO. Creators cannot alter `validViews` or `flaggedViews` directly when editing metadata.
4. View events in `/viewEvents/{eventId}` require a valid parent `/videos/{videoId}` (`exists()`) and strict payload bounds. Only Admin/CEO can transition `fraudStatus` during human review.
5. Ledger entries in `/ledgerEntries/{entryId}` cannot be mutated or deleted by creators; only Admin/CEO or creator-initiated bounded tip/payout-request workflows with strict state checks can create initial pending records.
6. KYC metadata in `/kycProfiles/{kycId}` intentionally rejects raw NID numbers, bank account numbers, or TINs at the schema/validation level, and only Admin/CEO can approve or reject.
7. Payout requests in `/payoutRequests/{payoutId}` require `status == 'pending_review'` on creation; only Admin/CEO can mark `approved_manual_batch`, `settled`, or `rejected`, and terminal states (`settled`, `rejected`) are locked against non-admin edits.
8. Domains in `/domains/{domainId}` are strictly owned by `ownerUid == request.auth.uid`; DNS records in `/domains/{domainId}/dnsRecords/{recordId}` enforce the Master Gate by checking `get(/databases/$(database)/documents/domains/$(domainId)).data.ownerUid == request.auth.uid`.
9. Music releases in `/musicReleases/{releaseId}` require `rightsConfirmed == true` and start as `distributionStatus == 'draft_local'`; creators cannot modify `distributionStatus`.
10. Rights references in `/rightsReferences/{refId}` validate an exact 64-character lowercase SHA-256 hex digest and `rightsConfirmed == true`, and are immutable after creation.
11. Ad placements in `/adPlacements/{adId}` validate parent `/videos/{videoId}` ownership (`get(...).data.creatorUid == request.auth.uid`) on creation.
12. Suspended or banned users (`accountStatus in ['suspended', 'banned']`) are rejected from all standard creator/user write paths via `isUserActive()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation**: User creates `/users/u1` with `{ uid: "u1", role: "ceo", accountStatus: "active" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Creator updates `/videos/v1` with `{ title: "New", isVerified: true }` -> `PERMISSION_DENIED` (blocked by `affectedKeys().hasOnly(...)` & `isValidVideo`).
3. **Email Spoofing**: Token has `email: "sagorhosse...@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED` (admin check requires `email_verified == true`).
4. **PII Blanket Read**: Authenticated user `u2` calls `get(/users/u1/private/info)` -> `PERMISSION_DENIED`.
5. **Client-Delegated List Scraping**: Non-owner queries `/kycProfiles` without owning documents -> `PERMISSION_DENIED` (`allow list` evaluates `resource.data.creatorUid == request.auth.uid || isAdmin()`).
6. **ID Poisoning**: Attacker writes `/domains/<1500-char-id>` -> `PERMISSION_DENIED` (`isValidId` enforces `<= 128` chars and `^[a-zA-Z0-9_\-]+$`).
7. **Orphaned DNS Record**: Attacker writes `/domains/nonexistent/dnsRecords/r1` -> `PERMISSION_DENIED` (Master Gate `exists` + `ownerUid` check fails).
8. **Cross-Tenant DNS Hijack**: User `u2` attempts to write DNS record under `u1`'s domain -> `PERMISSION_DENIED`.
9. **Terminal State Mutation**: Creator tries to update a `settled` payout request back to `pending_review` -> `PERMISSION_DENIED`.
10. **Timestamp Spoofing**: Client sets `createdAt: timestamp(2020, 1, 1)` on new domain -> `PERMISSION_DENIED` (`incoming().createdAt == request.time`).
11. **Direct Ledger Tampering**: Creator tries to update `netCreatorBdt` on an existing `/ledgerEntries/l1` -> `PERMISSION_DENIED`.
12. **Suspended Account Write**: User with `accountStatus == 'suspended'` or unverified email attempts write -> `PERMISSION_DENIED`.
