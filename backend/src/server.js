import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from './app.js';
import { ProgressStore } from './progress-store.js';

export function startServer({
  port = Number(process.env.PORT ?? 8080) || 0,
  host = process.env.HOST || '127.0.0.1',
  catalog,
  progressStore,
  webDir,
  logger = console,
} = {}) {
  const store = progressStore ?? new ProgressStore({ file: process.env.PROGRESS_FILE || undefined });
  const app = createApp({ catalog, progressStore: store, webDir, logger });
  const server = createServer(app);

  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.removeListener('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      const address = server.address();
      resolve({ server, app, store, address });
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

async function main() {
  const requestedPort = process.env.PORT === undefined ? 8080 : Number(process.env.PORT);
  try {
    const { server, address } = await startServer({ port: requestedPort });
    const shownHost = address.family === 'IPv6' ? `[${address.address}]` : address.address;
    console.log(`${'\u2726'} Aisle Academy is running at http://${shownHost}:${address.port}`);
    console.log('   Press Ctrl+C to stop.');
    const shutdown = (signal) => {
      console.log(`\nReceived ${signal}. Closing Aisle Academy...`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    if (error?.code === 'EADDRINUSE') {
      console.error(`Port ${requestedPort} is already in use. Try: $env:PORT=8090; node backend/src/server.js`);
    } else {
      console.error('Aisle Academy failed to start:', error);
    }
    process.exitCode = 1;
  }
}

const isEntryPoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntryPoint) main();

export default startServer;
