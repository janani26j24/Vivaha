import { createApp } from './app.js';

const PORT = Number.parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '127.0.0.1';

const { server, catalog } = createApp();

server.listen(PORT, HOST, () => {
  console.log(
    `KnotLore running at http://${HOST}:${PORT} (${catalog.counts.traditions} traditions, ${catalog.counts.regions} regions, ${catalog.counts.quizzes} quiz questions, ${catalog.counts.scenarios} scenarios)`,
  );
});
