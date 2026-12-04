// Claude Code runs this before each tool call that claude/settings.json matches.
// Exit code 2 cancels the call and returns stderr to the model. Any other
// failure is reported to the user and the call still runs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const { tool_name: tool = "", tool_input: input = {}, cwd = "." } = JSON.parse(readFileSync(0, "utf8"));
const script = tool === "Bash" ? (input.command ?? "") : "";

// Approximates the shell grammar: each simple command as its program name and
// first arguments. Heredoc bodies and quoted text are not commands, except
// for a command substitution inside double quotes.
const heredocBody = /((?<!<)<<-?[ \t]*(['"]?)(\w+)\2.*)\n[\s\S]*?\n[ \t]*\3(?=\n|$)/g;
const quotedText = /'[^']*'|"(?:\\.|[^"\\])*"/g;
const substitutionsIn = (quoted) => (quoted[0] === '"' ? (quoted.match(/\$\([^)]*/g) ?? []).join(" ") : "");
const precedesProgram = /^(?:\w+=.*|-.*|[{}!]|if|then|else|elif|do|while|until|time|sudo|env|command|exec|nohup|xargs)$/;
const commands = script
  .replace(heredocBody, "$1")
  .replace(quotedText, substitutionsIn)
  .split(/[;&|\n(]/)
  .map((part) => {
    const words = part.trim().split(/\s+/);
    while (words.length > 1 && precedesProgram.test(words[0])) words.shift();
    return [words[0].split("/").at(-1), ...words.slice(1, 6)].join(" ");
  });

const runsPython = /^(?:(?:python|pip)[\d.]*|pipx)(?: |$)/;

// GitHub treats an "@copilot" mention in a pull request or issue as a work
// request to the Copilot coding agent, not as a review request: the agent
// then pushes commits or opens a pull request. An agent that copies the
// "@codex review" comment pattern would start that work by accident, so the
// mention is blocked wherever it would reach GitHub: comments, bodies, and
// assignees. A review is requested by assigning Copilot as a reviewer, which
// stays allowed.
const copilotMention = /@copilot\b/i;
// Global flags may come before the subcommand.
const postsToGitHub = /^gh (?:\S+ ){0,3}(?:(?:pr|issue) (?:comment|create|edit|review)|api)\b|^but (?:\S+ ){0,3}pr new\b/;
const reviewerFlag = /(?<=\s)(?:--add-reviewer|--reviewer|-r)[=\s]+\S+/g;
const bodyFileFlag = /(?<=\s)(?:--body-file|--input|-F)[=\s]+(\S+)/g;
const bodyFile = ([, path]) => {
  try {
    return readFileSync(resolve(cwd, path.replace(/["']/g, "")), "utf8");
  } catch {
    return "";
  }
};

// The body can reach a posting command through an argument, a heredoc, a
// pipe, or a file, so the whole call is searched.
let posted = "";
if (commands.some((command) => postsToGitHub.test(command))) {
  posted = script.replace(reviewerFlag, "") + [...script.matchAll(bodyFileFlag)].map(bodyFile).join("");
} else if (tool.startsWith("mcp__")) {
  posted = JSON.stringify(input, (key, value) => (/reviewer/i.test(key) ? undefined : value));
}

let problem;
if (commands.some((command) => runsPython.test(command))) {
  problem =
    "Do not run python or pip directly. Use `uv run python ...` in a Python project, " +
    "`uv run --no-project [--with <package>] python ...` elsewhere, or `uvx <tool>` for a Python CLI.";
} else if (copilotMention.test(posted)) {
  problem =
    'This would send "@copilot" to GitHub, which treats the mention as a work request to the Copilot coding agent, ' +
    "not as a review request. Remove the mention. To request a Copilot review, assign Copilot as a reviewer; " +
    "if that is unavailable, report it to the user.";
}

if (problem) {
  console.error(problem);
  process.exitCode = 2;
}
