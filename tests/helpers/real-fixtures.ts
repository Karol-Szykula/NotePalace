export interface RealFixtures {
  readonly deck: string;
  readonly media: readonly string[];
  readonly models: readonly RealModel[];
  readonly notes: readonly RealNote[];
}

export interface RealModel {
  readonly css: string;
  readonly fields: readonly string[];
  readonly isCloze: boolean;
  readonly modelName: string;
  readonly templates: readonly RealTemplate[];
}

export interface RealNote {
  readonly fields: Record<string, string>;
  readonly modelName: string;
  readonly tags: readonly string[];
}

interface RealTemplate {
  readonly Back: string;
  readonly Front: string;
  readonly Name: string;
}

export const realFixturesDirectory = "tests/e2e/fixtures/data";
export const realFixturesFile = "real-notes.json";
export const realMediaDirectory = "media";

const mediaPatterns = [
  /<img[^>]*\ssrc=(?:"([^"]+)"|'([^']+)'|([^\s"'>]+))/gi,
  /\[sound:([^\]]+)\]/g,
];

export function mediaNamesIn(text: string): string[] {
  const names = new Set<string>();
  for (const pattern of mediaPatterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const name = match[1] ?? match[2] ?? match[3];
      if (name !== undefined) {
        names.add(name);
      }
    }
  }
  return [...names];
}

export function fixturesFrom(
  capture: Omit<RealFixtures, "media">,
  media: readonly string[],
): RealFixtures {
  return { ...capture, media: [...media].sort() };
}
