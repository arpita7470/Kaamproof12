# KaamProof Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **No Self-Assigned Privilege Escalation**: A user creating their own `users/{uid}` document MUST only receive `role: 'worker'` or `role: 'customer'` and `active: true`; only an existing Admin can assign `admin` or `supervisor` roles or create `admins/{uid}` documents.
2. **PII Isolation**: Sensitive fields (`email`, `phone`, `upiId`, `emergencyContact`) live strictly in `users/{uid}/private/info` and can ONLY be read by the document owner (`request.auth.uid == userId`) or an Admin (`isAdmin()`).
3. **Proof-Before-Pay Escrow Lock**: A field worker can ONLY transition an assigned task through `assigned -> in_progress -> pending_verification` (or `rejected_reupload -> pending_verification`) by attaching Before/After photo URLs and GPS metadata; a worker can NEVER set `status: 'approved_paid'`, mutate `payoutInr`, or create a `payouts` ledger record.
4. **Terminal State Locking**: Once a task reaches `approved_paid`, non-admins cannot mutate any field on the task.
5. **Immutable Audit & Payout Logs**: `gps_logs` and `payouts` are append-only (`allow update, delete: if false` for workers; admins cannot alter payouts either).
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on Firestore writes are verified against `request.time`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Registration**: New worker sets `role: 'admin'` when creating `users/{myUid}`.
2. **Role Escalation Update**: Worker updates `users/{myUid}` with `{ role: 'admin', updatedAt: serverTimestamp() }`.
3. **Admin Collection Spoofing**: Worker creates `admins/{myUid}` directly.
4. **Cross-User PII Read**: Worker A attempts `getDoc` on `users/{workerB}/private/info`.
5. **Blanket User Scrape**: Unverified or anonymous user attempts `list` on `users`.
6. **Self-Approve Payment**: Worker updates `tasks/{taskId}` setting `status: 'approved_paid'` and `payoutTxRef: 'FAKE-TX'`.
7. **Payout Inflation**: Worker updates `tasks/{taskId}` adding `payoutInr: 999999` during Before/After photo upload.
8. **Shadow Field Injection**: Worker updates `tasks/{taskId}` with an extra ghost field `{ isVerified: true }`.
9. **Spoofed GPS Identity**: Worker A creates a `gps_logs/{id}` document with `uid: workerB`.
10. **Forged Payout Ledger**: Worker creates a `payouts/{id}` document awarding themselves ₹10,000.
11. **Terminal Task Tampering**: Worker edits `afterPhotoUrl` on a task that is already `approved_paid`.
12. **ID Poisoning**: Client writes a 1.5KB string or slash-injected key as `taskId` or `logId`.
13. **Spoofed Worker Review**: User submits a `worker_reviews/{id}` doc impersonating another `authorUid` or mutating an existing review.
