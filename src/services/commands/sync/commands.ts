import type { App, Command } from "obsidian";
import { Notice } from "obsidian";
import { noticeTimeout } from "src/conf/constants";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import { describeUnknown } from "src/services/anki/anki";
import type { Anki } from "src/services/anki/anki";
import { executeSync, formatSyncReport } from "src/services/commands/sync";

interface SyncCommandHost {
  addCommand(command: Command): Command;
  anki: Anki;
  app: App;
  saveData(settings: ISettings): Promise<void>;
  settings: ISettings;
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

export function registerSyncCommands(host: SyncCommandHost): void {
  host.addCommand({
    id: "sync-with-anki",
    name: t("commandNames.sync"),
    callback: () => {
      void runSync(host);
    },
  });
}
