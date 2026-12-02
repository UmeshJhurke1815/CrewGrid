# CrewGrid — Smart Workforce & Roster Management

CrewGrid is a full-stack workforce operations platform that automates monthly employee roster planning across multiple brands, business processes, and teams (pods).

It replaces spreadsheet-based scheduling with a centralized system for managing employees, assignments, availability, operating rules, staffing requirements, and roster changes.

The platform combines rule-based scheduling automation with human-controlled approvals, helping organizations maintain staffing coverage, distribute workloads fairly, and handle operational changes without compromising scheduling constraints.

## The Problem & Our Approach

Managing a workforce across multiple brands and processes creates several challenges:

- Employees may be assigned to multiple brands and processes.
- Staffing requirements vary by operating day, shift, and business process.
- Employee availability, leave, and working-hour limits affect scheduling.
- Insufficient staffing can create coverage gaps.
- Replacing an unavailable employee must not introduce new scheduling conflicts.

CrewGrid addresses these challenges by treating roster generation as a **constrained resource-allocation problem**.

The solution separates two important concepts:

- **Workforce responsibility:** Which employees are qualified and assigned to a particular brand and process?
- **Staffing demand:** When does that brand and process need employees, and how many?

Operating rules define staffing demand, while employee assignments define workforce responsibility. The roster engine combines both to generate schedules that respect availability, eligibility, workload, and operational constraints.

## System Architecture

```text
       React + Vite Frontend
                |
           REST API / JWT
                |
       Node.js + Express
                |
       ---------------------
       |        |          |
    Master   Roster     Replacement
     Data    Engine       Engine
       |        |          |
       ---------------------
                |
          MongoDB Atlas
```

The application provides separate role-based workspaces for administrators, pod leads, and employees.

The backend manages business rules, validation, eligibility, and authorization, ensuring that critical scheduling constraints are enforced independently of the frontend.

## Key Features

- **Workforce Management:** Manage employees, brands, processes, pods, and employee capabilities.
- **Assignment Management:** Configure primary and backup assignments with allocation percentages and effective dates.
- **Configurable Scheduling:** Define operating days, shifts, public-holiday policies, and minimum staffing requirements.
- **Automated Roster Generation:** Generate monthly rosters using employee eligibility and workload-aware allocation.
- **Availability Management:** Submit, review, and approve employee availability requests.
- **Conflict Detection:** Identify coverage gaps, overlapping shifts, insufficient rest, and working-hour violations.
- **Replacement Planning:** Generate and evaluate alternative employee replacement plans when availability changes.
- **Role-Based Access:** Provide separate operational workflows for administrators, pod leads, and employees.
- **Auditability:** Maintain records of roster changes and approval decisions.

## How the Scheduling Engine Works

CrewGrid uses two complementary scheduling engines.

### Engine 1 — Monthly Roster Generation

1. An administrator creates a draft roster for a selected month.
2. The engine loads active employees, assignments, operating rules, approved availability, public holidays, and relevant existing shifts.
3. Operating rules are expanded into individual staffing slots for each required date, shift, and brand–process combination.
4. Each employee is evaluated against eligibility requirements:
   - Active employment status.
   - Required process capability.
   - Effective primary assignment for the brand and process.
   - Availability on the scheduled date.
   - No overlapping shifts.
   - Minimum 11-hour rest between shifts.
   - Daily and weekly working-hour limits.
   - Maximum six consecutive working days.
5. Eligible employees are ranked using workload balancing, prioritizing lower weekly hours and then lower daily hours.
6. Each allocation is included in subsequent validation checks to prevent over-allocation.
7. Valid allocations become roster entries. Unfilled slots and invalid allocations are recorded as structured roster conflicts.

The engine reports whether generation completed successfully, partially, or failed, along with staffing coverage and conflict information.

### Engine 2 — Availability-Driven Replacement Planning

When an employee becomes unavailable, the platform evaluates the impact on existing roster coverage.

- Identifies affected roster entries.
- Finds eligible replacement candidates.
- Evaluates replacement plans against scheduling constraints.
- Revalidates proposed changes before approval.
- Records plans that cannot satisfy all requirements as `no_valid_plan`.

Replacement plans require appropriate human approval before changes are applied. The system never fabricates staffing coverage or silently ignores scheduling constraints.

## Important Engineering Decisions

| Challenge | Solution |
|---|---|
| Employees working across multiple brands and processes | Separate Employee, Brand, Process, and Assignment collections with explicit relationships |
| Different staffing requirements | Configurable Operating Rules for each brand–process combination |
| Single-resource and multi-employee brands | A common assignment and allocation model that supports both |
| Unavailable employees | Availability validation and replacement planning through Engine 2 |
| Insufficient staffing | Persisted coverage-gap conflicts instead of invalid allocations |
| Uneven workload distribution | Least-loaded eligible employee selection |
| Scheduling violations | Centralized eligibility and final roster validation |
| Sensitive operational decisions | Role-based authorization and human-controlled approvals |

## Handling Scheduling Conflicts

CrewGrid distinguishes between valid allocations and unresolved staffing requirements.

Hard constraints such as availability, overlapping shifts, minimum rest periods, working-hour limits, and required employee assignments cannot be bypassed simply to fill a staffing slot.

When no eligible employee is available:

- The slot remains unfilled.
- A structured conflict is recorded with its type, severity, affected details, and suggested action.
- Operations users can review the issue and take corrective action.

This makes partially generated rosters transparent and operationally meaningful rather than presenting an apparently complete but invalid schedule.

## Automation & Human Oversight

**Automated by the platform:**
- Staffing slot generation.
- Employee eligibility evaluation.
- Workload-aware allocation.
- Roster validation and conflict detection.
- Replacement candidate identification.
- Replacement plan evaluation.
- Audit record creation.

**Controlled by authorized users:**
- Workforce and operating-rule configuration.
- Availability approvals.
- Conflict resolution.
- Replacement plan approvals.
- Final roster publishing.

This approach balances automation with accountability, particularly where staffing decisions can affect service commitments and business operations.

## Scalability & Future Improvements

The current architecture supports multiple brands, processes, employees, and teams through normalized data relationships.

Potential improvements include:

- Background job processing for large roster-generation workloads.
- Advanced workforce analytics and utilization reports.
- Optimization algorithms for globally balanced employee allocation.
- Real-time roster updates and notifications.
- Enhanced conflict-resolution and roster-publishing workflows.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| API Communication | REST, Axios |
| Access Control | Role-Based Access Control (RBAC) |

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas or a local MongoDB instance

### 1. Clone the Repository

```bash
git clone https://github.com/UmeshJhurke1815/CrewGrid.git
cd CrewGrid
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

Create a `.env` file from `.env.example` and configure your MongoDB connection and JWT secret.

```bash
npm run seed:demo
npm run dev
```

The demo seed creates representative workforce data, including employees, pods, brands, assignments, operating rules, and public holidays. Use a separate development database when seeding demo data.

### 3. Frontend Setup

Open another terminal:

```bash
cd Frontend
npm install
```

Create a `.env` file from `.env.example` and configure:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

### 4. API Documentation

See [Backend/API_REFERENCE.md](Backend/API_REFERENCE.md) for API endpoints and [Backend/README.md](Backend/README.md) for backend-specific configuration and scripts.

## Testing

The backend includes automated tests covering:

- Authentication and authorization.
- Master data and assignment relationships.
- Employee eligibility and allocation.
- Roster generation and validation.
- Availability and conflict detection.
- Replacement planning and approvals.
- API integration and business-rule enforcement.

## Security

- Passwords are hashed before storage.
- Protected endpoints use authentication and role-based authorization.
- Environment variables and database credentials are excluded from version control.
- Roster changes and approval workflows maintain audit records.

Never commit actual `.env` files, database credentials, or authentication secrets.

---

### Demo Login Credentials

Please use the following demo credentials to authenticate and explore the CrewGrid application.

| Role | Email |
|---|---|
| Admin | `admin@smartroster.demo` |
| Pod Lead | `employee01@smartroster.demo` |
| Employee | `employee04@smartroster.demo` |

**Default password for all accounts:**: *DemoPass!2026*

Additional accounts are also available:
- **Pod Leads:** `employee02@smartroster.demo`, `employee03@smartroster.demo`
- **Employees:** `employee05@smartroster.demo` to `employee30@smartroster.demo`

***#Please use these credentials to log in and test the application with the different role-based permissions and dashboards***#.


## Author

**Umesh Jhurke**

GitHub: [@UmeshJhurke1815](https://github.com/UmeshJhurke1815)

**Project:** [CrewGrid — GitHub Repository](https://github.com/UmeshJhurke1815/CrewGrid)

*CrewGrid — Turning complex workforce scheduling into a structured, validated, and manageable process.*
