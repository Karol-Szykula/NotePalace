import type { MediaEntry } from "src/entities/media";
import type { AnkiNoteInfo } from "src/entities/anki-note";
import { utf8Encode } from "src/services/notes/content-hash";
import { mediaFilenamesIn } from "src/services/vault/media";

export const emptyMediaHash = "empty";

/**
 * One hash for the files a note references, independent of the order they were
 * collected in and of where they live. A note with no media hashes to
 * `emptyMediaHash`, so "no files" and "files that changed" stay distinguishable.
 */
export async function combineMediaHash(
  entries: readonly MediaEntry[],
): Promise<string> {
  if (entries.length === 0) {
    return emptyMediaHash;
  }
  const sorted = [...entries].sort(byName);
  const lines: string[] = [];
  for (const entry of sorted) {
    lines.push(`${entry.name}\n${await digestHex(entry.bytes)}`);
  }
  return digestHex(utf8Encode(lines.join("\n")));
}

function byName(first: MediaEntry, second: MediaEntry): number {
  if (first.name === second.name) {
    return 0;
  }
  return first.name < second.name ? -1 : 1;
}

export function noteMediaNames(note: AnkiNoteInfo): string[] {
  return mediaFilenamesIn(
    Object.values(note.fields).map((field) => field.value),
  );
}

async function digestHex(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
