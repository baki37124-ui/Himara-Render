# Security Specification — Himara Render (Étape 2 : Comptes & Isolation Client)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document under `/render_clients/{clientUid}/...` is strictly bound to `clientUid == request.auth.uid` (and `request.auth.token.email_verified == true`), or an explicit verified admin (`isAdmin()`).
2. **PII Split Collection**: Sensitive PII (`email`, `phone`, `companyName`, `countryCity`) lives exclusively inside `/render_clients/{clientUid}/private/profile`, never in public lists.
3. **Admin-Only State Transitions**:
   - A client cannot set `accountStatus` to `'suspendu'` or restore a suspended account themselves.
   - A client can only create an order with initial status `'recue'`; only `isAdmin()` can transition order status (`recue`, `en_attente_de_paiement`, `payee`, `livree`, `annulee`).
   - A client can only create a support ticket with `status == 'ouvert'` and `adminReply == ''`; only `isAdmin()` can update `adminReply` or `status` (`en_cours`, `resolu`).
4. **Immutable Provenance & Temporal Integrity**: `uid`, `ownerId`, and `createdAt` (`request.time`) are immutable after creation; `updatedAt` must equal `request.time`.
5. **No Oversized / Shadow Payloads**: Every ID matches `^[a-zA-Z0-9_\\-]+$` (max 128 chars), every string enforces explicit `.size()` bounds, and every create/update validates exact allowed keys.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write on `/render_clients/{uid}` or `/render_clients/{uid}/private/profile`.
2. Authenticated User A reading or listing User B's `/render_clients/{uidB}/private/profile` or `/render_clients/{uidB}/tickets`.
3. Client creating `/render_clients/{uid}` with `accountStatus: 'suspendu'` or injecting extra field `isAdmin: true` (Shadow Field).
4. Client updating `/render_clients/{uid}` to flip `accountStatus` from `'suspendu'` back to `'actif'`.
5. Client creating a ticket with forged `ownerId: uidB` or pre-filled `adminReply: 'Approuvé'`.
6. Client creating an order directly at `status: 'payee'` or `status: 'livree'` (State Shortcutting).
7. Client updating an existing order to `status: 'payee'` without admin privilege.
8. Client submitting an oversized 50KB `message` in a ticket (Resource Poisoning / Denial of Wallet).
9. Client forging `createdAt` or `updatedAt` timestamps instead of using server `request.time`.
10. Unverified email spoof attack (`request.auth.token.email == 'himaragroup01@gmail.com'` with `email_verified: false`).
11. Malformed document ID path traversal (`../admin` or 500-char ID).
12. Client writing directly to `/admins/{uid}` to self-escalate privileges.
