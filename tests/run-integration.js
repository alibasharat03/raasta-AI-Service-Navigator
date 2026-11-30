import { spawn } from "node:child_process";
const child = spawn(
  process.execPath,
  ["--test", "--test-concurrency=1", "tests/integration.test.js"],
  { stdio: "inherit", env: { ...process.env, RUN_DB_TESTS: "1" } },
);
child.on("exit", (code) => process.exit(code || 0));
