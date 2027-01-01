"use client";

import { useEffect, useState } from "react";

const reloaders = new Set<() => Promise<void>>();

type Answer<T> = { url: string; data?: T; error?: string };

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));
  // Only an office has a sign-in. A session ends after some hours.
  if (response.status === 401) window.location.replace("/sign-in");
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body as T;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");

/** Loads a screen's data and loads it again after every change, so counts in the menu and on the page agree. */
export function useApi<T>(url: string): { data?: T; error?: string } {
  const [answer, setAnswer] = useState<Answer<T>>({ url });
  useEffect(() => {
    let latest = 0;
    const load = async () => {
      const mine = ++latest;
      const next: Answer<T> = await call<T>(url).then((data) => ({ url, data }), (error) => ({ url, error: messageOf(error) }));
      if (mine === latest) setAnswer(next);
    };
    void load();
    reloaders.add(load);
    return () => {
      latest = -1;
      reloaders.delete(load);
    };
  }, [url]);
  return answer.url === url ? answer : {};
}

/** Sends a change to the server. Keeps a refusal on the screen next to the button that caused it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run<T = unknown>(url: string, method: "POST" | "PATCH", body: object | FormData): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const result = await call<T>(url, { method, body: body instanceof FormData ? body : JSON.stringify(body) });
      // Waits for the fresh data, so a result never appears next to an old list.
      await Promise.all([...reloaders].map((reload) => reload()));
      return result;
    } catch (problem) {
      setError(messageOf(problem));
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error };
}
