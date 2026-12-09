import type { NoteFormData } from "src/entities/note-form-data";

export interface SaveQueueParams {
  readonly onError: () => void;
  readonly onSaved: () => void;
  readonly save: (data: NoteFormData) => Promise<NoteFormData | null>;
}

export class SaveQueue {
  private isSaving = false;
  private readonly onError: () => void;
  private readonly onSaved: () => void;
  private pending: NoteFormData | null = null;
  private readonly save: (data: NoteFormData) => Promise<NoteFormData | null>;

  constructor(params: SaveQueueParams) {
    this.onError = params.onError;
    this.onSaved = params.onSaved;
    this.save = params.save;
  }

  queue(data: NoteFormData): void {
    this.pending = data;
    if (!this.isSaving) {
      this.run();
    }
  }

  private run(): void {
    const next = this.pending;
    if (next === null || this.isSaving) {
      return;
    }
    this.pending = null;
    this.isSaving = true;
    void this.save(next)
      .then((saved) => {
        if (saved === null) {
          this.onError();
          return;
        }
        if (this.pending === null) {
          this.onSaved();
        }
      })
      .catch(() => {
        this.onError();
      })
      .finally(() => {
        this.isSaving = false;
        if (this.pending !== null) {
          this.run();
        }
      });
  }
}
