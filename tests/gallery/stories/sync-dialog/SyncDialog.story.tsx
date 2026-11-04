import type { JSX } from "react";
import { SyncDialog } from "src/gui/sync/SyncDialog";

export function Shell(): JSX.Element {
  return <SyncDialog onClose={() => undefined} />;
}
