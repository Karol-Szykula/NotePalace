export interface DeckScope {
  readonly name: string;
  readonly noteIds: ReadonlySet<number>;
}

export function isDeckNameInScope(
  deckName: string,
  selectedDeck: string,
): boolean {
  if (selectedDeck === "") {
    return true;
  }
  return deckName === selectedDeck || deckName.startsWith(`${selectedDeck}::`);
}

export function isNoteInDeckScope(
  scope: DeckScope | null,
  noteId: number,
): boolean {
  return scope === null || scope.noteIds.has(noteId);
}
