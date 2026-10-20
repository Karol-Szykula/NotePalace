/**
 * @jest-environment jsdom
 *
 * CLI registration exposes the whole terminal command surface in one place:
 * import, export, sync, status and decks.
 */
import "obsidian-test-mocks/jest-setup";
import type { CliFlags, CliHandler } from "obsidian";
import { registerCliCommands } from "src/services/commands/register";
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

test("given a plugin host when CLI commands register then exposes the five command names", () => {
  // given
  const { host, registrations } = fakeHost();
  const expectedCommands = [
    "notepalace:import",
    "notepalace:export",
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
