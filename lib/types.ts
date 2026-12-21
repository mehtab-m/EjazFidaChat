export type Role = "user" | "assistant";

export type MessageStatus = "streaming" | "done" | "stopped" | "error";

export type Message = {
  id: string;
  role: Role;
  content: string;
  status: MessageStatus;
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
