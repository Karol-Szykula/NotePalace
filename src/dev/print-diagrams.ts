import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

interface Diagram {
  heading: string;
  output: string;
}

interface DiagramSource {
  cacheName: string;
  diagrams: Diagram[];
  document: string;
}

const diagramDirectory = "docs/diagrams";
const cacheDirectory = join("node_modules", ".cache", "note-palace-diagrams");
const mmdcBinary = join("node_modules", ".bin", "mmdc");
const mermaidConfig = join("src", "dev", "mermaid-diagrams.json");
const diagramBackground = "#333333";

const sources: DiagramSource[] = [
  {
    cacheName: "state-machine",
    diagrams: [
      {
        heading: "State Machine Topology",
        output: "state-machine-topology.svg",
      },
      { heading: "Decision Table", output: "decision-table.svg" },
    ],
    document: "docs/state-machine.md",
  },
  {
    cacheName: "sync-dialog",
    diagrams: [
      { heading: "1. Sync flow", output: "sync-dialog-flow.svg" },
      { heading: "2. Dialog composite", output: "sync-dialog-composite.svg" },
    ],
    document: "docs/sync-dialog.md",
  },
];

function isHeading(line: string): boolean {
  return line.startsWith("#");
}

function opensMermaidFence(line: string): boolean {
  return line.trim() === "```mermaid";
}

function headingsOfMermaidBlocks(lines: string[]): string[] {
  const headings: string[] = [];
  let currentHeading = "";
  for (const line of lines) {
    if (isHeading(line)) {
      currentHeading = line;
    } else if (opensMermaidFence(line)) {
      headings.push(currentHeading);
    }
  }
  return headings;
}

function diagramMismatch(
  source: DiagramSource,
  headings: string[],
): string | undefined {
  if (headings.length !== source.diagrams.length) {
    return `expected ${source.diagrams.length} mermaid diagrams in ${source.document}, found ${headings.length}`;
  }
  const wrongIndex = source.diagrams.findIndex(
    ({ heading }, index) => headings[index]?.includes(heading) !== true,
  );
  if (wrongIndex === -1) {
    return undefined;
  }
  const expected = source.diagrams[wrongIndex]?.heading ?? "";
  return `diagram ${wrongIndex + 1} in ${source.document} should live under "${expected}" but its heading is "${headings[wrongIndex] ?? ""}"`;
}

function assertExpectedDiagramSet(
  source: DiagramSource,
  headings: string[],
): void {
  const mismatch = diagramMismatch(source, headings);
  if (mismatch !== undefined) {
    throw new Error(mismatch);
  }
}

function cacheBase(source: DiagramSource): string {
  return join(cacheDirectory, `${source.cacheName}.svg`);
}

function cachedDiagramPath(source: DiagramSource, index: number): string {
  return join(cacheDirectory, `${source.cacheName}-${index + 1}.svg`);
}

function renderToCache(source: DiagramSource): void {
  const render = spawnSync(
    mmdcBinary,
    [
      "-i",
      source.document,
      "-o",
      cacheBase(source),
      "-c",
      mermaidConfig,
      "-b",
      diagramBackground,
    ],
    {
      stdio: "inherit",
    },
  );
  if (render.status !== 0) {
    throw new Error(
      `mmdc failed for ${source.document} with exit code ${String(render.status)}`,
    );
  }
}

function publishNamedDiagrams(source: DiagramSource): void {
  mkdirSync(diagramDirectory, { recursive: true });
  source.diagrams.forEach((diagram, index) => {
    renameSync(
      cachedDiagramPath(source, index),
      join(diagramDirectory, diagram.output),
    );
  });
}

function renderDocument(source: DiagramSource): void {
  const lines = readFileSync(source.document, "utf8").split("\n");
  assertExpectedDiagramSet(source, headingsOfMermaidBlocks(lines));
  renderToCache(source);
  publishNamedDiagrams(source);
}

rmSync(cacheDirectory, { force: true, recursive: true });
mkdirSync(cacheDirectory, { recursive: true });
sources.forEach(renderDocument);
