import { render, screen } from "@testing-library/react-native";

import appConfig from "../../app.json";
import { Player } from "@/components/player";

jest.mock("react-native-webview", () => {
  const { View } = jest.requireActual("react-native");
  return { WebView: (props: object) => <View testID="player" {...props} /> };
});

describe("the trailer player", () => {
  // YouTube's rules want the app's store id there, so a rename has to reach it.
  it("tells YouTube which app it plays in", async () => {
    await render(<Player videoId="dQw4w9WgXcQ" />);
    expect(screen.getByTestId("player").props.source.baseUrl).toBe(
      `https://${appConfig.expo.android.package}`
    );
  });
});
