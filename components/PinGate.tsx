"use client";

import { useState, type FormEvent } from "react";
import { APP_NAME } from "@/lib/config";
import { Mark } from "./Mark";

export function PinGate({ onUnlock }: { onUnlock: (pin: string) => Promise<string | null> }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!pin.trim() || checking) return;
    setChecking(true);
    setError(await onUnlock(pin));
    setChecking(false);
  };

  return (
    <main className="gate">
      <form onSubmit={submit}>
        <Mark size={52} talking={checking} />
        <h1>{APP_NAME} is private</h1>
        <label htmlFor="pin">Enter your PIN to open your chats.</label>
        <input
          id="pin"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby="pin-error"
        />
        <p id="pin-error" className="note error" role="alert">{error}</p>
        <button type="submit" className="primary" disabled={!pin.trim() || checking}>
          {checking ? "Checking" : "Open chats"}
        </button>
      </form>
    </main>
  );
}
