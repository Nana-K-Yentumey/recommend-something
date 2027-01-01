import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, useWindowDimensions } from "react-native";
import { useSafeAreaFrame } from "react-native-safe-area-context";

import { RecommendationCard } from "@/components/recommendation-card";
import type { MediaItem } from "@/lib/api";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const SYNOPSIS = "A hit man and a boxer cross paths.";
const netflix = { label: "Netflix", url: "https://www.netflix.com/search?q=Heat", kind: "stream" };
const apple = { label: "Apple TV", url: "https://tv.apple.com/search?term=Heat", kind: "buy" };

function phone(size: { height: number; width?: number; fontScale?: number }) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 360, fontScale: 1, scale: 3, ...size });
  jest.mocked(useSafeAreaFrame).mockReturnValue({ x: 0, y: 0, width: 360, height: size.height });
}

async function show(item: Partial<MediaItem>) {
  const shown = {
    id: "tmdb:movie:1",
    type: "movie",
    title: "Heat",
    year: 1995,
    synopsis: SYNOPSIS,
    posterUrl: null,
    genres: ["Crime", "Drama"],
    rating: 7.9,
    popularity: 1,
    length: "2h 50m",
    links: [apple, netflix],
    origin: null,
    trailer: { videoId: "x" },
    ...item,
  } as MediaItem;
  const nothing = () => {};
  await render(
    <RecommendationCard
      item={shown}
      mark={null}
      busy={false}
      onDetails={nothing}
      onTrailer={nothing}
      onMark={nothing}
    />
  );
}

describe("the card", () => {
  beforeEach(() => phone({ height: 800 }));

  it("names the first service that streams the title, and opens it", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show({});
    await fireEvent.press(screen.getByRole("link", { name: "Watch on Netflix" }));
    expect(openURL).toHaveBeenCalledWith(netflix.url);
  });

  it("names no service when none streams it, or the country wasn't checked", async () => {
    await show({ links: [apple] as MediaItem["links"] });
    expect(screen.queryByRole("link")).toBeNull();
    await show({ type: "anime" });
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("tells the story, and reads it out", async () => {
    await show({});
    expect(screen.getByText(SYNOPSIS)).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: `Heat, Movie, Crime, Drama, 1995, rated 7.9, 2h 50m, ${SYNOPSIS}`,
      })
    ).toBeTruthy();
  });

  it("leaves out the story, then the genres, when there's less room", async () => {
    phone({ height: 680 });
    await show({});
    expect(screen.queryByText(SYNOPSIS)).toBeNull();
    expect(screen.getByText("Crime, Drama")).toBeTruthy();

    phone({ height: 600 });
    await show({});
    expect(screen.queryByText("Crime, Drama")).toBeNull();
  });

  it("has less room with larger text", async () => {
    phone({ height: 720, fontScale: 1.3 });
    await show({});
    expect(screen.queryByText(SYNOPSIS)).toBeNull();
  });

  it("gives the story's place to a very long title", async () => {
    phone({ height: 720 });
    await show({ title: "Eternal Sunshine of the Spotless Mind" });
    expect(screen.queryByText(SYNOPSIS)).toBeNull();
  });
});
