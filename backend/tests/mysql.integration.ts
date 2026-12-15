import assert from 'node:assert/strict';
import http from 'node:http';
import { pool } from '../src/config/db.js';
import { createApp } from '../src/index.js';
import { ensureVapidKeys } from '../src/services/schedulerService.js';

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const base = `http://127.0.0.1:${port}/api`;

  const req = async (path: string, opts: RequestInit = {}) => {
    const res = await fetch(`${base}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    });
    const body = (await res.json()) as Record<string, any>;
    return { status: res.status, body };
  };

  try {
    // 1. Health + VAPID persistence in system_config
    await ensureVapidKeys();
    const h = await req('/health');
    assert.equal(h.status, 200);
    assert.equal(h.body.database, 'connected');

    // 2. Signup User A & User B
    const ts = Date.now();
    const emailA = `test-a-${ts}@example.com`;
    const emailB = `test-b-${ts}@example.com`;
    const sA = await req('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: emailA,
        password: 'Password123!',
        displayName: 'Student A',
        timezone: 'Asia/Kolkata',
      }),
    });
    assert.equal(sA.status, 201);
    const tokenA = sA.body.token as string;

    const sB = await req('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: emailB,
        password: 'Password123!',
        displayName: 'Student B',
      }),
    });
    assert.equal(sB.status, 201);
    const tokenB = sB.body.token as string;

    // 3. Seeded categories
    const catsA = await req('/categories', { headers: { Authorization: `Bearer ${tokenA}` } });
    assert.equal(catsA.status, 200);
    assert.equal(catsA.body.categories.length, 9);

    // 4. Create recurring task + overlap guard
    const createT1 = await req('/tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Math Study',
        startDate: '2026-12-14',
        startTime: '09:00',
        endTime: '11:00',
        isRecurring: true,
        recurrenceDaysOfWeek: [1],
      }),
    });
    assert.equal(createT1.status, 201);
    const taskId = createT1.body.id as string;

    const overlap = await req('/tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Overlapping Session',
        startDate: '2026-12-14',
        startTime: '10:00',
        endTime: '11:30',
      }),
    });
    assert.equal(overlap.status, 409);

    // 5. User B data isolation
    const bRange = await req('/tasks/range?startDate=2026-12-14&endDate=2026-12-21', {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(bRange.status, 200);
    assert.equal(bRange.body.tasks.length, 0);

    const bMutate = await req(`/tasks/${taskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(bMutate.status, 404);

    // 6. Recurring per-date completion isolation + 5-min precision + midnight endTime + celebration rotation
    const fiveMinTask = await req('/tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Late Review',
        startDate: '2026-12-15',
        startTime: '23:05',
        endTime: '24:00',
      }),
    });
    assert.equal(fiveMinTask.status, 201);
    const lateTaskId = fiveMinTask.body.id as string;

    const comp = await req(`/tasks/${taskId}/completion`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ occurrenceDate: '2026-12-14', completed: true }),
    });
    assert.equal(comp.status, 200);
    assert.ok(comp.body.celebration?.character?.id);
    const firstChar = comp.body.celebration.character.id;

    // Duplicate completion request must NOT trigger another celebration
    const dupComp = await req(`/tasks/${taskId}/completion`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ occurrenceDate: '2026-12-14', completed: true }),
    });
    assert.equal(dupComp.status, 200);
    assert.equal(dupComp.body.celebration, null);

    // Next completion rotates to a DIFFERENT character
    const comp2 = await req(`/tasks/${lateTaskId}/completion`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ occurrenceDate: '2026-12-15', completed: true }),
    });
    assert.equal(comp2.status, 200);
    assert.ok(comp2.body.celebration?.character?.id);
    assert.notEqual(comp2.body.celebration.character.id, firstChar);

    const aRange = await req('/tasks/range?startDate=2026-12-14&endDate=2026-12-21', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(aRange.body.tasks.length, 3);
    assert.equal(aRange.body.tasks[0].completed, true);
    assert.equal(aRange.body.tasks[2].completed, false);

    // 6b. Personal tasks mandatory reminderTime validation + CRUD + status + Remind Me Again + isolation
    const ptMissingTime = await req('/personal-tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Missing time test',
        dueDate: '2026-12-15',
      }),
    });
    assert.equal(ptMissingTime.status, 400);

    const ptCreate = await req('/personal-tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Take medicine',
        description: 'With warm water',
        dueDate: '2026-12-15',
        reminderTime: '21:00',
      }),
    });
    assert.equal(ptCreate.status, 201);
    const ptId = ptCreate.body.task.id as string;

    const ptListB = await req('/personal-tasks', {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(ptListB.body.tasks.length, 0);

    const ptComplete = await req(`/personal-tasks/${ptId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(ptComplete.status, 200);
    assert.equal(ptComplete.body.task.status, 'completed');
    assert.ok(ptComplete.body.celebration?.character?.id);

    const ptSnooze = await req(`/personal-tasks/${ptId}/remind-again`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ dueDate: '2026-12-15', reminderTime: '21:30' }),
    });
    assert.equal(ptSnooze.status, 200);
    assert.equal(ptSnooze.body.task.status, 'pending');
    assert.equal(ptSnooze.body.task.reminderTime, '21:30');

    // 6c. Independent Monthly Planner tasks CRUD + verifies Weekly tasks remain untouched
    const mtCreate = await req('/monthly-tasks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        year: 2026,
        month: 12,
        weekNumber: 3,
        title: 'Monthly Physics Goal',
        description: 'Finish Chapters 4-6',
        color: '#93C5FD',
      }),
    });
    assert.equal(mtCreate.status, 201);
    const mtId = mtCreate.body.task.id as string;

    // Verify Weekly Planner range did NOT get a task from monthly creation
    const aRangeAfterMonthly = await req('/tasks/range?startDate=2026-12-01&endDate=2026-12-31', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(
      aRangeAfterMonthly.body.tasks.some((t: { title: string }) => t.title === 'Monthly Physics Goal'),
      false,
    );

    const mtComplete = await req(`/monthly-tasks/${mtId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(mtComplete.status, 200);
    assert.equal(mtComplete.body.task.status, 'completed');
    assert.ok(mtComplete.body.celebration?.character?.id);

    // 7. Forgot + reset password + login
    const fp = await req('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: emailA }),
    });
    assert.equal(fp.status, 200);
    assert.ok(fp.body.devResetToken);
    const rp = await req('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: fp.body.devResetToken, newPassword: 'NewPassword456!' }),
    });
    assert.equal(rp.status, 200);
    const loginNew = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: emailA, password: 'NewPassword456!' }),
    });
    assert.equal(loginNew.status, 200);

    // Cleanup test users
    await pool.query('DELETE FROM users WHERE email IN (?, ?)', [emailA, emailB]);
    console.log('ALL LIVE MYSQL INTEGRATION TESTS PASSED!');
  } finally {
    server.closeAllConnections?.();
    server.close();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
