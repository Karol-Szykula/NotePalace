import type { Anki } from "src/services/anki/anki";
import { decodeBase64 } from "src/services/vault/media";
import type { MediaEntry } from "src/entities/media";

export type MediaCache = Map<string, string | null>;

export async function ankiMediaEntries(
  anki: Anki,
  names: readonly string[],
  cache: MediaCache,
): Promise<MediaEntry[]> {
  const entries: MediaEntry[] = [];
  for (const name of names) {
    const encoded = await cachedMediaFile(anki, name, cache);
    if (encoded === null) {
      continue;
    }
    entries.push({ bytes: decodeBase64(encoded), name });
  }
  return entries;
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
