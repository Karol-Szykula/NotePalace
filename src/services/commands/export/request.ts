import type { TFile, Vault } from "obsidian";
import { t } from "src/i18n";
import { CliError } from "src/services/commands/cli";
import type { ExecuteExportRequest } from "src/services/commands/export/contract";
import {
  indexedBlockIds,
  scanVaultBlocks,
  type BlockScan,
} from "src/services/commands/export/scan";
import { sanitizeDeckName } from "src/services/vault/paths";
import { deckForPath } from "src/services/vault/vault";
import type { YamlEngine } from "src/services/yaml-engine";

export type ExportScope =
  { deckName: string; kind: "deck" } | { kind: "path"; path: string };

export interface BuildExportRequestOptions {
  force: boolean;
  ignoredDirectories: string;
}

function pathPrefix(path: string): string {
  return path.endsWith("/") ? path : `${path}/`;
}

function isFileInScope(scope: ExportScope, file: TFile): boolean {
  if (scope.kind === "deck") {
    return deckForPath(file.path) === sanitizeDeckName(scope.deckName);
  }
  return file.path.startsWith(pathPrefix(scope.path));
}

export function scopeLabel(scope: ExportScope): string {
  return scope.kind === "deck"
    ? t("cli.export.scopeDeck", { deck: scope.deckName })
    : t("cli.export.scopePath", { path: scope.path });
}

export async function scanExportScope(
  vault: Vault,
  ignoredDirectories: string,
  scope: ExportScope,
  yaml: YamlEngine,
): Promise<BlockScan> {
  const scan = await scanVaultBlocks(vault, ignoredDirectories, yaml, (file) =>
    isFileInScope(scope, file),
  );
  if (scan.locations.length === 0 && scan.invalidFiles.length === 0) {
    throw new CliError(
      "no_blocks",
      t("cli.export.noBlocks", { scope: scopeLabel(scope) }),
    );
  }
  return scan;
}

export function buildExportRequest(
  scan: BlockScan,
  options: BuildExportRequestOptions,
): ExecuteExportRequest {
  const ids = indexedBlockIds(scan.locations);
  const decisions: Record<number, boolean> = {};
  for (const id of ids) {
    decisions[id] = true;
  }
  return {
    decisions,
    forcedNoteIds: options.force ? ids : [],
    ignoredDirectories: options.ignoredDirectories,
    previewStatuses: undefined,
  };
}
