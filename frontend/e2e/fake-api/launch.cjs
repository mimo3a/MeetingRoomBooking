'use strict';

/**
 * Startet das Ersatz-Backend (`server.cjs`) zusammen mit Vite, ohne Docker und ohne weitere Pakete.
 *
 * - `npm run dev:fake`: Ersatz auf FAKE_API_PORT (Standard 8090) und Vite wie `npm run dev`, `/api`
 *   geht an den Ersatz. Strg+C beendet beides.
 * - `npm run e2e:fake [-- Argumente für Playwright]`: Ersatz und Vite auf freien Ports, dann
 *   `playwright test` mit E2E_BASE_URL auf dieses Vite (und E2E_FAKE_API_URL auf den Ersatz, für
 *   die Steuerung unter `/__fake`); danach beides beenden. Exit-Code = der von Playwright.
 *
 * Beide setzen FAKE_API_APP_URL (wie `APP_PUBLIC_URL` im Backend) auf die Adresse von Vite: Daraus
 * baut das Ersatz-Abo (`calendar.cjs`) den Link zum Abonnieren und die Links in den Terminen. Bei
 * `dev:fake` aus `--port` und `--host` (sonst 5173 wie `vite.config.ts`); eine eigene
 * FAKE_API_APP_URL gilt dort vor, etwa die Adresse des Rechners im WLAN für einen Test am iPhone.
 */

const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const { createFakeApi, parseClockStart } = require('./server.cjs');

const FRONTEND = path.resolve(__dirname, '..', '..');
const VITE = path.join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js');
const PLAYWRIGHT = path.join(FRONTEND, 'node_modules', '@playwright', 'test', 'cli.js');
const READY_TIMEOUT_MS = 60_000;

const [mode, ...forwarded] = process.argv.slice(2);

/**
 * Adresse von Vite aus den Argumenten (`--port 5082`, `--port=5082`, `--host 127.0.0.1`), sonst
 * wie `vite.config.ts`: Port 5173, und ohne bestimmten Host (`--host` allein, `0.0.0.0`) localhost.
 */
function viteOrigin(args) {
  const value = (name) => {
    const index = args.findIndex((arg) => arg === name || arg.startsWith(`${name}=`));
    if (index < 0) return undefined;
    if (args[index].startsWith(`${name}=`)) return args[index].slice(name.length + 1);
    const next = args[index + 1];
    return next && !next.startsWith('-') ? next : '';
  };
  const port = value('--port') || '5173';
  const host = value('--host');
  const name = !host || ['0.0.0.0', '::', 'true'].includes(host) ? 'localhost' : host;
  return `http://${name}:${port}`;
}

/** Ein freier Port auf 127.0.0.1 (das System vergibt ihn, der Socket schließt gleich wieder). */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function startFakeApi(port) {
  const api = createFakeApi({ start: parseClockStart(process.env.FAKE_API_NOW) });
  return new Promise((resolve, reject) => {
    api.server.once('error', (error) =>
      reject(
        new Error(`Ersatz-Backend: Port ${port} geht nicht (${error.code ?? error.message}).`),
      ),
    );
    api.server.listen(port, '127.0.0.1', () => resolve(api));
  });
}

/** Wartet, bis Vite die Startseite ausliefert; bricht ab, wenn Vite vorher endet. */
async function waitForVite(url, child) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Vite ist beendet (Code ${child.exitCode}).`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) return;
    } catch {
      // noch nicht bereit
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Vite antwortet nach ${READY_TIMEOUT_MS / 1000} s nicht unter ${url}.`);
}

/** Beendet einen Kindprozess und wartet höchstens 5 s darauf. */
function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 5_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill();
  });
}

async function dev() {
  const port = Number(process.env.FAKE_API_PORT ?? 8090);
  process.env.FAKE_API_APP_URL ||= viteOrigin(forwarded);
  const api = await startFakeApi(port);
  const backend = `http://127.0.0.1:${port}`;
  console.log(`Ersatz-Backend mit Demo-Daten auf ${backend} (Passwort der Testnutzer: README)`);
  console.log(`Links im Kalender-Abo auf ${process.env.FAKE_API_APP_URL} (FAKE_API_APP_URL)`);
  const vite = spawn(process.execPath, [VITE, ...forwarded], {
    cwd: FRONTEND,
    env: { ...process.env, VITE_BACKEND_URL: backend },
    stdio: 'inherit',
  });
  let stopping = false;
  const shutdown = async (code) => {
    if (stopping) return;
    stopping = true;
    await stop(vite);
    api.server.close();
    process.exit(code);
  };
  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
  vite.on('exit', (code) => shutdown(code ?? 0));
}

async function e2e() {
  const apiPort = await freePort();
  const vitePort = await freePort();
  const api = await startFakeApi(apiPort);
  const backend = `http://127.0.0.1:${apiPort}`;
  const frontend = `http://127.0.0.1:${vitePort}`;
  // Immer dieses Vite: calendar.spec.ts prüft die Links im Abo gegen E2E_BASE_URL
  process.env.FAKE_API_APP_URL = frontend;
  const viteLog = [];
  const vite = spawn(
    process.execPath,
    [VITE, '--port', String(vitePort), '--strictPort', '--host', '127.0.0.1'],
    { cwd: FRONTEND, env: { ...process.env, VITE_BACKEND_URL: backend } },
  );
  vite.stdout.on('data', (chunk) => viteLog.push(String(chunk)));
  vite.stderr.on('data', (chunk) => viteLog.push(String(chunk)));

  let playwright = null;
  const cleanup = async () => {
    await stop(playwright);
    await stop(vite);
    api.server.close();
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
      await cleanup();
      process.exit(130);
    });
  }

  try {
    await waitForVite(`${frontend}/`, vite);
    // Einmal den Einstieg übersetzen lassen, damit der erste Test nicht darauf wartet
    await fetch(`${frontend}/src/main.tsx`).catch(() => undefined);
  } catch (error) {
    console.error(String(error.message ?? error));
    console.error(viteLog.join(''));
    await cleanup();
    process.exit(1);
  }

  console.log(`E2E gegen das Ersatz-Backend: Vite ${frontend}, Ersatz ${backend}`);
  playwright = spawn(process.execPath, [PLAYWRIGHT, 'test', ...forwarded], {
    cwd: FRONTEND,
    env: { ...process.env, E2E_BASE_URL: frontend, E2E_FAKE_API_URL: backend },
    stdio: 'inherit',
  });
  const code = await new Promise((resolve) => playwright.on('exit', (exit) => resolve(exit ?? 1)));
  await cleanup();
  process.exit(code);
}

if (mode === 'dev') {
  dev().catch((error) => {
    console.error(String(error.message ?? error));
    process.exit(1);
  });
} else if (mode === 'e2e') {
  e2e().catch((error) => {
    console.error(String(error.message ?? error));
    process.exit(1);
  });
} else {
  console.error('Aufruf: node e2e/fake-api/launch.cjs dev|e2e [Argumente]');
  process.exit(2);
}
