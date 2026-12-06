# Campus Appointment Queue and Simulation

> Portfolio edition of a group computer science thesis prototype for ICCT Colleges Cainta Campus.

This is a student project, not an official ICCT service. Use only synthetic
data in this edition. The original campus photo, logo, database exports,
and prior Git history are not included. The project has not been validated
in a live campus deployment. Simulation outputs are modeled estimates.

**Demo only:** Student-detail recovery is not strong identity verification.
Do not connect this edition to real student records or expose it as a live
campus service.

## Overview

This full-stack application replaces physical number-card queuing with student registration, online appointment booking, live queue processing, administrative analytics, and a Discrete Event Simulation (DES) engine.

Students do not create an email/password account. They register with their campus details and receive a persistent `DT-XXXXXX` queue/access number. They can later open their dashboard using that number or recover access with their Student ID, year level, and course. Each booking also has a numeric position within its selected time slot, such as `#1`.

## Current Workflow

1. A student opens the public landing page and registers using Student ID, full name, year level, and course.
2. The system creates a persistent queue/access number and signs the student in.
3. The student selects an available schedule and time slot.
4. Staff process the daily queue through Scheduled, In Progress, Pending Sample, Completed, or Missed states.
5. Students can track their appointment, copy their queue/access number, view booking history, and reschedule eligible bookings.
6. Admins manage schedules, bookings, students, reports, and simulations.
7. Super admins manage system users and can access the admin tools.

## User Roles

| Role | Access |
|---|---|
| Student | Register, track/recover access, book or reschedule a slot, and view status/history |
| Staff | Process today's grouped queue, including the Pending Sample workflow |
| Admin | View analytics; manage schedules, bookings, and students; run simulations; generate reports |
| Super Admin | Manage users and access both super-admin and admin tools |

## Main Features

- Responsive public landing, registration, tracking, and role-specific dashboards
- Passwordless student registration with `CA` plus 9-digit Student ID validation
- Persistent `DT-XXXXXX` queue/access numbers and student-detail recovery
- Capacity-controlled booking and transactional rescheduling
- Live staff queue with 30-second refresh
- Pending Sample state for students who cannot immediately provide a specimen
- Admin charts, filtering, reports, and printable report views
- Three-strategy DES comparison with saved simulation history
- JWT authentication, role authorization, Helmet headers, CORS, validation, and rate limiting

## Technology

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Axios, Chart.js |
| Backend | Node.js, Express |
| Database | MySQL 8+ with `mysql2` connection pooling |
| Authentication | JWT; password login for staff/admin roles and ticket-based access for students |
| Styling | Custom responsive CSS using DM Sans and DM Mono |
| Simulation | Custom JavaScript Discrete Event Simulation engine |

## Project Structure

```text
dt-system/
|-- package.json
|-- server/
|   |-- index.js
|   |-- .env.example
|   |-- config/
|   |   |-- db.js
|   |   |-- schema.sql
|   |   `-- migration_ticket_system.sql
|   |-- controllers/
|   |-- middleware/
|   |   |-- auth.js
|   |   |-- rateLimiter.js
|   |   `-- validators.js
|   |-- routes/
|   |-- scripts/
|   |   |-- backfillTickets.js
|   |   `-- e2e-smoke.js
|   |-- simulation/desEngine.js
|   `-- utils/ticketGenerator.js
`-- client/
    |-- public/index.html
    `-- src/
        |-- App.js
        |-- index.css
        |-- assets/
        |   `-- .gitkeep
        |-- components/common/
        |   |-- BackButton.js
        |   `-- Layout.js
        |-- context/AuthContext.js
        |-- services/api.js
        |-- utils/date.js
        `-- pages/
            |-- LandingPage.js
            |-- LoginPage.js
            |-- RegisterPage.js
            |-- TrackPage.js
            |-- student/
            |-- admin/
            |-- staff/
            `-- superadmin/
```

## Prerequisites

- Node.js 18 or newer
- npm
- MySQL 8 or newer

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/P-Jonas/dt-system-portfolio.git
cd dt-system-portfolio
```

### 2. Install dependencies

From the repository root:

```bash
npm install
npm run install:all
```

The first command installs the root development runner. The second installs the server and client packages.

### 3. Configure the backend

PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

Bash:

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=dt_system
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

Never commit `server/.env`. It is excluded by `.gitignore`.

### 4. Initialize MySQL

For a fresh installation, run `server/config/schema.sql` in MySQL Workbench or another MySQL client. It creates the `dt_system` database, all eight tables, indexes, three staff accounts, and system settings.

MySQL client example:

```sql
SOURCE C:/path/to/dt-system/server/config/schema.sql;
```

For a database created before the ticket-based student flow was introduced, run `server/config/migration_ticket_system.sql` once, then assign tickets to existing students:

```bash
cd server
npm run backfill:tickets
```

Do not run the migration on a fresh database because the current schema already contains those columns.

### 5. Run the application

Run both services from the repository root:

```bash
npm run dev
```

Or run them separately:

```bash
# Terminal 1
cd server
npm run dev

# Terminal 2
cd client
npm start
```

| Service | URL |
|---|---|
| Public application | http://localhost:3000 |
| Staff/admin login | http://localhost:3000/login |
| Student registration | http://localhost:3000/register |
| Student tracking/recovery | http://localhost:3000/track |
| API health check | http://localhost:5000/api/health |

## Seeded Staff Accounts

The schema seeds these development/demo accounts:

| Role | Email | Password |
|---|---|---|
| Super Admin | `superadmin@icct.edu.ph` | `password` |
| Admin | `admin@icct.edu.ph` | `password` |
| Staff | `staff@icct.edu.ph` | `password` |

Change all seeded passwords before any real deployment. Students register at `/register` and do not use the staff/admin login form.

## API Summary

All endpoints use the `/api` prefix. Protected endpoints require `Authorization: Bearer <token>`.

### Authentication

```text
POST /api/auth/register   Student registration and ticket creation
POST /api/auth/track      Student access by ticket or recovery details
POST /api/auth/login      Email/password login for staff and administrators
GET  /api/auth/me         Current authenticated user
```

### Schedules and Slots

```text
GET    /api/slots
GET    /api/slots/:date
GET    /api/slots/admin/all
POST   /api/slots/create
PUT    /api/slots/:id
DELETE /api/slots/schedule/:id
```

### Bookings

```text
POST /api/bookings/book
PUT  /api/bookings/reschedule/:id
GET  /api/bookings/student/me
GET  /api/bookings/student/:studentId
GET  /api/bookings/status/:id
GET  /api/bookings/today
GET  /api/bookings/all
GET  /api/bookings/slot/:slotId
```

### Queue Management

```text
PUT /api/queue/start/:bookingId
PUT /api/queue/pending-sample/:bookingId
PUT /api/queue/complete/:bookingId
PUT /api/queue/missed/:bookingId
GET /api/queue/stats
```

### Simulation, Reports, and Users

```text
POST   /api/simulation/run
GET    /api/simulation/results
GET    /api/simulation/latest

GET    /api/reports
POST   /api/reports/generate
GET    /api/reports/analytics

GET    /api/users
GET    /api/users/students
POST   /api/users/create
PUT    /api/users/:id
DELETE /api/users/:id
```

Responses are JSON. Their top-level collection key depends on the resource, for example `user`, `bookings`, `results`, or `reports`; mutation responses generally also include `message`.

## Discrete Event Simulation

`server/simulation/desEngine.js` compares:

| Strategy | Model |
|---|---|
| Manual Queue | Poisson-like random arrivals without pre-scheduling |
| Fixed Capacity | Arrivals distributed across fixed time slots with jitter |
| Optimized Dynamic | Staggered arrivals, reduced no-show effect, and a modeled 10% service-time improvement |

The `all` comparison runs each strategy five times and averages the metrics. A single-strategy request runs once. Full comparisons save one row per strategy to `simulation_runs`.

Reported metrics include average/variance/standard-deviation wait, maximum queue length, throughput, utilization, efficiency score, completion/no-show totals, and queue history for charts. Results are stochastic, so an individual run should be interpreted together with its input parameters and repeated-run averages.

## Database Tables

| Table | Purpose |
|---|---|
| `users` | Student and staff identities, roles, recovery details, and access tickets |
| `schedules` | Drug-testing dates |
| `time_slots` | Time windows, capacity, and booked counts |
| `bookings` | Slot reservations, per-slot positions, statuses, and service timestamps |
| `booking_history` | Rescheduling audit records |
| `simulation_runs` | Persisted DES metrics and chart data |
| `reports` | Generated report parameters and analytics data |
| `system_settings` | Configurable system values |

## Verification

Build the frontend:

```bash
cd client
npm run build
```

With MySQL and the backend already running, execute the API smoke test in another terminal:

```bash
cd server
npm run test:e2e
```

The smoke test creates a future schedule and a temporary student/booking in the configured database. It verifies registration validation, booking, duplicate-booking protection, Pending Sample resume/completion, student history, and the three-strategy simulation response.

## Security and Session Behavior

- JWTs and current-user data are stored in browser `localStorage` and attached through an Axios interceptor.
- Expired or rejected student sessions return to `/track`; staff and administrator sessions return to `/login`.
- Server routes enforce role authorization independently of frontend route protection.
- Authentication endpoints, general API requests, and simulation runs have separate rate limits.
- The access ticket grants entry to a student's dashboard and should be treated as private.

## Production Notes

The repository is configured for local development. Before deployment:

1. Use production-only database credentials and a long random JWT secret.
2. Replace all seeded passwords.
3. Set `CLIENT_URL` to the deployed frontend origin.
4. Set `REACT_APP_API_URL` when the frontend and API are hosted on different origins.
5. Build the client with `npm run build` in `client/`.
6. Serve `client/build` from a static host or add explicit Express static-file handling; the current server does not serve it automatically.
7. Put the API behind HTTPS and a reverse proxy and run Node with a process manager.

## Thesis Context

- Title: Optimized Scheduling System Using Queue Simulation for Student Drug Testing
- Institution: ICCT Colleges Cainta Campus
- Core contribution: DES-based comparison of manual queue, fixed-capacity, and optimized-dynamic scheduling strategies
- Operational contribution: online registration, appointment scheduling, queue processing, and measurable reporting
