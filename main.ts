import { addIcon, MarkdownRenderer, Plugin } from "obsidian";
import type { ISettings } from "src/conf/settings";
import { normalizeSettings } from "src/conf/normalize-settings";
import { t } from "src/i18n";
import { SettingsTab } from "src/gui/settings-tab";
import { Anki } from "src/services/anki/anki";
import { logger } from "src/services/logger";
import { notepalaceIcon, noteFormLanguage } from "src/conf/constants";
import { createNoteFormHandler } from "src/gui/note-form/processor";
import { SyncDialogModal } from "src/gui/sync-dialog/SyncDialogModal";
import { registerNoteFormAutoPreview } from "src/gui/note-form/auto-preview";
import { registerCliCommands } from "src/services/commands/register";
import { planSync } from "src/services/commands/sync";
import { applySync } from "src/services/commands/sync/apply";
import { registerSyncCommands } from "src/services/commands/sync/commands";
import { registerNoteFormCommands } from "src/gui/note-form/commands";
import { discoverModel } from "src/services/notes/fields";
import { packsForModels, savePacks } from "src/services/notes/packs";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import { watchNoteDeletions } from "src/services/vault/deletions";

export default class NotePalace extends Plugin {
  private ankiInstance: Anki | null = null;
  override settings!: ISettings;

  get anki(): Anki {
    if (this.ankiInstance === null) {
      throw new Error("the Anki transport is read before the settings load");
    }
    return this.ankiInstance;
  }

  override async onload() {
    addIcon("notepalace", notepalaceIcon);

    this.settings = normalizeSettings(await this.loadData());
    this.ankiInstance = new Anki(this.settings.ankiConnectUrl);

    this.addSettingTab(new SettingsTab(this.app, this));
    this.addRibbonIcon(notepalaceIcon, t("syncDialog.title"), () => {
      this.openSyncDialog();
    });

    this.registerNoteFormRendering();
    this.registerDeletionTracking();
    registerSyncCommands(this);
    registerCliCommands(this);
    registerNoteFormCommands(this);
    this.startAnkiStatusPolling(this.anki, this.addStatusBarItem());
  }

  openSyncDialog(): void {
    new SyncDialogModal(this.app, {
      apply: async (plan, decisions, isDeletionConfirmed) => {
        const report = await applySync(
          {
            anki: this.anki,
            settings: this.settings,
            vault: this.app.vault,
            yaml: obsidianYamlEngine,
          },
          plan,
          { decisions, isDeletionConfirmed },
        );
        await this.saveData(this.settings);
        return report;
      },
      mappingModels: async (blocked) =>
        Promise.all(
          blocked.map(async (blockedModel) => {
            const discovered = await discoverModel(
              this.anki,
              blockedModel.modelName,
            );
            return {
              count: blockedModel.count,
              fields: discovered.fields,
              id: blockedModel.modelName,
              modelName: blockedModel.modelName,
              sampleValues: discovered.sampleValues,
            };
          }),
        ),
      plan: (onScanned) =>
        planSync(
          this.anki,
          this.app.vault,
          this.settings,
          undefined,
          onScanned,
        ),
      saveMappings: async (models, mappings) => {
        await savePacks(this.app.vault, packsForModels(models, mappings));
      },
    }).open();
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
