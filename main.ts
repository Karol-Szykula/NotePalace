import { addIcon, MarkdownRenderer, Notice, Plugin } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { normalizeSettings } from "src/conf/normalize-settings";
import { t } from "src/i18n";
import { SettingsTab } from "src/gui/settings-tab";
import { Anki } from "src/services/anki/anki";
import { logger } from "src/services/logger";
import { describeUnknown } from "src/services/anki/anki";
import {
  notepalaceIcon,
  noteFormLanguage,
  noticeTimeout,
} from "src/conf/constants";
import { createNoteFormHandler } from "src/gui/note-form/processor";
import { registerNoteFormAutoPreview } from "src/gui/note-form/auto-preview";
import { registerCliCommands } from "src/services/commands/register";
import { registerTransferCommands } from "src/gui/note-transfer-wizard/commands";
import { registerNoteFormCommands } from "src/gui/note-form/commands";
import {
  forgetRecordsWithoutFiles,
  formatPurgeLedgerReport,
} from "src/services/vault/records";
import { watchNoteDeletions } from "src/services/vault/deletions";

export default class NotePalace extends Plugin {
  readonly anki = new Anki();
  override settings!: ISettings;

  override async onload() {
    addIcon("notepalace", notepalaceIcon);

    this.settings = normalizeSettings(await this.loadData());

    this.addSettingTab(new SettingsTab(this.app, this));

    this.registerNoteFormRendering();
    this.registerDeletionTracking();
    registerTransferCommands(this);
    this.registerPurgeLedgerCommand();
    registerCliCommands(this);
    registerNoteFormCommands(this);
    this.startAnkiStatusPolling(this.anki, this.addStatusBarItem());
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
