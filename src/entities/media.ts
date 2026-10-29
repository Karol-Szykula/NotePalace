export interface MediaEntry {
  readonly bytes: ArrayBuffer;
  readonly name: string;
}

export const mediaHashMaxBytes = 10 * 1024 * 1024;
