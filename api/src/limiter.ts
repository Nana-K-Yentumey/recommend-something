const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60;
const MAX_CALLERS = 1000;

const callers = new Map<string, { windowStart: number; requests: number }>();

/**
 * Counts a request and says whether the caller may make it. Counts live in one
 * Lambda instance's memory, so this only blunts a flood from one address.
 */
export function allowRequest(ip: string): boolean {
  const now = Date.now();
  const caller = callers.get(ip);
  if (caller && now - caller.windowStart < WINDOW_MS) {
    caller.requests++;
    return caller.requests <= MAX_REQUESTS;
  }
  // Set again, so the first caller in the map has the oldest window.
  callers.delete(ip);
  if (callers.size >= MAX_CALLERS) callers.delete(callers.keys().next().value!);
  callers.set(ip, { windowStart: now, requests: 1 });
  return true;
}
