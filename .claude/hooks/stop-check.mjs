// Stop hook: run `npm run check:quick` when the agent finishes a turn.
// On failure, block the stop once and hand the output back to the agent.
// If the stop is already a retry (stop_hook_active), let it stop so it can't loop.
import { spawnSync } from "node:child_process";

let input = {};
try {
  input = JSON.parse(await new Response(process.stdin).text());
} catch {
  // no or invalid stdin: fall through with empty input
}

if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm run check:quick", {
  shell: true,
  encoding: "utf8",
  cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
  maxBuffer: 64 * 1024 * 1024,
});

if (run.status === 0) process.exit(0);

const output = ((run.stdout || "") + (run.stderr || "")).trim().split("\n").slice(-80).join("\n");
console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix these problems:\n\n${output}`,
  }),
);
