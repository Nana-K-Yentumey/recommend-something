import {
  API_URL,
  deferred,
  fetchMock,
  jsonResponse,
  resetPhone,
  startApp,
  title,
  type App,
} from "@/lib/test-support";
import type { RecommendRequest } from "@/lib/api";

const REQUEST: RecommendRequest = {
  types: ["comic"],
  typeWeights: { comic: 1.5 },
  region: "GB",
  genres: ["Drama"],
  weights: { Drama: 1.2 },
  exclude: ["a"],
  services: [8],
};

const RETRY_MESSAGE = "Couldn't find one right now. Tap to retry.";
const OFFLINE_MESSAGE = "You seem to be offline. Check your connection and tap to retry.";

let api: App["api"];

beforeEach(async () => {
  jest.useFakeTimers();
  resetPhone();
  jest.spyOn(console, "error").mockImplementation(() => {});
  ({ api } = startApp());
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const failureMessage = (call: Promise<unknown>) =>
  call.then(
    () => "no error",
    (error: unknown) => api.errorMessage(error)
  );

describe("recommend", () => {
  test("sends the whole request and returns the title", async () => {
    fetchMock.mockResolvedValue(jsonResponse(title("a")));

    await expect(api.recommend(REQUEST)).resolves.toEqual(title("a"));

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${API_URL}/recommend`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(REQUEST);
  });

  test("gives up on a server that never answers, and aborts the request", async () => {
    fetchMock.mockReturnValue(deferred<Response>().promise);

    const message = failureMessage(api.recommend(REQUEST));
    await jest.advanceTimersByTimeAsync(12_000);

    await expect(message).resolves.toBe(RETRY_MESSAGE);
    expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(true);
  });

  test("gives up on a body that stalls after the headers", async () => {
    fetchMock.mockResolvedValue({
      ...jsonResponse(null),
      json: () => deferred<unknown>().promise,
    } as Response);

    const message = failureMessage(api.recommend(REQUEST));
    await jest.advanceTimersByTimeAsync(12_000);

    await expect(message).resolves.toBe(RETRY_MESSAGE);
  });

  test("leaves no timer behind once it is done", async () => {
    fetchMock.mockResolvedValue(jsonResponse(title("a")));
    await api.recommend(REQUEST);
    expect(jest.getTimerCount()).toBe(0);
  });

  test.each([
    ["no network", () => Promise.reject(new TypeError("Network request failed")), OFFLINE_MESSAGE],
    [
      "a connection lost during the body",
      async () =>
        ({
          ...jsonResponse(null),
          json: () => Promise.reject(new TypeError("Network request failed")),
        }) as Response,
      OFFLINE_MESSAGE,
    ],
    ["a 429", async () => jsonResponse({}, 429), "Busy right now. Try again in a minute."],
    ["a 503", async () => jsonResponse({}, 503), RETRY_MESSAGE],
    [
      "a body that isn't JSON",
      async () =>
        ({
          ...jsonResponse(null),
          json: () => Promise.reject(new SyntaxError("Unexpected token")),
        }) as Response,
      RETRY_MESSAGE,
    ],
    ["a body that isn't a title", async () => jsonResponse({ id: "a" }), RETRY_MESSAGE],
  ])("explains %s", async (_case, respond, expected) => {
    fetchMock.mockImplementation(respond);
    await expect(failureMessage(api.recommend(REQUEST))).resolves.toBe(expected);
  });
});

describe("fetchServices", () => {
  const NETFLIX = { id: 8, name: "Netflix", logoUrl: "https://img.test/8.jpg" };

  test("returns the region's services, dropping malformed ones", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ services: [NETFLIX, { id: "9" }, null] }));

    await expect(api.fetchServices("GB")).resolves.toEqual([NETFLIX]);
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API_URL}/services?region=GB`);
  });

  test("rejects a body without services", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    await expect(failureMessage(api.fetchServices("GB"))).resolves.toBe(RETRY_MESSAGE);
  });
});
