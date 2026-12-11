import type { Locator, Page } from "@playwright/test";
import { NoteFormView } from "../notepalace/NoteFormView.po";
import { SyncDialog } from "../notepalace/SyncDialog.po";

interface ObsidianWindow {
  readonly app: {
    readonly commands: {
      executeCommandById: (id: string) => boolean;
    };
    readonly workspace: {
      readonly duplicateLeaf: (
        leaf: unknown,
        direction: "horizontal" | "vertical",
      ) => Promise<unknown>;
      readonly getLeavesOfType: (viewType: string) => Array<{
        detach: () => void;
      }>;
    };
  };
}

interface FocusSample {
  connected: boolean;
  focused: boolean;
}

interface SamplerWindow {
  __noteFormSamples?: FocusSample[];
  __stopNoteFormSamples?: () => void;
}

interface PresenceSample {
  connected: boolean;
}

interface PresenceSamplerWindow {
  __noteFormPresenceSamples?: PresenceSample[];
  __stopNoteFormPresenceSampling?: () => void;
}

export class ObsidianApp {
  readonly noteForm: NoteFormView;
  readonly syncDialog: SyncDialog;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.noteForm = new NoteFormView(
      page,
      page.locator(".note-form").filter({ visible: true }),
    );
    this.syncDialog = new SyncDialog(page);
  }

  get activeTab(): Locator {
    return this.page.locator(".workspace-tab-header.mod-active");
  }

  get syncStatus(): Locator {
    return this.page.locator(".notepalace-sync-status");
  }

  get readingView(): Locator {
    return this.page.locator(".markdown-preview-view");
  }

  async readingScroll(): Promise<{
    readonly clientHeight: number;
    readonly scrollHeight: number;
    readonly scrollTop: number;
  }> {
    return await this.readingView.evaluate((view) => ({
      clientHeight: view.clientHeight,
      scrollHeight: view.scrollHeight,
      scrollTop: view.scrollTop,
    }));
  }

  async wheelOver(target: Locator, deltaY: number): Promise<void> {
    await target.hover();
    await this.page.mouse.wheel(0, deltaY);
  }

  async openNote(title: string): Promise<void> {
    await this.page
      .locator(".nav-file-title")
      .getByText(title, { exact: true })
      .click();
  }

  async closeNote(): Promise<void> {
    await this.page.evaluate(() => {
      const host = window as unknown as ObsidianWindow;
      host.app.workspace.getLeavesOfType("markdown")[0]?.detach();
    });
  }

  async splitNote(): Promise<void> {
    await this.page.evaluate(async () => {
      const host = window as unknown as ObsidianWindow;
      const leaf = host.app.workspace.getLeavesOfType("markdown")[0];
      if (leaf === undefined) {
        throw new Error("no markdown pane to split");
      }
      await host.app.workspace.duplicateLeaf(leaf, "vertical");
    });
  }

  async runCommand(id: string): Promise<void> {
    const executed = await this.page.evaluate((commandId) => {
      const host = window as unknown as ObsidianWindow;
      return host.app.commands.executeCommandById(commandId);
    }, id);
    if (!executed) {
      throw new Error(`no command with id ${id}`);
    }
  }

  async startFocusSampling(selector: string): Promise<void> {
    await this.page.evaluate((target) => {
      const host = window as unknown as SamplerWindow;
      const samples: FocusSample[] = [];
      let hasElement = false;
      let isRunning = true;
      const sample = (): void => {
        const element = document.querySelector(target);
        if (element === null && !hasElement) {
          if (isRunning) {
            requestAnimationFrame(sample);
          }
          return;
        }
        hasElement = true;
        samples.push({
          connected: element !== null,
          focused: element !== null && document.activeElement === element,
        });
        if (isRunning) {
          requestAnimationFrame(sample);
        }
      };
      host.__noteFormSamples = samples;
      host.__stopNoteFormSamples = () => {
        isRunning = false;
      };
      requestAnimationFrame(sample);
    }, selector);
  }

  async stopFocusSampling(): Promise<FocusSample[]> {
    return await this.page.evaluate(() => {
      const host = window as unknown as SamplerWindow;
      host.__stopNoteFormSamples?.();
      return host.__noteFormSamples ?? [];
    });
  }

  async startPresenceSampling(selector: string): Promise<void> {
    await this.page.evaluate((target) => {
      const host = window as unknown as PresenceSamplerWindow;
      const samples: PresenceSample[] = [];
      let hasElement = false;
      let isRunning = true;
      const sample = (): void => {
        const element = document.querySelector(target);
        if (element === null && !hasElement) {
          if (isRunning) {
            requestAnimationFrame(sample);
          }
          return;
        }
        hasElement = true;
        samples.push({ connected: element !== null });
        if (isRunning) {
          requestAnimationFrame(sample);
        }
      };
      host.__noteFormPresenceSamples = samples;
      host.__stopNoteFormPresenceSampling = () => {
        isRunning = false;
      };
      requestAnimationFrame(sample);
    }, selector);
  }

  async stopPresenceSampling(): Promise<PresenceSample[]> {
    return await this.page.evaluate(() => {
      const host = window as unknown as PresenceSamplerWindow;
      host.__stopNoteFormPresenceSampling?.();
      return host.__noteFormPresenceSamples ?? [];
    });
  }

  async clickRibbon(label: string): Promise<void> {
    await this.page
      .locator(`.side-dock-ribbon-action[aria-label="${label}"]`)
      .click();
  }
}
