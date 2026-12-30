import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { ReactNode } from "react";

import { colors } from "@/lib/theme";

const DESCRIPTION = "Tap once and get one good thing to watch or read.";

/** The page around the web build. It is only used while exporting, never on a phone. */
export default function Html({ children }: { children: ReactNode }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    // The background fills the window beside the app's column, and shows while it loads.
    <html lang="en" {...htmlAttributes} style={{ backgroundColor: colors.background, colorScheme: "dark" }}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>Unbored</title>
        <meta name="description" content={DESCRIPTION} />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
