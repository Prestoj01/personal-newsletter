"use client";

import { useCallback, useEffect, useState } from "react";
import { loadSources, type EditionSources } from "@/lib/sources";

/** Loads headlines for exactly these topics (and nothing else). `retry` tries again after a failure. */
export function useEditionSources(topics: string[] | null) {
  const [sources, setSources] = useState<EditionSources | null>(null);
  // The error remembers which topic list failed, so picking different topics drops an old error right away.
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = topics?.join("\u0000") ?? null;
  const error = failure && failure.key === key ? failure.message : null;

  useEffect(() => {
    if (key === null || key === "") return;
    let cancelled = false;
    loadSources(key.split("\u0000")).then(
      (s) => !cancelled && (setSources(s), setFailure(null)),
      (e: Error) => !cancelled && setFailure({ key, message: e.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    setFailure(null);
    setAttempt((n) => n + 1);
  }, []);

  return { sources, error, retry };
}
