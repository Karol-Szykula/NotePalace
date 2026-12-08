import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import { build } from "esbuild";

const notice = await readFile(new URL("../NOTICE", import.meta.url), "utf8");
const banner = `/*!\n${notice.replaceAll("*/", "* /")}\n*/`;

await build({
  banner: { js: banner },
  bundle: true,
  entryPoints: ["main.ts"],
  external: ["obsidian"],
  format: "cjs",
  outfile: "main.js",
  platform: "browser",
  sourcemap: "inline",
  target: "es2018",
});
