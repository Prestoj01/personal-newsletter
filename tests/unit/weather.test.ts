// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { describeWeather, getWeather, unitFor, weatherUrl } from "@/lib/weather";

describe("weather", () => {
  it("describes WMO codes the way a weather box would", () => {
    expect(describeWeather(0).label).toBe("Sunny");
    expect(describeWeather(0, false).label).toBe("Clear");
    expect(describeWeather(2).label).toBe("Partly cloudy");
    expect(describeWeather(63).label).toBe("Rain");
    expect(describeWeather(81).label).toBe("Rain");
    expect(describeWeather(75).label).toBe("Snow");
    expect(describeWeather(96).label).toBe("Thunderstorms");
  });

  it("uses Fahrenheit for the US and Celsius elsewhere", () => {
    expect(unitFor("en-US")).toBe("F");
    expect(unitFor("en-GB")).toBe("C");
    expect(unitFor("fr")).toBe("C");
  });

  it("only sends rounded coordinates", () => {
    const url = new URL(weatherUrl({ lat: 39.0997265, lon: -94.5785667 }, "F"));
    expect(url.searchParams.get("latitude")).toBe("39.10");
    expect(url.searchParams.get("longitude")).toBe("-94.58");
    expect(url.searchParams.get("temperature_unit")).toBe("fahrenheit");
  });

  describe("getWeather", () => {
    const place = { lat: 39.1, lon: -94.58 };
    afterEach(() => {
      vi.unstubAllGlobals();
      localStorage.clear();
    });

    it("reads the forecast and gives up on a stalled request", async () => {
      const body = { current: { temperature_2m: 71.6, weather_code: 2, is_day: 1 }, daily: { temperature_2m_max: [75.2], temperature_2m_min: [60.4] } };
      const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body)));
      vi.stubGlobal("fetch", fetchMock);
      await expect(getWeather(place, "F")).resolves.toMatchObject({ temp: 72, high: 75, low: 60, code: 2, isDay: true });
      expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it("rejects a response without the expected fields instead of showing NaN", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: true, reason: "nope" }))));
      await expect(getWeather(place, "C")).rejects.toThrow(/Unexpected/);
    });

    it("reuses a recent forecast for the same place, but not for a new one", async () => {
      const reply = (temp: number) =>
        new Response(JSON.stringify({ current: { temperature_2m: temp, weather_code: 0, is_day: 1 }, daily: { temperature_2m_max: [temp], temperature_2m_min: [temp] } }));
      const fetchMock = vi.fn().mockResolvedValueOnce(reply(50)).mockResolvedValueOnce(reply(80));
      vi.stubGlobal("fetch", fetchMock);
      await expect(getWeather(place, "F")).resolves.toMatchObject({ temp: 50 });
      await expect(getWeather(place, "F")).resolves.toMatchObject({ temp: 50 }); // cached
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await expect(getWeather({ lat: 25.76, lon: -80.19 }, "F")).resolves.toMatchObject({ temp: 80 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
