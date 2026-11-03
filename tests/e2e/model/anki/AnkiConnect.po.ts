const requestApiVersion = 6;
const apiTimeoutMs = 5_000;

interface RpcResponse<T> {
  readonly error: string | null;
  readonly result: T;
}

export class AnkiConnect {
  private readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  deckNames(): Promise<string[]> {
    return this.invoke<string[]>("deckNames");
  }

  exitApplication(): Promise<void> {
    return this.invoke<void>("guiExitAnki");
  }

  version(): Promise<number> {
    return this.invoke<number>("version");
  }

  private async invoke<T>(
    action: string,
    params: Record<string, unknown> = {},
  ): Promise<T> {
    const response = await fetch(this.url, {
      body: JSON.stringify({ action, params, version: requestApiVersion }),
      method: "POST",
      signal: AbortSignal.timeout(apiTimeoutMs),
    });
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
