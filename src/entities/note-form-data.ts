export interface NoteFormData {
  back: string;
  extra: Record<string, unknown>;
  front: string;
  id: number | undefined;
  model: string;
  tags: string;
}
