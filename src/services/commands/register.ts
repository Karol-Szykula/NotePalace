import type { CliFlags, CliHandler, Vault } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import {
  createDecksCliHandler,
  decksCliFlags,
} from "src/services/commands/decks/cli";
import {
  createStatusCliHandler,
  statusCliFlags,
} from "src/services/commands/status/cli";
import {
  createSyncCliHandler,
  syncCliFlags,
} from "src/services/commands/sync/cli";

interface CliCommandHost {
  anki: Anki;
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
    anki: host.anki,
    save: () => host.saveData(host.settings),
    settings: host.settings,
    vault: host.app.vault,
  };
}

export function registerCliCommands(host: CliCommandHost): void {
  const deps = commandDeps(host);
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
