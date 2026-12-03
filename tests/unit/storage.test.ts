// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAll, loadEditions, loadPrefs, saveEdition, savePrefs, type StoredEdition } from "@/lib/storage";

const edition = (key: string): StoredEdition => ({
  key,
  number: 1,
  frequency: "weekly",
  topics: ["NBA"],
  createdAt: "2026-12-01T10:00:00Z",
  newsAsOf: "2026-12-01T09:00:00Z",
  sections: [],
});

describe("storage", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("saves and loads preferences and editions", () => {
    expect(savePrefs({ topics: ["NBA"], frequency: "daily", startedAt: "2026-12-01" })).toBe(true);
    expect(loadPrefs()?.topics).toEqual(["NBA"]);
    saveEdition(edition("2026-12-01"));
    saveEdition(edition("2026-12-02"));
    expect(loadEditions().map((e) => e.key)).toEqual(["2026-12-02", "2026-12-01"]);
  });

  it("ignores a corrupt or non-array edition archive", () => {
    localStorage.setItem("personal-press:editions", "{not json");
    expect(loadEditions()).toEqual([]);
    localStorage.setItem("personal-press:editions", JSON.stringify({ key: "x" }));
    expect(loadEditions()).toEqual([]);
    localStorage.setItem("personal-press:editions", JSON.stringify([null, 3, { key: "2026-12-01" }, edition("2026-12-02")]));
    expect(loadEditions().map((e) => e.key)).toEqual(["2026-12-02"]);
  });

  it("does not throw when the browser refuses to store anything", () => {
    const refuse = () => {
      throw new DOMException("blocked", "QuotaExceededError");
    };
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: refuse, removeItem: refuse });
    expect(savePrefs({ topics: ["NBA"], frequency: "daily", startedAt: "2026-12-01" })).toBe(false);
    expect(saveEdition(edition("2026-12-01")).map((e) => e.key)).toEqual(["2026-12-01"]);
    expect(() => clearAll()).not.toThrow();
  });
});
