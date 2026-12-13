import { createServer } from "node:http";

import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { connectToDatabase, disconnectFromDatabase } from "./shared/database/connection.js";

async function main(): Promise<void> {
  await connectToDatabase();
  const { app, apollo } = await createApp();
  const server = createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(env.API_PORT, "0.0.0.0", resolve);
  });
  console.info(`SignalDesk API listening on port ${env.API_PORT}`);

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    server.close(async (error) => {
      await apollo.stop();
      await disconnectFromDatabase();
      if (error) {
        console.error("API shutdown failed", error);
        process.exitCode = 1;
      }
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch(async (error: unknown) => {
  console.error("API failed to start", error);
  await disconnectFromDatabase();
  process.exitCode = 1;
});
