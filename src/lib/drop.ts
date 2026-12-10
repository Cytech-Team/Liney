/** Drag-and-drop helpers: pull the dropped files out of a DataTransfer, in drop order, and tell directories apart. */

export interface DroppedFiles {
  files: File[];
  /** Names of dropped folders; they are rejected rather than silently ignored. */
  directories: string[];
}

export function hasFileDrag(data: Pick<DataTransfer, "types"> | null | undefined): boolean {
  return !!data && Array.from(data.types ?? []).includes("Files");
}

export function collectDroppedFiles(data: DataTransfer | null | undefined): DroppedFiles {
  const files: File[] = [];
  const directories: string[] = [];
  if (!data) return { files, directories };
  const items = Array.from(data.items ?? []).filter((item) => item.kind === "file");
  if (items.length) {
    for (const item of items) {
      const file = item.getAsFile();
      if (!file) continue;
      const entry = (item as DataTransferItem & { webkitGetAsEntry?: () => { isDirectory?: boolean } | null }).webkitGetAsEntry?.();
      if (entry?.isDirectory) directories.push(file.name);
      else files.push(file);
    }
    return { files, directories };
  }
  for (const file of Array.from(data.files ?? [])) files.push(file);
  return { files, directories };
}
