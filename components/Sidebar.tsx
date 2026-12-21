"use client";

import { useState } from "react";
import { APP_NAME } from "@/lib/config";
import type { Conversation } from "@/lib/types";
import { MoonIcon, PanelIcon, PencilIcon, PlusIcon, SunIcon, TrashIcon } from "./Icons";
import { Mark } from "./Mark";

type Props = {
  chats: Conversation[];
  activeId: string | null;
  onOpen: (id: string | null) => void;
  onRename: (id: string, title: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
  dark: boolean;
  onToggleTheme: () => void;
};

function groupByDay(chats: Conversation[]) {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const today = midnight.getTime();
  const yesterday = midnight.setDate(midnight.getDate() - 1);
  return [
    { label: "Today", chats: chats.filter((chat) => chat.updatedAt >= today) },
    { label: "Yesterday", chats: chats.filter((chat) => chat.updatedAt >= yesterday && chat.updatedAt < today) },
    { label: "Earlier", chats: chats.filter((chat) => chat.updatedAt < yesterday) },
  ].filter((group) => group.chats.length > 0);
}

export function Sidebar({ chats, activeId, onOpen, onRename, onRemove, onClose, dark, onToggleTheme }: Props) {
  const [editing, setEditing] = useState<{ id: string; mode: "rename" | "delete" } | null>(null);

  const row = (chat: Conversation) => {
    const mode = editing?.id === chat.id ? editing.mode : null;

    if (mode === "rename") {
      return (
        <input
          className="rename"
          defaultValue={chat.title}
          autoFocus
          aria-label="Chat name"
          onFocus={(event) => event.target.select()}
          onBlur={(event) => {
            onRename(chat.id, event.target.value);
            setEditing(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = chat.title;
            if (event.key === "Enter" || event.key === "Escape") {
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}
        />
      );
    }

    if (mode === "delete") {
      return (
        <div className="confirm" role="group" aria-label={`Delete ${chat.title}?`}>
          <span>Delete this chat?</span>
          <button
            type="button"
            className="confirm-delete"
            onClick={() => {
              onRemove(chat.id);
              setEditing(null);
            }}
          >
            Delete
          </button>
          <button type="button" autoFocus onClick={() => setEditing(null)}>Keep</button>
        </div>
      );
    }

    return (
      <>
        <button
          type="button"
          className="chat-link"
          aria-current={chat.id === activeId ? "page" : undefined}
          onClick={() => onOpen(chat.id)}
        >
          {chat.title}
        </button>
        <span className="chat-tools">
          <button
            type="button"
            className="icon-button"
            aria-label={`Rename ${chat.title}`}
            title="Rename"
            onClick={() => setEditing({ id: chat.id, mode: "rename" })}
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`Delete ${chat.title}`}
            title="Delete"
            onClick={() => setEditing({ id: chat.id, mode: "delete" })}
          >
            <TrashIcon />
          </button>
        </span>
      </>
    );
  };

  return (
    <aside className="sidebar" aria-label="Chats">
      <div className="sidebar-top">
        <span className="brand"><Mark size={24} />{APP_NAME}</span>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Hide chats" title="Hide chats">
          <PanelIcon />
        </button>
      </div>
      <button type="button" className="new-chat" onClick={() => onOpen(null)}><PlusIcon />New chat</button>
      <nav className="chat-list" aria-label="Saved chats">
        {chats.length === 0 && <p className="empty">Your chats will be saved here, in this browser.</p>}
        {groupByDay(chats).map((group) => (
          <section key={group.label}>
            <h2>{group.label}</h2>
            <ul>
              {group.chats.map((chat) => (
                <li key={chat.id} className={chat.id === activeId ? "chat-row active" : "chat-row"}>{row(chat)}</li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <button type="button" className="theme-toggle" onClick={onToggleTheme}>
        {dark ? <SunIcon /> : <MoonIcon />}
        {dark ? "Light mode" : "Dark mode"}
      </button>
    </aside>
  );
}
