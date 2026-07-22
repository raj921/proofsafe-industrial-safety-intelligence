import { resolve } from "node:path";

export type AppConfig = {
  host: string;
  port: number;
  dataDir: string;
  staticDir: string;
  serveStatic: boolean;
  deepSeekApiKey?: string;
  deepSeekBaseUrl: string;
  deepSeekModel: string;
  deepSeekTimeoutMs: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
};

function portFrom(value: string | undefined): number {
  const parsed = Number(value ?? 8787);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error("PROOFSAFE_PORT must be an integer between 1 and 65535");
  }
  return parsed;
}

function timeoutFrom(value: string | undefined): number {
  const parsed = Number(value ?? 12_000);
  if (!Number.isInteger(parsed) || parsed < 1_000 || parsed > 60_000) {
    throw new Error("DEEPSEEK_TIMEOUT_MS must be an integer between 1000 and 60000");
  }
  return parsed;
}

function deepSeekBaseUrlFrom(value: string | undefined): string {
  const candidate = value?.trim() || "https://api.deepseek.com";
  const url = new URL(candidate);
  if (url.protocol !== "https:" || url.origin !== "https://api.deepseek.com" || url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("DEEPSEEK_BASE_URL must be exactly https://api.deepseek.com");
  }
  return "https://api.deepseek.com";
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const environment = process.env.NODE_ENV ?? "development";
  return {
    host: overrides.host ?? process.env.PROOFSAFE_HOST ?? "0.0.0.0",
    port: overrides.port ?? portFrom(process.env.PROOFSAFE_PORT),
    dataDir: overrides.dataDir ?? resolve(process.env.PROOFSAFE_DATA_DIR ?? "data"),
    staticDir: overrides.staticDir ?? resolve("dist"),
    serveStatic: overrides.serveStatic ?? environment === "production",
    deepSeekApiKey: overrides.deepSeekApiKey ?? (process.env.DEEPSEEK_API_KEY?.trim() || undefined),
    deepSeekBaseUrl: overrides.deepSeekBaseUrl ?? deepSeekBaseUrlFrom(process.env.DEEPSEEK_BASE_URL),
    deepSeekModel: overrides.deepSeekModel ?? (process.env.DEEPSEEK_MODEL?.trim() || "deepseek-v4-flash"),
    deepSeekTimeoutMs: overrides.deepSeekTimeoutMs ?? timeoutFrom(process.env.DEEPSEEK_TIMEOUT_MS),
    logLevel: overrides.logLevel ?? (environment === "test" ? "silent" : "info"),
  };
}
