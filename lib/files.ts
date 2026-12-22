import type { AttachmentKind } from "./types";

/** Vercel refuses requests over 4.5 MB, so each file must stay under this. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES_PER_MESSAGE = 5;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

const TEXT_EXTENSIONS = new Set(
  (
    "txt md markdown csv tsv json jsonl xml yaml yml toml ini log html htm css scss js jsx ts tsx mjs cjs " +
    "py rb php java kt swift go rs c h cpp hpp cs sql sh bat ps1 r m dart lua vue svelte env"
  ).split(" "),
);

/** What the file picker offers. */
export const ACCEPT = [
  ...IMAGE_TYPES,
  "application/pdf",
  ...[...TEXT_EXTENSIONS].map((extension) => `.${extension}`),
].join(",");

export function kindOf(name: string, type: string): AttachmentKind | null {
  if (IMAGE_TYPES.includes(type)) return "image";
  if (type === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  const extension = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase();
  if (type.startsWith("text/") || (extension && TEXT_EXTENSIONS.has(extension))) return "text";
  return null;
}

export const UNSUPPORTED =
  "This file type can't be read. Use an image (JPG, PNG, GIF, WebP), a PDF or a text file.";

export const TOO_LARGE = "This file is over 4 MB. Use a smaller file.";

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
