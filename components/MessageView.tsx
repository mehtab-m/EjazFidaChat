"use client";

import { memo } from "react";
import type { Message } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { FileChip } from "./FileChip";
import { RetryIcon } from "./Icons";
import { Mark } from "./Mark";
import { Markdown } from "./Markdown";

type Props = { message: Message; isLast: boolean; onRetry: () => void };

export const MessageView = memo(function MessageView({ message, isLast, onRetry }: Props) {
  if (message.role === "user") {
    return (
      <article className="message from-you" aria-label="You">
        {message.attachments && (
          <ul className="sent-files" aria-label="Files sent">
            {message.attachments.map((file) =>
              file.kind === "image" && file.thumb ? (
                <li key={file.fileId}><img className="sent-image" src={file.thumb} alt={file.name} title={file.name} /></li>
              ) : (
                <FileChip key={file.fileId} file={file} />
              ),
            )}
          </ul>
        )}
        {message.content && <div className="bubble">{message.content}</div>}
      </article>
    );
  }

  const writing = message.status === "streaming";
  return (
    <article className="message from-ai" aria-label="Reply" aria-busy={writing}>
      <div className="message-mark"><Mark size={26} talking={writing} /></div>
      <div className="message-body">
        {writing && !message.content && <p className="waiting" role="status">Thinking it over</p>}
        {message.content && <Markdown text={message.content} />}
        {message.note && (
          <p className={message.status === "error" ? "note error" : "note"} role="status">{message.note}</p>
        )}
        {!writing && (message.content || isLast) && (
          <div className="message-actions">
            {message.content && <CopyButton label="Copy reply" getText={() => message.content} />}
            {isLast && (
              <button type="button" className="quiet-button" onClick={onRetry}>
                <RetryIcon />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
});
