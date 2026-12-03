"use client";

import { useCallback, useEffect, useState } from "react";
import { loadSources, type EditionSources } from "@/lib/sources";

/** Loads headlines for exactly these topics (and nothing else). `retry` tries again after a failure. */
export function useEditionSources(topics: string[] | null) {
  const [sources, setSources] = useState<EditionSources | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = topics?.join("\u0000") ?? null;

  useEffect(() => {
    if (key === null || key === "") return;
    let cancelled = false;
    loadSources(key.split("\u0000")).then(
      (s) => !cancelled && (setSources(s), setError(null)),
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return { sources, error, retry };
}
