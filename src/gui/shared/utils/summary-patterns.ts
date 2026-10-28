import { resolveMessage, type MessageKey } from "src/i18n/messages";

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function messagePattern(key: MessageKey, paramPattern = "\\d+"): RegExp {
  const template = resolveMessage("en", key);
  const escaped = escapeRegex(template);
  return new RegExp(escaped.replace(/\\{[a-zA-Z]+\\}/g, paramPattern));
}

export const mappedFieldsPattern = messagePattern(
  "fieldMapping.title",
  '[^"]+',
);
