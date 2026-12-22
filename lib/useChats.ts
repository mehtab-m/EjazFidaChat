"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { blobPathFor, DIRECT_UPLOAD_BYTES } from "./files";
import { CHATS_KEY, loadChats, loadPin, saveChats, savePin } from "./storage";
import type { Attachment, AttachmentKind, Conversation, Message, StreamEvent } from "./types";

const SAVE_EVERY_MS = 400;

export const newId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function titleFrom(text: string) {
  const line = text.trim().split("\n")[0].replace(/\s+/g, " ");
  return line.length > 48 ? `${line.slice(0, 48).trimEnd()}…` : line;
}

const blankReply = (): Message => ({ id: newId(), role: "assistant", content: "", status: "streaming" });

export function useChats() {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const pin = useRef("");
  const latest = useRef<Conversation[]>([]);
  const running = useRef(new Map<string, AbortController>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const saveNow = useCallback(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    setSaveFailed(!saveChats(latest.current));
  }, []);

  const update = useCallback(
    (change: (chats: Conversation[]) => Conversation[]) => {
      latest.current = change(latest.current);
      setChats(latest.current);
      saveTimer.current ??= setTimeout(saveNow, SAVE_EVERY_MS);
    },
    [saveNow],
  );

  useEffect(() => {
    latest.current = loadChats();
    setChats(latest.current);
    pin.current = loadPin();

    fetch("/api/access")
      .then((response) => response.json())
      .then(({ required }) => setLocked(required && !pin.current))
      .catch(() => {})
      .finally(() => setReady(true));

    const flush = () => {
      if (saveTimer.current) saveNow();
    };
    // Keeps a second open tab in step instead of letting it overwrite this one.
    const sync = (event: StorageEvent) => {
      if (event.key !== CHATS_KEY || running.current.size > 0) return;
      latest.current = loadChats();
      setChats(latest.current);
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("storage", sync);
    };
  }, [saveNow]);

  const patchMessage = useCallback(
    (chatId: string, messageId: string, change: (message: Message) => Partial<Message>) =>
      update((all) =>
        all.map((chat) =>
          chat.id !== chatId
            ? chat
            : {
                ...chat,
                messages: chat.messages.map((message) =>
                  message.id === messageId ? { ...message, ...change(message) } : message,
                ),
              },
        ),
      ),
    [update],
  );

  const requestReply = useCallback(
    async (chatId: string, history: Message[], replyId: string) => {
      const abort = new AbortController();
      running.current.set(chatId, abort);

      let pending = "";
      let frame = 0;
      const paint = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        if (!pending) return;
        const text = pending;
        pending = "";
        patchMessage(chatId, replyId, (message) => ({ content: message.content + text }));
      };
      const finish = (status: Message["status"], note?: string) => {
        paint();
        patchMessage(chatId, replyId, () => ({ status, note }));
      };

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abort.signal,
          body: JSON.stringify({
            pin: pin.current,
            messages: history
              .filter((message) => message.content.trim() || message.attachments?.length)
              .map(({ role, content, attachments }) => ({
                role,
                content,
                attachments: attachments?.map(({ fileId, kind, name }) => ({ fileId, kind, name })),
              })),
          }),
        });

        if (!response.ok || !response.body) {
          const { message } = await response.json().catch(() => ({ message: undefined }));
          if (response.status === 401) {
            pin.current = "";
            savePin("");
            setLocked(true);
          }
          finish("error", message ?? "The server didn't respond. Try again.");
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let ended = false;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line) continue;
            const event = JSON.parse(line) as StreamEvent;
            if (event.type === "text") {
              pending += event.text;
              // Hidden tabs don't get animation frames, so write straight away.
              if (document.hidden) paint();
              else frame ||= requestAnimationFrame(paint);
            } else {
              ended = true;
              if (event.type === "done") finish("done", event.note);
              else finish("error", event.message);
            }
          }
        }
        if (!ended) finish("error", "The connection closed before the reply finished. Try again.");
      } catch {
        if (abort.signal.aborted) finish("stopped", "You stopped this reply.");
        else finish("error", "The connection was lost. Check your internet and try again.");
      } finally {
        running.current.delete(chatId);
        saveNow();
      }
    },
    [patchMessage, saveNow],
  );

  const send = useCallback(
    (text: string, attachments: Attachment[] = []) => {
      const content = text.trim();
      if ((!content && !attachments.length) || (activeId && running.current.has(activeId))) return;
      const question: Message = {
        id: newId(),
        role: "user",
        content,
        status: "done",
        ...(attachments.length ? { attachments } : {}),
      };
      const reply = blankReply();
      const existing = latest.current.find((chat) => chat.id === activeId);
      const chat: Conversation = {
        id: existing?.id ?? newId(),
        title: existing?.title ?? titleFrom(content || attachments[0].name),
        updatedAt: Date.now(),
        messages: [...(existing?.messages ?? []), question, reply],
      };
      update((all) => [chat, ...all.filter((other) => other.id !== chat.id)]);
      setActiveId(chat.id);
      void requestReply(chat.id, chat.messages.slice(0, -1), reply.id);
    },
    [activeId, requestReply, update],
  );

  /** Replaces the last reply with a new one. */
  const retry = useCallback(() => {
    const chat = latest.current.find((item) => item.id === activeId);
    if (!chat || running.current.has(chat.id)) return;
    const history = chat.messages.at(-1)?.role === "assistant" ? chat.messages.slice(0, -1) : chat.messages;
    const reply = blankReply();
    update((all) =>
      all.map((item) =>
        item.id === chat.id ? { ...item, updatedAt: Date.now(), messages: [...history, reply] } : item,
      ),
    );
    void requestReply(chat.id, history, reply.id);
  }, [activeId, requestReply, update]);

  const stop = useCallback(() => {
    if (activeId) running.current.get(activeId)?.abort();
  }, [activeId]);

  const rename = useCallback(
    (id: string, title: string) => {
      const next = title.trim();
      if (next) update((all) => all.map((chat) => (chat.id === id ? { ...chat, title: next } : chat)));
    },
    [update],
  );

  const remove = useCallback(
    (id: string) => {
      running.current.get(id)?.abort();
      update((all) => all.filter((chat) => chat.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [update],
  );

  /** Stores a file with the AI provider. Resolves to its ID, or to an error message. */
  const upload = useCallback(
    async (
      file: File,
      onProgress?: (percent: number) => void,
    ): Promise<{ fileId: string; kind: AttachmentKind } | string> => {
      const signOut = () => {
        pin.current = "";
        savePin("");
        setLocked(true);
      };
      const post = async (url: string, body: BodyInit, json = false) => {
        const response = await fetch(url, {
          method: "POST",
          body,
          ...(json ? { headers: { "content-type": "application/json" } } : {}),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) signOut();
        return { ok: response.ok, result };
      };

      try {
        // Vercel refuses requests over 4.5 MB, so smaller files go through the app.
        if (file.size <= DIRECT_UPLOAD_BYTES) {
          const form = new FormData();
          form.append("pin", pin.current);
          form.append("file", file);
          const { ok, result } = await post("/api/upload", form);
          if (ok && result.fileId) return result;
          return result.message ?? "The file couldn't be uploaded. Try again.";
        }

        // Larger files go from the browser straight to Blob storage, then on to Claude.
        const check = await post("/api/upload/blob", JSON.stringify({ type: "parley.check", pin: pin.current }), true);
        if (!check.ok) return check.result.message ?? "The file couldn't be uploaded. Try again.";

        const { uploadPresigned } = await import("@vercel/blob/client");
        const stored = await uploadPresigned(blobPathFor(file.name), file, {
          access: "private",
          handleUploadUrl: "/api/upload/blob",
          clientPayload: pin.current,
          contentType: file.type || undefined,
          onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
        });
        const { ok, result } = await post(
          "/api/upload/finish",
          JSON.stringify({ pin: pin.current, url: stored.url, name: file.name }),
          true,
        );
        if (ok && result.fileId) return result;
        return result.message ?? "The file couldn't be uploaded. Try again.";
      } catch {
        return "The file couldn't be uploaded. Check your internet and try again.";
      }
    },
    [],
  );

  /** Resolves to an error message, or null when the PIN was right. */
  const unlock = useCallback(async (value: string): Promise<string | null> => {
    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: value }),
      });
      if (response.status === 401) return "That PIN isn't right. Check it and try again.";
      if (!response.ok) return "Couldn't check the PIN. Try again.";
      pin.current = value.trim();
      savePin(pin.current);
      setLocked(false);
      return null;
    } catch {
      return "Couldn't check the PIN. Check your internet and try again.";
    }
  }, []);

  return {
    ready,
    locked,
    saveFailed,
    chats,
    active: chats.find((chat) => chat.id === activeId) ?? null,
    open: setActiveId,
    send,
    retry,
    stop,
    rename,
    remove,
    unlock,
    upload,
  };
}
