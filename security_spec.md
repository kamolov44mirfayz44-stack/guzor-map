# GUZOR MAP Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Store Approval Gate**: Unapproved (`pending` or `rejected`) stores in `/stores` are never readable or listable by non-admin users.
2. **RBAC Immutability**: Regular users cannot create, modify, or delete `/admin_roles`, `/categories`, `/announcements`, or `/site_settings`. Only verified super-admins (`kamolov44mirfayz44@gmail.com` with `email_verified == true` or active entries in `/admin_roles`) hold admin privileges.
3. **PII Isolation**: User profile documents (`/users/{userId}`) containing emails are readable only by the owning user or an admin. Store owner application phones (`/store_requests/{requestId}`) are readable only by the submitter or an admin.
4. **Ownership & Timestamp Integrity**: User-owned creations (`/favorites`, `/reviews`, `/store_requests`, `/error_reports`) must enforce `owner/userId == request.auth.uid`, `createdAt == request.time`, and immutable creator/timestamp fields on update.
5. **Bounded Payloads**: All strings, IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and arrays (`services.size() <= 15`) have explicit upper bounds.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/stores/store-1`
2. Regular user creating a store directly in `/stores/store-2` with `status: "approved"`
3. Regular user listing `/stores` without `status == "approved"` filter (exposes pending/rejected)
4. Regular user reading `/users/other-uid` (PII leak)
5. Regular user writing a shadow field `isVerifiedAdmin: true` in `/users/{self}`
6. Unverified email user pretending to be `kamolov44mirfayz44@gmail.com` (`email_verified: false`)
7. Regular user granting themselves admin in `/admin_roles/{self}`
8. Regular user submitting `/store_requests/req-1` with pre-set `status: "approved"`
9. Regular user updating their own `/store_requests/req-1` to `status: "approved"`
10. Regular user creating `/favorites/fav-1` with `userId: "victim-uid"`
11. Regular user writing `/opening_hours/store-1` or `/categories/cat-1`
12. Path poisoning write with 1.5KB document ID or unbounded array `services` (> 15 items)
