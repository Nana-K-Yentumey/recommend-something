import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";

import AboutScreen from "@/app/about";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({})) }));

describe("the about screen", () => {
  it("opens the privacy policy, which Google Play requires inside the app", async () => {
    await render(<AboutScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Privacy policy" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      "https://github.com/Nana-K-Yentumey/unbored/blob/main/PRIVACY.md"
    );
  });
});
