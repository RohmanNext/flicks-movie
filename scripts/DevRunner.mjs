import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] === 'serve' ? 'serve' : 'dev';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(350);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function runStack(runMode) {
  const apiPort = Number(process.env.API_PORT) || 8001;
  const children = [];

  if (!process.env.VERCEL && !(await isPortOpen('127.0.0.1', apiPort))) {
    const apiLocalTsx = path.resolve(rootDir, 'apps/api/node_modules/.bin/tsx');
    const rootTsx = path.resolve(rootDir, 'node_modules/.bin/tsx');
    const tsxBin = fs.existsSync(apiLocalTsx) ? apiLocalTsx : rootTsx;
    const apiCmd = fs.existsSync(tsxBin) ? tsxBin : 'npx';
    const apiArgs = fs.existsSync(tsxBin)
      ? ['--tsconfig', 'tsconfig.json', 'src/index.ts']
      : ['--yes', 'tsx', '--tsconfig', 'tsconfig.json', 'src/index.ts'];

    const apiChild = spawn(apiCmd, apiArgs, {
      cwd: path.resolve(rootDir, 'apps/api'),
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: runMode === 'serve' ? 'production' : 'development',
        API_PORT: String(apiPort),
        PORT: String(apiPort),
      },
    });
    children.push(apiChild);
  }

  const webLocalNext = path.resolve(rootDir, 'apps/web/node_modules/.bin/next');
  const rootNext = path.resolve(rootDir, 'node_modules/.bin/next');
  const nextBin = fs.existsSync(webLocalNext) ? webLocalNext : rootNext;
  const nextBaseArgs =
    runMode === 'serve'
      ? ['start', '-p', '3000', '-H', '0.0.0.0']
      : ['dev', '--webpack', '-p', '3000', '-H', '0.0.0.0'];
  const webCmd = fs.existsSync(nextBin) ? nextBin : 'npx';
  const webArgs = fs.existsSync(nextBin)
    ? nextBaseArgs
    : ['--yes', 'next', ...nextBaseArgs];

  const webChild = spawn(webCmd, webArgs, {
    cwd: path.resolve(rootDir, 'apps/web'),
    stdio: 'inherit',
    env: {
      ...process.env,
      BACKEND_URL: process.env.BACKEND_URL || `http://127.0.0.1:${apiPort}`,
    },
  });
  children.push(webChild);

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill(signal);
      }
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  for (const child of children) {
    child.on('exit', (code) => {
      if (!shuttingDown && code !== 0 && code !== null) {
        shutdown('SIGTERM');
        process.exit(code);
      }
    });
  }
}

await runStack(mode);
