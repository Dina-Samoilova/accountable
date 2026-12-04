// PreToolUse hook: deny Edit/Write/NotebookEdit on .env files.
// .env.example is allowed because it is committed and holds no secrets.
import path from "node:path";

let input = {};
try {
  input = JSON.parse(await new Response(process.stdin).text());
} catch {
  // no or invalid stdin: fall through with empty input
}

const target = input.tool_input?.file_path || input.tool_input?.notebook_path || "";
const name = path.basename(target);
const isEnv = (name === ".env" || name.startsWith(".env.")) && name !== ".env.example";

if (isEnv) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Editing ${name} is blocked by a project hook. Ask the user to change it.`,
      },
    }),
  );
}
