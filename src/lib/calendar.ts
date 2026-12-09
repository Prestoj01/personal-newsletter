import { APP_NAME } from "./config";
import type { Frequency } from "./frequency";

const RRULES: Record<Frequency, string> = {
  daily: "FREQ=DAILY",
  weekly: "FREQ=WEEKLY",
  biweekly: "FREQ=WEEKLY;INTERVAL=2",
  monthly: "FREQ=MONTHLY",
};

/** How long the browser gets to start the download before its temporary file URL is released. */
const REVOKE_DELAY_MS = 60_000;

const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

/** iCalendar TEXT values must escape backslashes, semicolons, commas and newlines (RFC 5545 §3.3.11). */
export const escapeIcsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines over 75 bytes are folded onto continuation lines that start with a space (RFC 5545 §3.1). */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    // The first line holds 75 bytes; continuation lines hold 74 plus their leading space.
    if (bytes + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** The .ics text for a recurring all-day reminder, starting on `firstDate`. */
export function buildReminderIcs(frequency: Frequency, firstDate: Date, readUrl: string, now = new Date(), uid = crypto.randomUUID()): string {
  const next = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate() + 1);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${escapeIcsText(APP_NAME)}//EN`,
    "BEGIN:VEVENT",
    `UID:${uid}@extra-extra`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(firstDate)}`,
    `DTEND;VALUE=DATE:${ymd(next)}`,
    `RRULE:${RRULES[frequency]}`,
    `SUMMARY:${escapeIcsText(`📰 New ${APP_NAME} edition`)}`,
    `DESCRIPTION:${escapeIcsText(`Your new edition is ready: ${readUrl}`)}`,
    `URL:${readUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(foldIcsLine)
    .join("\r\n");
}

/** A recurring all-day calendar reminder for each new edition. Static sites can't send email; calendars can still remind you. */
export function downloadReminder(frequency: Frequency, firstDate: Date, readUrl: string) {
  const ics = buildReminderIcs(frequency, firstDate, readUrl);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "extra-extra-reminder.ics" });
  a.click();
  // Revoking right after click() can cancel the download in some browsers (notably Safari and Firefox).
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
