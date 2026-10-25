import type { App, Command } from "obsidian";
import { Notice, TFile } from "obsidian";
import { noticeTimeout } from "src/conf/constants";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import { describeUnknown } from "src/services/anki/anki";
import type { Anki } from "src/services/anki/anki";
import { logger } from "src/services/logger";
import { executeSync, formatSyncReport } from "src/services/commands/sync";
import { syncNote } from "src/services/commands/sync/note";
import { existingDeckName } from "src/services/vault/paths";
import { NotesExportModal } from "src/gui/note-transfer-wizard/export/notes-export-modal";
import { NotesImportModal } from "src/gui/note-transfer-wizard/import/notes-import-modal";
import {
  activeNoteScope,
  globalScope,
  scopedScope,
  unavailableScope,
  type WizardScope,
} from "src/gui/note-transfer-wizard/shared/utils/active-note-scope";

interface TransferCommandHost {
  addCommand(command: Command): Command;
  anki: Anki;
  app: App;
  saveData(settings: ISettings): Promise<void>;
  settings: ISettings;
}

interface NoteSyncTarget {
  file: TFile;
  noteId: number | undefined;
}

function activeMarkdownFile(host: TransferCommandHost): TFile | null {
  const file = host.app.workspace.getActiveFile();
  return file instanceof TFile && file.extension === "md" ? file : null;
}

async function ensureAnkiReachable(
  host: TransferCommandHost,
): Promise<boolean> {
  try {
    await host.anki.ping();
    return true;
  } catch {
    new Notice(t("errors.ankiNotConnected"), noticeTimeout);
    return false;
  }
}

async function withScopeFallback<T>(
  resolve: () => Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await resolve();
  } catch (error) {
    logger.error("resolving the active note scope failed", error);
    return fallback;
  }
}

async function importScope(host: TransferCommandHost): Promise<WizardScope> {
  return withScopeFallback(async () => {
    const scope = await activeNoteScope(host.app);
    if (scope === null) {
      return unavailableScope();
    }
    const deckName = existingDeckName(
      await host.anki.getDeckNames(),
      scope.deckName,
    );
    return deckName === null
      ? unavailableScope()
      : scopedScope(deckName, scope);
  }, unavailableScope());
}

async function exportScope(host: TransferCommandHost): Promise<WizardScope> {
  return withScopeFallback(async () => {
    const scope = await activeNoteScope(
      host.app,
      host.settings.ignoredDirectories,
    );
    return scope === null
      ? unavailableScope()
      : scopedScope(scope.deckName, scope);
  }, unavailableScope());
}

async function openImportWizard(
  host: TransferCommandHost,
  scope: WizardScope,
): Promise<void> {
  if (!(await ensureAnkiReachable(host))) {
    return;
  }
  new NotesImportModal(
    host.app,
    host.settings,
    () => host.saveData(host.settings),
    scope,
  )
    .setTitle(t("commandNames.importDeck"))
    .open();
}

async function openExportWizard(
  host: TransferCommandHost,
  scope: WizardScope,
): Promise<void> {
  if (!(await ensureAnkiReachable(host))) {
    return;
  }
  new NotesExportModal(
    host.app,
    host.settings,
    () => host.saveData(host.settings),
    scope,
  )
    .setTitle(t("commandNames.exportDeck"))
    .open();
}

async function openScopedImport(host: TransferCommandHost): Promise<void> {
  await openImportWizard(host, await importScope(host));
}

async function openScopedExport(host: TransferCommandHost): Promise<void> {
  await openExportWizard(host, await exportScope(host));
}

async function runSync(host: TransferCommandHost): Promise<void> {
  if (Object.keys(host.settings.deckImportSnapshots).length === 0) {
    new Notice(t("notice.noImportYet"), noticeTimeout);
    return;
  }
  if (!(await ensureAnkiReachable(host))) {
    return;
  }
  try {
    const report = await executeSync(host.anki, host.app.vault, host.settings);
    await host.saveData(host.settings);
    new Notice(formatSyncReport(report), noticeTimeout);
  } catch (error) {
    new Notice(
      t("notice.syncFailed", { error: describeUnknown(error) }),
      noticeTimeout,
    );
  }
}

function noticeForNoteSync(result: Awaited<ReturnType<typeof syncNote>>): void {
  switch (result.kind) {
    case "not-linked":
      new Notice(t("notice.syncNoteNotLinked"), noticeTimeout);
      return;
    case "untracked":
      new Notice(t("notice.syncNoteUntracked"), noticeTimeout);
      return;
    case "duplicated":
      new Notice(
        t("notice.syncNoteDuplicated", { paths: result.paths.join(", ") }),
        noticeTimeout,
      );
      return;
    case "invalid":
      new Notice(
        t("notice.syncNoteInvalid", { paths: result.paths.join(", ") }),
        noticeTimeout,
      );
      return;
    case "deleted":
    case "synced":
      new Notice(formatSyncReport(result.report), noticeTimeout);
  }
}

function resolveNoteSyncTarget(
  host: TransferCommandHost,
): Promise<NoteSyncTarget | null> {
  return withScopeFallback(async () => {
    const scope = await activeNoteScope(
      host.app,
      host.settings.ignoredDirectories,
    );
    if (scope === null) {
      return null;
    }
    const file = host.app.vault.getAbstractFileByPath(scope.filePath);
    return file instanceof TFile ? { file, noteId: scope.noteId } : null;
  }, null);
}

async function applyNoteSync(
  host: TransferCommandHost,
  target: NoteSyncTarget,
): Promise<void> {
  const result = await syncNote({
    anki: host.anki,
    file: target.file,
    noteId: target.noteId,
    settings: host.settings,
    vault: host.app.vault,
  });
  if (result.kind === "synced" || result.kind === "deleted") {
    await host.saveData(host.settings);
  }
  noticeForNoteSync(result);
}

async function runNoteSync(host: TransferCommandHost): Promise<void> {
  const target = await resolveNoteSyncTarget(host);
  if (target === null) {
    new Notice(t("notice.syncNoteUnavailable"), noticeTimeout);
    return;
  }
  if (!(await ensureAnkiReachable(host))) {
    return;
  }
  try {
    await applyNoteSync(host, target);
  } catch (error) {
    new Notice(
      t("notice.syncFailed", { error: describeUnknown(error) }),
      noticeTimeout,
    );
  }
}

function noteCommand(
  host: TransferCommandHost,
  id: string,
  name: string,
  run: () => Promise<void>,
): Command {
  return host.addCommand({
    id,
    name,
    checkCallback: (checking) => {
      if (activeMarkdownFile(host) === null) {
        return false;
      }
      if (!checking) {
        void run().catch((error: unknown) => {
          logger.error("running a current-note command failed", error);
        });
      }
      return true;
    },
  });
}

export function registerTransferCommands(host: TransferCommandHost): void {
  host.addCommand({
    id: "import-deck-from-anki",
    name: t("commandNames.importDeck"),
    callback: () => {
      void openImportWizard(host, globalScope());
    },
  });
  host.addCommand({
    id: "export-deck-to-anki",
    name: t("commandNames.exportDeck"),
    callback: () => {
      void openExportWizard(host, globalScope());
    },
  });
  host.addCommand({
    id: "sync-with-anki",
    name: t("commandNames.sync"),
    callback: () => {
      void runSync(host);
    },
  });
  noteCommand(host, "import-note-from-anki", t("commandNames.importNote"), () =>
    openScopedImport(host),
  );
  noteCommand(host, "export-note-to-anki", t("commandNames.exportNote"), () =>
    openScopedExport(host),
  );
  noteCommand(host, "sync-note-with-anki", t("commandNames.syncNote"), () =>
    runNoteSync(host),
  );
}
