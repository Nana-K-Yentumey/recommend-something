// Connects gestures to the phone's animation thread, which tests don't have.
jest.mock("react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings", () => ({
  installUIRuntimeBindings: jest.fn(),
}));

require("react-native-gesture-handler/jestSetup");

// A phone without bars at the top and bottom.
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("react-native-safe-area-context/jest/mock").default
);
