# Stage 5.5 authentication and authorization audit

## Authentication findings

- `User.passwordHash` is `select: false`; login explicitly selects it only for
  bcrypt comparison and removes it before responding.
- Tokens contain a subject, but middleware fetches the current user and uses
  the database role. A signed token claim cannot escalate a user's role.
- Missing, malformed, invalid-signature, expired, inactive-user, and
  deleted-user tokens are rejected before a controller is reached.
- Error responses no longer include stacks in any environment.

## Confirmed fixes

1. An employee could read a change request that named them *and* another
   employee. That exposed other employees' affected entry details. Employee
   access now requires every affected employee to be the authenticated
   employee; pod leads still require every target to belong to a pod they
   lead.
2. The global error middleware added `error.stack` to non-production JSON
   responses. Stack traces are now server-side-only and are never sent to an
   API client.

## Route inventory

| Endpoint group | Authentication and roles | Resource authorization | Result |
| --- | --- | --- | --- |
| `GET /api/health`, `POST /api/auth/login` | Public by design | Login accepts only email/password | Pass |
| `/api/users/me` | Authenticated | Current user only | Pass |
| `/api/users/admin-dashboard` | Admin | N/A | Pass |
| `/api/users/pod-lead-dashboard` | Pod lead | N/A | Pass |
| `/api/brands`, `/api/processes`, `/api/pods` reads | All roles | Shared master data | Pass |
| Master-data writes/deactivation | Admin | Validation blocks protected fields | Pass |
| `/api/employees` create | Admin | Linked user/pod validated server-side | Pass |
| `/api/assignments` reads | All roles | Shared assignment configuration | Pass |
| Assignment writes/deactivation | Admin | Related records validated | Pass |
| `/api/rosters` reads | Admin, pod lead | Roster metadata is global; entry access is separately scoped | Pass |
| Roster writes/generation/lifecycle | Admin | `generatedBy` comes from authenticated user | Pass |
| `/api/roster-entries` reads | All roles | Employee ownership and pod membership checks | Pass |
| Roster-entry writes | Admin | Request validation and revision rules | Pass |
| `/api/availability` reads/writes | All roles | Employee ownership; pod lead's active pod; admin unrestricted | Pass |
| Availability approve/reject | Admin, pod lead | Owner cannot self-approve; approval identity is server-side | Pass |
| Configuration reads | All roles (conflicts: admin/pod lead) | Conflict employee/pod scoping | Pass |
| Configuration writes/deactivation | Admin | Allowlisted bodies | Pass |
| `/api/roster-changes` and plans reads | All roles | Employee-only request access; all-target pod checks | Pass |
| Change processing | Admin, pod lead | Change-request access asserted before processing | Pass |
| Plan approve/apply | Pod lead | Service rechecks affected-entry pod leadership | Pass |

`validateObjectIdParam` precedes protected controller lookups on parameterized
routes. Query parameters are not used as authorization selectors.

## Security tests

`src/tests/stage55SecurityAuditTest.js` uses only `MONGODB_TEST_URI` and
creates ID-scoped fixtures. It verifies token failures, database-role
authority, deleted users, role/body escalation attempts, employee and pod
IDOR protection, multi-employee change-request protection, plan workflow
role checks, and malformed identifiers.
