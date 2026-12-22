import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

// Runs last (alphabetical order). It uses a database file of its own, so it can't touch the app under test.
const DB = path.resolve("test-results", "seed-spec.db");
const env = { ...process.env, ACCOUNTABLE_DB: DB };
const run = (cmd: string, args: string[], input?: string) =>
  execFileSync(cmd, args, {
    input,
    env,
    cwd: process.cwd(),
    encoding: "utf8",
    // npm is a .cmd file on Windows and needs a shell. uv is a real executable, and a shell would mangle its arguments.
    shell: cmd === "npm" && process.platform === "win32",
  });

const python = (code: string) => run("uv", ["run", "python", "-c", code, DB]).trim();

const counts = () =>
  python(
    "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);print(*[c.execute(f'select count(*) from {t}').fetchone()[0] for t in ('organizations','contacts','deals')])",
  );

const seed = (answer: string) => run("npm", ["run", "seed"], `${answer}\n`);

test("npm run seed brings back the sample data, only once wipe is typed", () => {
  fs.rmSync(DB, { force: true });
  expect(seed("wipe")).toContain("Database reset");
  expect(counts()).toBe("10 25 30");

  python(
    "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);c.execute('delete from deals');c.execute(\"insert into organizations(name,name_key,created_at,updated_at) values('Extra','extra','2026-01-01','2026-01-01')\");c.commit()",
  );
  expect(counts()).toBe("11 25 0");

  expect(seed("yes")).toContain("Nothing was changed");
  expect(counts()).toBe("11 25 0");

  seed("wipe");
  expect(counts()).toBe("10 25 30");
});
