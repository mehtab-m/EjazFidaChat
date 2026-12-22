import { formatSize } from "@/lib/files";
import type { AttachmentKind } from "@/lib/types";
import { CloseIcon, FileIcon } from "./Icons";

export type PendingFile = {
  id: string;
  name: string;
  size: number;
  status: "uploading" | "ready" | "error";
  kind?: AttachmentKind;
  thumb?: string;
  fileId?: string;
  error?: string;
  /** Percent sent so far, shown for large files. */
  progress?: number;
};

const KIND_LABEL: Record<AttachmentKind, string> = { image: "Image", pdf: "PDF", text: "Text" };

type Props = {
  file: Pick<PendingFile, "name" | "size" | "kind" | "thumb"> & Partial<Pick<PendingFile, "status" | "error" | "progress">>;
  onRemove?: () => void;
};

export function FileChip({ file, onRemove }: Props) {
  const status = file.status ?? "ready";
  const meta =
    status === "uploading"
      ? file.progress === undefined
        ? "Uploading…"
        : file.progress >= 100
          ? "Getting it ready…"
          : `Uploading… ${file.progress}%`
      : status === "error"
        ? file.error
        : [file.kind && KIND_LABEL[file.kind], formatSize(file.size)].filter(Boolean).join(" · ");

  return (
    <li className={`chip ${status}`}>
      {file.thumb ? <img className="chip-thumb" src={file.thumb} alt="" /> : <span className="chip-icon"><FileIcon /></span>}
      <span className="chip-text">
        <span className="chip-name" title={file.name}>{file.name}</span>
        <span className="chip-meta" role={status === "error" ? "alert" : undefined}>{meta}</span>
      </span>
      {onRemove && (
        <button type="button" className="chip-remove" onClick={onRemove} aria-label={`Remove ${file.name}`} title="Remove">
          <CloseIcon />
        </button>
      )}
    </li>
  );
}
