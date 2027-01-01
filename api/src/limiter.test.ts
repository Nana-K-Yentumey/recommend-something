import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { allowRequest } from "./limiter";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const countAllowed = (ip: string, requests: number) =>
  Array.from({ length: requests }, () => allowRequest(ip)).filter(Boolean).length;

test("allows 300 requests a minute per address, then refuses", () => {
  expect(countAllowed("192.0.2.1", 310)).toBe(300);
  expect(allowRequest("192.0.2.2")).toBe(true);
});

test("allows requests again a minute later", () => {
  countAllowed("192.0.2.3", 301);
  vi.setSystemTime(Date.now() + 60_000);
  expect(allowRequest("192.0.2.3")).toBe(true);
});

test("forgets the oldest address once 1000 are held", () => {
  countAllowed("192.0.2.4", 301);
  for (let caller = 0; caller < 999; caller++) allowRequest(`caller-${caller}`);
  expect(allowRequest("192.0.2.4")).toBe(false);
  allowRequest("one-more");
  expect(allowRequest("192.0.2.4")).toBe(true);
});
