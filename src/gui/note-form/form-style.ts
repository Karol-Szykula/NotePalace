import type { CSSProperties } from "react";
import type { NoteFormTypography } from "src/gui/note-form/form-typography";

export function formStyle(
  formRect: DOMRect | null,
  typography: NoteFormTypography | null,
): CSSProperties {
  const rectStyle =
    formRect === null
      ? {}
      : {
          left: `${formRect.left}px`,
          top: `${formRect.top}px`,
          width: `${formRect.width}px`,
        };
  const typographyStyle =
    typography === null
      ? {}
      : {
          fontFamily: typography.fontFamily,
          fontSize: typography.fontSize,
          lineHeight: typography.lineHeight,
        };
  return { ...rectStyle, ...typographyStyle };
}
