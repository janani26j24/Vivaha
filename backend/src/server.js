import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST ?? '127.0.0.1';

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`Invalid PORT "${process.env.PORT}". Use an integer between 0 and 65535.`);
  process.exit(1);
}

const app = createApp();
const server = app.listen(port, host, () => {
  const address = server.address();
  const listeningPort = typeof address === 'object' && address !== null ? address.port : port;
  console.log(`Vivaha API listening on http://${host}:${listeningPort}`);
  console.log(`Health check: http://${host}:${listeningPort}/api/health`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections?.();
  });
}
