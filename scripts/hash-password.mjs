import { hash } from "@node-rs/argon2";

async function readPassword() {
  if (!process.stdin.isTTY) {
    let password = "";
    process.stdin.setEncoding("utf8");
    for await (const chunk of process.stdin) password += chunk;
    return password.trimEnd();
  }

  return new Promise((resolve, reject) => {
    let password = "";
    process.stdout.write("输入管理员密码：");
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");

    const finish = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      resolve(password);
    };

    process.stdin.on("data", (key) => {
      if (key === "\u0003") {
        process.stdin.setRawMode(false);
        reject(new Error("已取消"));
      } else if (key === "\r" || key === "\n") {
        finish();
      } else if (key === "\u007f") {
        password = password.slice(0, -1);
      } else {
        password += key;
      }
    });
  });
}

const password = await readPassword();

if (password.length < 12) {
  throw new Error("管理员密码至少需要 12 个字符");
}

console.log(
  await hash(password, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  }),
);
