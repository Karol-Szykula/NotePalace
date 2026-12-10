export interface NoteFormTypography {
  readonly fontFamily: string;
  readonly fontSize: string;
  readonly lineHeight: number | "normal";
}

export function formTypographyOf(anchor: HTMLElement): NoteFormTypography {
  const style = getComputedStyle(anchor);
  const fontSize = Number.parseFloat(style.fontSize);
  const lineHeight = Number.parseFloat(style.lineHeight);
  const lineHeightScale =
    Number.isFinite(fontSize) && fontSize > 0 && Number.isFinite(lineHeight)
      ? lineHeight / fontSize
      : "normal";
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    lineHeight: lineHeightScale,
  };
}
