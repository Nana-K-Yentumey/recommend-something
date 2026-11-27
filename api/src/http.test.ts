import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchJson, HttpError } from "./http";

const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(1_000_000);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("returns the parsed body on success", async () => {
  fetchMock.mockResolvedValueOnce(reply(200, { ok: 1 }));
  await expect(fetchJson("https://x.test")).resolves.toEqual({ ok: 1 });
});

test("retries once on 5xx", async () => {
  fetchMock.mockResolvedValueOnce(reply(502)).mockResolvedValueOnce(reply(200, { ok: 2 }));
  await expect(fetchJson("https://x.test")).resolves.toEqual({ ok: 2 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("never retries 4xx, including 429", async () => {
  fetchMock.mockResolvedValue(reply(429));
  await expect(fetchJson("https://x.test")).rejects.toEqual(new HttpError(429));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("gives up after the retry", async () => {
  fetchMock.mockResolvedValue(reply(503));
  await expect(fetchJson("https://x.test")).rejects.toEqual(new HttpError(503));
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("makes no call when the deadline has passed", async () => {
  await expect(fetchJson("https://x.test", {}, { deadline: Date.now() - 1 })).rejects.toThrow(
    "No time left"
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

test("skips the retry when the first attempt used up the deadline", async () => {
  const deadline = Date.now() + 3000;
  fetchMock.mockImplementationOnce(async () => {
    vi.setSystemTime(deadline - 50); // the attempt took almost all the time
    return reply(500);
  });
  await expect(fetchJson("https://x.test", {}, { deadline })).rejects.toEqual(new HttpError(500));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
