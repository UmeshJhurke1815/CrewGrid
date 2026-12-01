# Smart Roster Management API reference

This reference describes the routes registered by the current backend.  The API
base path is `/api`; requests and responses use JSON.  `ObjectId` below means a
24-character MongoDB ObjectId. Dates are ISO-8601 date strings and times use
`HH:mm` (24-hour) format.

## Authentication and envelopes

Except for health and login, send `Authorization: Bearer <token>`.  A token is
issued by `POST /auth/login`; the server reloads the user and role from the
database on every protected request, so a JWT role claim is not authoritative.

Successful single-resource responses are `{ success: true, message?, data }`.
List responses are `{ success: true, count, data: [] }`.  Failures use
`{ success: false, message, code?, details? }`.  Common statuses are `400`
(invalid body/identifier), `401` (missing, malformed, invalid, or expired
token), `403` (role or resource-scope failure), `404`, and `409` (duplicate,
lifecycle, stale-revision, or conflict rule).  Error responses never expose a
stack trace.

| Method | Endpoint | Access | Request body / result |
| --- | --- | --- | --- |
| GET | `/health` | Public | `{ success: true, message }` |
| POST | `/auth/login` | Public | Body: `{ email, password }`; result contains `{ token, user }` |
| GET | `/users/me` | Any authenticated role | Current database-backed user |
| GET | `/users/admin-dashboard` | Admin | Admin dashboard response |
| GET | `/users/pod-lead-dashboard` | Pod lead | Pod-lead dashboard response |
| GET | `/dashboard/summary` | Admin, employee | Lightweight role-specific dashboard summary |

Roles are exactly `admin`, `pod_lead`, and `employee`.

## Master data

All reads below are available to every authenticated role. Creates, updates,
and deactivation are admin-only. Deactivation changes `isActive`; it does not
delete a record.

| Resource | Routes | Body fields |
| --- | --- | --- |
| Brands | `GET/POST /brands`, `GET/PATCH /brands/:brandId`, `PATCH /brands/:brandId/deactivate` | Create: `brandName`, `brandCode`, `country`; optional `description`, `region`, `timezone`. Patch accepts the same fields. |
| Processes | `GET/POST /processes`, `GET/PATCH /processes/:processId`, `PATCH /processes/:processId/deactivate` | Create: `processName`, `processCode`; optional `description`. Patch accepts the same fields. |
| Pods | `GET/POST /pods`, `GET/PATCH /pods/:podId`, `PATCH /pods/:podId/deactivate` | Create: `podName`, `podCode`, `podLeadId`; optional `description`. Patch accepts the same fields. |
| Employees | `GET/POST /employees`, `GET/PATCH /employees/:employeeId`, `PATCH /employees/:employeeId/deactivate` | `employeeCode`, `fullName`; optional `userId`, `podId`, `processCapabilities` (`[{ process, proficiency }]`), `maxDailyHours`, `maxWeeklyHours`, `employmentStatus`, `timezone`, `joiningDate`. Deactivation marks the profile inactive and preserves roster history. |
| Assignments | `GET/POST /assignments`, `GET /assignments/:assignmentId`, `PATCH /assignments/:assignmentId/deactivate` | Create: `employeeId`, `brandId`, `processId`, `allocationPercentage`, `effectiveFrom`; optional `assignmentType` (`primary`/`backup`), `effectiveUntil`. No assignment update route is registered. |

The backend validates linked records and employee process capability where the
service requires it. Client-supplied `isActive` and other protected fields are
not accepted by the master-data validators.

## Roster management (Engine 1)

Roster metadata reads are admin/pod-lead-only. Roster writes, lifecycle
changes, generation, and manual entry writes are admin-only. Roster-entry reads
are available to all authenticated roles, but employees receive only their own
entries and pod leads receive only their pod's entries.

| Method | Endpoint | Access | Request body / result |
| --- | --- | --- | --- |
| GET | `/rosters` | Admin, pod lead | Roster list |
| GET | `/rosters/month/:month/year/:year` | Admin, pod lead | Roster list for the requested period |
| POST | `/rosters` | Admin | `{ rosterName, month, year }`; `generatedBy` is set server-side |
| GET/PATCH | `/rosters/:rosterId` | GET: admin/pod lead; PATCH: admin | Patch accepts `{ rosterName }` only |
| POST | `/rosters/:rosterId/generate` | Admin | No body; Engine 1 allocation and persistence summary |
| PATCH | `/rosters/:rosterId/publish` | Admin | No body; published roster |
| PATCH | `/rosters/:rosterId/archive` | Admin | No body; archived roster |
| GET | `/roster-entries` | Any authenticated role | Scope-filtered entry list |
| GET | `/roster-entries/roster/:rosterId` | Any authenticated role | Scope-filtered entries for a roster |
| GET | `/roster-entries/employee/:employeeId` | Any authenticated role | Scope-filtered entries for an employee |
| POST | `/roster-entries` | Admin | `rosterId`, `employeeId`, `brandId`, `processId`, `workDate`, `shiftName`, `startTime`, `endTime`; optional `assignmentId`, `allocationType`, `notes`; source is set to `manual` server-side |
| GET/PATCH | `/roster-entries/:entryId` | GET: any role with scope; PATCH: admin | Patch accepts the create fields except `rosterId` |
| PATCH | `/roster-entries/:entryId/cancel` | Admin | No body; cancelled entry |

Roster periods must be complete calendar months. Generation rejects duplicate
entry creation; roster lifecycle and entry services enforce their status and
revision rules.

## Availability and Engine 2

Availability list/read/create/update/cancel routes are authenticated for all
roles and are resource-scoped: employees only their own records and pod leads
only their active pod. Admins have global access. Employees cannot approve or
reject their own request.

| Method | Endpoint | Access | Request body / result |
| --- | --- | --- | --- |
| GET/POST | `/availability` | Admin, pod lead, employee | Create: `availabilityType`, `startDate`, `endDate`; optional `employeeId` (ignored/set server-side for employees), `daysOfWeek`, `isFullDay`, `startTime`, `endTime`, `reason` |
| GET | `/availability/employee/:employeeId` | Scoped all roles | Employee's scoped availability list |
| GET/PATCH | `/availability/:availabilityId` | Scoped all roles | Patch allowed only while pending; accepts create fields except `employeeId` |
| PATCH | `/availability/:availabilityId/approve` | Admin, pod lead | Empty body; triggers existing Engine 2 workflow where applicable |
| PATCH | `/availability/:availabilityId/reject` | Admin, pod lead | Empty body |
| PATCH | `/availability/:availabilityId/cancel` | Scoped all roles | Empty body |
| GET | `/roster-changes` | Scoped all roles | Visible change-request list |
| GET | `/roster-changes/:changeRequestId` | Scoped all roles | One visible change request |
| POST | `/roster-changes/:changeRequestId/process` | Admin, pod lead with scope | Empty body; invokes the existing orchestration service |
| GET | `/roster-changes/plans` | Scoped all roles | Visible replacement-plan list |
| GET | `/roster-changes/plans/:planId` | Scoped all roles | One visible plan |
| GET | `/roster-changes/:changeRequestId/plans` | Scoped all roles | Plans for a visible request |
| PATCH | `/roster-changes/plans/:planId/approve` | Pod lead with affected-entry scope | Empty body; rejects stale/invalid/conflicting plans |
| PATCH | `/roster-changes/plans/:planId/apply` | Pod lead with affected-entry scope | Empty body; applies an approved, current plan |

The API does not expose a direct HTTP route to create a change request or plan;
those are created by the existing availability/Engine 2 orchestration flow.
Plans retain the roster version and revision at generation, and approval/apply
reject stale revisions.

## Configuration and conflicts

| Resource | Routes | Access | Body fields / notes |
| --- | --- | --- | --- |
| Operating rules | `GET/POST /operating-rules`, `GET/PATCH /operating-rules/:ruleId`, `PATCH /operating-rules/:ruleId/deactivate` | Reads: all roles; writes: admin | `brandId`, `processId`, `operatingDays`, `shifts`, `staffingRequirements`. A shift is `{ shiftName, startTime, endTime, crossesMidnight? }`; requirements use `{ dayOfWeek, shiftName, minimumEmployees }`. |
| Public holidays | `GET/POST /public-holidays`, `GET/PATCH /public-holidays/:holidayId`, `PATCH /public-holidays/:holidayId/deactivate` | Reads: all roles; writes: admin | `holidayName`, `holidayDate`, `country`, optional `region`. List supports `country` or `startDate`, `endDate`, `country`, `region` filters. |
| Roster conflicts | `GET /roster-conflicts`, `GET /roster-conflicts/roster/:rosterId`, `GET /roster-conflicts/:conflictId` | Admin, pod lead | Read-only. Pod-lead results are limited to conflicts involving employees in their own active pod. |

## Startup and environment

Run `npm start` from `Backend`; the server listens on `PORT` or `5000` after
connecting with `MONGODB_URI`. Required production environment values are
`MONGODB_URI` and `JWT_SECRET`; `JWT_EXPIRES_IN` is optional and defaults to
`1d`. CORS is enabled with the package default configuration. Tests use
`MONGODB_TEST_URI` exclusively and must never use `MONGODB_URI`.
