import type { Anki } from "src/services/anki/anki";
import { decodeBase64 } from "src/services/vault/media";
import { mediaHashMaxBytes, type MediaEntry } from "src/entities/media";

export type MediaCache = Map<string, string | null>;

export async function ankiMediaEntries(
  anki: Anki,
  names: readonly string[],
  cache: MediaCache,
): Promise<MediaEntry[] | null> {
  const entries: MediaEntry[] = [];
  for (const name of names) {
    const encoded = await cachedMediaFile(anki, name, cache);
    if (encoded === null) {
      continue;
    }
    if (encodedBytes(encoded) > mediaHashMaxBytes) {
      return null;
    }
    const bytes = decodeBase64(encoded);
    entries.push({ bytes, name });
  }
  return entries;
}

function encodedBytes(base64: string): number {
  const padding = base64Padding(base64);
  return (base64.length * 3) / 4 - padding;
}

function base64Padding(base64: string): number {
  if (base64.endsWith("==")) {
    return 2;
  }
  return base64.endsWith("=") ? 1 : 0;
}

async function cachedMediaFile(
  anki: Anki,
  name: string,
  cache: MediaCache,
): Promise<string | null> {
  const cached = cache.get(name);
  if (cached !== undefined) {
    return cached;
  }
  const encoded = await anki.retrieveMediaFile(name);
  cache.set(name, encoded);
  return encoded;
}
