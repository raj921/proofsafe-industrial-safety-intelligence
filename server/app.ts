import { existsSync } from "node:fs";
import Fastify, { type FastifyInstance } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import { ZodError } from "zod";
import { loadConfig, type AppConfig } from "./config.js";
import { AppError, ValidationError } from "./errors.js";
import { searchGuidance } from "./guidance.js";
import { DecisionRepository } from "./repositories/decision-repository.js";
import {
  aiSafetyBriefRequestSchema,
  decisionQuerySchema,
  decisionRequestSchema,
  evaluationRequestSchema,
  guidanceQuerySchema,
} from "./schemas.js";
import { DeepSeekSafetyBriefService } from "./services/deepseek-safety-brief-service.js";
import { SafetyCaseService } from "./services/safety-case-service.js";

const API_PREFIX = "/api/v1";

function errorDetails(error: ZodError): Record<string, unknown> {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.join(".") || "body", issue.message]));
}

function idempotencyKey(value: string | string[] | undefined): string {
  const key = Array.isArray(value) ? value[0] : value;
  if (!key || !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
    throw new ValidationError({ "idempotency-key": "Provide an Idempotency-Key of 8–128 safe characters" });
  }
  return key;
}

export async function buildApp(overrides: Partial<AppConfig> = {}): Promise<FastifyInstance> {
  const config = loadConfig(overrides);
  const repository = new DecisionRepository(config.dataDir);
  await repository.init();
  const safetyCases = new SafetyCaseService(repository);
  const aiBriefs = new DeepSeekSafetyBriefService(config);

  const app = Fastify({
    logger: { level: config.logLevel },
    bodyLimit: 64 * 1024,
    requestIdHeader: "x-request-id",
  });

  await app.register(helmet, {
    contentSecurityPolicy: config.serveStatic
      ? {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:"],
            scriptSrc: ["'self'"],
            connectSrc: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            frameAncestors: ["'none'"],
          },
        }
      : false,
  });
  await app.register(rateLimit, { global: true, max: 120, timeWindow: "1 minute" });

  app.get(`${API_PREFIX}/health`, async () => ({
    status: "ok",
    version: "1.0.0",
    auditStore: "ready",
    aiBrief: aiBriefs.status(),
    safetyMode: "synthetic-demo-only",
  }));

  app.get(`${API_PREFIX}/replay`, async () => safetyCases.replay());

  app.post(`${API_PREFIX}/evaluations`, async (request) => {
    const input = evaluationRequestSchema.parse(request.body);
    return safetyCases.evaluate(input.snapshot);
  });

  app.post(`${API_PREFIX}/ai/safety-brief`, {
    config: { rateLimit: { max: 6, timeWindow: "1 minute" } },
  }, async (request) => {
    const input = aiSafetyBriefRequestSchema.parse(request.body);
    return aiBriefs.generate(input.snapshot);
  });

  app.post(`${API_PREFIX}/decisions`, async (request, reply) => {
    const input = decisionRequestSchema.parse(request.body);
    const result = await safetyCases.recordDecision({ ...input, actor: "Demo safety officer" }, idempotencyKey(request.headers["idempotency-key"]));
    reply.code(result.idempotentReplay ? 200 : 201);
    return result;
  });

  app.get(`${API_PREFIX}/decisions`, async (request) => {
    const query = decisionQuerySchema.parse(request.query);
    return { records: await safetyCases.recentDecisions(query.limit) };
  });

  app.get(`${API_PREFIX}/guidance`, async (request) => {
    const query = guidanceQuerySchema.parse(request.query);
    return {
      query: query.q,
      sources: searchGuidance(query.q, query.limit),
      disclaimer: "Cited reference material only. Confirm site-specific controls with the applicable regulator, State Factory Rules, and approved plant SOPs.",
    };
  });

  if (config.serveStatic && existsSync(config.staticDir)) {
    await app.register(fastifyStatic, { root: config.staticDir, wildcard: false });
  }

  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith("/api/")) {
      return reply.code(404).send({ error: { code: "NOT_FOUND", message: "API route not found" } });
    }
    if (config.serveStatic && existsSync(config.staticDir)) return reply.sendFile("index.html");
    return reply.code(404).send({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: { code: "VALIDATION_ERROR", message: "Validation failed", details: errorDetails(error) } });
    }
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: { code: error.code, message: error.message, details: error.details } });
    }
    request.log.error({ err: error }, "Unhandled API error");
    return reply.code(500).send({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } });
  });

  return app;
}
