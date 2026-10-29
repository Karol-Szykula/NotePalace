import type { Anki } from "src/services/anki/anki";
import { decodeBase64, mediaHashMaxBytes } from "src/entities/media";
import { digestBytes, type MediaDigest } from "src/services/notes/media-hash";

export type MediaCache = Map<string, string | null>;

export interface AnkiMediaLookup {
  readonly anki: Anki;
  readonly digests: Map<string, string>;
  readonly encoded: MediaCache;
  readonly names: readonly string[];
}

export async function ankiMediaDigests(
  lookup: AnkiMediaLookup,
): Promise<MediaDigest[] | null> {
  const { anki, digests, encoded, names } = lookup;
  const result: MediaDigest[] = [];
  for (const name of names) {
    const cached = digests.get(name);
    if (cached !== undefined) {
      result.push({ digest: cached, name });
      continue;
    }
    const payload = await cachedMediaFile(anki, name, encoded);
    if (payload === null) {
      continue;
    }
    if (encodedBytes(payload) > mediaHashMaxBytes) {
      return null;
    }
    const digest = await digestBytes(decodeBase64(payload));
    digests.set(name, digest);
    result.push({ digest, name });
  }
  return result;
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
