import type { Command } from "obsidian";
import { t } from "src/i18n";

interface SyncCommandHost {
  addCommand(command: Command): Command;
  openSyncDialog(): void;
}

export function registerSyncCommands(host: SyncCommandHost): void {
  host.addCommand({
    id: "sync-with-anki",
    name: t("commandNames.sync"),
    callback: () => {
      host.openSyncDialog();
    },
  });
}
