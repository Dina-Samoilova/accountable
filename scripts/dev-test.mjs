// Starts the app with made-up people and a database of its own, for ui-check and for trying a migration.
// Setting environment variables inline in package.json doesn't work the same on Windows, hence a script.
import fs from "node:fs";
import path from "node:path";
import concurrently from "concurrently";

const API_PORT = 8002;
const WEB_PORT = 5175;

// Starts from the sample data every time
const DB = path.resolve("test-results", "dev-test.db");
for (const file of [DB, `${DB}-wal`, `${DB}-shm`]) fs.rmSync(file, { force: true });

const env = {
  ACCOUNTABLE_DB: DB,
  ACCOUNTABLE_E2E: "1",
  ACCOUNTABLE_API_PORT: String(API_PORT),
  SUPABASE_URL: `http://localhost:${WEB_PORT}/api/_test/supabase`,
  SUPABASE_PUBLISHABLE_KEY: "not-a-real-key",
};

console.log("Sign in as jane.smith@example.com or sam.lee@example.com, password made-up-password");

const { result } = concurrently(
  [
    { name: "api", command: `uv run uvicorn backend.main:app --port ${API_PORT}`, env },
    {
      name: "web",
      command: `npm run dev -w frontend -- --port ${WEB_PORT} --strictPort`,
      env,
    },
  ],
  { killOthersOn: ["failure", "success"] },
);
result.catch(() => process.exit(1));
