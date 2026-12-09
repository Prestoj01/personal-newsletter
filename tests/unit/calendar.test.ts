import { describe, expect, it } from "vitest";
import { buildReminderIcs, escapeIcsText, foldIcsLine } from "@/lib/calendar";

const bytes = (s: string) => new TextEncoder().encode(s).length;

describe("calendar reminders", () => {
  it("escapes commas, semicolons, backslashes and newlines in text", () => {
    expect(escapeIcsText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("leaves short lines alone and folds long ones at 75 bytes", () => {
    expect(foldIcsLine("SUMMARY:short")).toBe("SUMMARY:short");
    const long = "DESCRIPTION:" + "x".repeat(200);
    const lines = foldIcsLine(long).split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(bytes(line)).toBeLessThanOrEqual(75);
    expect(lines.slice(1).every((l) => l.startsWith(" "))).toBe(true);
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join("")).toBe(long);
  });

  it("never splits a multi-byte character when folding", () => {
    const line = "SUMMARY:" + "📰".repeat(40);
    const unfolded = foldIcsLine(line)
      .split("\r\n")
      .map((l, i) => (i ? l.slice(1) : l))
      .join("");
    expect(unfolded).toBe(line);
  });

  it("builds a valid weekly all-day reminder for a share link with commas", () => {
    const url = "https://example.com/read/?beats=nfl,coffee&run=weekly";
    const ics = buildReminderIcs("weekly", new Date(2026, 11, 31), url, new Date("2026-12-09T10:20:30.456Z"), "fixed-id");
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("DTSTART;VALUE=DATE:20261231");
    expect(unfolded).toContain("DTEND;VALUE=DATE:20270101");
    expect(unfolded).toContain("DTSTAMP:20261209T102030Z");
    expect(unfolded).toContain("RRULE:FREQ=WEEKLY");
    expect(unfolded).toContain("UID:fixed-id@extra-extra");
    expect(unfolded).toContain("DESCRIPTION:Your new edition is ready: https://example.com/read/?beats=nfl\\,coffee&run=weekly");
    expect(unfolded).toContain(`URL:${url}`);
    for (const line of ics.split("\r\n")) expect(bytes(line)).toBeLessThanOrEqual(75);
  });

  it("repeats every two weeks for biweekly papers", () => {
    expect(buildReminderIcs("biweekly", new Date(2026, 0, 1), "https://x.test/", new Date(), "id")).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2");
  });
});
