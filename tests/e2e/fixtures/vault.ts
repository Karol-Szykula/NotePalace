import {
  access,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export const formNoteTitle = "Forms-7";
const formNoteName = `${formNoteTitle}.md`;

const vaultId = "e2e";
const pluginId = "notepalace";
const pluginFiles = ["main.js", "manifest.json", "styles.css"];
const startNoteName = "Start.md";
const formNote = `${[
  "```note-form",
  "{",
  '  "front": "What is 2 + 2?",',
  '  "back": "4",',
  '  "tags": "math",',
  '  "id": 7',
  "}",
  "```",
  "",
].join("\n")}\n`;

const appearance = {
  baseFontSize: 16,
  cssTheme: "",
  interfaceFontFamily: "Liberation Sans",
  monospaceFontFamily: "Liberation Mono",
  textFontFamily: "Liberation Sans",
  theme: "obsidian",
};

function workspaceFor(activeFile: string) {
  return {
    active: "e2e-leaf",
    lastOpenFiles: [],
    left: {
      children: [
        {
          children: [
            {
              id: "e2e-explorer",
              state: {
                icon: "lucide-folder-closed",
                state: {
                  autoReveal: false,
                  searchQuery: "",
                  showSearch: false,
                  sortOrder: "alphabetical",
                },
                title: "Files",
                type: "file-explorer",
              },
              type: "leaf",
            },
          ],
          id: "e2e-left-tabs",
          type: "tabs",
        },
      ],
      direction: "horizontal" as const,
      id: "e2e-left",
      type: "split",
      width: 240,
    },
    main: {
      children: [
        {
          children: [
            {
              id: "e2e-leaf",
              state: {
                icon: "lucide-file",
                state: { file: activeFile, mode: "preview", source: false },
                title: activeFile.replace(/\.md$/, ""),
                type: "markdown",
              },
              type: "leaf",
            },
          ],
          id: "e2e-tabs",
          type: "tabs",
        },
      ],
      direction: "vertical" as const,
      id: "e2e-main",
      type: "split",
    },
  };
}

export interface E2eVault {
  readonly path: string;
  readonly root: string;
  readonly userData: string;
}

export interface VaultSeed {
  readonly activeFile?: string;
  readonly binaryFiles?: Readonly<Record<string, string>>;
  readonly files?: Readonly<Record<string, string>>;
  readonly isFormNoteIncluded?: boolean;
  readonly settings?: Readonly<Record<string, unknown>>;
}

export interface PrepareVaultOptions {
  readonly root?: string;
}

export async function prepareVault(
  repoRoot: string,
  ankiConnectUrl: string,
  seed: VaultSeed = {},
  options: PrepareVaultOptions = {},
): Promise<E2eVault> {
  const missing = await firstMissingPluginFile(repoRoot);
  if (missing !== null) {
    throw new Error(`${missing} is missing; run pnpm run build first`);
  }
  const root =
    options.root ?? (await mkdtemp(path.join(tmpdir(), "notepalace-e2e-")));
  await mkdir(root, { recursive: true });
  const vaultPath = path.join(root, "vault");
  const userData = path.join(root, "obsidian");
  const settingsPath = path.join(vaultPath, ".obsidian");
  const pluginPath = path.join(settingsPath, "plugins", pluginId);
  const activeFile = seed.activeFile ?? startNoteName;

  try {
    await mkdir(pluginPath, { recursive: true });
    await mkdir(userData, { recursive: true });
    await writeJson(path.join(userData, "obsidian.json"), {
      vaults: { [vaultId]: { open: true, path: vaultPath, ts: 0 } },
    });
    await writeJson(path.join(settingsPath, "community-plugins.json"), [
      pluginId,
    ]);
    await writeJson(path.join(settingsPath, "appearance.json"), appearance);
    await writeJson(
      path.join(settingsPath, "workspace.json"),
      workspaceFor(activeFile),
    );
    await writeJson(path.join(pluginPath, "data.json"), {
      ...seed.settings,
      ankiConnectUrl,
    });
    if (activeFile === startNoteName) {
      await writeFile(path.join(vaultPath, startNoteName), "");
    }
    if (seed.isFormNoteIncluded !== false) {
      await writeFile(path.join(vaultPath, formNoteName), formNote);
    }
    for (const [filePath, content] of Object.entries(seed.files ?? {})) {
      const target = path.join(vaultPath, filePath);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content);
    }
    for (const [filePath, content] of Object.entries(seed.binaryFiles ?? {})) {
      const target = path.join(vaultPath, filePath);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, Buffer.from(content, "base64"));
    }
    for (const file of pluginFiles) {
      await copyFile(path.join(repoRoot, file), path.join(pluginPath, file));
    }
    return { path: vaultPath, root, userData };
  } catch (error) {
    await rm(root, { force: true, recursive: true });
    throw error;
  }
}

async function firstMissingPluginFile(
  repoRoot: string,
): Promise<string | null> {
  for (const file of pluginFiles) {
    const exists = await access(path.join(repoRoot, file)).then(
      () => true,
      () => false,
    );
    if (!exists) {
      return file;
    }
  }
  return null;
}

export async function removeVault(vault: E2eVault): Promise<void> {
  await rm(vault.root, { force: true, recursive: true });
}

export async function readPacks(
  vault: E2eVault,
): Promise<Record<string, Record<string, string>>> {
  const folder = path.join(
    vault.path,
    ".obsidian",
    "plugins",
    pluginId,
    "packs",
  );
  const names = await readdir(folder).catch((error: unknown) => {
    if (isMissingFile(error)) {
      return [];
    }
    throw error;
  });
  const packs: Record<string, Record<string, string>> = {};
  for (const name of names) {
    if (!name.endsWith(".json")) {
      continue;
    }
    const parsed = JSON.parse(
      await readFile(path.join(folder, name), "utf8"),
    ) as { mapping?: Record<string, string>; modelName?: string };
    if (typeof parsed.modelName === "string" && parsed.mapping !== undefined) {
      packs[parsed.modelName] = parsed.mapping;
    }
  }
  return packs;
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function writeJson(target: string, value: unknown): Promise<void> {
  return writeFile(target, JSON.stringify(value, null, 2));
}
