"use client";

import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";
import { APP_NAME } from "@/lib/config";
import { SendIcon, StopIcon } from "./Icons";

type Props = {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  writing: boolean;
};

export function Composer({ inputRef, value, onChange, onSend, onStop, writing }: Props) {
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
    if (!writing) onSend();
  };

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (!writing) onSend();
      }}
    >
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={`Message ${APP_NAME}`}
        aria-label={`Message ${APP_NAME}`}
      />
      {writing ? (
        <button key="stop" type="button" className="send" onClick={onStop} aria-label="Stop reply" title="Stop reply">
          <StopIcon />
        </button>
      ) : (
        <button key="send" type="submit" className="send" disabled={!value.trim()} aria-label="Send message" title="Send message">
          <SendIcon />
        </button>
      )}
    </form>
  );
}
