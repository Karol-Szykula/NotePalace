import { t, type MessageKey } from "src/i18n";

export function countPart(count: number, key: MessageKey): string | undefined {
  return count > 0 ? t(key, { count }) : undefined;
}

export function reportText(
  base: readonly string[],
  optional: readonly (string | undefined)[],
  suffix = "",
): string {
  const parts = [
    ...base,
    ...optional.filter((part): part is string => part !== undefined),
  ];
  return `${parts.join(", ")}${suffix}.`;
}
