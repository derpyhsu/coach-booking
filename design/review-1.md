# Design review 1: coach home "今日", directions A, B, C

Reviewer: independent critic, screenshots only (390x844 @2x, light and dark,
zh-TW only). All px below are dp (screenshot px / 2) unless marked "@2x".

Screen job: "When is my next class, and is anything waiting on me?" in one
glance, many times a day.

Shared mock content (all three): 16:37 now, next class 18:00 Amy, a cancel
request from 王小明 for 19:00 today, two classes later this week. No English
screenshots, no long names, no zero / many states were supplied, so every
"Content" line below fails for all three by default.

---

## Problems common to all three (fix once)

1. **Primary action buttons are 44 high, not 48.** Measured: A 804 to 892
   @2x, C 908 to 996 @2x = 44dp. AGENTS.md says 48 minimum. Set the kit
   button height to 48 (or 52 for the primary pair).
2. **Bottom nav is not optically aligned.** The active tab's 4dp orange bar
   sits above the icon and pushes the icon and label about 5dp lower than
   the inactive tabs' icons and labels. Put the indicator in an absolutely
   positioned layer (or reserve the 4dp on every tab) so all three icons
   share one top edge.
3. **Latin next to CJK looks one step small.** "Amy" in the list rows reads
   visibly smaller and lighter than "王小明" at the same nominal size. Bump
   Latin by about 1dp or use a medium weight for Latin runs in names.
4. **Italic condensed display numerals everywhere.** The sports italic is
   used for the hero time, every list time, counts ("1") and dates ("24",
   "25"). Used everywhere, it stops being a signature. Keep it for one number
   per screen; list times should be the UI face with tabular figures.
5. **Content coverage.** Only two short names, one request, two upcoming
   items. Need: an English screenshot (long strings such as "Cancellation
   requested" will break B's inline status and C's 4-up quick actions), a
   long name (e.g. "Christopher Wellington" / "歐陽娜娜娜"), 0 pending, 5+
   pending, no class today, and an offline banner.

---

## Direction A: "Hero card"

Navy hero card with a huge 18:00, a diagonal orange wedge holding an
"已預約" chip; below it an unboxed "需要您處理" item with two buttons, then
"之後的課" list.

### Checklist

| Line | Result | Why |
|---|---|---|
| One-second read: what and what to tap | Pass | 18:00 Amy answers question 1 instantly; the cancel request with two buttons answers question 2. |
| One clear focal point | Fail (partial) | 18:00 wins, but the orange wedge is the loudest colour on screen and it decorates nothing important (a redundant "已預約" chip). |
| Max 3 sizes, 2 weights | Fail | Hero 48ish, title 24, section 15, pending title 16, body 14, time-italic 17, small-italic 11, chip 13: 6+ sizes, 3 weights plus italic. |
| Secondary lighter by colour, not tiny | Pass | Grey 大安館・重訓區 is normal size, lighter colour. |
| Spacing on a scale, grouping | Pass (mostly) | Sections clearly separated; pending item's text and buttons share the 86dp indent. |
| Left edges line up | Pass | Page edge 20dp; item text and list names both at 86dp. Hero content inset 40dp is consistent with its card. |
| Side margins identical | Pass | 20dp throughout. |
| Nothing almost aligned | Fail | Nav icons (common issue 2); "1" count in section header sits about 2dp lower than the title baseline. |
| CJK/Latin baseline and size | Fail | Common issue 3; "到/19:00" sets 到 in a different face and size from 19:00. |
| Tabular figures | Pass | List times keep equal widths. |
| Line height | Pass | Single lines only; fine. |
| No orphan CJK | Pass | None. |
| Neutrals + one accent | Fail | Accent orange is used as a large decorative slab, not for meaning. |
| Dark mode designed | Pass (weak) | Card lifts to a lighter navy, primary button flips to light fill. But the wedge goes brighter orange and dominates even more at night. |
| No gradient/glow/glass | Pass | Flat. The diagonal is a "sporty" device; it is not done with care (see gaps). |
| One icon set | Pass | Nav icons consistent outline. |
| Shared radii/heights | Fail | Hero 24 radius, chip full pill, buttons 12; buttons 44 high (common 1). |
| Containers have a reason | Pass | Only the hero is boxed. |
| Shadows | Pass | None. |
| Real content | Fail | See common 5. |
| Copy, buttons say the action | Pass (mostly) | "同意取消" good. "不同意" is vague: say "請照常上課" or "保留這堂課". "到/19:00" is a typo-looking range; AGENTS.md wants "18:00 到 19:00". |
| Empty/error/offline designed | Not shown | Fail by absence. |

### Beside Things 3 "今天" and Mindbody home (Upcoming)

1. **The wedge is noise.** Things 3 gets its "today" weight from type and
   whitespace; Mindbody's "Upcoming" card has one tinted date block. A's
   orange triangle takes 35% of the card and carries only a status that is
   always "booked". Fix: delete the wedge and the chip. Put "83 分鐘後" as a
   14dp orange label on the right of the eyebrow row, and let the hero be a
   single navy surface (or a plain surface with a 4dp left orange rule).
2. **Range text "到/19:00" is broken typography.** Italic slash, mixed faces,
   baseline lower than 18:00's. Fix: render "18:00 到 19:00" with 18:00 at
   48dp display and "到 19:00" at 17dp UI face, regular, 70% white, sharing
   the 18:00 baseline, 8dp gap. No slash.
3. **Pending block lacks affordance and urgency.** Mindbody and Things put
   actionable items on a row with a clear tap target; A's pending item is
   floating text with an italic "19:00" that looks like the list below it.
   Fix: wrap the pending item in a 1dp-bordered (or tinted 4% orange) surface
   with 16dp padding, put "今天 19:00" as plain text after the name, drop the
   italic time column, make buttons 48dp tall, and move the reason to its own
   14dp grey line (it is free text and can be long).

---

## Direction B: "Big date + timeline"

Huge "24" with 星期二 / 11 月・今日, a summary sentence, a tinted request
card with text-only actions, a "現在 16:37" line, a vertical timeline for
today, then day groups (25, 26).

### Checklist

| Line | Result | Why |
|---|---|---|
| One-second read | Fail | The biggest thing is "24", which answers "what is the date", not "when is my next class". 18:00 is 17dp italic in a list. |
| One focal point | Fail | "24", the orange request header, and the orange now-line compete. |
| Max 3 sizes, 2 weights | Fail | 24 (~48), 25/26 (~24), times (~17), 星期二 bold 16, summary 16 with bold runs, card title 16 bold, body 14, now label 11: 7+ sizes. |
| Secondary lighter by colour | Pass | Grey sublines are normal size. |
| Spacing, grouping | Fail | "現在 16:37" sits 10dp under the request card and reads as its footer; big empty gaps (40dp) between day groups vs 20dp inside. |
| Left edges line up | Fail | Page items at 20dp, timeline times at 24dp, later-day times at 30dp, day numbers at 21dp. Names at 112dp in timeline vs 84dp in day rows. Four different left edges. |
| Side margins identical | Pass | 20dp. |
| Nothing almost aligned | Fail | Times 24 vs 30dp; the timeline rail runs 50dp past the last item and stops at nothing. |
| CJK/Latin baseline | Fail | "Amy" vs "王小明" (common 3); "・申請取消中" inline is smaller and floats above the name baseline. |
| Tabular figures | Pass | Times align. |
| Line height | Pass | Fine. |
| No orphan CJK | Pass | None. |
| Neutrals + one accent | Pass (barely) | Orange means "now / pending", but it is on 6 different elements, so it stops signalling. |
| Dark mode designed | Pass | Tinted card steps up, orange lightened. |
| No gradient/glow | Pass | Flat. |
| One icon set | Pass | Nav only. |
| Shared radii/heights | Fail | Actions are bare text with no visible target; height unknowable, looks about 20dp. |
| Containers have a reason | Pass | Only the request is boxed. |
| Shadows | Pass | None. |
| Real content | Fail | Common 5. |
| Copy | Pass | Best copy of the three: "王小明想取消今天 19:00" and the summary sentence "今天 2 堂課，下一堂 83 分鐘後" answer the job in words. |
| Empty/error/offline | Not shown | Fail by absence. |

### Beside Things 3 "今天 / 即將到來" and Mindbody home

B is structurally closest to Things 3 (day headers with big numerals, items
under them), which is a good model for "之後的課".

1. **The signature number is the wrong number.** Things 3 uses big
   numerals only on the scrolling Upcoming list, never as the today header.
   Fix: drop the 48dp "24"; title row becomes "今日" 24dp bold with
   "11 月 24 日 星期二" 14dp grey above it. Promote the next class: render the
   18:00 timeline row at 34dp display with "Amy" 18dp semibold, 16dp padding,
   so it is the largest thing on screen.
2. **Actions have no affordance.** Things and Mindbody use real buttons /
   chevrons for anything that changes data. "不同意 / 同意取消" are naked
   words 40dp apart. Fix: 48dp tall buttons, secondary outline + primary
   filled, full width split 1:1 inside the card, 12dp above them.
3. **Four left edges.** Things 3 keeps checkbox, title and section headers
   on two edges only. Fix: one time column at 20dp (all times, today and
   later days), width 64dp; one content column at 96dp for every name;
   timeline rail and dot live in a 16dp gutter between them and the rail
   ends at the last dot's centre. Move "現在 16:37" 16dp lower so it belongs
   to the timeline, and render it as a 1dp line with the label inside the
   time column.

---

## Direction C: "Dashboard cards"

Greeting header, stats card (今天 2 堂 / 本週 6 堂 / 等您回覆 1 件) with the
next class as a strip, a 4-up quick actions card, a pending card, and an
upcoming card.

### Checklist

| Line | Result | Why |
|---|---|---|
| One-second read | Fail | The eye lands on three big numbers (2, 6, 1) before the next class; 18:00 is the fourth-biggest item and lives under a divider. |
| One focal point | Fail | Three stat numbers + 18:00 + orange "1" + orange bar + "83 分鐘後" in orange all compete. |
| Max 3 sizes, 2 weights | Fail | Greeting 24, stats ~32, 18:00 ~24, units 14, labels 13, card titles 17, body 14, quick-action labels 13: 7+. |
| Secondary lighter by colour | Pass | Grey sublines are normal size. |
| Spacing, grouping | Fail | Quick-actions card has about 4dp above the tiles and 6dp below the labels; other cards have 16dp. Cramped. |
| Left edges line up | Fail | Header text at 20dp, card edges at 16dp, card content at 32dp, stat labels at 40dp, stat numbers at 52dp. |
| Side margins identical | Fail | Header 20dp vs cards 16dp on the same screen. |
| Nothing almost aligned | Fail | **Double vertical rules in the stats card**: each column has its own left rule and a separator 15dp to the left of it (measured at x 266/296 and 492/522 @2x). Stat labels sit 12dp left of their numbers. |
| CJK/Latin baseline | Fail | Common 3; "2 堂" unit sits on the numeral baseline but the italic numeral overhangs, so the unit looks low. |
| Tabular figures | Pass | Times align. |
| Line height | Pass | Fine. |
| No orphan CJK | Pass | None. |
| Neutrals + one accent | Pass (barely) | Orange is meaning (pending, next), but on 5 elements. |
| Dark mode designed | Fail (partial) | Card steps exist, but quick-action tiles in dark are almost the card colour (tile vs card about 3% lightness), so tiles vanish. |
| No gradient/glow | Pass | Flat. |
| One icon set | Pass | Same stroke family; the QR icon is filled and denser than the outline icons beside it. Minor fail. |
| Shared radii/heights | Fail | Card radius 20, tiles 20, buttons 12, buttons 44 high. |
| Containers have a reason | Fail | Card inside card: tinted icon tiles inside a white card; the next-class strip is a section inside the stats card. Four stacked cards for a screen with five pieces of data. |
| Shadows | Pass | None. |
| Real content | Fail | Common 5; 4-up quick actions will truncate in English ("Notification settings"). |
| Copy | Fail (partial) | "等您回覆 1 件" and "需要您處理 1 件" say the same thing twice on one screen. "課表" quick action duplicates the nav tab. "不同意" vague, as in A. |
| Empty/error/offline | Not shown | Fail by absence. |

### Beside 國泰世華 CUBE home and Mindbody home

C is the CUBE pattern (summary card, icon grid, sections). CUBE does it with
more density and tighter alignment; it also has 20+ things to show, which a
coach with 2 classes today does not.

1. **Stats outrank the answer.** CUBE's account summary is the answer to
   "how much money"; here the answer is 18:00 Amy, and it is demoted. Fix:
   move the next class to the top of the first card at 34dp display with
   "Amy" 18dp semibold and "83 分鐘後" as an orange 14dp label; drop the
   stats row entirely or shrink it to a single 14dp grey line
   ("今天 2 堂・本週 6 堂") under the header. The pending count is already in
   the pending card.
2. **Card-in-card and duplicated navigation.** CUBE's icon grid has no tile
   backgrounds inside its card. Fix: remove the quick-actions card or, if
   開放時段 and 邀請學生 must stay, render them as two 48dp outline buttons
   in one row, no outer card. Remove "課表" (it is a tab).
3. **Grid hygiene.** CUBE holds one left edge per card. Fix: delete the
   per-column left rules in the stats card (keep only the two separators),
   left-align labels with numbers, set card margin to 20dp to match the
   header, card padding 16dp on all sides including the quick-action card.

---

## Do the directions really differ in structure?

Partly. **A and C share the same skeleton**: header (date + title + avatar),
next-class block, "需要您處理" block with the same two buttons, "之後的課"
list with time / name / place. C adds a stats row and a quick-action grid and
puts everything in cards; A puts the next class in a loud hero and leaves the
rest unboxed. That is the same information order, repainted with different
containers.

**B is the only structurally different one**: it orders by time (request,
now-line, today's timeline, later days) rather than by type of thing, and
it uses a sentence summary instead of a hero. Its hierarchy is wrong (the
date is the hero) but the model, "today as a timeline with a now-line", is a
real alternative.

All three share the same nav, palette, display numeral and avatar, so they
read as one brand in three layouts, which is fine for a direction round.

---

## Ranking for this audience (coach, many glances a day)

1. **A.** Fastest answer to both questions with the fewest elements; fix
   the wedge, the "到/" range and the pending block and it is the strongest
   home screen.
2. **B.** The time-ordered model and the sentence copy fit a coach's day
   best, but the giant date steals the focal point and its alignment and
   text-only actions are the weakest craft of the three; worth borrowing
   its now-line and copy into A.
3. **C.** A bank-dashboard pattern for a two-classes-a-day job: it boxes
   everything, repeats the pending count, duplicates navigation and has the
   most visible grid errors (double rules, three left edges).

Suggested next round: A's structure, B's copy ("王小明想取消今天 19:00",
"今天 2 堂課，下一堂 83 分鐘後") and B's now-line in the today list, with the
common fixes above. Then supply English, long-name, empty and 5+ pending
screenshots for review 2.
