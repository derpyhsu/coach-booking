# Notes for app-launch-kit (brand-and-design), from running it on coach-booking

Things that did not work as written, or needed a workaround.

1. **Cloud sessions can't reach the references.** The container's network
   blocks Mobbin, the App Store and Play Store (proxy 403), so "collect
   screenshots in a real browser" fails from the agent's own shell.
   Workaround used: the desktop app's built-in browser on Derpy's PC opened
   the App Store listing, a script laid the screenshots out in the page, and
   the browser screenshot (which the session keeps as a file) became the
   reference. The skill should name this path, and the fallback (the person
   saves screenshots from their phone into `design/references/`).
2. **Store listing images are marketing composites,** often tilted or
   overlaid with slogans. Fine for type, colour and containers; poor for
   spacing. Say so, and prefer real screens (Mobbin, or the person's phone)
   for the side-by-side step.
3. **The container renders Chinese in a fallback font** (WenQuanYi Zen Hei),
   not Noto Sans CJK, so type judgements on screenshots are wrong. Fix used:
   `npm pack @fontsource/noto-sans-tc`, copy the .woff subsets to
   `~/.fonts`, and a fontconfig alias that prefers "Noto Sans TC" for
   sans-serif. Worth a script in the kit (`scripts/setup-fonts.sh`).
4. **The skill doesn't say what medium the three directions are drawn in.**
   Building three variants in React Native is slow; static HTML mockups at
   390x844 rendered with Playwright were quick. Gotcha: local fonts only load
   when the page is opened from a file (page.goto file://), not setContent.
   A ready `mockup.mjs` template (tokens as CSS variables, light and dark,
   tab bar, icon font) would save an hour.
5. **The critic prompt should be in the kit.** It worked well as a fresh
   subagent given only image paths, the checklist and the previous review;
   writing that prompt from scratch each time is easy to get wrong (it must
   not see the designer's reasoning).
6. **Round 1 found the directions were "the same layout repainted"** even
   though the designer thought they differed. Add to step 3: before
   rendering, write each direction's structure in one line (what drives the
   page: hero, timeline, date strip, dashboard) and check no two share it.
7. **A critic rule conflicted with the brand:** it asked to remove the
   orange start-line wedge (the signature). The skill should tell the critic
   which element is the chosen signature so it critiques its execution
   rather than its existence.
