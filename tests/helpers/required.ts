export function required<T>(value: T | null | undefined, what = "value"): T {
  if (value === undefined || value === null) {
    throw new Error(`Test fixture is missing ${what}`);
  }
  return value;
}
