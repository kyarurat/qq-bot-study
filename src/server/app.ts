import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAuthPlugin } from "./auth.js";
import type { AppConfig } from "./config.js";
import { createDatabasePlugin } from "./database/plugin.js";
import { apiRoutes } from "./router.js";

export async function buildApp(config: AppConfig): Promise<FastifyInstance> {
  const app = Fastify({
    logger: true,
    bodyLimit: 1_000_000,
    trustProxy: config.trustProxy,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
      },
    },
  });
  await app.register(createDatabasePlugin(config));
  await app.register(createAuthPlugin(config));
  await app.register(apiRoutes);

  if (config.isProduction) {
    const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
    await app.register(fastifyStatic, {
      root: resolve(projectRoot, "dist/public"),
      wildcard: false,
    });
  }

  app.setNotFoundHandler(async (request, reply) => {
    if (request.url.startsWith("/api/")) {
      return reply.code(404).send({ error: "接口不存在" });
    }

    if (config.isProduction && request.headers.accept?.includes("text/html")) {
      return reply.sendFile("index.html");
    }

    return reply.code(404).send({ error: "页面不存在" });
  });

  app.setErrorHandler(async (error: FastifyError, _request, reply) => {
    if (error.validation) {
      return reply.code(400).send({ error: "请求参数不正确" });
    }

    const statusCode = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
    if (statusCode >= 500) {
      app.log.error(error);
    }
    return reply.code(statusCode).send({
      error: statusCode === 500 ? "服务器内部错误" : error.message,
    });
  });

  await app.ready();
  return app;
}
