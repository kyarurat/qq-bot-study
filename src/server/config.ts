export interface AppConfig {
  host: string;
  port: number;
  isProduction: boolean;
  trustProxy: boolean;
  adminUsername: string;
  adminPassword?: string;
  adminPasswordHash?: string;
  sessionSecret: string;
}

function readPort(value: string | undefined): number {
  const port = Number.parseInt(value ?? "3000", 10);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`无效的 PORT: ${value}`);
  }

  return port;
}

export function loadConfig(): AppConfig {
  const isProduction = process.env.NODE_ENV === "production";
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;
  const sessionSecret = process.env.SESSION_SECRET;

  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET 必须是至少 32 个字符的随机字符串");
  }

  if (!adminPassword && !adminPasswordHash) {
    throw new Error("必须配置 ADMIN_PASSWORD_HASH；本地开发也可以临时使用 ADMIN_PASSWORD");
  }

  if (adminPassword && adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD 至少需要 12 个字符");
  }

  if (isProduction && !adminPasswordHash) {
    throw new Error("生产环境必须使用 ADMIN_PASSWORD_HASH，禁止配置明文 ADMIN_PASSWORD");
  }

  return {
    host: process.env.HOST ?? "127.0.0.1",
    port: readPort(process.env.PORT),
    isProduction,
    trustProxy: process.env.TRUST_PROXY === "true",
    adminUsername: process.env.ADMIN_USERNAME ?? "admin",
    sessionSecret,
    ...(adminPassword ? { adminPassword } : {}),
    ...(adminPasswordHash ? { adminPasswordHash } : {}),
  };
}
