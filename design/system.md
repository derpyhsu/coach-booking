# Design system (A 起跑線)

Implemented in `app/src/components/kit.tsx` and `motion.tsx`; the rules
for people are in `MOBILE-DESIGN.md`. This file is the critic's yardstick.

## Colour (light / dark)
bg #F3F5F9 / #0C1220 · card #FFFFFF / #161E30 · text #10172A / #EEF1F6 ·
sub #586274 / #A3ADBF · border #E3E7EE / #252F45 · outline #D5DBE5 /
#36425C · ink (hero) #16223A / #1C2A4A · inkAccent #FF9C6B / #FFAA80 ·
primary #16223A / #EEF1F6 · accent #FF6A2B / #FF7A3D (navy text on it) ·
accentText #B03A0A / #FF9C6B · accentSoft #FFE3D4 / #3A2418 · danger
#B42318 / #F5897C. All text pairs ≥ 4.5:1.

Orange only for: the start line, one main action per screen, "waiting on
you" (count, left edge of the request card), and "how soon". Not for
decoration.

## Type
System font (Noto Sans CJK / PingFang). caption 11 · label 13 · body 15/22
· title 17/24 · headline 22 · display 24. At most three sizes and two
weights per screen besides the big number.
Numerals: **one** big number per screen in Barlow Condensed 800 italic
(hero 60/64, sheet 38). Every other number is the system font with
tabular figures (row 15 bold, small 13). "到 19:00" sits at 17 regular on
the big number's baseline.

## Layout
8pt grid (4 for fine steps); 20 side margins; cards radius 16, buttons and
inputs 12, small tags 8; 48 minimum touch height. Lists are hairline rows
(min 52 high), not stacks of cards. White cards only to group (settings
groups, the request card, the hero).

## Components
- **Hero:** ink card, start line, eyebrow "下一堂課" left and "83 分鐘後"
  right (inkAccent), big time + "到 19:00", name (title), place (label).
  A status other than booked shows as one orange line under the place.
- **Request card:** white card, 4 wide orange left edge, one sentence
  ("王小明想取消今天 19:00 的課", title), reason (body sub), two 48 high
  buttons: the "keep" answer outlined left, the "yes" solid right.
- **Rows:** time (tabular, bold) with the day as a caption above when not
  today; name; place or a status tag (icon + word) on the right.
- **Settings:** grouped rows, label left, value right in sub, chevron when
  it opens something; edits happen in a sheet with one save; switches save
  at once.
- **Detail:** status tag, date line, big time, labelled info rows (small
  grey label over the value), the main action in the footer; a destructive
  action is outlined and confirms in a sheet.
- **Sheets:** title, the consequence in words, the action, then cancel.

## States
Skeleton shaped like the content; empty = why + one action; error and
offline with retry. First-run empty points to the first step.

## Motion
fast 120, base 220, slow 380 ms, decelerate curve; press dip; staggered
list entry; the start line sweeps in once; success celebration on booking.
Off with reduced motion.
