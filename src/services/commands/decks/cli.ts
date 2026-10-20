import type { CliFlags, CliHandler } from "obsidian";
import { t } from "src/i18n";
import type { Anki } from "src/services/anki/anki";
import {
  formatFlag,
  jsonSuccess,
  requestedFormat,
  withCliErrors,
} from "src/services/commands/cli";

export interface DecksCliDeps {
  anki: Anki;
}

interface DecksReport {
  decks: string[];
}

function formatDecks(decks: string[]): string {
  return decks.length === 0 ? t("cli.decks.empty") : decks.join("\n");
}

export function decksCliFlags(): CliFlags {
  return {
    [formatFlag]: {
      description: t("cli.decks.format"),
      value: "<text|json>",
    },
  };
}

export function createDecksCliHandler(deps: DecksCliDeps): CliHandler {
  return withCliErrors(async (params) => {
    const format = requestedFormat(params, "cli.decks.invalidFormat");
    const decks = [...(await deps.anki.getDeckNames())].sort((first, second) =>
      first.localeCompare(second),
    );
    const report: DecksReport = { decks };
    return format === "json" ? jsonSuccess(report) : formatDecks(decks);
  });
}
