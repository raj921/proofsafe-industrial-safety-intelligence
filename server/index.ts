import { resolve } from "node:path";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

try {
  process.loadEnvFile(resolve(".env"));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const config = loadConfig();
const app = await buildApp(config);

async function close(signal: string): Promise<void> {
  app.log.info({ signal }, "Stopping PROOFSAFE API");
  await app.close();
  process.exit(0);
}

process.on("SIGINT", () => { void close("SIGINT"); });
process.on("SIGTERM", () => { void close("SIGTERM"); });

await app.listen({ host: config.host, port: config.port });
