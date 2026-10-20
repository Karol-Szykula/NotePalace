import { addIcon, MarkdownRenderer, Notice, Plugin } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { normalizeSettings } from "src/conf/normalize-settings";
import { t } from "src/i18n";
import { SettingsTab } from "src/gui/settings-tab";
import { NotesImportModal } from "src/gui/note-transfer-wizard/import/notes-import-modal";
import { NotesExportModal } from "src/gui/note-transfer-wizard/export/notes-export-modal";
import { Anki } from "src/services/anki/anki";
import { logger } from "src/services/logger";
import { describeUnknown } from "src/services/anki/anki";
import {
  activeNoteScope,
  scopedScope,
  unavailableScope,
  type WizardScope,
} from "src/gui/note-transfer-wizard/shared/utils/active-note-scope";
import { existingDeckName } from "src/services/vault/paths";
import {
  clozeModelName,
  notepalaceIcon,
  noteFormLanguage,
  noticeTimeout,
} from "src/conf/constants";
import { createNoteFormHandler } from "src/gui/note-form/processor";
import { registerNoteFormAutoPreview } from "src/gui/note-form/auto-preview";
import { executeSync, formatSyncReport } from "src/services/commands/sync";
import {
  createSyncCliHandler,
  syncCliFlags,
} from "src/services/commands/sync/cli";
import {
  createImportCliHandler,
  importCliFlags,
} from "src/services/commands/import/cli";
import { createNoteFormFile, noteFormBlock } from "src/gui/note-form/commands";
import {
  forgetRecordsWithoutFiles,
  formatPurgeLedgerReport,
} from "src/services/vault/records";
import { watchNoteDeletions } from "src/services/vault/deletions";

export default class NotePalace extends Plugin {
  override settings!: ISettings;

  override async onload() {
    addIcon("notepalace", notepalaceIcon);

    const anki = new Anki();
    this.settings = normalizeSettings(await this.loadData());

    this.addSettingTab(new SettingsTab(this.app, this));

    this.registerNoteFormRendering();
    this.registerDeletionTracking();
    this.registerImportCommand();
    this.registerImportCli();
    this.registerExportCommand();
    this.registerSyncCommand();
    this.registerSyncCli();
    this.registerPurgeLedgerCommand();
    this.registerNoteFormCommands();
    this.startAnkiStatusPolling(anki, this.addStatusBarItem());
  }

  private registerNoteFormRendering(): void {
    this.registerMarkdownCodeBlockProcessor(
      noteFormLanguage,
      createNoteFormHandler(
        this.app.vault,
        (noteId) =>
          noteId === undefined
            ? undefined
            : this.settings.noteLifecycle[noteId]?.status,
        (markdown, el, sourcePath) =>
          MarkdownRenderer.render(
            this.app,
            markdown,
            el,
            sourcePath,
            this,
          ).catch((error: unknown) => {
            logger.error("rendering a note-form field failed", error);
            throw error;
          }),
      ),
    );
    registerNoteFormAutoPreview(this);
  }

  private registerDeletionTracking(): void {
    const watch = watchNoteDeletions(this.app.vault, this.settings, () => {
      void this.saveData(this.settings);
    });
    this.register(() => {
      watch.dispose();
    });
    void watch.prime();
  }

  private registerImportCommand(): void {
    this.addCommand({
      id: "import-deck-from-anki",
      name: t("commandNames.importDeck"),
      callback: () => {
        void this.openImportWizard();
      },
    });
  }

  private registerImportCli(): void {
    this.registerCliHandler(
      "notepalace:import",
      t("cli.import.description"),
      importCliFlags(),
      createImportCliHandler({
        anki: new Anki(),
        save: () => this.saveData(this.settings),
        settings: this.settings,
        vault: this.app.vault,
      }),
    );
  }

  private async openImportWizard(): Promise<void> {
    if (!(await this.ensureAnkiReachable())) {
      return;
    }
    const activeScope = await this.importScope();
    new NotesImportModal(
      this.app,
      this.settings,
      () => this.saveData(this.settings),
      activeScope,
    )
      .setTitle(t("commandNames.importDeck"))
      .open();
  }

  private async importScope(): Promise<WizardScope> {
    try {
      const scope = await activeNoteScope(this.app);
      if (scope === null) {
        return unavailableScope();
      }
      const deckName = existingDeckName(
        await new Anki().getDeckNames(),
        scope.deckName,
      );
      return deckName === null
        ? unavailableScope()
        : scopedScope(deckName, scope);
    } catch (error) {
      logger.error("resolving the active note scope failed", error);
      return unavailableScope();
    }
  }

  private registerExportCommand(): void {
    this.addCommand({
      id: "export-deck-to-anki",
      name: t("commandNames.exportDeck"),
      callback: () => {
        void this.openExportWizard();
      },
    });
  }

  private async openExportWizard(): Promise<void> {
    if (!(await this.ensureAnkiReachable())) {
      return;
    }
    const activeScope = await this.exportScope();
    new NotesExportModal(
      this.app,
      this.settings,
      () => this.saveData(this.settings),
      activeScope,
    )
      .setTitle(t("commandNames.exportDeck"))
      .open();
  }

  private async exportScope(): Promise<WizardScope> {
    try {
      const scope = await activeNoteScope(
        this.app,
        this.settings.ignoredDirectories,
      );
      return scope === null
        ? unavailableScope()
        : scopedScope(scope.deckName, scope);
    } catch (error) {
      logger.error("resolving the active note scope failed", error);
      return unavailableScope();
    }
  }

  private registerSyncCommand(): void {
    this.addCommand({
      id: "sync-with-anki",
      name: t("commandNames.sync"),
      callback: () => {
        void this.runSync();
      },
    });
  }

  private registerSyncCli(): void {
    this.registerCliHandler(
      "notepalace:sync",
      t("cli.sync.description"),
      syncCliFlags(),
      createSyncCliHandler({
        anki: new Anki(),
        save: () => this.saveData(this.settings),
        settings: this.settings,
        vault: this.app.vault,
      }),
    );
  }

  private async ensureAnkiReachable(): Promise<boolean> {
    try {
      await new Anki().ping();
      return true;
    } catch {
      new Notice(t("errors.ankiNotConnected"), noticeTimeout);
      return false;
    }
  }

  private async runSync(): Promise<void> {
    const snapshots = this.settings.deckImportSnapshots;
    if (Object.keys(snapshots).length === 0) {
      new Notice(t("notice.noImportYet"), noticeTimeout);
      return;
    }
    if (!(await this.ensureAnkiReachable())) {
      return;
    }
    try {
      const report = await executeSync(
        new Anki(),
        this.app.vault,
        this.settings,
      );
      await this.saveData(this.settings);
      new Notice(formatSyncReport(report), noticeTimeout);
    } catch (error) {
      new Notice(
        t("notice.syncFailed", { error: describeUnknown(error) }),
        noticeTimeout,
      );
    }
  }

  private registerPurgeLedgerCommand(): void {
    this.addCommand({
      id: "purge-ledger",
      name: t("commandNames.purgeLedger"),
      callback: () => {
        void this.runPurgeLedger();
      },
    });
  }

  private async runPurgeLedger(): Promise<void> {
    try {
      const report = await forgetRecordsWithoutFiles(
        this.app.vault,
        this.settings,
      );
      await this.saveData(this.settings);
      new Notice(formatPurgeLedgerReport(report), noticeTimeout);
    } catch (error) {
      new Notice(
        t("notice.purgeFailed", { error: describeUnknown(error) }),
        noticeTimeout,
      );
    }
  }

  private registerNoteFormCommands(): void {
    this.addCommand({
      id: "insert-note-form",
      name: t("commandNames.insertNoteForm"),
      editorCallback: (editor) => {
        editor.replaceSelection(noteFormBlock());
      },
    });
    this.addCommand({
      id: "new-note-form-file",
      name: t("commandNames.newNoteFile"),
      callback: () => {
        void createNoteFormFile(this.app);
      },
    });
    this.addCommand({
      id: "new-cloze-note-file",
      name: t("commandNames.newClozeNoteFile"),
      callback: () => {
        void createNoteFormFile(this.app, clozeModelName);
      },
    });
  }

  private startAnkiStatusPolling(anki: Anki, statusBar: HTMLElement): void {
    this.registerInterval(
      window.setInterval(() => {
        void anki
          .ping()
          .then(() => statusBar.setText(t("status.anki")))
          .catch(() => statusBar.setText(""));
      }, 15 * 1000),
    );
  }

  override onunload(): void {
    void this.saveData(this.settings).catch((error: unknown) => {
      logger.error("saving settings on unload failed", error);
    });
  }
}
