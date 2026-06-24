import { spawn } from "node:child_process";
const run = (command, args, extraEnv = {}) =>
  spawn(command, args, {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, ...extraEnv },
    stdio: "inherit",
  });

const client = run(process.execPath, [
  "node_modules/vite/bin/vite.js",
]);

const server = run(
  process.execPath,
  ["node_modules/tsx/dist/cli.mjs", "watch", "src/server/index.ts"],
  { NODE_ENV: "development" },
);

const stop = () => {
  client.kill("SIGTERM");
  server.kill("SIGTERM");
};

process.once("SIGINT", stop);
process.once("SIGTERM", stop);

server.once("exit", (code) => {
  client.kill("SIGTERM");
  process.exitCode = code ?? 0;
});
