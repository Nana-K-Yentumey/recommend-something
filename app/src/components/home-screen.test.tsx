import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { createGestureController } from "react-native-gesture-handler/jest-utils";

import HomeScreen from "@/app/(tabs)/index";
import type { MediaItem } from "@/lib/api";
import { useMark } from "@/lib/history";
import { feelChoice, feelNext } from "@/lib/haptics";
import { takePick } from "@/lib/ready-picks";
import { savedStore } from "@/lib/saved";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/haptics", () => ({ feelNext: jest.fn(), feelChoice: jest.fn() }));
jest.mock("@/lib/ready-picks", () => ({ takePick: jest.fn(), useReadyPicks: () => [] }));

const nextPick = jest.mocked(takePick);

function title(id: string): MediaItem {
  return {
    id: `tmdb:movie:${id}`,
    type: "movie",
    title: `Film ${id}`,
    year: 2001,
    synopsis: "",
    posterUrl: null,
    genres: ["Drama"],
    rating: 8,
    popularity: 1,
    length: null,
    links: [],
    origin: null,
    trailer: null,
  };
}

let now = 1_000_000;

/** Taps a button, long enough after the last tap to count as a new one. */
async function tap(name: string) {
  now += 1000;
  await fireEvent.press(screen.getByRole("button", { name }));
}

/** Drags the front card sideways and lets go, slowly enough not to be a flick. */
async function swipe(translationX: number) {
  now += 1000;
  const finger = createGestureController("deck");
  await act(async () => {
    finger.begin();
    finger.activate();
    finger.update({ translationX });
    finger.end({ translationX, velocityX: 0 });
  });
}

const savedIds = () => savedStore.get().map((item) => item.id);

async function startWith(...ids: string[]) {
  for (const id of ids) nextPick.mockResolvedValueOnce(title(id));
  await render(<HomeScreen />, { wrapper: GestureHandlerRootView });
  await tap("Pick one for me");
  await screen.findByText(`Film ${ids[0]}`);
}

describe("swiping", () => {
  beforeEach(() => {
    nextPick.mockReset();
    jest.spyOn(Date, "now").mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  it("left skips the title without saving or marking it", async () => {
    await startWith("left1", "left2");
    await swipe(-400);
    await screen.findByText("Film left2");
    expect(savedIds()).not.toContain("tmdb:movie:left1");
    expect(screen.getByRole("button", { name: "back, to Film left1" })).toBeTruthy();
  });

  it("right saves the title and moves on, and undo takes that back", async () => {
    await startWith("right1", "right2");
    await swipe(400);
    await screen.findByText("Film right2");
    expect(savedIds()).toContain("tmdb:movie:right1");

    await tap("undo, to Film right1");
    await screen.findByText("Film right1");
    expect(savedIds()).not.toContain("tmdb:movie:right1");
  });

  it("right on a saved title keeps it saved, also after going back", async () => {
    await startWith("kept1", "kept2");
    await tap("save");
    await swipe(400);
    await screen.findByText("Film kept2");
    await tap("back, to Film kept1");
    await screen.findByText("Film kept1");
    expect(savedIds()).toContain("tmdb:movie:kept1");
  });

  it("a short drag changes nothing", async () => {
    await startWith("short1");
    await swipe(-60);
    expect(screen.getByText("Film short1")).toBeTruthy();
    expect(nextPick).toHaveBeenCalledTimes(1);
  });
});

describe("the home screen", () => {
  beforeEach(() => {
    nextPick.mockReset();
    jest.spyOn(Date, "now").mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  it("a double tap on 'not for me' doesn't mark the next title too", async () => {
    nextPick.mockResolvedValueOnce(title("five")).mockResolvedValueOnce(title("six"));
    await render(<HomeScreen />, { wrapper: GestureHandlerRootView });
    await tap("Pick one for me");
    await screen.findByText("Film five");

    await tap("not for me");
    await screen.findByText("Film six");
    await fireEvent.press(screen.getByRole("button", { name: "not for me" }));
    expect(screen.getByRole("button", { name: "not for me", selected: false })).toBeTruthy();
    expect(nextPick).toHaveBeenCalledTimes(2);
  });

  it("back undoes a mark even if the pick after it had to be retried", async () => {
    nextPick
      .mockResolvedValueOnce(title("three"))
      .mockRejectedValueOnce(Object.assign(new Error("offline"), { kind: "offline" }))
      .mockResolvedValueOnce(title("four"));
    await render(<HomeScreen />, { wrapper: GestureHandlerRootView });
    await tap("Pick one for me");
    await screen.findByText("Film three");
    await tap("seen it");
    await screen.findByText(/seem to be offline/);
    await tap("Another one");
    await screen.findByText("Film four");
    await tap("undo, to Film three");
    expect(screen.getByRole("button", { name: "seen it", selected: false })).toBeTruthy();
  });


  it("vibrates once per tap, and says 'back' when there is no mark to undo", async () => {
    nextPick
      .mockResolvedValueOnce(title("seven"))
      .mockResolvedValueOnce(title("eight"))
      .mockResolvedValueOnce(title("nine"));
    await render(<HomeScreen />, { wrapper: GestureHandlerRootView });
    await tap("Pick one for me");
    await screen.findByText("Film seven");
    await tap("Another one");
    await screen.findByText("Film eight");
    expect(screen.getByRole("button", { name: "back, to Film seven" })).toBeTruthy();
    jest.mocked(feelNext).mockClear();
    jest.mocked(feelChoice).mockClear();

    await tap("not for me");
    await screen.findByText("Film nine");
    expect(feelChoice).toHaveBeenCalledTimes(1);
    expect(feelNext).not.toHaveBeenCalled();
  });

  it("keeps the card when the next pick can't be loaded", async () => {
    nextPick.mockResolvedValueOnce(title("one"));
    await render(<HomeScreen />, { wrapper: GestureHandlerRootView });
    await tap("Pick one for me");
    await screen.findByText("Film one");

    nextPick.mockRejectedValueOnce(Object.assign(new Error("offline"), { kind: "offline" }));
    await tap("Another one");

    expect(await screen.findByText(/seem to be offline/)).toBeTruthy();
    expect(screen.getByText("Film one")).toBeTruthy();
  });

  it("moves on after 'not for me', and going back undoes the mark", async () => {
    nextPick.mockResolvedValueOnce(title("one")).mockResolvedValueOnce(title("two"));
    let mark: ReturnType<typeof useMark> = null;
    function MarkOfFirst() {
      mark = useMark("tmdb:movie:one");
      return null;
    }
    await render(
      <>
        <HomeScreen />
        <MarkOfFirst />
      </>,
      { wrapper: GestureHandlerRootView }
    );
    await tap("Pick one for me");
    await screen.findByText("Film one");

    await tap("not for me");
    await screen.findByText("Film two");
    expect(mark).toBe("hidden");

    await tap("undo, to Film one");
    await waitFor(() => expect(mark).toBeNull());
    expect(screen.getByText("Film one")).toBeTruthy();
  });
});
