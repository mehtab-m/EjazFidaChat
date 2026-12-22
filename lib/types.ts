export type Role = "user" | "assistant";

export type MessageStatus = "streaming" | "done" | "stopped" | "error";

export type AttachmentKind = "image" | "pdf" | "text";

/** A file stored with the AI provider. Only its ID and a small preview are kept in the browser. */
export type Attachment = {
  fileId: string;
  name: string;
  kind: AttachmentKind;
  size: number;
  /** A small preview image, for images only. */
  thumb?: string;
};

export type Message = {
  id: string;
  role: Role;
  content: string;
  status: MessageStatus;
  attachments?: Attachment[];
  /** Shown under the message, such as an error or a note that the reply was cut short. */
  note?: string;
};

export type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
};

/** One line of the newline-delimited JSON that /api/chat streams back. */
export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "done"; note?: string }
  | { type: "error"; message: string };
