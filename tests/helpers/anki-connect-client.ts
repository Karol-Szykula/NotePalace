const requestApiVersion = 6;
const apiTimeoutMs = 5_000;

interface RpcResponse<T> {
  readonly error: string | null;
  readonly result: T;
}

export interface CardTemplate {
  readonly Back: string;
  readonly Front: string;
  readonly Name: string;
}

export interface NewModel {
  readonly cardTemplates: readonly CardTemplate[];
  readonly css: string;
  readonly inOrderFields: readonly string[];
  readonly isCloze: boolean;
  readonly modelName: string;
}

export interface NewNote {
  readonly deckName: string;
  readonly fields: Record<string, string>;
  readonly modelName: string;
  readonly options?: { readonly allowDuplicate: boolean };
  readonly tags?: readonly string[];
}

interface NoteField {
  readonly order: number;
  readonly value: string;
}

export interface NoteInfo {
  readonly fields: Record<string, NoteField>;
  readonly modelName: string;
  readonly mod?: number;
  readonly noteId: number;
  readonly tags: string[];
}

export class AnkiConnect {
  readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  addNotes(notes: readonly NewNote[]): Promise<(number | null)[]> {
    return this.invoke<(number | null)[]>("addNotes", { notes });
  }

  createDeck(deck: string): Promise<number> {
    return this.invoke<number>("createDeck", { deck });
  }

  createModel(model: NewModel): Promise<number | null> {
    return this.invoke<number | null>("createModel", { ...model });
  }

  deckNames(): Promise<string[]> {
    return this.invoke<string[]>("deckNames");
  }

  deleteDecks(decks: readonly string[]): Promise<void> {
    return this.invoke<void>("deleteDecks", { cardsToo: true, decks });
  }

  exitApplication(): Promise<void> {
    return this.invoke<void>("guiExitAnki");
  }

  findNotes(query: string): Promise<number[]> {
    return this.invoke<number[]>("findNotes", { query });
  }

  modelFieldNames(modelName: string): Promise<string[]> {
    return this.invoke<string[]>("modelFieldNames", { modelName });
  }

  deleteMediaFile(filename: string): Promise<void> {
    return this.invoke<void>("deleteMediaFile", { filename });
  }

  mediaFileNames(pattern: string): Promise<string[]> {
    return this.invoke<string[]>("getMediaFilesNames", { pattern });
  }

  modelNames(): Promise<string[]> {
    return this.invoke<string[]>("modelNames");
  }

  notesInfo(notes: readonly number[]): Promise<NoteInfo[]> {
    return this.invoke<NoteInfo[]>("notesInfo", { notes });
  }

  retrieveMediaFile(filename: string): Promise<string | false> {
    return this.invoke<string | false>("retrieveMediaFile", { filename });
  }

  storeMediaFile(filename: string, data: string): Promise<string> {
    return this.invoke<string>("storeMediaFile", { data, filename });
  }

  updateNoteFields(note: {
    readonly fields: Record<string, string>;
    readonly id: number;
  }): Promise<void> {
    return this.invoke<void>("updateNoteFields", { note });
  }

  version(): Promise<number> {
    return this.invoke<number>("version");
  }

  private async invoke<T>(
    action: string,
    params: Record<string, unknown> = {},
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.url, {
        body: JSON.stringify({ action, params, version: requestApiVersion }),
        method: "POST",
        signal: AbortSignal.timeout(apiTimeoutMs),
      });
    } catch (error) {
      const wrapped = new Error(
        `could not reach AnkiConnect at ${this.url}; start Anki and enable AnkiConnect (${error instanceof Error ? error.message : String(error)})`,
      ) as Error & { cause: unknown };
      wrapped.cause = error;
      throw wrapped;
    }
    if (!response.ok) {
      throw new Error(
        `AnkiConnect answered ${String(response.status)} for ${action}`,
      );
    }
    const payload = (await response.json()) as RpcResponse<T>;
    if (payload.error !== null) {
      throw new Error(`AnkiConnect rejected ${action}: ${payload.error}`);
    }
    return payload.result;
  }
}
