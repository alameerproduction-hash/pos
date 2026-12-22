# Security Specification — MUDASSAR KITCHEN

## Data Invariants
1. Default-deny catch-all at the root of `match /databases/{database}/documents`.
2. Private portal: only verified signed-in users (`email_verified == true`) with an active `/users/{uid}` profile (or the bootstrap owner `alameerproduction@gmail.com`) may access restaurant collections.
3. No self-assigned roles: users cannot escalate their own `role` or `status`. Only an `owner` (or bootstrap owner) can write `/staffInvites` and modify other staff roles.
4. Every document write runs an `isValid[Entity]` helper with strict `hasAll` / `hasOnly` key checks, string `.size()` limits, bounded array lengths, and numeric ranges.
5. `auditLogs` and `inventoryLogs` are strictly append-only (create allowed by authorized roles, update/delete denied).
6. Orders enforce terminal state protection: once `status` is `'completed'` or `'cancelled'`, only `owner`/`manager` may modify or refund.
7. Cashier cannot modify `products`, `categories`, `expenses`, `suppliers`, `users`, `staffInvites`, or `restaurantSettings` (except atomic invoice sequence increment inside order creation if owner/manager/cashier is creating an order — handled safely via allowed `nextInvoiceSeq` delta).

## Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated read of `/orders`.
2. Unverified email spoofing `alameerproduction@gmail.com` with `email_verified: false`.
3. Public user self-creating `/users/{uid}` with `role: 'owner'` without matching bootstrap email or active invite.
4. Cashier updating their own `/users/{uid}` document to change `role: 'owner'`.
5. Kitchen staff attempting to delete or create `/orders` or read `/expenses`.
6. Shadow field injection (`isAdmin: true`) inside `/products/{id}` create payload.
7. Oversized 10KB string injected into `/categories/{id}.name`.
8. Junk document ID containing special characters (`../hacked`) on `/orders/{id}`.
9. Non-owner attempting to update `/restaurantSettings/default` tax or name fields.
10. Anyone attempting to update or delete an immutable `/auditLogs/{id}` record.
11. Cashier attempting to modify a `completed` order's `grandTotal`.
12. Unbounded items array (`> 40` items) or negative `grandTotal` inside `/orders/{id}`.
