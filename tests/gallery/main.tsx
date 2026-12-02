import {
  Component,
  createElement,
  type JSX,
  type ReactNode,
  useLayoutEffect,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { setup } from "obsidian-test-mocks/setup";
import { resetCollectionState } from "./fixtures/real-collection";
import { resetPreparedState } from "./fixtures/real-sync";
import { frameFor, stories, storyGroups, type GalleryStory } from "./stories";
import {
  applyTheme,
  resolveTheme,
  themeHref,
  type GalleryTheme,
} from "./theme";

interface MountParams {
  readonly props?: Record<string, unknown>;
  readonly story: string;
}

interface StoryErrorBoundaryProps {
  readonly children?: ReactNode;
  readonly onError: (error: unknown) => void;
}

interface GalleryIndexProps {
  readonly theme: GalleryTheme;
}

interface StoryReadyProps {
  readonly children?: ReactNode;
  readonly onReady: () => void;
}

declare global {
  interface Window {
    mount: (params: MountParams) => Promise<void>;
    unmount: () => Promise<void>;
  }
}

class StoryErrorBoundary extends Component<
  StoryErrorBoundaryProps,
  { readonly hasError: boolean }
> {
  override state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onError(error);
  }

  override render(): ReactNode {
    return this.state.hasError ? null : this.props.children;
  }
}

function StoryReady({ children, onReady }: StoryReadyProps): JSX.Element {
  useLayoutEffect(() => {
    onReady();
  }, [onReady]);
  return <>{children}</>;
}

function GalleryIndex({ theme }: GalleryIndexProps): JSX.Element {
  const otherTheme: GalleryTheme = theme === "dark" ? "light" : "dark";
  return (
    <nav className="gallery">
      <div className="gallery__header">
        <h1 className="gallery__title">NotePalace component gallery</h1>
        <a className="gallery__theme" href={themeHref(otherTheme, null)}>
          {otherTheme} theme
        </a>
      </div>
      {storyGroups().map((group) => (
        <section className="gallery__section" key={group.label}>
          <h2 className="gallery__heading">{group.label}</h2>
          <ul className="gallery__list">
            {group.entries.map(({ id, story }) => (
              <li key={id}>
                <a
                  className="gallery__link"
                  href={themeHref(theme, id)}
                  title={id}
                >
                  {story.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

let root: Root | null = null;

function rootElement(): HTMLElement {
  const element = document.getElementById("root");
  if (element === null) {
    throw new Error("The gallery page has no #root element.");
  }
  return element;
}

function render(node: ReactNode): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    root ??= createRoot(rootElement());
    root.render(
      createElement(
        StoryErrorBoundary,
        { onError: reject },
        createElement(StoryReady, { onReady: resolve }, node),
      ),
    );
  });
}

function storyFor(id: string): GalleryStory | undefined {
  return stories[id];
}

function framed(storyId: string, node: ReactNode): ReactNode {
  if (frameFor(storyId) === "dialog") {
    return createElement(
      "div",
      { className: "gallery__stage gallery__stage--dialog" },
      node,
    );
  }
  return createElement(
    "div",
    { className: "gallery__stage" },
    createElement("div", { className: "gallery__page" }, node),
  );
}

async function mount(params: MountParams): Promise<void> {
  const story = storyFor(params.story);
  if (story === undefined) {
    throw new Error(`Unknown story: ${params.story}`);
  }
  resetPreparedState();
  resetCollectionState();
  await story.prepare?.(params.story);
  await render(
    framed(
      params.story,
      createElement(story.render, {
        ...params.props,
        storyId: params.story,
      }),
    ),
  );
}

window.mount = mount;
window.unmount = async (): Promise<void> => {
  root?.unmount();
  root = null;
};

setup();

const search = window.location.search;
const theme = resolveTheme(search);
applyTheme(theme);
const requestedStory = new URLSearchParams(search).get("story");
await (requestedStory === null
  ? render(createElement(GalleryIndex, { theme }))
  : mount({ story: requestedStory }));
