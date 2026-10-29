import type { MediaEntry } from "src/entities/media";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { utf8Encode } from "src/services/notes/content-hash";

export const emptyMediaHash = "empty";

const ankiMediaPattern = /<img[^>]*src="([^"]+)"[^>]*>/g;
const ankiSoundPattern = /\[sound:([^\]]+)\]/g;
const externalReferencePattern = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function isAnkiMediaReference(reference: string): boolean {
  return !externalReferencePattern.test(reference);
}

export function mediaFilenamesIn(htmlFields: string[]): string[] {
  const media: string[] = [];
  const combined = htmlFields.join("\n");
  let match: RegExpExecArray | null;
  while ((match = ankiMediaPattern.exec(combined)) !== null) {
    const image = match[1];
    if (
      image !== undefined &&
      isAnkiMediaReference(image) &&
      !media.includes(image)
    ) {
      media.push(image);
    }
  }
  while ((match = ankiSoundPattern.exec(combined)) !== null) {
    const sound = match[1];
    if (sound !== undefined && !media.includes(sound)) {
      media.push(sound);
    }
  }
  return media;
}

export interface MediaDigest {
  readonly digest: string;
  readonly name: string;
}

/**
 * One hash for the files a note references, independent of the order they were
 * collected in and of where they live. A note with no media hashes to
 * `emptyMediaHash`, so "no files" and "files that changed" stay distinguishable.
 * Digests are the input, so a caller that has already hashed a file in this run
 * does not hash it again for the next note.
 */
export async function combineMediaDigests(
  digests: readonly MediaDigest[],
): Promise<string> {
  if (digests.length === 0) {
    return emptyMediaHash;
  }
  const sorted = [...digests].sort(byName);
  return digestHex(
    utf8Encode(
      sorted.map((entry) => `${entry.name}\n${entry.digest}`).join("\n"),
    ),
  );
}

export async function combineMediaHash(
  entries: readonly MediaEntry[],
): Promise<string> {
  const digests: MediaDigest[] = [];
  for (const entry of entries) {
    digests.push({ digest: await digestBytes(entry.bytes), name: entry.name });
  }
  return await combineMediaDigests(digests);
}

export function noteMediaNames(note: AnkiNoteInfo): string[] {
  return mediaFilenamesIn(
    Object.values(note.fields).map((field) => field.value),
  );
}

export async function digestBytes(bytes: ArrayBuffer): Promise<string> {
  return await digestHex(bytes);
}

function byName(first: { name: string }, second: { name: string }): number {
  if (first.name === second.name) {
    return 0;
  }
  return first.name < second.name ? -1 : 1;
}

async function digestHex(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
