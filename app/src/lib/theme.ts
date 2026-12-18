// Design tokens for the dark-only app (app.json userInterfaceStyle).
// Direction: design/DIRECTION.md. Screens use these instead of raw values.

export const colors = {
  background: "#000",
  surface: "#14161b",
  text: "#fff",
  textSecondary: "rgba(255, 255, 255, 0.72)",
  textMuted: "rgba(255, 255, 255, 0.5)",
  // Pills and round buttons sit on the blurred poster, so they are white at
  // low opacity rather than a solid colour.
  glass: "rgba(255, 255, 255, 0.16)",
  glassPressed: "rgba(255, 255, 255, 0.28)",
  glassActive: "rgba(255, 255, 255, 0.9)",
  // The floating "another one" button.
  action: "#f2f0ea",
  actionText: "#111",
  // Darkens the bottom of the poster so white text stays readable.
  scrim: "rgba(0, 0, 0, 0.55)",
  link: "#9cc8ff",
  error: "#ff8a80",
};

export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 12,
  md: 20,
  card: 44,
  full: 999,
};

export const type = {
  display: { fontSize: 40, lineHeight: 44, fontWeight: "600" as const, letterSpacing: -0.5 },
  title: { fontSize: 28, lineHeight: 32, fontWeight: "600" as const },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
  meta: { fontSize: 17, lineHeight: 22, fontWeight: "400" as const },
  label: { fontSize: 14, lineHeight: 18, fontWeight: "500" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" as const },
};

export const size = {
  roundButton: 64,
  roundButtonLarge: 84,
  floatingAction: 64,
  icon: 26,
  iconLarge: 34,
};
