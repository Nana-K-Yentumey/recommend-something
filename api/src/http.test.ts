import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchJson, HttpError, isTimeout } from "./http";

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

test("retries once on a network error", async () => {
  fetchMock
    .mockRejectedValueOnce(new TypeError("fetch failed"))
    .mockResolvedValueOnce(reply(200, { ok: 3 }));
  await expect(fetchJson("https://x.test")).resolves.toEqual({ ok: 3 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("doesn't retry a body that isn't JSON", async () => {
  fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));
  await expect(fetchJson("https://x.test")).rejects.toBeInstanceOf(SyntaxError);
  expect(fetchMock).toHaveBeenCalledTimes(1);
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
  const error = await fetchJson("https://x.test", {}, { deadline: Date.now() - 1 }).catch(
    (thrown: unknown) => thrown
  );
  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toBe("No time left for the request");
  expect(isTimeout(error)).toBe(true);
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

test("retries once when the body stops arriving", async () => {
  const stalled = new Response(
    new ReadableStream({
      start: (controller) => controller.error(new DOMException("Timed out", "TimeoutError")),
    })
  );
  fetchMock.mockResolvedValueOnce(stalled).mockResolvedValueOnce(reply(200, { ok: 4 }));
  await expect(fetchJson("https://x.test")).resolves.toEqual({ ok: 4 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("passes on how long Retry-After says to wait", async () => {
  const limited = (headers: HeadersInit) => new Response("{}", { status: 429, headers });
  fetchMock.mockResolvedValueOnce(limited({ "retry-after": "30" }));
  await expect(fetchJson("https://x.test")).rejects.toMatchObject({ retryAfterMs: 30_000 });
  fetchMock.mockResolvedValueOnce(limited({}));
  await expect(fetchJson("https://x.test")).rejects.toMatchObject({ retryAfterMs: null });
});
