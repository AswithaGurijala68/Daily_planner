# MissPravs — Me ❤️ Doraemon Timetable & Productivity Planner

A full-stack personal student timetable, weekly & yearly monthly planner, personal reminders, pending tasks tracker, live session countdown, and Web Push reminder web application with a cozy, pastel Doraemon-inspired aesthetic.

## Architecture Overview

- **Frontend (`/frontend`)**: React 19 + TypeScript + Tailwind CSS v4 + Vite + Lucide Icons + Service Worker & Web App Manifest (PWA). Contains no database credentials or JWT secrets.
- **Backend (`/backend`)**: Node.js + Express + TypeScript REST API (`auth`, `categories`, `tasks`, `progress`, `notifications`), JWT authentication, bcrypt password hashing, Zod validation, `web-push` VAPID notifications, and a 20-second background reminder scheduler.
- **Database (`MySQL 8.4`)**: Managed via `docker-compose.yml` with a persistent Docker volume (`mysql_data`), `mysql2/promise` connection pooling (`backend/src/config/db.ts`), startup connectivity retry (`waitForDatabase`), and automatic SQL migrations (`backend/src/db/migrations/001_initial_schema.sql`).

## MySQL Database Schema

Automatic migrations (`001_initial_schema.sql` and `002_personal_tasks_and_celebration.sql`) create and track these tables in `doraemon_planner`:
- `schema_migrations`: Tracks applied SQL migration files.
- `system_config`: Stores auto-generated VAPID keys when not supplied via `.env`.
- `users`, `user_profiles`, `password_resets`: User credentials (`bcrypt`), display profile, timezone, celebration character rotation (`celebration_char_index`, `celebration_char_order`), and password reset tokens.
- `task_categories`: Per-user categories (`Study`, `Coding`, `Assignments`, `Revision`, `Exams`, `Personal`, `Lunch`, `Break`, `Other`).
- `recurring_rules`: Weekly recurring schedule definitions.
- `tasks` & `task_occurrence_completions`: Scheduled sessions (6:00 AM – 12:00 AM midnight, 5-minute precision) and per-date completion records.
- `personal_tasks` & `personal_sent_notifications`: Personal tasks/reminders with "Mark as Completed" and "Remind Me Again" support.
- `notification_preferences`, `push_subscriptions`, `sent_notifications`: Notification settings, Web Push endpoints, and deduplication logs.
- `daily_completions`: Daily progress & celebration tracking.

## Quick Start with Docker Compose (Recommended)

1. Review `.env` (already created from `.env.example` for local development — change passwords and `JWT_SECRET` for production):
   ```bash
   cp .env.example .env
   ```
2. Start MySQL 8, the Express backend, and the Nginx/React frontend:
   ```bash
   docker compose up -d --build
   ```
3. Check container status & health checks:
   ```bash
   docker compose ps
   ```
4. Verify the backend API and MySQL connection:
   ```bash
   curl http://localhost:4000/api/health
   # Expected: {"status":"ok","database":"connected"}
   ```
5. Open the application in your browser:
   - **Frontend**: http://localhost:5173
   - **Backend API**: http://localhost:4000

> Inside Docker, the backend automatically connects to MySQL using the Docker service hostname `DB_HOST=mysql` over `doraemon_network` and waits for MySQL's `mysqladmin ping` healthcheck before starting.

## Inspecting MySQL & Verifying Data Persistence

1. List all migrated tables in MySQL:
   ```bash
   docker exec -it doraemon_mysql mysql -u planner_user -p doraemon_planner -e "SHOW TABLES;"
   ```
2. Verify data persists across container restarts (do **not** pass `-v` to `down`, because `-v` deletes volumes):
   ```bash
   docker compose down
   docker compose up -d
   ```

## Local Host Development (MySQL in Docker + Node/Vite on Host)

1. Start only the MySQL 8 container:
   ```bash
   docker compose up -d mysql
   ```
2. Start the backend locally (`.env` uses `DB_HOST=localhost` for host connections):
   ```bash
   cd backend
   npm install
   npm run migrate
   npm run dev
   ```
3. Start the frontend Vite dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Testing

Run backend unit tests and TypeScript compilation:
```bash
cd backend
npm run build
npm test
```

Run frontend TypeScript check and production build:
```bash
cd frontend
npm run build
```

## External Configuration Notes

- **Web Push Notifications**: The backend automatically generates and persists VAPID keys in MySQL (`system_config`) on first boot so Web Push works out of the box locally without manual key generation. For production deployments across restarts or clusters, set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in `.env`. Note that browsers require `https://` (or `http://localhost`) for Service Workers and PushManager.
- **Forgot Password Emails**: If `SMTP_HOST` is configured in `.env`, password reset links are sent via email (`nodemailer`). When `SMTP_HOST` is empty in local development (`NODE_ENV=development`), the backend logs the reset URL and returns a development reset link directly in the response so password reset can be used and tested locally without an external SMTP provider.
