import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import net from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function assertTestConfiguration(env = process.env) {
  if (!env.TEST_DATABASE_URL) throw new Error('Укажите отдельную тестовую базу в TEST_DATABASE_URL.');
  const parsed = new URL(env.TEST_DATABASE_URL);
  const databaseName = decodeURIComponent(parsed.pathname.slice(1));
  if (!/(^|[_-])test([_-]|$)/i.test(databaseName)) {
    throw new Error('TEST_DATABASE_URL должен указывать на отдельную БД, в названии которой есть test.');
  }
  if (env.DATABASE_URL && env.DATABASE_URL === env.TEST_DATABASE_URL) {
    throw new Error('Тестовая и рабочая базы не должны совпадать.');
  }
  if (!env.TEST_ADMIN_EMAIL || !env.TEST_ADMIN_PASSWORD || !env.TEST_ADMIN_PASSWORD_HASH) {
    throw new Error('Укажите TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD и соответствующий TEST_ADMIN_PASSWORD_HASH.');
  }
  return parsed;
}

export async function findFreePort() {
  const server = net.createServer();
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()));
  return port;
}

export async function startTestApi(port) {
  const parsed = assertTestConfiguration();
  const env = {
    ...process.env,
    DATABASE_URL: parsed.toString(),
    PORT: String(port),
    NODE_ENV: 'test',
    ADMIN_EMAIL: process.env.TEST_ADMIN_EMAIL,
    ADMIN_PASSWORD_HASH: process.env.TEST_ADMIN_PASSWORD_HASH,
    APP_URL: `http://127.0.0.1:${port}`,
  };

  const migration = spawn(process.execPath, ['server/migrate.js'], { cwd: root, env, stdio: 'inherit' });
  const exitCode = await new Promise((resolveExit, reject) => {
    migration.once('error', reject);
    migration.once('exit', (code) => resolveExit(code ?? 1));
  });
  if (exitCode !== 0) throw new Error('Миграции тестовой базы завершились с ошибкой.');

  const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env, stdio: 'inherit' });
  server.once('error', (error) => console.error('Не удалось запустить тестовый API:', error));
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Тестовый API завершился с кодом ${server.exitCode}.`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return { server, baseUrl };
    } catch { /* Wait for the local server to bind its port. */ }
    await delay(250);
  }
  server.kill();
  throw new Error('Не дождались запуска тестового API.');
}
