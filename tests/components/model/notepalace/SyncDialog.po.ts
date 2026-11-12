import type { Locator } from "@playwright/test";

export function syncDialog(root: Locator) {
  return {
    close: () => root.getByRole("button", { name: "Close" }),
    mapFields: () => root.getByRole("button", { name: "Map fields" }),
    model: (name: string) => root.getByText(name, { exact: true }),
    note: (title: string) => root.getByText(title, { exact: true }),
    section: (name: string) => root.getByText(name, { exact: true }),
    text: (value: string) => root.getByText(value),
    title: () => root.getByRole("heading", { level: 2 }),
  };
}
