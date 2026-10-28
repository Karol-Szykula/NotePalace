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
import { activeNoteScope } from "src/gui/note-transfer-wizard/shared/utils/active-note-scope";

interface SyncCommandHost {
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

function activeMarkdownFile(host: SyncCommandHost): TFile | null {
  const file = host.app.workspace.getActiveFile();
  return file instanceof TFile && file.extension === "md" ? file : null;
}

async function ensureAnkiReachable(host: SyncCommandHost): Promise<boolean> {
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

async function runSync(host: SyncCommandHost): Promise<void> {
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
  host: SyncCommandHost,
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
  host: SyncCommandHost,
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

async function runNoteSync(host: SyncCommandHost): Promise<void> {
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
  host: SyncCommandHost,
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

export function registerSyncCommands(host: SyncCommandHost): void {
  host.addCommand({
    id: "sync-with-anki",
    name: t("commandNames.sync"),
    callback: () => {
      void runSync(host);
    },
  });
  noteCommand(host, "sync-note-with-anki", t("commandNames.syncNote"), () =>
    runNoteSync(host),
  );
}
