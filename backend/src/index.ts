import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { checkDatabaseHealth, pool, waitForDatabase } from './config/db.js';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import categoriesRoutes from './routes/categories.js';
import monthlyTasksRoutes from './routes/monthlyTasks.js';
import notificationsRoutes from './routes/notifications.js';
import personalTasksRoutes from './routes/personalTasks.js';
import progressRoutes from './routes/progress.js';
import tasksRoutes from './routes/tasks.js';
import { ensureVapidKeys, runSchedulerTick, startScheduler, stopScheduler } from './services/schedulerService.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin(
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS blocked origin: ${origin}`));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await checkDatabaseHealth();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  // Optional endpoint for external cron / Render Cron Job to trigger reminder check
  app.post('/api/notifications/scheduler-tick', async (req, res) => {
    if (!env.schedulerSecret) {
      res.status(404).json({ error: 'Scheduler webhook not configured' });
      return;
    }
    const provided =
      req.headers['x-scheduler-secret'] ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7)
        : '');
    if (provided !== env.schedulerSecret) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await runSchedulerTick();
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/tasks', tasksRoutes);
  app.use('/api/monthly-tasks', monthlyTasksRoutes);
  app.use('/api/personal-tasks', personalTasksRoutes);
  app.use('/api/progress', progressRoutes);
  app.use('/api/notifications', notificationsRoutes);

  app.use(errorHandler);
  return app;
}

let activeServer: http.Server | null = null;
let bootstrapPromise: Promise<http.Server> | null = null;
let shutdownHooksRegistered = false;

async function shutdown(signal: string): Promise<void> {
  console.log(`[server] Received ${signal}, shutting down cleanly...`);
  stopScheduler();
  if (activeServer) {
    await new Promise<void>((resolve) => {
      activeServer?.close(() => resolve());
    });
    activeServer = null;
  }
  await pool.end().catch(() => {});
  process.exit(0);
}

function registerShutdownHooks(): void {
  if (shutdownHooksRegistered) return;
  shutdownHooksRegistered = true;
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

export function listenServer(
  server: http.Server,
  port: number,
  onStarted: () => void,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.off('listening', onListening);
      reject(err);
    };

    const onListening = () => {
      server.off('error', onError);
      onStarted();
      resolve();
    };

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port);
  });
}

export async function bootstrap(port = env.port): Promise<http.Server> {
  if (activeServer) {
    return activeServer;
  }
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    await waitForDatabase();
    await runMigrations();
    await ensureVapidKeys();

    const app = createApp();
    const server = http.createServer(app);

    await listenServer(server, port, () => {
      activeServer = server;
      registerShutdownHooks();
      // Start scheduler only after the HTTP server has successfully bound the port
      if (env.enableScheduler) {
        startScheduler();
      } else {
        console.log('[scheduler] In-process scheduler disabled (ENABLE_SCHEDULER=false)');
      }
      console.log(`[server] MissPravs Doraemon Planner API listening on port ${port}`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      console.error('[server] Runtime server error:', err);
    });

    return server;
  })().catch((err) => {
    bootstrapPromise = null;
    throw err;
  });

  return bootstrapPromise;
}

const isMainModule =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule && process.env.NODE_ENV !== 'test') {
  bootstrap().catch(async (err: unknown) => {
    stopScheduler();
    const errno = err as NodeJS.ErrnoException;
    if (errno?.code === 'EADDRINUSE') {
      console.error(
        `[server] Port ${env.port} is already in use (EADDRINUSE). Another backend instance or Docker container may already be running. Stop it or set PORT=<different port> in your environment.`,
      );
    } else {
      console.error('[server] Failed to start:', err);
    }
    await pool.end().catch(() => {});
    process.exit(1);
  });
}
