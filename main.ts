import {
  addIcon,
  MarkdownRenderer,
  MarkdownView,
  Notice,
  Plugin,
} from "obsidian";
import type { ISettings } from "src/conf/settings";
import type { ConflictDecisions } from "src/entities/conflict-choice";
import { normalizeSettings } from "src/conf/normalize-settings";
import { t } from "src/i18n";
import { SettingsTab } from "src/gui/settings-tab";
import { Anki } from "src/services/anki/anki";
import { logger } from "src/services/logger";
import { notepalaceIcon, noteFormLanguage } from "src/conf/constants";
import { createNoteFormHandler } from "src/gui/note-form/processor";
import { NoteFormEditorHost } from "src/gui/note-form/editor-host";
import { mountNoteFormEditor } from "src/gui/note-form/mountNoteFormEditor";
import { SyncDialogModal } from "src/gui/sync-dialog/SyncDialogModal";
import { registerNoteFormAutoPreview } from "src/gui/note-form/auto-preview";
import { registerCliCommands } from "src/services/commands/register";
import { planSync } from "src/services/commands/sync";
import {
  applySyncRun,
  type SyncApplyResult,
} from "src/services/commands/sync/apply";
import type { SyncApplyControl } from "src/services/commands/sync/apply-control";
import { applyTotalFor } from "src/services/commands/sync/decisions";
import { syncResultText } from "src/services/commands/sync/status-text";
import type { SyncDialogActions } from "src/gui/sync-dialog/SyncDialogHost";
import type { SyncPlan } from "src/services/commands/sync/contract";
import { registerSyncCommands } from "src/services/commands/sync/commands";
import { registerNoteFormCommands } from "src/gui/note-form/commands";
import { discoverModel } from "src/services/notes/fields";
import { packsForModels, savePacks } from "src/services/notes/packs";
import { obsidianYamlEngine } from "src/services/yaml-engine";
import { watchNoteDeletions } from "src/services/vault/deletions";
import { describeError } from "src/utils";

const syncStatusClass = "notepalace-sync-status";

export default class NotePalace extends Plugin {
  private ankiInstance: Anki | null = null;
  private lastRun: {
    readonly result: SyncApplyResult;
    readonly total: number;
  } | null = null;
  private lastRunFailed = false;
  private syncDialog: SyncDialogModal | null = null;
  private syncStatusItem: HTMLElement | null = null;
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

    const editorHost = new NoteFormEditorHost();
    mountNoteFormEditor(editorHost);
    this.register(() => {
      editorHost.destroy();
    });
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        const activePath =
          this.app.workspace.getActiveViewOfType(MarkdownView)?.file?.path;
        editorHost.closeUnlessForm(activePath);
      }),
    );
    this.registerNoteFormRendering(editorHost);
    this.registerDeletionTracking();
    registerSyncCommands(this);
    registerCliCommands(this);
    registerNoteFormCommands(this);
    this.startAnkiStatusPolling(this.anki, this.addStatusBarItem());
    this.syncStatusItem = this.addStatusBarItem();
    this.syncStatusItem.classList.add(syncStatusClass);
    this.registerDomEvent(this.syncStatusItem, "click", () => {
      this.openLastRunReport();
    });
  }

  openSyncDialog(): void {
    const modal = new SyncDialogModal(this.app, this.syncDialogActions(), {
      onClosed: () => {
        this.syncDialog = null;
      },
    });
    this.syncDialog = modal;
    modal.open();
  }

  private openLastRunReport(): void {
    if (this.syncDialog !== null) {
      return;
    }
    if (this.lastRunFailed) {
      this.openSyncDialog();
      return;
    }
    const lastRun = this.lastRun;
    if (lastRun === null) {
      return;
    }
    const modal = new SyncDialogModal(this.app, this.syncDialogActions(), {
      onClosed: () => {
        this.syncDialog = null;
      },
      report: lastRun,
    });
    this.syncDialog = modal;
    modal.open();
  }

  private syncDialogActions(): SyncDialogActions {
    return {
      apply: (plan, decisions, isDeletionConfirmed, control) =>
        this.applySyncDialog(plan, decisions, isDeletionConfirmed, control),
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
    };
  }

  private async applySyncDialog(
    plan: SyncPlan,
    decisions: ConflictDecisions,
    isDeletionConfirmed: boolean,
    control: SyncApplyControl,
  ): Promise<SyncApplyResult> {
    const total = applyTotalFor(plan, decisions, isDeletionConfirmed);
    const applyControl: SyncApplyControl = {
      ...control,
      onProgress: (progress) => {
        this.syncStatusItem?.setText(
          t("syncDialog.syncing", {
            applied: progress.applied,
            total: progress.total,
          }),
        );
        control.onProgress?.(progress);
      },
    };
    try {
      const result: SyncApplyResult = await applySyncRun(
        {
          anki: this.anki,
          settings: this.settings,
          vault: this.app.vault,
          yaml: obsidianYamlEngine,
        },
        plan,
        { control: applyControl, decisions, isDeletionConfirmed },
      );
      this.lastRun = { result, total };
      this.lastRunFailed = false;
      this.syncStatusItem?.setText(syncResultText(result, total));
      return result;
    } catch (error) {
      this.lastRun = null;
      this.lastRunFailed = true;
      this.syncStatusItem?.setText(t("syncDialog.applyFailed"));
      throw error;
    } finally {
      await this.saveData(this.settings).catch((error: unknown) => {
        logger.error("saving settings after sync failed", error);
        new Notice(
          t("notice.settingsSaveFailed", { reason: describeError(error) }),
        );
      });
    }
  }

  private registerNoteFormRendering(editorHost: NoteFormEditorHost): void {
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
        editorHost,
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
    const poll = async (): Promise<void> => {
      const isAnkiAvailable = await anki.ping().then(
        () => true,
        () => false,
      );
      statusBar.setText(isAnkiAvailable ? t("status.anki") : "");
    };
    this.registerInterval(
      window.setInterval(() => {
        void poll();
      }, 15 * 1000),
    );
  }

  override onunload(): void {
    void this.saveData(this.settings).catch((error: unknown) => {
      logger.error("saving settings on unload failed", error);
    });
  }
}
