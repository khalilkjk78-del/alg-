# Security Specification — Algiers 16 (Firestore)

## 1. Data Invariants
1. Every `/users/{userId}` document can only be read (`get`), created, or updated by its authenticated owner (`request.auth.uid == userId`) with `email_verified == true`.
2. Private account fields (`email`) never appear inside `/leaderboard/{entryId}`.
3. Every `/leaderboard/{entryId}` document ID must equal `request.auth.uid`.
4. `createdAt` is immutable and strictly equals `request.time` on creation; `updatedAt` strictly equals `request.time` on create and update.
5. `moneyDzd`, `loveMeter`, `score`, `escapesCompleted`, and `crimesCommitted` are strictly bounded integers (`>= 0`, `loveMeter <= 100`).
6. `ownedVehicles` and `ownedWeapons` are strictly bounded lists (`<= 20` and `<= 12` elements) with string first-element type checking.
7. `list` on `/users` is strictly denied; `list` on `/leaderboard` requires `request.query.limit <= 50`.
8. Unknown/shadow fields (`isAdmin`, `role`, `isVerified`) are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Dirty Dozen Malicious Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoof on User Save**: Write `/users/victim_uid` with `uid: "victim_uid"` as `attacker_uid`.
2. **Email Spoof**: Write `/users/attacker_uid` with `email_verified: false`.
3. **Shadow Field Injection (User)**: Create `/users/attacker_uid` adding `isAdmin: true`.
4. **Shadow Field Injection (Leaderboard)**: Update `/leaderboard/attacker_uid` adding `verified: true`.
5. **PII Leak Attempt**: `get` `/users/victim_uid` as `attacker_uid`.
6. **Bulk User Scrape**: `list` `/users` as any signed-in user.
7. **Unbounded Leaderboard Scrape**: `list` `/leaderboard` with `limit(500)`.
8. **Score Overflow**: Update `/leaderboard/attacker_uid` with `score: 999999999`.
9. **Client Timestamp Forgery**: Create `/leaderboard/attacker_uid` with `createdAt: "2020-01-01T00:00:00Z"`.
10. **ID Poisoning**: Create `/leaderboard/a...<300 chars>...`
11. **Array Flood**: Update `/users/attacker_uid` with `ownedVehicles` containing 50 strings.
12. **Type Poisoning**: Update `/leaderboard/attacker_uid` setting `nickname: 12345` or `loveMeter: 150`.
