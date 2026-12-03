import { afterEach, describe, expect, it, vi } from "vitest";
import { getJson } from "@/lib/sources";

describe("getJson", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("explains a timed-out download and retries on the next call", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: 1 })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getJson("topics/slow.json")).rejects.toThrow(/taking too long/);
    await expect(getJson("topics/slow.json")).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("reports HTTP errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    await expect(getJson("topics/down.json")).rejects.toThrow("HTTP 503");
  });

  it("downloads each file once", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await Promise.all([getJson("topics/once.json"), getJson("topics/once.json")]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
