import type { SyncDialogView } from "src/gui/sync-dialog/SyncDialog";
import type { SyncMappingModel } from "src/gui/sync-dialog/components/SyncMappingList";
import type { useMappingEditor } from "src/gui/sync-dialog/useMappingEditor";

export function mappingView(
  editor: ReturnType<typeof useMappingEditor>,
  models: readonly SyncMappingModel[],
  onSave: () => void,
): SyncDialogView {
  return {
    isDirty: editor.isDirty,
    isSaving: false,
    kind: "mapping",
    mappings: editor.mappings,
    models,
    onCancel: editor.onCancel,
    onDismissSaveFailure: () => undefined,
    onMappingsChange: editor.onMappingsChange,
    onSave,
    saveFailure: null,
  };
}
