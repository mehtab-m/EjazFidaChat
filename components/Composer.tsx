"use client";

import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent, type RefObject } from "react";
import { APP_NAME } from "@/lib/config";
import { ACCEPT } from "@/lib/files";
import { FileChip, type PendingFile } from "./FileChip";
import { PaperclipIcon, SendIcon, StopIcon } from "./Icons";

type Props = {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  files: PendingFile[];
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  onSend: () => void;
  onStop: () => void;
  writing: boolean;
};

export function Composer({ inputRef, value, onChange, files, onAddFiles, onRemoveFile, onSend, onStop, writing }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const uploading = files.some((file) => file.status === "uploading");
  const canSend = !writing && !uploading && (value.trim() !== "" || files.some((file) => file.status === "ready"));

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [inputRef, value]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    // On a phone keyboard, Enter starts a new line and the button sends.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    if (canSend) onSend();
  };

  const onPaste = (event: ClipboardEvent) => {
    const pasted = [...event.clipboardData.files];
    if (pasted.length === 0) return;
    event.preventDefault();
    onAddFiles(pasted);
  };

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      {files.length > 0 && (
        <ul className="tray" aria-label="Files to send">
          {files.map((file) => (
            <FileChip key={file.id} file={file} onRemove={() => onRemoveFile(file.id)} />
          ))}
        </ul>
      )}
      <div className="composer-row">
        <button
          type="button"
          className="icon-button attach"
          onClick={() => picker.current?.click()}
          aria-label="Add files"
          title="Add files"
        >
          <PaperclipIcon />
        </button>
        <input
          ref={picker}
          type="file"
          multiple
          accept={ACCEPT}
          hidden
          onChange={(event) => {
            onAddFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder={`Message ${APP_NAME}`}
          aria-label={`Message ${APP_NAME}`}
        />
        {writing ? (
          <button key="stop" type="button" className="send" onClick={onStop} aria-label="Stop reply" title="Stop reply">
            <StopIcon />
          </button>
        ) : (
          <button
            key="send"
            type="submit"
            className="send"
            disabled={!canSend}
            aria-label={uploading ? "Waiting for files to upload" : "Send message"}
            title={uploading ? "Waiting for files to upload" : "Send message"}
          >
            <SendIcon />
          </button>
        )}
      </div>
    </form>
  );
}
