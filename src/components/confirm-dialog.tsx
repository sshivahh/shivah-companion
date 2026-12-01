"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";

type ConfirmOptions = {
  title: string;
  message?: string;
  /** Text on the confirm button, e.g. "Delete lesson". */
  confirmLabel: string;
  /** Red confirm button for things that can't be undone. Defaults to true. */
  destructive?: boolean;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null);

/**
 * App-styled replacement for window.confirm():
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title: "Delete this lesson?", confirmLabel: "Delete lesson" }))) return;
 */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside ConfirmProvider");
  return ctx;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...o, resolve })),
    [],
  );

  const close = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog {...pending} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  destructive = true,
  onClose,
}: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Safe default: Cancel has focus, so an accidental Enter doesn't delete anything.
    cancelRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Capture phase + stop: Escape closes only this dialog, not the one underneath.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <button aria-label="Cancel" tabIndex={-1} onClick={() => onClose(false)} className="absolute inset-0 cursor-default bg-black/40 animate-fade-in" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        className="relative w-full max-w-sm rounded-3xl bg-paper p-5 shadow-2xl shadow-black/30 animate-modal-in"
      >
        <h2 id={titleId} className="text-[20px] leading-tight font-bold tracking-tight">
          {title}
        </h2>
        {message && (
          <p id={messageId} className="mt-2 text-[15px] leading-relaxed text-pencil">
            {message}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onClose(false)}
            className="rounded-xl border border-rule bg-surface py-3 text-[17px] font-semibold hover:bg-rule/30"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onClose(true)}
            className={`rounded-xl py-3 text-[17px] font-semibold hover:opacity-90 ${
              destructive ? "bg-red-600 text-white dark:bg-red-500" : "bg-accent text-on-accent"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
