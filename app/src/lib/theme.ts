// Design tokens for the dark-only app (app.json userInterfaceStyle).
// Direction: design/DIRECTION.md. Screens use these instead of raw values.

export const colors = {
  background: "#000",
  surface: "#14161b",
  text: "#fff",
  textSecondary: "rgba(255, 255, 255, 0.72)",
  textMuted: "rgba(255, 255, 255, 0.5)",
  // Round buttons sit on the blurred poster, so they are white at
  // low opacity rather than a solid colour.
  glass: "rgba(255, 255, 255, 0.16)",
  glassPressed: "rgba(255, 255, 255, 0.28)",
  // The "Pick one" button, and whatever is switched on.
  action: "#f2f0ea",
  actionPressed: "#d8d5cb",
  actionText: "#111",
  // Two layers over the blurred poster. The second only darkens the lower part,
  // where the text is, so the poster's colour survives further up. Together
  // they keep white text readable even over a white poster.
  scrim: "rgba(0, 0, 0, 0.5)",
  scrimBelow: "linear-gradient(180deg, rgba(0, 0, 0, 0) 25%, rgba(0, 0, 0, 0.5) 60%)",
  // The glass over the moving posters. Darkest at the bottom, behind the message.
  scrimOpening:
    "linear-gradient(180deg, rgba(0, 0, 0, 0.42) 0%, rgba(0, 0, 0, 0.62) 45%, rgba(0, 0, 0, 0.88) 85%)",
  // Behind labels at the top of the card, above the darker part.
  pill: "rgba(0, 0, 0, 0.45)",
  // Skip and save, which can lie over the edge of a white poster.
  sideButton: "rgba(0, 0, 0, 0.6)",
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
  card: 40,
  full: 999,
};

// Gabarito, in two weights. The weight is part of the family name: Android
// ignores fontWeight on a custom font.
export const font = {
  regular: "Gabarito_400Regular",
  bold: "Gabarito_600SemiBold",
};

export const type = {
  display: { fontFamily: font.bold, fontSize: 42, lineHeight: 44, letterSpacing: -0.6 },
  // The display size on phones too short for it.
  displaySmall: { fontFamily: font.bold, fontSize: 32, lineHeight: 34, letterSpacing: -0.4 },
  title: { fontFamily: font.bold, fontSize: 30, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: font.bold, fontSize: 19, lineHeight: 24 },
  body: { fontFamily: font.regular, fontSize: 17, lineHeight: 26 },
  meta: { fontFamily: font.regular, fontSize: 17, lineHeight: 22 },
  label: { fontFamily: font.regular, fontSize: 15, lineHeight: 18 },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 17 },
};

// Text beside fixed-size controls grows with the system setting up to this,
// so the card's buttons never get pushed off a small screen.
export const MAX_FONT_SCALE = 1.35;

export const size = {
  roundButton: 56,
  // At the sides of a pill. Three of them share a line on a narrow phone.
  pillPadding: 12,
  nextButton: 76,
  // The smallest comfortable touch target on Android.
  touch: 48,
  icon: 26,
  iconLarge: 34,
  // How far each card in the deck shows below the one in front.
  deckStep: 12,
};
