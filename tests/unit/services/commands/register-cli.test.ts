/**
 * @jest-environment jsdom
 *
 * CLI registration exposes the whole terminal command surface in one place:
 * sync, status and decks.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliFlags, CliHandler } from "obsidian";
import { registerCliCommands } from "src/services/commands/register";
import { Anki } from "src/services/anki/anki";
import { createSettings } from "../../../helpers/settings";
import { vaultWith } from "../../../helpers/vault-with";

interface Registration {
  command: string;
  description: string;
  flags: CliFlags;
  handler: CliHandler;
}

function fakeHost() {
  const registrations: Registration[] = [];
  return {
    host: {
      anki: new Anki(),
      app: { vault: vaultWith({}) },
      registerCliHandler: (
        command: string,
        description: string,
        flags: CliFlags,
        handler: CliHandler,
      ): void => {
        registrations.push({ command, description, flags, handler });
      },
      saveData: jest.fn(async (): Promise<void> => undefined),
      settings: createSettings(),
    },
    registrations,
  };
}

test("given a plugin host when CLI commands register then exposes the three command names", () => {
  // given
  const { host, registrations } = fakeHost();
  const expectedCommands = [
    "notepalace:sync",
    "notepalace:status",
    "notepalace:decks",
  ];

  // when
  registerCliCommands(host);

  // then
  expect(registrations.map((entry) => entry.command)).toEqual(expectedCommands);
  expect(registrations.every((entry) => entry.description !== "")).toBe(true);
});

test("given registered CLI commands when their flags are read then every flag reaches help", () => {
  // given
  const { host, registrations } = fakeHost();
  const expectedFlags = [["dry-run", "format"], ["format"], ["format"]];
  // when
  registerCliCommands(host);

  // then
  const descriptions = registrations.flatMap((entry) =>
    Object.values(entry.flags).map((flag) => flag.description),
  );
  expect(registrations.map((entry) => Object.keys(entry.flags).sort())).toEqual(
    expectedFlags,
  );
  expect(descriptions.every((description) => description.length > 0)).toBe(
    true,
  );
});
