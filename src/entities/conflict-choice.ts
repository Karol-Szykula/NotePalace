export type ConflictChoice = "pull" | "push" | "skip";

export type ConflictDecisions = Readonly<Record<number, ConflictChoice>>;
