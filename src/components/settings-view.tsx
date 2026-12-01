"use client";

import { useActionState, useRef } from "react";
import { changePassword, logout } from "@/app/actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rules";
import { IconLogout } from "./icons";
import { ThemePicker } from "./theme-picker";

const input =
  "w-full rounded-xl border border-rule bg-surface px-4 py-3 text-[17px] outline-none placeholder:text-pencil/70 focus:border-pencil/50";

export function SettingsView() {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof changePassword>>, fd: FormData) => {
    const result = await changePassword(prev, fd);
    if (result?.ok) form.current?.reset();
    return result;
  }, undefined);

  return (
    <div>
      <div className="max-w-3xl space-y-6">
        <section className="rounded-2xl bg-surface p-5 lg:border lg:border-rule" aria-labelledby="theme-heading">
          <h2 id="theme-heading" className="text-[17px] font-semibold">Theme</h2>
          <p className="mt-1 mb-5 text-[15px] text-pencil">
            Pick a light and a dark theme; the sun/moon button switches between them. Saved on this device.
          </p>
          <ThemePicker />
        </section>

        <section className="rounded-2xl bg-surface p-5 lg:border lg:border-rule" aria-labelledby="pw">
          <h2 id="pw" className="text-[17px] font-semibold">Password</h2>
          <p className="mt-1 text-[15px] text-pencil">
            Changing it signs out your other devices. This one stays signed in.
          </p>
          <form ref={form} action={action} className="mt-4 space-y-3">
            <input name="current" type="password" required autoComplete="current-password" placeholder="Current password" aria-label="Current password" className={input} />
            <input
              name="next"
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              placeholder={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`}
              aria-label="New password"
              className={input}
            />
            <input name="confirm" type="password" required autoComplete="new-password" placeholder="Repeat new password" aria-label="Repeat new password" className={input} />
            {state?.error && (
              <p role="alert" className="px-1 text-[15px] text-red-600 dark:text-red-400">
                {state.error}
              </p>
            )}
            {state?.ok && (
              <p role="status" className="px-1 text-[15px] font-semibold text-emerald-700 dark:text-emerald-400">
                Password changed.
              </p>
            )}
            <button
              disabled={pending}
              className="rounded-xl bg-accent px-5 py-3 text-[17px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "Changing…" : "Change password"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl bg-surface p-5 lg:border lg:border-rule">
          <h2 className="text-[17px] font-semibold">Sign out</h2>
          <p className="mt-1 text-[15px] text-pencil">You&apos;ll need your password to get back in on this device.</p>
          <form action={logout} className="mt-4">
            <button className="inline-flex items-center gap-2 rounded-xl border border-rule px-5 py-3 text-[17px] font-semibold text-red-600 hover:bg-paper dark:text-red-400">
              <IconLogout className="h-5 w-5" />
              Log out
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
