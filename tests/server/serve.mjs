import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { materializeSkin } from "./obsidian-skin.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const galleryDir = path.resolve(here, "..", "gallery");
const repoRoot = path.resolve(here, "..", "..");
const skinCacheDir = path.join(repoRoot, "tests", ".cache");
const port = Number(process.env.GALLERY_PORT ?? 4271);

const obsidianAsarCandidates = [
  process.env.OBSIDIAN_ASAR,
  "/usr/lib/obsidian/obsidian.asar",
  "/usr/share/obsidian/resources/obsidian.asar",
  "/Applications/Obsidian.app/Contents/Resources/obsidian.asar",
].filter((candidate) => typeof candidate === "string");

const skin = materializeSkin({
  cacheDir: skinCacheDir,
  candidates: obsidianAsarCandidates,
  fallbackCss: path.join(galleryDir, "fallback-theme.css"),
});

if (skin.origin === "obsidian") {
  console.log(
    `NotePalace gallery: theme from Obsidian ${skin.manifest.obsidianVersion}.`,
  );
  console.log(
    `NotePalace gallery: app.css sha256 ${skin.manifest.appCssSha256}.`,
  );
} else {
  console.warn(
    "NotePalace gallery: no Obsidian install found, using the fallback theme.",
  );
}

const realMediaDirectory = path.join(
  repoRoot,
  "tests",
  "e2e",
  "fixtures",
  "data",
  "media",
);

const mimeByExtension = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
]);

const realMediaPlugin = {
  name: "real-media",
  setup(build) {
    build.onResolve({ filter: /^virtual:real-media$/ }, () => ({
      namespace: "real-media",
      path: "media",
    }));
    build.onLoad({ filter: /.*/, namespace: "real-media" }, async () => {
      const names = (await readdir(realMediaDirectory)).sort();
      const entries = [];
      for (const name of names) {
        const bytes = await readFile(path.join(realMediaDirectory, name));
        const mime =
          mimeByExtension.get(path.extname(name).toLowerCase()) ??
          "application/octet-stream";
        entries.push(
          `${JSON.stringify(name)}: ${JSON.stringify(
            `data:${mime};base64,${bytes.toString("base64")}`,
          )}`,
        );
      }
      return {
        contents: `export const realMedia = {${entries.join(",")}};`,
        loader: "js",
      };
    });
  },
};

const context = await esbuild.context({
  alias: {
    "@shared": path.join(repoRoot, "src/gui/shared"),
    obsidian: "obsidian-test-mocks/obsidian",
    src: path.join(repoRoot, "src"),
  },
  assetNames: "assets/[name]-[hash]",
  bundle: true,
  define: { "process.env.NODE_ENV": '"production"' },
  entryPoints: {
    app: skin.appCssPath,
    gallery: path.join(galleryDir, "gallery.css"),
    main: path.join(galleryDir, "main.tsx"),
    styles: path.join(repoRoot, "styles.css"),
  },
  format: "esm",
  jsx: "automatic",
  loader: {
    ".svg": "file",
    ".ttf": "file",
    ".woff": "file",
    ".woff2": "file",
  },
  logLevel: "info",
  outdir: path.join(galleryDir, "build"),
  platform: "browser",
  target: "es2022",
  plugins: [realMediaPlugin],
});

await context.watch();
const served = await context.serve({ port, servedir: galleryDir });
console.log(`NotePalace gallery: http://127.0.0.1:${served.port}/`);
