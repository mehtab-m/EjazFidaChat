import type { Conversation } from "./types";

export const CHATS_KEY = "parley.chats.v1";
const PIN_KEY = "parley.pin";

export function loadChats(): Conversation[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CHATS_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    // A reply that was still being written when the page closed can't resume.
    return (saved as Conversation[]).map((chat) => ({
      ...chat,
      messages: chat.messages.map((message) =>
        message.status === "streaming"
          ? { ...message, status: "stopped", note: "This reply was interrupted." }
          : message,
      ),
    }));
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses to save, for example when storage is full. */
export function saveChats(chats: Conversation[]): boolean {
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
    return true;
  } catch {
    return false;
  }
}

export function loadPin(): string {
  try {
    return localStorage.getItem(PIN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function savePin(pin: string) {
  try {
    if (pin) localStorage.setItem(PIN_KEY, pin);
    else localStorage.removeItem(PIN_KEY);
  } catch {
    // Storage is blocked. The PIN is asked for again next time.
  }
}
