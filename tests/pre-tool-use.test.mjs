import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { dotfiles } = Bun.TOML.parse(readFileSync(join(root, ".config/mise/conf.d/40-dotfiles.toml"), "utf8"));
const scriptInRepo = (homePath) => {
  const target = `~/${homePath}`;
  const source = dotfiles[target] ?? target;
  const prefix = "~/.dotfiles/";
  assert.ok(typeof source === "string" && source.startsWith(prefix), `${target} has no script in this repository`);
  return join(root, source.slice(prefix.length));
};
const hookPath = ".agents/hooks/pre-tool-use.mjs";
const hook = scriptInRepo(hookPath);

const run = (tool_name, tool_input, cwd = root) =>
  spawnSync("node", [hook], { input: JSON.stringify({ tool_name, tool_input, cwd }), encoding: "utf8" });
const bash = (command, cwd) => run("Bash", { command }, cwd);

const bodies = mkdtempSync(join(tmpdir(), "pre-tool-use-test-"));
writeFileSync(join(bodies, "mention.md"), "@copilot please review\n");
writeFileSync(join(bodies, "plain.md"), "Fixed in the latest commit.\n");
afterAll(() => rmSync(bodies, { recursive: true, force: true }));

const assertBlocked = (result, label) => assert.equal(result.status, 2, `should be blocked: ${label}`);
const assertAllowed = (result, label) => assert.equal(result.status, 0, `should run: ${label}\n${result.stderr}`);

test("direct Python and pip commands are blocked", () => {
  for (const command of [
    "python3 --version",
    "python script.py",
    "pip install requests",
    "pip3 install requests",
    "pipx run black .",
    "cd src && python3 -m http.server",
    "FOO=1 python3 script.py",
    "/usr/bin/python3 -c 'print(1)'",
    ".venv/bin/python -m pytest",
    'echo "$(python3 -c \'print(1)\')"',
    "(cd src && python3 app.py)",
    'for f in *.py; do python3 "$f"; done',
    "python3 - <<'EOF'\nprint(1)\nEOF",
    "cat data.json | python3 -m json.tool",
  ]) {
    assertBlocked(bash(command), command);
  }
  assert.match(bash("python3 --version").stderr, /uv run --no-project/);
});

test("Python through uv and mentions of Python in text still run", () => {
  for (const command of [
    "uv run --no-project python -c 'print(1)'",
    "uv run --no-project --with requests python script.py",
    "uv run --no-project --with $(cat requirements.txt) python script.py",
    "uvx ruff check",
    "uv pip install requests",
    "which python3",
    "rg python3 docs",
    'echo "python3 is not used here; python neither"',
    "but commit -m 'Run pip install; python3 -m venv'",
    "cat <<'EOF' > notes.md\npython3 script.py\nEOF",
    "bun test ./tests",
  ]) {
    assertAllowed(bash(command), command);
  }
});

test("sending @copilot to GitHub from the shell is blocked, because it starts Copilot coding agent work", () => {
  for (const command of [
    'gh pr comment 12 --body "@copilot review"',
    "gh issue comment 3 --body 'Hey @Copilot, can you fix this?'",
    'gh pr review 5 --comment -b "@copilot please check"',
    "gh api repos/o/r/issues/1/comments -f body='@copilot review'",
    "gh pr comment 12 --body-file mention.md",
    "gh pr comment 12 -F - <<'EOF'\n@copilot review\nEOF",
    'echo "@copilot review" | gh pr comment 12 --body-file -',
    'gh -R o/r pr comment 12 --body "@copilot review"',
    'gh pr create --title t --reviewer @copilot --body "@copilot take a look"',
    "but pr new feature -F mention.md",
    "gh issue edit 3 --add-assignee @copilot",
  ]) {
    assertBlocked(bash(command, bodies), command);
  }
  assert.match(bash('gh pr comment 12 --body "@copilot review"').stderr, /assign Copilot as a reviewer/);
});

test("requesting a Copilot review by reviewer assignment and other GitHub commands still run", () => {
  for (const command of [
    "gh pr edit 12 --add-reviewer @copilot",
    "gh pr create --title t --body b --reviewer @copilot",
    'gh pr comment 12 --body "@codex review"',
    'gh pr comment 12 --body "Applied the Copilot suggestion"',
    "gh pr comment 12 --body-file plain.md",
    "gh pr comment 12 --body-file missing.md",
    "gh pr view 12 --json comments",
    'rg -i "@copilot" claude/CLAUDE.md',
    "echo 'gh api @copilot'",
    'but commit -m "Block gh pr comment calls that mention @copilot"',
    "cat <<'EOF' > notes.md\ngh pr comment 12 --body '@copilot review'\nEOF",
  ]) {
    assertAllowed(bash(command, bodies), command);
  }
});

test("sending @copilot through an MCP tool is blocked, except as a reviewer", () => {
  const respond = "mcp__t3-code__pull_request_respond";
  assertBlocked(run(respond, { body: "@copilot review" }), "comment body");
  assertBlocked(
    run("mcp__t3-code__pull_request_review", {
      verdict: "comment",
      comments: [{ path: "a.ts", line: 1, body: "@copilot fix this" }],
    }),
    "line comment",
  );
  assertBlocked(run("mcp__t3-code__comment_on_issue", { body: "cc @Copilot" }), "issue comment");
  assertBlocked(run("mcp__t3-code__create_issue", { title: "Fix the parser", assignees: ["@copilot"] }), "assignee");
  assert.match(run(respond, { body: "@copilot review" }).stderr, /assign Copilot as a reviewer/);

  assertAllowed(run(respond, { body: "Thanks, fixed." }), "ordinary comment");
  assertAllowed(run("mcp__t3_code__pull_request_update", { requestReviewers: ["@copilot"] }), "reviewer request");
});

test("other tools and unreadable input never block", () => {
  assertAllowed(run("Read", { file_path: "notes about @copilot and python3" }), "Read");
  assertAllowed(run("Bash", {}), "Bash without a command");
  assert.notEqual(spawnSync("node", [hook], { input: "not json", encoding: "utf8" }).status, 2);
});

const claude = JSON.parse(readFileSync(join(root, "claude/settings.json"), "utf8"));
const codex = JSON.parse(readFileSync(join(root, "codex/hooks.json"), "utf8"));

test("every agent hook command runs a script from this repository", () => {
  for (const config of [claude, codex]) {
    const groups = Object.values(config.hooks).flat();
    for (const { type, command } of groups.flatMap((group) => group.hooks)) {
      if (type !== "command") continue;
      const [, path] = /"\$HOME"\/(\S+)/.exec(command) ?? [];
      assert.ok(path, `${command}: expected a dotfiles-managed script`);
      assert.ok(existsSync(scriptInRepo(path)), `${command}: script does not exist`);
    }
  }
});

const guardCommand = `node "$HOME"/${hookPath}`;
const runsGuard = (config, tool) =>
  (config.hooks?.PreToolUse ?? []).some(({ matcher, hooks }) =>
    new RegExp(`^(?:${matcher})$`).test(tool) &&
    hooks.some(({ type, command, async }) => type === "command" && command === guardCommand && !async)
  );

test("Claude Code and Codex dispatch Bash and T3 writes to the same blocking hook", () => {
  assert.ok(runsGuard(claude, "Bash"), "Claude Code: Bash is not covered");
  assert.ok(runsGuard(codex, "Bash"), "Codex: Bash is not covered");
  for (const operation of [
    "comment_on_issue",
    "create_issue",
    "pull_request_create",
    "pull_request_respond",
    "pull_request_review",
    "pull_request_update",
  ]) {
    assert.ok(runsGuard(claude, `mcp__t3-code__${operation}`), `Claude Code: ${operation} is not covered`);
    assert.ok(runsGuard(codex, `mcp__t3_code__${operation}`), `Codex: ${operation} is not covered`);
  }
  assert.ok(!runsGuard(claude, "Read"), "Read should not start the hook");
});

// Codex joins the connector namespace and operation with "__" in PreToolUse tool_name.
const githubHookPrefix = "mcp__codex_apps__github__";

test("Codex dispatches GitHub connector writes and blocks mentions in their payloads", () => {
  const mention = "@copilot review";
  for (const [operation, input] of [
    ["add_comment_to_issue", { comment: mention }],
    ["add_issue_assignees", { assignees: ["@copilot"] }],
    ["add_review_to_pr", { action: "COMMENT", review: mention }],
    ["add_review_to_pr", {
      action: "COMMENT",
      review: "See inline comment.",
      file_comments: [{ path: "a.ts", line: 1, body: mention }],
    }],
    ["create_issue", { title: "Fix the parser", body: mention }],
    ["create_pull_request", { title: "Fix the parser", body: mention }],
    ["reply_to_review_comment", { comment: mention }],
    ["update_issue", { body: mention }],
    ["update_issue_comment", { comment: mention }],
    ["update_pull_request", { body: mention }],
    ["update_review_comment", { comment: mention }],
  ]) {
    const tool = githubHookPrefix + operation;
    assert.ok(runsGuard(codex, tool), `${tool} is not covered`);
    assertBlocked(run(tool, input), tool);
  }
  assertAllowed(run(githubHookPrefix + "add_comment_to_issue", { comment: "Thanks, fixed." }), "ordinary comment");
});

test("Codex skips searches, reviewer requests, file updates, and unrelated tools", () => {
  for (const tool of [
    "apply_patch",
    githubHookPrefix + "search_issues",
    githubHookPrefix + "update_file",
    githubHookPrefix + "request_pull_request_reviewers",
    "mcp__codex_apps__linear__create_issue",
    "mcp__t3_code__pull_request_list",
    "mcp__t3_code__delegate_task",
    "mcp__t3_code_direct__delegate_task",
  ]) {
    assert.ok(!runsGuard(codex, tool), `${tool} should not start the hook`);
  }
});
