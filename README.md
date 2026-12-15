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

## Production Deployment (Hosted MySQL + Render + Vercel)

See [.env.production.example](.env.production.example) for a complete variable template (never commit real secrets).

### Step 1: Provision Hosted MySQL (Aiven, TiDB Cloud, Railway, DigitalOcean, or AWS RDS)
1. Create a MySQL 8 database (e.g., `doraemon_planner`) and note your host, port, database name, username, password, and TLS/CA requirements.
2. Migrations run **automatically and idempotently** on backend startup (`runMigrations()` tracks applied `.sql` files in `schema_migrations` and never deletes existing data). You can also run them manually against production from your machine before switching traffic:
   ```bash
   cd backend
   DB_HOST=... DB_PORT=... DB_NAME=... DB_USER=... DB_PASSWORD=... DB_SSL=true npm run migrate
   ```

### Step 2: Generate Production VAPID Keys
Generate a dedicated VAPID key pair once:
```bash
npx web-push generate-vapid-keys
```

### Step 3: Deploy Backend on Render
1. Create a **New Web Service** on Render connected to your GitHub repo (or use `render.yaml`).
2. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm ci --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Add Environment Variables in Render:
   - `NODE_ENV=production`
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (or `DATABASE_URL`)
   - `DB_SSL=true` (and `DB_SSL_CA` if your provider gives a custom CA certificate)
   - `JWT_SECRET` (random string >= 32 characters)
   - `JWT_EXPIRES_IN=7d`
   - `CORS_ORIGIN=https://your-vercel-app.vercel.app` (comma-separated if using a custom domain too)
   - `APP_URL=https://your-vercel-app.vercel.app`
   - `VAPID_SUBJECT=mailto:your-email@example.com`
   - `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`
   - `ENABLE_SCHEDULER=true`
4. Render injects `PORT` automatically and the server binds to `process.env.PORT`.

### Step 4: Deploy Frontend on Vercel
1. Import the repository on Vercel and set:
   - **Root Directory**: `frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. Add Environment Variable in Vercel:
   - `VITE_API_URL=https://your-render-backend.onrender.com/api`
3. `frontend/vercel.json` is included so SPA client-side routes (`/weekly`, `/monthly`, `/personal`, `/pending`, `/settings`, `/reset-password`) resolve cleanly and `/sw.js` is served with `Cache-Control: no-cache`.
4. After Vercel gives you the live `https://...vercel.app` URL, verify it matches `CORS_ORIGIN` and `APP_URL` in Render.

### Reminder Scheduler Reliability When the Website Is Closed
- **Render Starter / Always-On Web Service (Recommended)**: The built-in 20-second `schedulerService` runs continuously in-process, checking MySQL `tasks` and `personal_tasks` and sending Web Push notifications 24/7.
- **Render Free Web Service**: Render Free spins down web services after ~15 minutes without incoming HTTP traffic, which pauses in-process timers until the next request. To keep reminders firing reliably on Free tier:
  1. Set `SCHEDULER_SECRET` in Render, and
  2. Configure a **Render Cron Job** (or external cron service running every 1 minute) to `POST https://your-render-backend.onrender.com/api/notifications/scheduler-tick` with header `x-scheduler-secret: <SCHEDULER_SECRET>` (or upgrade the Render Web Service to an always-on instance).

## External Configuration Notes

- **Web Push Notifications**: Browsers require `https://` (or `http://localhost`) for Service Workers and `PushManager`. Both Vercel and Render serve over HTTPS automatically.
- **Forgot Password Emails**: Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in Render for real email delivery in production. In `NODE_ENV=production`, dev reset tokens are never exposed in API responses.
