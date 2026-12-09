import { expect, test } from "@playwright/test";
import { chip, mainEdition, seedPaper } from "./helpers";

test("build a paper, preview it, print it and come back to the same edition", async ({ page }) => {
  await page.goto("/");
  await chip(page, "NFL").click();
  await page.getByPlaceholder(/Taylor Swift/).fill("chiefs");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("button", { name: /Remove Kansas City Chiefs/ })).toBeVisible(); // alias resolved
  await page.getByRole("radio", { name: /Daily/ }).click();

  const preview = page.locator("[data-fly-target]");
  await expect(preview.getByText("All the news on NFL & Kansas City Chiefs", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: /Print my edition/ }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Printing your edition" })).toBeAttached();
  await page.waitForURL(/\/read\/$/);
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  await expect(mainEdition(page).getByText("Daily edition")).toBeVisible();

  // Reloading the same day shows the same edition, not a new one.
  await page.reload();
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  const editions = await page.evaluate(() => JSON.parse(localStorage.getItem("personal-press:editions") ?? "[]").length);
  expect(editions).toBe(1);
});

test("the kinetic headline adds its topic to the builder", async ({ page }) => {
  await page.goto("/");
  const word = page.getByRole("heading", { level: 1 }).getByRole("button");
  const label = (await word.getAttribute("title"))!.replace(/^Add | to my paper$/g, "");
  await word.click();
  await expect(page.locator("#builder").getByText(label).first()).toBeVisible();
});

test("open a sample paper and make it your own", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Read a sample/ }).click();
  await expect(page).toHaveURL(/beats=/);
  await expect(mainEdition(page).getByText("Shared paper")).toBeVisible();
  await page.getByRole("button", { name: /Make it my paper/ }).click();
  await page.waitForURL(/\/read\/$/);
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
});

test("a shared link rebuilds the exact paper, including free-text topics", async ({ page }) => {
  await page.goto("/read/?beats=kansas-city-chiefs,travis-kelce&run=daily");
  await expect(mainEdition(page).getByText("Travis Kelce catches two touchdowns", { exact: false }).first()).toBeVisible();
  await page.getByRole("link", { name: "Customize it first" }).click();
  await expect(page.getByRole("button", { name: /Remove travis kelce/i })).toBeVisible();
});

test("clip a story into the scrapbook and unclip it", async ({ page }) => {
  await seedPaper(page, ["NBA", "Coffee"]);
  await page.goto("/read/");
  const counter = page.locator("header [data-clippings-target]");
  await expect(counter).toHaveText("0");
  await mainEdition(page).getByRole("button", { name: /^Clip "/ }).first().click();
  await expect(counter).toHaveText("1");
  await expect(mainEdition(page).getByRole("button", { name: /^Unclip "/ })).toHaveCount(1);

  await page.getByRole("link", { name: /Clippings/ }).first().click();
  await page.waitForURL(/clippings/);
  await expect(page.locator("main article")).toHaveCount(1);
  await page.getByRole("button", { name: /^Unclip "/ }).click();
  await expect(page.getByText("Nothing clipped yet")).toBeVisible();
  await expect(counter).toHaveText("0");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("printing skips the press animation", async ({ page }) => {
    await page.goto("/");
    await chip(page, "Coffee").click();
    const started = Date.now();
    await page.getByRole("button", { name: /Print my edition/ }).first().click();
    await page.waitForURL(/\/read\/$/);
    expect(Date.now() - started).toBeLessThan(1500);
    await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  });
});

test("the ticker follows your beats once you have a paper", async ({ page }) => {
  await page.goto("/");
  const ticker = page.getByLabel(/headlines/).first();
  await expect(ticker.getByText("Extra!", { exact: true })).toBeVisible();
  await expect(ticker.getByText("Sports", { exact: true }).first()).toBeAttached();

  await seedPaper(page, ["NBA", "Coffee"]);
  await page.goto("/read/");
  await expect(page.getByLabel("Latest headlines on your beats").getByText("Your beats", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Latest headlines on your beats").getByText("NBA report", { exact: false }).first()).toBeAttached();
});

test("the night edition is remembered and follows the system until chosen", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night"); // system preference
  await page.getByRole("button", { name: /day edition/i }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day"); // explicit choice wins
  await ctx.close();
});

test("printing shows just the paper, in day colors", async ({ page }) => {
  await seedPaper(page, ["NBA", "Coffee"]);
  await page.addInitScript(() => {
    localStorage.setItem("extra-extra:theme", "night");
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void (window as unknown as { printed: number }).printed++;
  });
  await page.goto("/read/");
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  await page.getByRole("button", { name: "Print a paper copy" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);

  await page.emulateMedia({ media: "print" });
  for (const chrome of ["header", "aside", "footer"]) await expect(page.locator(chrome).first()).toBeHidden();
  await expect(mainEdition(page).getByText(/Printed from Extra Extra/)).toBeVisible();
  await expect(mainEdition(page).getByRole("button", { name: /^Clip "/ }).first()).toBeHidden();
  // Night edition on screen, but paper prints dark ink on white.
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(255, 255, 255)");
});

test("the weather ear shows local weather after you opt in", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "en-US", permissions: ["geolocation"], geolocation: { latitude: 39.0997, longitude: -94.5786 } });
  const page = await ctx.newPage();
  let requested = "";
  await page.route("https://api.open-meteo.com/**", (route) => {
    requested = route.request().url();
    return route.fulfill({
      json: { current: { temperature_2m: 54.4, weather_code: 2, is_day: 1 }, daily: { temperature_2m_max: [61.2], temperature_2m_min: [44.6] } },
    });
  });
  await seedPaper(page, ["NBA"]);
  await page.goto("/read/");
  await mainEdition(page).getByRole("button", { name: /Add your weather/ }).click();
  const ear = mainEdition(page).getByLabel(/^Weather:/);
  await expect(ear).toHaveAttribute("aria-label", "Weather: 54°F, Partly cloudy, high 61°, low 45°");
  expect(requested).toContain("latitude=39.10");
  // Remembered on the next visit without asking again.
  await page.reload();
  await expect(mainEdition(page).getByLabel(/^Weather:/)).toBeVisible();
  await ctx.close();
});

test("today's edition and the scrapbook still open offline", async ({ page, context }) => {
  await seedPaper(page, ["NBA", "Coffee"]);
  await page.goto("/read/");
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  await mainEdition(page).getByRole("button", { name: /^Clip "/ }).first().click();
  // Wait for the service worker to install and take control, then warm its cache with a reload.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  });
  await page.reload();
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Offline edition" })).toBeVisible();
  await page.goto("/clippings/");
  await expect(page.locator("main article")).toHaveCount(1);
  await context.setOffline(false);
});

test("the app is installable: manifest and service worker are served", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Extra Extra", display: "standalone", start_url: "/read/" });
  const sw = await request.get("/sw.js");
  expect(sw.ok()).toBe(true);
  expect(await sw.text()).toContain('const BASE = ""');
});

test("explains the problem when the browser won't save the paper", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.goto("/");
  await chip(page, "NFL").click();
  let message = "";
  page.once("dialog", (d) => {
    message = d.message();
    void d.dismiss();
  });
  await page.getByRole("button", { name: /Print my edition/ }).first().click();
  await expect.poll(() => message).toContain("isn't letting Extra Extra save your paper");
  await expect(page.getByRole("status").filter({ hasText: "Printing your edition" })).not.toBeAttached();
  await expect(page).not.toHaveURL(/\/read\//);
});

test("a failed headline download can be retried", async ({ page }) => {
  await seedPaper(page, ["NFL"]);
  let fail = true;
  await page.route("**/data/topics/*.json", (route) => (fail ? route.fulfill({ status: 503, body: "" }) : route.fallback()));
  await page.goto("/read/");
  const alert = page.getByRole("alert").filter({ hasText: "HTTP 503" });
  await expect(alert).toBeVisible();

  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
});

test("the night edition toggle still works when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
  await page.getByRole("button", { name: /night edition/i }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  expect(errors).toEqual([]);
});

test("the live preview can retry after headlines fail to load", async ({ page }) => {
  let fail = true;
  await page.route("**/data/topics/*.json", (route) => (fail ? route.fulfill({ status: 503, body: "" }) : route.fallback()));
  await page.goto("/");
  const preview = page.locator("[data-fly-target]");
  const alert = preview.getByRole("alert").filter({ hasText: "Couldn't load headlines" });
  await expect(alert).toBeVisible();

  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).not.toBeAttached();
  await expect(preview.locator("article").first()).toBeVisible();
});

test("the calendar reminder downloads as a valid .ics file", async ({ page }) => {
  await seedPaper(page, ["NFL"], "biweekly");
  await page.goto("/read/");
  await expect(mainEdition(page).getByText("No. 1")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add reminders to my calendar" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("extra-extra-reminder.ics");
  const ics = (await (await file.createReadStream()).toArray()).map(String).join("");
  expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(ics).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});

test("picking new topics clears an old preview error while they load", async ({ page }) => {
  let fail = true;
  await page.route("**/data/topics/*.json", async (route) => {
    if (fail) return route.fulfill({ status: 503, body: "" });
    await new Promise((r) => setTimeout(r, 1500)); // keep the new topic loading for a moment
    return route.fallback();
  });
  await page.goto("/");
  const preview = page.locator("[data-fly-target]");
  const alert = preview.getByRole("alert").filter({ hasText: "Couldn't load headlines" });
  await expect(alert).toBeVisible();

  fail = false;
  await chip(page, "NFL").click();
  await expect(alert).not.toBeAttached({ timeout: 1000 });
  await expect(preview.locator("article").first()).toBeVisible();
});

test("the topic picker explains the limit once it's reached", async ({ page }) => {
  await page.goto("/");
  const builder = page.locator("#builder");
  const limit = builder.getByRole("status").filter({ hasText: "the most one paper holds" });
  await expect(builder.getByRole("combobox", { name: "Your own topic" })).toBeVisible();
  const chips = builder.locator("button[aria-pressed]");
  for (let i = 0; i < 12; i++) await chips.nth(i).click();
  await expect(limit).toBeVisible();
  await expect(builder.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await chips.first().click(); // removing one lifts the limit
  await expect(limit).not.toBeVisible();
});

test("the weather ear says when location access is blocked", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: "en-US" });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, fail) => fail?.({ code: 1, message: "denied" } as GeolocationPositionError);
  });
  await seedPaper(page, ["NBA"]);
  await page.goto("/read/");
  await mainEdition(page).getByRole("button", { name: /Add your weather/ }).click();
  await expect(mainEdition(page).getByRole("alert").filter({ hasText: "Location is blocked" })).toBeVisible();
  await expect(mainEdition(page).getByRole("button", { name: /retry/ })).toBeVisible();
  await ctx.close();
});

test("the install button goes away quietly if the browser withdraws the prompt", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("[data-fly-target] article").first()).toBeVisible(); // hydrated, so the listener is attached
  await page.evaluate(() => {
    const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: () => Promise.reject(new DOMException("already shown", "InvalidStateError")),
      userChoice: new Promise(() => {}),
    });
    window.dispatchEvent(offer);
  });
  const install = page.getByRole("button", { name: /Install the app/ });
  await install.click();
  await expect(install).not.toBeAttached();
  expect(errors).toEqual([]);
});
