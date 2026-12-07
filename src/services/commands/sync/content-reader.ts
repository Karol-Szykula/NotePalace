import type { TFile, Vault } from "obsidian";
import type { BlockIdFill } from "src/services/commands/sync/fill";

export function contentReaderFor(vault: Vault, fills: readonly BlockIdFill[]) {
  const filled = new Map(fills.map((fill) => [fill.path, fill.preview]));
  const contents = new Map<string, string>();
  return async (file: TFile): Promise<string> => {
    const preview = filled.get(file.path);
    if (preview !== undefined) {
      return preview;
    }
    const cached = contents.get(file.path);
    if (cached !== undefined) {
      return cached;
    }
    const content = await vault.read(file);
    contents.set(file.path, content);
    return content;
  };
}
