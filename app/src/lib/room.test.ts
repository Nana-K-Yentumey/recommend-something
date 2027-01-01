import { renderHook } from "@testing-library/react-native";
import { useWindowDimensions } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";

import { useRoom } from "@/lib/room";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

// A Galaxy S24: 780 high, of which 34 and 15 are its own bars.
const WITH_BARS = 780;
const BARS = { top: 34, bottom: 15, left: 0, right: 0 };
const WITHOUT_BARS = 731;

async function room(phone: { window: number; frame: number; bars?: typeof BARS; fontScale?: number }) {
  const { window: height, frame, bars = BARS, fontScale = 1 } = phone;
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 360, height, fontScale, scale: 3 });
  jest.mocked(useSafeAreaFrame).mockReturnValue({ x: 0, y: 0, width: 360, height: frame });
  jest.mocked(useSafeAreaInsets).mockReturnValue(bars);
  const { result } = await renderHook(() => useRoom());
  return result.current;
}

describe("the room on the home screen", () => {
  it("leaves out the phone's bars in a build, where the window includes them", async () => {
    expect(await room({ window: WITH_BARS, frame: WITH_BARS })).toBe(WITHOUT_BARS);
  });

  it("leaves them out only once in Expo Go, where the window already does", async () => {
    expect(await room({ window: WITHOUT_BARS, frame: WITH_BARS })).toBe(WITHOUT_BARS);
  });

  it("is the window on the web, which has no frame and no bars", async () => {
    const bars = { top: 0, bottom: 0, left: 0, right: 0 };
    expect(await room({ window: 705, frame: 0, bars })).toBe(705);
  });

  it("is less with larger text, up to the limit that the text has", async () => {
    const normal = await room({ window: WITH_BARS, frame: WITH_BARS });
    const large = await room({ window: WITH_BARS, frame: WITH_BARS, fontScale: 1.3 });
    const huge = await room({ window: WITH_BARS, frame: WITH_BARS, fontScale: 2 });
    expect(large).toBeLessThan(normal);
    expect(huge).toBeLessThan(large);
    expect(await room({ window: WITH_BARS, frame: WITH_BARS, fontScale: 3 })).toBe(huge);
  });
});
