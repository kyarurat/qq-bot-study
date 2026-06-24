import csrfProtection from "@fastify/csrf-protection";
import rateLimit from "@fastify/rate-limit";
import secureSession from "@fastify/secure-session";
import { hash, verify } from "@node-rs/argon2";
import { createHash } from "node:crypto";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import fastifyPlugin from "fastify-plugin";
import type { AppConfig } from "./config.js";

interface SessionUser {
  username: string;
  role: "admin";
}

declare module "@fastify/secure-session" {
  interface SessionData {
    user: SessionUser;
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

interface LoginBody {
  username: string;
  password: string;
}

export function createAuthPlugin(config: AppConfig): FastifyPluginAsync {
  return fastifyPlugin(async (app) => {
    const adminPasswordHash =
      config.adminPasswordHash ??
      (await hash(config.adminPassword ?? "", {
        memoryCost: 19_456,
        timeCost: 2,
        parallelism: 1,
      }));

    await app.register(secureSession, {
      key: createHash("sha256").update(config.sessionSecret).digest(),
      cookieName: "qq_bot_session",
      expiry: 8 * 60 * 60,
      cookie: {
        path: "/",
        httpOnly: true,
        secure: config.isProduction,
        sameSite: "lax",
        maxAge: 8 * 60 * 60,
      },
    });
    await app.register(csrfProtection, {
      sessionPlugin: "@fastify/secure-session",
      getToken: (request) => {
        const token = request.headers["x-csrf-token"];
        return Array.isArray(token) ? token[0] : token;
      },
    });
    await app.register(rateLimit, { global: false });

    app.decorate("authenticate", async (request, reply) => {
      if (!request.session.get("user")) {
        await reply.code(401).send({ error: "请先登录" });
      }
    });

    app.get("/api/auth/csrf", async (_request, reply) => ({
      csrfToken: reply.generateCsrf(),
    }));

    app.get("/api/auth/session", async (request) => ({
      user: request.session.get("user") ?? null,
    }));

    app.post<{ Body: LoginBody }>(
      "/api/auth/login",
      {
        onRequest: app.csrfProtection,
        config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
        schema: {
          body: {
            type: "object",
            additionalProperties: false,
            required: ["username", "password"],
            properties: {
              username: { type: "string", minLength: 1, maxLength: 64 },
              password: { type: "string", minLength: 1, maxLength: 256 },
            },
          },
        },
      },
      async (request, reply) => {
        const passwordMatches = await verify(adminPasswordHash, request.body.password);
        const usernameMatches = request.body.username === config.adminUsername;

        if (!passwordMatches || !usernameMatches) {
          return reply.code(401).send({ error: "用户名或密码错误" });
        }

        request.session.regenerate();
        const user: SessionUser = { username: config.adminUsername, role: "admin" };
        request.session.set("user", user);

        return { user, csrfToken: reply.generateCsrf() };
      },
    );

    app.post(
      "/api/auth/logout",
      { onRequest: [app.authenticate, app.csrfProtection] },
      async (request) => {
        request.session.delete();
        return { ok: true };
      },
    );
  }, { name: "auth" });
}
