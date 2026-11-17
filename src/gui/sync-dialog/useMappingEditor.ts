import { useCallback, useState } from "react";
import type { FieldMapping } from "src/entities/field-mapping";

interface MappingEditor {
  readonly isDirty: boolean;
  readonly mappings: Record<string, FieldMapping>;
  readonly onCancel: () => void;
  readonly onMappingsChange: (mappings: Record<string, FieldMapping>) => void;
  readonly onReset: () => void;
  readonly seed: (seeded: Record<string, FieldMapping>) => void;
}

export function isMappingDirty(
  mappings: Record<string, FieldMapping>,
  saved: Record<string, FieldMapping>,
): boolean {
  const savedIds = Object.keys(saved);
  return (
    savedIds.length !== Object.keys(mappings).length ||
    !savedIds.every((id) => {
      const savedMapping = saved[id];
      const mapping = mappings[id];
      return (
        savedMapping !== undefined &&
        mapping !== undefined &&
        isSameMapping(savedMapping, mapping)
      );
    })
  );
}

function isSameMapping(left: FieldMapping, right: FieldMapping): boolean {
  const leftFields = Object.keys(left);
  return (
    leftFields.length === Object.keys(right).length &&
    leftFields.every((field) => {
      const target = left[field];
      return target !== undefined && target === right[field];
    })
  );
}

export function useMappingEditor(onLeave: () => void): MappingEditor {
  const [saved, setSaved] = useState<Record<string, FieldMapping>>({});
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>({});

  const onReset = useCallback((): void => {
    setMappings({});
    setSaved({});
  }, []);

  const seed = useCallback((seeded: Record<string, FieldMapping>): void => {
    setMappings(seeded);
    setSaved(seeded);
  }, []);

  return {
    isDirty: isMappingDirty(mappings, saved),
    mappings,
    onCancel: () => {
      setMappings(saved);
      onLeave();
    },
    onMappingsChange: setMappings,
    onReset,
    seed,
  };
}
