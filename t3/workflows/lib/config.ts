import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const parseToml = `
const source = await Bun.file(process.argv[1]).text();
console.log(JSON.stringify(Bun.TOML.parse(source)));
`;

// Resolved next to the deployed copy of this module, so settings follow the workflows folder.
export function loadConfig(name, parse) {
  const path = fileURLToPath(new URL(`../config/${name}.toml`, import.meta.url));
  return Effect.tryPromise({
    try: async (signal) => {
      try {
        await access(path);
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
      const { stdout } = await exec("bun", ["--no-env-file", "-e", parseToml, path], { signal, timeout: 15_000 });
      return parse(JSON.parse(stdout));
    },
    catch: (error) => new Error(`Could not read config/${name}.toml: ${error.message}`, { cause: error }),
  });
}
