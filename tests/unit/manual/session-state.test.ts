/**
 * The manual session arguments and the process scan decide what the command
 * owns; cleanup must never touch a process outside its session root.
 */
import path from "node:path";
import { ManualUsageError } from "../../manual/lib/fixtures";
import {
  parseManualArgs,
  processIdsForSession,
  processStateFromStat,
  sessionRootFor,
} from "../../manual/lib/session-state";

test("given no arguments when parsed then all scenarios and no keep are selected", () => {
  // when
  const args = parseManualArgs([]);

  // then
  expect(args).toEqual({ isKeep: false });
});

test("given a scenario and keep when parsed then both are kept", () => {
  // given
  const raw = ["mapping", "--keep"];

  // when
  const args = parseManualArgs(raw);

  // then
  expect(args).toEqual({ isKeep: true, selector: "mapping" });
});

test("given two scenarios when parsed then it is rejected", () => {
  // given
  const raw = ["mapping", "conflict"];

  // when
  const parse = () => parseManualArgs(raw);

  // then
  expect(parse).toThrow(ManualUsageError);
});

test("given an unknown option when parsed then it is rejected", () => {
  // given
  const raw = ["--reset"];

  // when
  const parse = () => parseManualArgs(raw);

  // then
  expect(parse).toThrow("unknown option --reset");
});

test("given session and personal processes when filtered then only the session launchers remain", () => {
  // given
  const root = "/repo/node_modules/.cache/manual/session";
  const cmdlines = new Map<number, readonly string[]>([
    [101, ["anki", "-b", `${root}/anki`]],
    [102, ["anki", "-b", "/home/me/.local/share/Anki2"]],
    [
      103,
      ["obsidian", `--user-data-dir=${root}/vault-root/obsidian`, "/tmp/vault"],
    ],
    [104, ["mpv", `--config-dir=${root}/anki`, "--idle"]],
    [105, ["nvim", `${root}/anki/prefs21.db`]],
    [106, ["grep", "-r", root]],
    [
      107,
      [
        `/usr/lib/electron43/electron -disable-gpu --user-data-dir=${root}/vault-root/obsidian /usr/lib/obsidian/app.asar /tmp/vault`,
      ],
    ],
    [
      108,
      [
        `/usr/lib/electron43/electron -disable-gpu --user-data-dir=${root}/vault-root/obsidian-backup /usr/lib/obsidian/app.asar /tmp/vault`,
      ],
    ],
  ]);

  // when
  const pids = processIdsForSession(cmdlines, root);

  // then
  expect(pids).toEqual([101, 103, 107]);
});

test("given a zombie process stat when read then the state is recognised", () => {
  // given
  const stat = "123 (anki) Z 1 2 3 4 5";

  // when
  const state = processStateFromStat(stat);

  // then
  expect(state).toBe("Z");
});

test("given a running process stat when read then the state is recognised", () => {
  // given
  const stat = "123 (obsidian) R 1 2 3 4 5";

  // when
  const state = processStateFromStat(stat);

  // then
  expect(state).toBe("R");
});

test("given a repo root when resolved then the session lives under node_modules", () => {
  // given
  const repoRoot = "/repo";

  // when
  const root = sessionRootFor(repoRoot);

  // then
  expect(root).toBe(
    path.join(repoRoot, "node_modules", ".cache", "manual", "session"),
  );
});
