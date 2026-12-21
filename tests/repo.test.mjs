import { test } from "bun:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const exists = (path) => existsSync(join(root, path));

// Untracked files count too, so a new file is checked before its first commit.
const files = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  cwd: root,
  encoding: "utf8",
})
  .stdout.split("\0")
  .filter((path) => path && exists(path));

// Copied verbatim from upstream, so its content is not ours to lint.
const upstreamSkill = "agents/skills/t3-workflows/SKILL.md";
const markdown = files.filter((path) => path.endsWith(".md") && path !== upstreamSkill);

test("mise configuration parses", () => {
  for (const path of files.filter((path) => /(^|\/)mise[^/]*\.toml$|^\.config\/mise\/.*\.toml$/.test(path))) {
    assert.doesNotThrow(() => Bun.TOML.parse(read(path)), `${path} is not valid TOML`);
  }
});

test("JSON files parse", () => {
  for (const path of files.filter((path) => path.endsWith(".json"))) {
    // Zed reads its settings as JSON with comments.
    const parse = path === "zed/settings.json" ? Bun.JSONC.parse : JSON.parse;
    assert.doesNotThrow(() => parse(read(path)), `${path} is not valid JSON`);
  }
});

const dotfiles = Bun.TOML.parse(read(".config/mise/conf.d/40-dotfiles.toml")).dotfiles;
const sourceOf = (value) => (typeof value === "string" ? value : value.source);

test("every dotfile mapping has a source in this repository", () => {
  for (const [target, value] of Object.entries(dotfiles)) {
    const source = sourceOf(value);
    if (target === "~/.dotfiles" || source === undefined) continue;
    assert.ok(source.startsWith("~/.dotfiles/"), `${target}: source must be under ~/.dotfiles`);
    const path = source.slice("~/.dotfiles/".length);
    const found = path.includes("*")
      ? [...new Bun.Glob(path).scanSync({ cwd: root, onlyFiles: false, dot: true })].length > 0
      : exists(path);
    assert.ok(found, `${target}: ${path} does not exist; update 40-dotfiles.toml with the move or removal`);
  }
});

test("mappings that must be copies stay in copy mode", () => {
  const reasons = {
    "~/.apm/": "apm refuses a symlinked ~/.apm",
    "~/.t3/workflows/": "T3 Code reloads on changes in its folder and lib/config.ts reads config/ next to the deployed copy",
  };
  for (const [prefix, reason] of Object.entries(reasons)) {
    const targets = Object.keys(dotfiles).filter((target) => target.startsWith(prefix));
    assert.ok(targets.length > 0, `no mapping under ${prefix}`);
    for (const target of targets) assert.equal(dotfiles[target].mode, "copy", `${target}: ${reason}`);
  }
});

test("casks are sorted by name", () => {
  const casks = Object.keys(Bun.TOML.parse(read(".config/mise/conf.d/35-casks.toml")).bootstrap.packages);
  assert.deepEqual(casks, [...casks].sort());
});

test("zsh entry points only load their fragment directory", () => {
  const loader = (variable, directory) =>
    `dotfiles_root="\${HOME}/.dotfiles"\n\nfor ${variable} in "\${dotfiles_root}"/zsh/${directory}/*.zsh(N); do\n  source "$${variable}"\ndone\n`;
  const hint = "put login-shell setup in zsh/profile.d and interactive setup in zsh/rc.d";
  assert.equal(read("zsh/profile.zsh"), loader("zprofile_file", "profile.d"), `zsh/profile.zsh: ${hint}`);
  assert.equal(read("zsh/zshrc"), loader("zshrc_file", "rc.d"), `zsh/zshrc: ${hint}`);
});

test("zsh files have valid syntax", () => {
  for (const path of files.filter((path) => /^zsh\/(zshrc$|.*\.zsh$)/.test(path))) {
    const result = spawnSync("zsh", ["-n", join(root, path)], { encoding: "utf8" });
    assert.equal(result.status, 0, `${path}: ${result.error?.message ?? result.stderr}`);
  }
});

test("install.sh has valid syntax for the bash that ships with macOS", () => {
  const result = spawnSync("/bin/bash", ["-n", join(root, "install.sh")], { encoding: "utf8" });
  assert.equal(result.status, 0, `install.sh: ${result.error?.message ?? result.stderr}`);
});

test("the minimum mise version is the same wherever it is stated", () => {
  const required = Bun.TOML.parse(read(".config/mise/config.toml")).min_version.hard;
  const stated = {
    "install.sh": /^readonly MISE_MIN_VERSION="([^"]+)"$/m,
    "docs/setup.md": /^Install mise (\S+) or later/m,
  };
  const hint = "the minimum mise version must match min_version in .config/mise/config.toml";
  for (const [path, pattern] of Object.entries(stated)) {
    assert.equal(pattern.exec(read(path))?.[1], required, `${path}: ${hint}`);
  }
});

const skillsRoot = "agents/skills";
const skills = readdirSync(join(root, skillsRoot)).filter((name) => statSync(join(root, skillsRoot, name)).isDirectory());

test("every local skill has front matter that agents can match", () => {
  for (const name of skills) {
    const path = `${skillsRoot}/${name}/SKILL.md`;
    assert.ok(exists(path), `${path} is missing`);
    const frontMatter = /^---\n([\s\S]*?)\n---\n/.exec(read(path));
    assert.ok(frontMatter, `${path} has no front matter`);
    const { name: declared, description } = Bun.YAML.parse(frontMatter[1]);
    assert.equal(declared, name, `${path}: name must match its directory`);
    assert.ok(typeof description === "string" && description.trim(), `${path}: description is required`);
  }
});

test("shared skills carry no Japanese reading aids", () => {
  assert.deepEqual(files.filter((path) => path.startsWith(`${skillsRoot}/`) && path.endsWith(".ja.md")), []);
});

test("the t3-workflows skill is the unmodified upstream copy", () => {
  const [expected] = read("tests/t3-workflows-skill.sha256").split(/\s+/);
  const actual = createHash("sha256").update(readFileSync(join(root, upstreamSkill))).digest("hex");
  assert.equal(actual, expected, `${upstreamSkill} is replaced, not edited: mise run update-t3-workflows-skill`);
});

test("apm manifest lists only skills apm can track", () => {
  const installedByCli = {
    "use-yaak": "yaak agent install",
    gitbutler: "but skill install --global",
    but: "but skill install --global",
  };
  for (const dependency of Bun.YAML.parse(read("apm/apm.yml")).dependencies.apm) {
    const source = typeof dependency === "string" ? dependency : dependency.git;
    const [path, ref] = source.split("#");
    assert.ok(ref, `${source}: add a branch ref such as #main so Renovate can monitor it`);
    const command = installedByCli[path.split("/").at(-1)];
    assert.equal(command, undefined, `${source}: ships with its CLI; install it with \`${command}\``);
  }
});

test("T3 Code loads every workflow file as written", () => {
  const workflows = files.filter((path) => /^t3\/workflows\/.*\.ts$/.test(path));
  for (const path of workflows) {
    const source = read(path);
    // T3 Code runs the files with Node's type stripping.
    const check = spawnSync("node", ["--check", join(root, path)], { encoding: "utf8" });
    assert.equal(check.status, 0, `${path}: ${check.error?.message ?? check.stderr}`);
    if (path.startsWith("t3/workflows/lib/")) {
      assert.doesNotMatch(source, /\bworkflow\s*\(/, `${path}: define workflows in a top-level file, not a helper`);
      continue;
    }
    for (const [, specifier] of source.matchAll(/from\s+"([^"]+)"/g)) {
      assert.match(specifier, /^(node:|\.\/lib\/)/, `${path}: importing ${specifier} registers its workflows twice`);
    }
  }
});

test("assistant instruction files share their common sections", () => {
  // Each tool reads only its own file, so a shared rule lives in both.
  const toolSpecific = new Set(["Git", "GitHub"]);
  const sections = (path) =>
    new Map(read(path).split(/^## /m).slice(1).map((section) => [section.split("\n", 1)[0], section.trim()]));
  const claude = sections("claude/CLAUDE.md");
  for (const [heading, section] of sections("codex/AGENTS.md")) {
    if (toolSpecific.has(heading) || !claude.has(heading)) continue;
    assert.equal(section, claude.get(heading), `"${heading}" differs between claude/CLAUDE.md and codex/AGENTS.md`);
  }
});

const withoutFences = (text) => text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1[`~]*\s*$/gm, "");
const withoutCode = (text) => withoutFences(text).replace(/`[^`\n]*`/g, "");
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
const anchorsOf = (path) =>
  [...withoutFences(read(path)).matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((match) => slug(match[1].replace(/`/g, "")));

test("Markdown code fences are closed", () => {
  for (const path of markdown) {
    let open = null;
    for (const line of read(path).split("\n")) {
      const fence = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if (!fence) continue;
      if (open === null) open = fence[1];
      else if (fence[1][0] === open[0] && fence[1].length >= open.length && !fence[2].trim()) open = null;
    }
    assert.equal(open, null, `${path} has an unclosed code fence`);
  }
});

test("relative Markdown links resolve", () => {
  for (const path of markdown) {
    for (const [, target] of withoutCode(read(path)).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      const [file, anchor] = target.split("#");
      const linked = file ? normalize(join(dirname(path), file)) : path;
      assert.ok(exists(linked), `${path}: ${target} points to a missing file`);
      if (anchor && linked.endsWith(".md")) {
        assert.ok(anchorsOf(linked).includes(anchor), `${path}: ${target} points to a missing heading`);
      }
    }
  }
});

test("README stays an overview that links every doc", () => {
  const readme = read("README.md");
  assert.ok(readme.split("\n").length <= 80, "README.md: move details into docs/ and link them");
  for (const path of files.filter((path) => /^docs\/[^/]+\.md$/.test(path) && !path.endsWith(".ja.md"))) {
    assert.ok(readme.includes(`(${path})`), `README.md does not link ${path}`);
  }
});

test("tracked files hold no machine-specific paths or signing keys", () => {
  const placeholders = new Set(["name", "me", "you", "user", "username"]);
  for (const path of files.filter((path) => path !== upstreamSkill)) {
    const contents = readFileSync(join(root, path));
    if (contents.includes(0)) continue;
    for (const [match, user] of contents.toString("utf8").matchAll(/\/(?:Users|home)\/([^/<\s"'`$]+)\//g)) {
      assert.ok(placeholders.has(user), `${path} contains the machine-specific path ${match}`);
    }
  }
  assert.doesNotMatch(read("git/config"), /signingkey/i, "git/config: keep the signing key in the local include file");
});
