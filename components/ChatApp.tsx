"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { APP_NAME, STARTERS, USER_NAME } from "@/lib/config";
import { kindOf, MAX_FILE_BYTES, MAX_FILES_PER_MESSAGE, TOO_LARGE, UNSUPPORTED } from "@/lib/files";
import { prepareImage } from "@/lib/prepareFile";
import type { Attachment } from "@/lib/types";
import { newId, useChats } from "@/lib/useChats";
import { Composer } from "./Composer";
import type { PendingFile } from "./FileChip";
import { DownIcon, PanelIcon, PlusIcon } from "./Icons";
import { Mark } from "./Mark";
import { MessageView } from "./MessageView";
import { PinGate } from "./PinGate";
import { Sidebar } from "./Sidebar";

const isNarrow = () => window.matchMedia("(max-width: 860px)").matches;

function greeting() {
  const hour = new Date().getHours();
  const part = hour < 5 ? "Up late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return USER_NAME ? `${part}, ${USER_NAME}` : part;
}

export function ChatApp() {
  const { ready, locked, saveFailed, chats, active, open, send, retry, stop, rename, remove, unlock, upload } =
    useChats();
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const filesRef = useRef<PendingFile[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);

  const activeId = active?.id ?? null;
  const messages = active?.messages;
  const writing = messages?.at(-1)?.status === "streaming";

  useEffect(() => {
    setSidebarOpen(!isNarrow());
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  useEffect(() => {
    document.title = active ? `${active.title} | ${APP_NAME}` : APP_NAME;
  }, [active]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isNarrow()) setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  const toBottom = useCallback(() => {
    following.current = true;
    setAtBottom(true);
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  useLayoutEffect(toBottom, [activeId, toBottom]);

  // Follow the reply as it grows, unless the reader has scrolled up.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const element = scroller.current;
    if (!element) return;
    following.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    setAtBottom(following.current);
  };

  const focusInput = () => requestAnimationFrame(() => input.current?.focus());

  const openChat = (id: string | null) => {
    open(id);
    if (isNarrow()) setSidebarOpen(false);
    else focusInput();
  };

  const changeFiles = (change: (files: PendingFile[]) => PendingFile[]) => {
    filesRef.current = change(filesRef.current);
    setFiles(filesRef.current);
  };

  const addFiles = (added: File[]) => {
    for (const original of added) {
      const id = newId();
      const base = { id, name: original.name || "Pasted image", size: original.size };
      const kind = kindOf(original.name, original.type);
      const taken = filesRef.current.filter((file) => file.status !== "error").length;
      const error = !kind
        ? UNSUPPORTED
        : original.size > MAX_FILE_BYTES
          ? TOO_LARGE
          : taken >= MAX_FILES_PER_MESSAGE
          ? `You can send up to ${MAX_FILES_PER_MESSAGE} files at a time.`
          : null;
      if (error || !kind) {
        changeFiles((files) => [...files, { ...base, status: "error", error: error ?? UNSUPPORTED }]);
        continue;
      }
      changeFiles((files) => [...files, { ...base, kind, status: "uploading" }]);
      void (async () => {
        const { file, thumb } = kind === "image" ? await prepareImage(original) : { file: original, thumb: undefined };
        const onProgress = (progress: number) =>
          changeFiles((files) => files.map((item) => (item.id === id ? { ...item, progress } : item)));
        const result =
          file.size > MAX_FILE_BYTES
            ? TOO_LARGE
            : await upload(new File([file], base.name, { type: file.type }), onProgress);
        // Ignore the result if the file was removed while it uploaded.
        changeFiles((files) =>
          files.map((item) =>
            item.id !== id
              ? item
              : typeof result === "string"
                ? { ...item, thumb, status: "error", error: result }
                : { ...item, thumb, size: file.size, kind: result.kind, fileId: result.fileId, status: "ready", progress: undefined },
          ),
        );
      })();
    }
  };

  const submit = () => {
    const ready = filesRef.current.filter((file) => file.status === "ready" && file.fileId);
    if (!draft.trim() && ready.length === 0) return;
    const attachments: Attachment[] = ready.map(({ fileId, name, kind, size, thumb }) => ({
      fileId: fileId!,
      name,
      kind: kind!,
      size,
      ...(thumb ? { thumb } : {}),
    }));
    send(draft, attachments);
    setDraft("");
    changeFiles(() => []);
    toBottom();
    if (!isNarrow()) focusInput();
  };

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");
  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepth.current += 1;
      setDragging(true);
    },
    onDragOver: (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    },
    onDragLeave: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      addFiles([...event.dataTransfer.files]);
    },
  };

  const fillStarter = (prompt: string) => {
    setDraft(prompt);
    const element = input.current;
    element?.focus();
    requestAnimationFrame(() => element?.setSelectionRange(prompt.length, prompt.length));
  };

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    setDark(!dark);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("parley.theme", next);
    } catch {
      // Storage is blocked. The choice lasts until the page is closed.
    }
  };

  if (!ready) {
    return <main className="gate" aria-label="Opening your chats"><Mark size={52} talking /></main>;
  }
  if (locked) return <PinGate onUnlock={unlock} />;

  const composer = (
    <Composer
      inputRef={input}
      value={draft}
      onChange={setDraft}
      files={files}
      onAddFiles={addFiles}
      onRemoveFile={(id) => changeFiles((current) => current.filter((file) => file.id !== id))}
      onSend={submit}
      onStop={stop}
      writing={writing}
    />
  );

  return (
    <div className={sidebarOpen ? "app with-sidebar" : "app"}>
      {sidebarOpen && (
        <>
          <Sidebar
            chats={chats}
            activeId={activeId}
            onOpen={openChat}
            onRename={rename}
            onRemove={remove}
            onClose={() => setSidebarOpen(false)}
            dark={dark}
            onToggleTheme={toggleTheme}
          />
          <button type="button" className="scrim" aria-label="Hide chats" tabIndex={-1} onClick={() => setSidebarOpen(false)} />
        </>
      )}

      <main className="stage" {...dropHandlers}>
        {dragging && (
          <div className="drop-zone" aria-hidden="true">
            <p>Drop files to add them</p>
          </div>
        )}
        <header className="topbar">
          {!sidebarOpen && (
            <button type="button" className="icon-button" onClick={() => setSidebarOpen(true)} aria-label="Show chats" title="Show chats">
              <PanelIcon />
            </button>
          )}
          <span className="topbar-title">{active?.title}</span>
          {!sidebarOpen && active && (
            <button type="button" className="icon-button" onClick={() => openChat(null)} aria-label="New chat" title="New chat">
              <PlusIcon />
            </button>
          )}
        </header>

        {saveFailed && (
          <p className="banner" role="alert">
            This browser isn&apos;t saving your chats. Delete old chats, or leave private browsing.
          </p>
        )}

        {messages ? (
          <>
            <div className="scroller" ref={scroller} onScroll={onScroll}>
              <div className="thread">
                {messages.map((message, index) => (
                  <MessageView
                    key={message.id}
                    message={message}
                    isLast={index === messages.length - 1}
                    onRetry={retry}
                  />
                ))}
              </div>
            </div>
            <div className="dock">
              {!atBottom && (
                <button type="button" className="to-latest" onClick={toBottom}><DownIcon />Latest</button>
              )}
              {composer}
              <p className="fine-print">AI can make mistakes. Check anything important.</p>
            </div>
          </>
        ) : (
          <div className="welcome">
            <div className="welcome-inner">
              <Mark size={64} />
              <h1>{greeting()}.<br />Where shall we start?</h1>
              {composer}
              <ul className="starters">
                {STARTERS.map((starter) => (
                  <li key={starter.title}>
                    <button type="button" onClick={() => fillStarter(starter.prompt)}>{starter.title}</button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
