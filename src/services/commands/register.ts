import type { CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import { Anki } from "src/services/anki/anki";
import {
  createDecksCliHandler,
  decksCliFlags,
} from "src/services/commands/decks/cli";
import {
  createExportCliHandler,
  exportCliFlags,
} from "src/services/commands/export/cli";
import {
  createImportCliHandler,
  importCliFlags,
} from "src/services/commands/import/cli";
import {
  createStatusCliHandler,
  statusCliFlags,
} from "src/services/commands/status/cli";
import {
  createSyncCliHandler,
  syncCliFlags,
} from "src/services/commands/sync/cli";

interface CliCommandHost {
  app: { vault: Vault };
  registerCliHandler(
    command: string,
    description: string,
    flags: CliFlags,
    handler: CliHandler,
  ): void;
  saveData(data: unknown): Promise<void>;
  settings: ISettings;
}

interface CommandDeps {
  anki: Anki;
  save: () => Promise<void>;
  settings: ISettings;
  vault: Vault;
}

function commandDeps(host: CliCommandHost): CommandDeps {
  return {
    anki: new Anki(),
    save: () => host.saveData(host.settings),
    settings: host.settings,
    vault: host.app.vault,
  };
}

export function registerCliCommands(host: CliCommandHost): void {
  const deps = commandDeps(host);
  host.registerCliHandler(
    "notepalace:import",
    t("cli.import.description"),
    importCliFlags(),
    createImportCliHandler(deps),
  );
  host.registerCliHandler(
    "notepalace:export",
    t("cli.export.description"),
    exportCliFlags(),
    createExportCliHandler(deps),
  );
  host.registerCliHandler(
    "notepalace:sync",
    t("cli.sync.description"),
    syncCliFlags(),
    createSyncCliHandler(deps),
  );
  host.registerCliHandler(
    "notepalace:status",
    t("cli.status.description"),
    statusCliFlags(),
    createStatusCliHandler({ settings: deps.settings, vault: deps.vault }),
  );
  host.registerCliHandler(
    "notepalace:decks",
    t("cli.decks.description"),
    decksCliFlags(),
    createDecksCliHandler({ anki: deps.anki }),
  );
}
