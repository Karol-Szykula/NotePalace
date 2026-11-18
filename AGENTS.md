# Agent conventions

The repository documents itself: names, the decision table and the tests say
what the code does - comments do not. Intent lives in code, commit messages
and issues, never in source prose.

## Communication

- Reply in the user's language, short and in plain words.
- Lead with the answer; no preamble, no restating the question.
- Explain by what the user sees and does, not by internal types and names,
unless it is a strictly technical question
- Be concise and direct.
- Do not include conversational fluff or summaries unless asked.
- Jump straight to code changes and brief explanations.

## Tests

- The `tests/` root holds every suite and the support they share:
  `unit/` (jest, mirroring `src/`), `integration/` (jest), `components/`
  (Playwright against the gallery) and `e2e/` (Playwright against Obsidian
  and Anki), plus `helpers/`, `mocks/` and `setup.ts`. The gallery app and
  the server that serves it sit in `gallery/` and `server/` under the same
  root. Every unit suite lives under `tests/unit/`.
- Browser suites speak in page objects: `tests/e2e/model/<app>/<Surface>.po.ts`
  returns a locator or the next object and never asserts, while the spec
  asserts through the source the claim is about - AnkiConnect for Anki state,
  the vault fixture for files, the page object for what is on screen. Fixtures
  own the application lifecycle.
- Never change a test that already exists without the developer's explicit
  approval. Tests written for a feature under construction may be edited
  while that feature is being built; once the feature is done, rewriting,
  deleting or loosening an existing assertion is a proposal, not a fix.
  Changing an existing test to make new code pass is never allowed.
- Work against the tests that do not change: they are the specification of the
  behaviour that stays. Run the suite while implementing and shape the code to
  fit them.
- A test whose behaviour really changed is a candidate for editing, and you ask
  when you need it, not at the end of the work: name the test, say why it
  disagrees, one at a time - never a blanket approval for a whole file.
- Before asking about a test, say what it checks today and what it would check
  after the edit: name the behaviour of the code, or of the product when what
  the user sees is what the test pins, that the test guards now; then the
  behaviour the proposed edit would guard; then the edit itself, as a diff of
  the lines that stand today and the lines that would replace them, never a
  description of them. A request without that pair cannot be answered, because
  the answer is a decision about behaviour, not about wording.
- Structure every test as `// given`, `// when`, `// then` sections.
- Name all input data in `given` (`const fields = [...]`, `const file = ...`).
  Never pass literals directly into the exercised call in `when`.
- Assign the exercised call result to a named variable in `when`.
  No `await` inside `expect(...)`.
- One behavior per test, named as user-visible outcome.
- Name every test `given <context> when <action> then <outcome>`,
  mirroring the given/when/then sections in its body.
- A suite starts with a header docblock stating its contract (one or two
  sentences). Nothing else in tests carries comments.
- Mock AnkiConnect with `AnkiConnectMock` (`tests/mocks/anki-connect.ts`).
  Suite-local responder helpers stay local (rule of three: extract to
  `tests/helpers/` only on third reuse of the same contract).
- Mock Obsidian API with `obsidian-test-mocks`.
  Only plugin-owned globals (e.g. `activeDocument`) get hand mocks
  in `tests/mocks/`.
- Suites touching DOM (jsdom via `@jest-environment jsdom` docblock)
  are required when code touches `document`/`window` (showdown,
  `App.createConfigured__`, React rendering).
- GUI tests assert user-visible behavior (`getByRole`, `getByText`,
  user-event clicks), never implementation details.
- Shared matchers live in `tests/setup.ts` (`@testing-library/jest-dom`).
- Keep a test file under 300 lines. Past that, review it: a family of
  near-identical tests may become one `test.each` table whose rows are the
  named input data, but distinct behaviors never merge behind a shared
  builder. `jscpd` gates `src` only, so this rule is what keeps test
  duplication in check.
- `null` values in test fixtures need explicit type annotations
  (`unknown[]`, `Record<string, unknown>`) - even with `strict: true`
  and `noImplicitAny`, a bare `null` in an untyped literal position
  widens to `any` (TS7005/TS7018).
- Decision-table integration suites (Stryker targets, `type:testing` `#8`)
  assert the user-visible outcome (preselection, `Created:` report counts,
  file content, written ids), never intermediate state; their `test.each`
  rows are named after the lifecycle status they drive and keep a single
  note per fixture so mutation runs stay cheap.

## Code

- No comments. Names, small functions and structure express intent; prose
  does not. Three exceptions and only three:
  - A short JSDoc on an exported service contract when the signature alone
    cannot express a cross-module constraint
    (e.g. `src/services/vault/paths.ts`).
  - A why-comment for externally imposed behavior only, pointing at its
    source (the AnkiConnect quirk and the pinned batch size in
    `src/services/anki/read.ts`); never a what-comment, and never a section
    banner (`// Update deck` stays a violation).
  - A tool directive with its reason: `// eslint-disable-next-line <rule> -- <reason>`, `// @ts-expect-error -- <reason>`.
- Domain vocabulary is fixed; code, tests and commits speak one language:
  - `note` - one Anki note (front, back, tags, model).
  - `block` - the note-form fence in a vault file carrying its `id`.
  - `record` - the ledger entry in `settings.noteLifecycle`
    (`lastHash`/`lastMod`).
  - `lifecycle status` - one of `NOTE_LIFECYCLE_STATUSES`, computed by
    `classifyNoteLifecycle`.
  - `deck` - an Anki deck; its `Parent::Child` chain maps to nested vault
    folders.
  - `pack` - JSON mapping an Anki model's fields to note-form fields.
  - `force` - "Anki wins" (import) or "Obsidian wins" (export) overriding
    OUT_OF_SCOPE.
  - `enroll` - joining the ledger without a write.
  - `orphaned` - a record left behind with neither an Anki note nor a block.
- A new service goes into the folder of its domain under `src/services/`
  (`anki/`, `notes/`, `vault/`, `commands/`), never loose in `services/` and
  never in `commands/` unless it is one of the three user commands. A helper
  three modules share belongs to whichever folder owns the question it
  answers. Mirrored in `tests/unit/services/`.
- Formatting: Prettier owns it (.prettierrc, 2 spaces, 80 columns, double
  quotes, trailing commas). Run `pnpm run format` and never hand-format; lint
  autofixes run after it, so `pnpm run format && pnpm run lint:fix` leaves a
  clean tree. `.editorconfig` mirrors it for editors that do not run Prettier.
- No `any`. Use `unknown` with narrowing, literal unions and shared
  domain types (`AnkiCardPayload`, `AnkiNoteInfo`, `VaultNoteIndex`).
- New code uses ES2016+ syntax. Legacy ES5 constructs never appear: `var`, `arguments`, `.apply()`/`.call()` spreads, string concatenation for interpolation, `Object.assign` copies. ESLint enforces this in #68.
- Booleans read as questions: `isDisabled`, `isEmptyDeck`, `isPaginationVisible`.
  Functions answering them name the subject: `isDeckEmpty`.
  Boolean variables/props use `is` / `has` / `should` / `can` prefix (never `show` / `enable` / `display`).
- Small single-purpose functions; orchestration reads as a list of calls.
- Effects (`useEffect`) reference named loader functions, never inline lambdas.
- Errors surface to the user: no silent `catch`, UI reports through component
  state (`Error: could not load notes.`), services rethrow or log through the
  plugin logger - never `console.*` in `src`.
- No magic numbers or literals: pinned values have names
  (`previewPageSize`, `noteLifecycleRecordVersion`).
- English only, everywhere (code, tests, commit messages).
- Props in JSX and interface members are alphabetical
  (enforced by `perfectionist/sort-jsx-props`, `sort-interfaces`).
- Styles: BEM classes (`block__element--modifier`), dimensions only
  through `:root` tokens in `rem`, colors from Obsidian theme vars.
  Components accept optional `className` merged over their own base class.
- TDD for new behavior: red test first, then implementation.

## Workflow

- `pnpm run check` is the definition of done: prettier, eslint, tsc, knip,
  jest, jscpd and dependency-cruiser, in that order so the cheapest failure
  comes first. `pnpm run build` stays outside the gate (the dev flow is the
  rollup watcher). `pnpm run precommit` is the fast subset for a hook.
- Visual checks run in the container, never on the host: `pnpm run
  test:visual:docker` compares, `pnpm run test:visual:update` writes the
  baselines, and both use the image the `visual` job runs. `pnpm run
  test:visual` is what runs inside that image; on the host it compares against
  a renderer that did not produce the images.
- Developer-only commands live in `src/dev` and are registered by
  `main.dev.ts`, a subclass that the release build (`main.ts`) never imports.
  Add a new dev command there, never in `main.ts`.
- The watcher copies `main.js`, `manifest.json` and `styles.css` into the dev
  vault, and the hot-reload plugin reloads on each of them.
- Test vault (`docs/test-vault`) is fixture data: revert unintended
  modifications instead of committing them.
- Generated docs (`docs/state-machine.md` and its diagrams) refresh in the
  same change that touches the decision table or the lifecycle machine.
- Commits are `[#NN]: <english summary>` (a body when the change needs room),
  one logical change each, one merge request per issue.
- When a piece of work is complete, commit it, push the branch and open a
  merge request for review without waiting to be asked. Never merge it
  yourself.
- `main.js` at repo root is a build artifact, never edit by hand.
- GitLab operations go through the GitLab MCP tools, never the `glab` CLI.
- Never change GitLab settings (labels, assignees, milestones, issue or MR
  state, descriptions, deletion) without explicit user consent.
- Never close an issue without an explicit command, not even after its merge
  request lands.
- Never add an issue or merge request comment without an explicit command.
- Never rewrite an issue or merge request description on your own initiative,
  even when it is stale or factually wrong: say what is stale and wait for the
  command. A description is the reporter's record, not a cache to refresh.

## Review rounds

- A round ends when the whole change has been swept for the class of the
  reported mistake, not when the reported line is patched: read the sibling
  script, the other branch of the same condition and the next command that
  can fail silently.
- Say in the commit body what the sweep covered beyond the reported line, so
  the next reviewer sees the boundary that was checked instead of guessing.
- Re-run the gate and the affected suite after the sweep; a green run of the
  patched case alone does not prove the rest still works.
- Reviews run in rounds, and the user holds the loop: they choose which
  findings are worth fixing, the fixes land, then the merge request description
  is updated and the next review is requested. When it comes back, every new
  finding is judged on its merit before anything is touched, the user picks
  again, and the loop repeats. A round the reviewer cannot see did not happen.
- After every `/review` request, poll the merge request for the reviewer's
  comments until the round's findings land; do not wait for the user to ask
  what came back.


## Practice over invention

- Every proposal and every solution follows the practice or pattern the
  industry settled on for the problem at hand. The repository is not the
  reference: it carries habits of its own, and some of them are the reason the
  work is being cleaned up.
- Existing code is not precedent. "It is already like that here" never
  justifies repeating a shape; the accepted practice does, or the reason it
  cannot be used here.
- When the usual answer does not fit, say why, then take the closest
  equivalent and name the gap.
- The platform's own mechanism wins over one this repository maintains: a
  content-addressed artefact, a documented flag, a framework hook.
- A home-grown check, marker or convention is a decision to defend, never a
  detail to slip in with the rest of the change.
- The same bar applies to review: a finding names the practice it relies on,
  not only the line it dislikes, and it does not lean on surrounding code as
  the measure.
