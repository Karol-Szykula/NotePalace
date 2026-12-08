export function trimDashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === "-") {
    start += 1;
  }
  while (end > start && value[end - 1] === "-") {
    end -= 1;
  }
  return value.slice(start, end);
}

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const regexSpecialChars = /[.*+?^${}()|[\]\\]/g;

export function escapeRegExp(value: string): string {
  return value.replace(regexSpecialChars, "\\$&");
}
