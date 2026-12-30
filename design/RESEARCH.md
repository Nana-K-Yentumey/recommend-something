# Design research, December 26, 2026

Which design approach, agent skills and MCP servers suit this app: free, small,
Expo Go, Windows and one Android phone. "Checked" means a claim was verified
against its source by three independent passes; the rest is our reading of the
documentation. Nobody has tested an app like this one, so each rule is an
inference from related work.

## The choice

**Content-first cards, with Material 3 Expressive's rule of one dominant,
labelled action.** Built with the rules in Expo's official skills. Nothing was
installed or added to the app.

## Design approaches

| Approach | Evidence | Verdict |
|---|---|---|
| Material 3 Expressive | Checked: people found the right element 33% faster and finished 20% faster (48 people, 10 apps). Google tested its own system | Take the hierarchy: size, colour and reach for one action. Skip the look, which would compete with the posters |
| Content-first | None measured that we could check | Keep: the poster is what people judge, and it gives every card its own look |
| Few choices | Checked, but disputed: more options lowered sales in a field test, where two did best, not one | Keep one card. Don't claim it is proven best |
| Apple's guidelines, Liquid Glass | Nothing passed the check | Later, for iOS |
| Calm technology, game feel | Nothing passed the check | Only as restraint: one vibration and one movement per tap |

Rules that came out of it, and where they are used:

1. **Every action keeps a visible label** (checked). Google's tests got worse
   when labels were removed. The main button had none; it then said `another`. Since
   December 30, 2026 the labelled `Skip` and `Save` at the sides do its job.
2. **Undo says so.** The arrow reads `Undo` after a mark and `Back` otherwise.
3. **Two picks in a row differ in type** (checked for lists of movies, not for
   cards). Needs three allowed types, so there is still a fallback.
4. **Motion answers at once.** The card used to start slowly. A first version at
   280 ms was too fast on the phone, so it now takes 450 ms after a button and
   300 ms after a swipe, and still moves fastest at the start.
5. **One vibration per tap,** never the only feedback.
6. **Genres on the card.** Our judgement: a poster and a title say little about
   a title nobody has heard of. Left out on short screens.

Not done: a "why this pick" line on the card. The evidence is weak and it takes
room; the details screen has one.

## Agent skills

| Skill | Licence | Fit |
|---|---|---|
| [Expo](https://github.com/expo/skills) | MIT | **Best.** Made for this stack: motion, native UI and design tokens. The `eas-*` ones concern paid services |
| [Software Mansion](https://github.com/software-mansion-labs/skills) | MIT | Reanimated reference by its makers. Overlaps with Expo's |
| Anthropic frontend-design | see repository | Already in use. Good on taste, says little about phones |
| [Impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | Good reviews, some for native, but it runs its own program and hooks |
| [Vercel React Native](https://github.com/vercel-labs/agent-skills) | MIT | Mostly speed of long lists, which this app doesn't have |
| [Vercel web guidelines](https://github.com/vercel-labs/web-interface-guidelines) | MIT | For the web |
| [Callstack](https://github.com/callstackincubator/agent-skills) | MIT | Performance and upgrades, not design |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | Catalogue of styles. We have a direction already |

## MCP servers

| Server | Free? | Fit |
|---|---|---|
| [mobile-mcp](https://github.com/mobile-next/mobile-mcp) | Yes, no account found | **Best.** Lets the agent see and tap the real phone. Needs `adb` and USB debugging. Sends usage data unless `MOBILEMCP_DISABLE_TELEMETRY=1` is set. Not tried yet |
| [Expo](https://docs.expo.dev/eas/ai/mcp/) | Account needed; docs search needs a paid plan | Its local tools don't mention physical Android phones |
| Maestro | Command-line tool is open source | For automated tests. No page found for its MCP server |
| [Figma](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) | 20 calls a month on a viewer seat | We design in code |
| [Mobbin](https://mobbin.com/pricing) | No, from $10 a month | Breaks the no-cost rule |
| [21st.dev](https://21st.dev/pricing) | 2 unlocks a day | React components, apparently for the web |
| Google Stitch | Page didn't load | Not judged |

## Sources

- [Google's CHI 2026 study](https://research.google/pubs/usability-hasnt-peaked-exploring-how-expressive-design-overcomes-the-usability-plateau/)
  and [its article, with what didn't work](https://design.google/library/expressive-material-design-google-research)
- [Choice overload in the field](https://pubsonline.informs.org/doi/fpi/10.1287/msom.2022.0659)
  and [when it happens](https://www.kellogg.northwestern.edu/academics-research/research/detail/2015/when-product-assortment-leads-to-choice-overload-a-conceptual/)
- [Varied movie recommendations](https://link.springer.com/article/10.1007/s11257-016-9178-6)
- [Showing why something was recommended](https://ics.uci.edu/~kobsa/papers/2012-RecSys-Kobsa.pdf)
