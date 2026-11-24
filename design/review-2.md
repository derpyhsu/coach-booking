# Design review 2: coach home "今日", directions A, B, C

Reviewer: independent critic, screenshots only (390x844 @2x, light and dark,
zh-TW only again). All px are dp (screenshot px / 2) unless marked "@2x".

Screen job: "When is my next class, and is anything waiting on me?" in one
glance, many times a day.

Inputs this round: `today-{A,B,C}-{light,dark}.png`. Same mock data as
round 1 (16:37 now, 18:00 Amy, 王小明 cancel request for 19:00 today).

---

## Round-1 common fails: status

| Round-1 fail | Status | Evidence |
|---|---|---|
| 1. Buttons 44 high | **Fixed** | Primary button 760 to 856 @2x = 48dp, same in B and C. |
| 2. Nav icons pushed down by active bar | **Fixed** | All three icons start at y 1585 @2x; the bar no longer shifts the active tab. |
| 3. Latin smaller than CJK | **Fixed (looks right)** | "Amy" and "王小明" now read the same size in the lists. |
| 4. Italic display numerals everywhere | **Fixed in A and B**, partly in C | A uses it once (hero), B once (18:00). C uses it on every date block (18, 19). |
| 5. Content coverage (English, long names, 0 / 5+ pending, no class today, offline) | **Still open, all three** | Still zh only, two short names, one request. Nothing about states can be judged. This now blocks any "ready" verdict. |
| Copy: "不同意" is vague | **Still open, all three** | Say "保留這堂課" (or "請照常上課"). |

New common issues (all three use the same pending card):

- **The peach pending card is the loudest surface on every screen.** A
  full-width saturated peach slab (light) / muddy brown slab (dark,
  roughly #3F2618) as tall as the hero. Shown many times a day, any one
  pending item turns the page orange. Fix: neutral raised surface with a 3dp
  orange left rule and the orange header line; dark mode uses surface-2 plus
  the rule, never brown.
- **The 19:00 class is shown twice** (request card and list) with no visual
  link. Fine to show both, but the list row should carry the same status chip
  so the eye connects them.

---

## Direction A: hero card

### Checklist fails only

| Line | Why it fails |
|---|---|
| One clear focal point | 18:00 wins, but the orange wedge, the orange "83 分鐘後" and the peach card (nearly the hero's size) all pull. |
| Max 3 sizes, 2 weights | About 9 sizes: date 14, title 24, eyebrow 15, display ~50, range 17, name 17, card title 18, list time 16, list subline ~12. |
| Secondary lighter by colour, not tiny | List sublines "今天", "11/25 三" are ~12dp: secondary by size. |
| Left edges line up | Hero content at 60dp, pending content at 36dp, list names at 84dp. Hero padding is 40dp left vs 20dp right (asymmetric, caused by the wedge); pending card padding is 16dp. Two sibling cards, two paddings. |
| Neutrals + one accent | The wedge is decoration, not meaning. |
| Dark mode designed | Pending card goes brown; wedge gets brighter and louder at night. |
| Copy | "不同意" vague. "・申請取消中" glued to the name in the same weight and colour reads like part of the name. |
| Content, empty/error/offline | Not shown. |

### Round-1 A fails

- Wedge: **still open.** The chip is gone, but the slash remains and still
  dictates a 40dp left inset.
- "到/19:00" range: **fixed.** Now "到 19:00", UI face, shares the 18:00
  baseline.
- Pending block affordance: **fixed.** Tinted surface, 48dp buttons, reason
  on its own grey line, italic time dropped. (Now over-tinted; see common.)
- "1" count baseline: **fixed** (now "等您回覆・1" inline).

### Three most visible gaps vs Things 3 (今天) and Mindbody (Upcoming)

1. **The wedge is still the only decoration on the screen.** Things gets
   weight from type and space; Mindbody's upcoming row has one tinted block.
   Fix: delete the slash; hero padding 16dp all sides (content at 36dp, same
   as the pending card); keep "83 分鐘後" as the only orange on the hero.
2. **Two heavy colour slabs stacked.** Navy hero, then a peach slab of
   similar mass: two focal points. Things has exactly one tinted block (the
   calendar events). Fix: the neutral pending surface with orange left rule
   described above, so the navy hero is the single heavy object.
3. **List rows are a step behind the rest.** Status reads as part of the
   name, sublines are 12dp, a divider hangs under the last row. Fix: status
   as the same chip B uses; sublines 14dp grey; drop the trailing divider;
   time column 64dp so names sit at 84dp consistently.

---

## Direction B: summary sentence + timeline

### Checklist fails only

| Line | Why it fails |
|---|---|
| One clear focal point | 24dp two-line sentence, peach card, 18:00 display, orange dot, orange "83 分鐘後" and orange chip: six orange or heavy things. |
| Max 3 sizes, 2 weights | About 8 sizes (14, 24, 18, 15, 16, ~32 display, 17, 13 chip). |
| Spacing and grouping | Rail runs ~43dp past the last dot (843 to 930 @2x) and ends 12dp above "明天", so the header looks attached to the timeline. |
| Left edges line up | Today names at 136dp, tomorrow name at 116dp, which is exactly the rail's x: the tomorrow row's name sits on the line. Italic 18:00 overhangs the 20dp edge. |
| Nothing almost aligned | 18:00 ends ~7dp from the orange dot; it nearly touches. |
| Secondary lighter by colour | Applied to the wrong thing: the upcoming 19:00 is grey with a hollow dot, which reads as past or cancelled. It is neither yet. |
| Neutrals + one accent | Orange on 6 elements; it stops meaning "now". |
| Dark mode designed | Brown pending card. |
| Copy | "不同意" vague; terminal "。" in a heading. |
| Content, empty/error/offline | Not shown. |

### Round-1 B fails

- Giant "24" as hero: **fixed.** Date is now a 14dp line; the sentence leads.
- Text-only actions: **fixed.** 48dp outline + filled buttons.
- Four left edges: **partly fixed** (times all at 20dp now) but **still two
  name columns** (136 vs 116).
- Rail overruns last item: **still open.**
- "現在 16:37" now-line: removed rather than fixed. Acceptable; the sentence
  carries "now".
- Inline status floating: **fixed** (pill chip).

### Three most visible gaps vs Things 3 (今天 / 即將到來) and Mindbody

1. **The next class is below two blocks.** Things puts items right under
   the title; here 18:00 Amy starts at ~340dp, under a two-line sentence and
   the peach card. Fix: one-line summary ("今天 2 堂・下一堂 83 分鐘後",
   no "。"), then the timeline, then the request; or keep the request first
   but compact (one line plus buttons, no reason line).
2. **Timeline geometry.** Fix: fixed 88dp time column with times
   right-aligned 12dp before the rail; one content column at 136dp for today
   and later days (later days without dots); rail ends at the last dot's
   centre; 32dp before "明天".
3. **State encoding.** Grey + hollow means "past" everywhere else. Fix:
   upcoming times in primary text colour, filled navy dot for upcoming,
   orange for next, hollow grey only for past; the chip alone says
   "申請取消中".

---

## Direction C: week strip + date-block rows

Completely rebuilt since round 1 (the stats dashboard is gone).

### Checklist fails only

| Line | Why it fails |
|---|---|
| One-second read | Title is "11 月 第 4 週" and the first two blocks are a calendar and a request. The next class starts at ~400dp, lowest of the three. |
| One clear focal point | Selected-day pill (navy in light, near-white in dark, the brightest object on the dark screen), peach card and the orange 18 block compete. |
| Max 3 sizes, 2 weights | About 9 sizes, including an 11dp ":00". |
| Spacing and grouping | "今天・2 堂" header is ~14dp below the pending card and ~10dp above its own card: it floats between them. |
| Dark mode designed | Selected day flips to a white slab; grey "19" block is barely distinguishable from its card (round-1 tile issue, still there in a smaller form). |
| Copy | The date appears three times (title week, strip, "11/24 星期二" on the section header); "陳教練" eyebrow repeats the "陳" avatar. "不同意" vague. |
| Content, empty/error/offline | Not shown. Past day 23 has the same weight and dot as future days. 7 cells will be the first thing to clip at 1.3x font scale (not shown). |

### Round-1 C fails

- Stats outrank the answer: **fixed by removal**, but the week strip now
  outranks it instead.
- Card-in-card / quick actions / duplicated "課表": **fixed** (removed).
  Note the week strip itself duplicates the 課表 tab's job.
- Double rules, three left edges, 16 vs 20dp margins: **fixed.** Everything
  sits on 20dp; card padding 16dp.
- Dark tiles vanish: **still open** on the grey "19" block.
- "等您回覆" vs "需要您處理" double count: **fixed.**

### Three most visible gaps vs Mindbody (date strip, Upcoming date block) and CUBE

1. **Selected day is a slab.** Mindbody's date strip marks the selection
   with colour and an underline, not a filled 46x68 block. Fix: selected =
   orange numeral + 2dp underline (or 8% tint); today keeps its dot; past
   days in tertiary grey.
2. **The date block is misused for a time.** Mindbody's block holds a date
   (FRI / 12 / JUN); splitting a time into "18" and ":00" makes 18:00 harder
   to read and breaks for 18:30. Fix: "18:00" on one line at 20dp display in
   the block, or drop blocks and use A's 64dp time column, keeping orange
   only for the next class.
3. **Rhythm and redundancy.** CUBE is dense but every label appears once.
   Fix: 32dp above section headers, 12dp below; remove "11/24 星期二" from the
   header and the "陳教練" eyebrow; title "今日" with the strip beneath.

---

## Do the three now differ in structure?

**Yes, at the top; no, in the middle.** The lead differs: A leads with the
next class as an object, B with a sentence, C with a calendar control. The
day's classes differ too: hero plus list, timeline, and card of date
blocks. But all three use the identical pending card, and B and C share the
same order (header, request, today's classes). So it is three headers and
three list treatments around one shared request component. That is a real
choice now, unlike round 1, where A and C were one skeleton.

## Ranking for this audience

1. **A.** The only one where "18:00 Amy, 83 分鐘後" is the first and
   biggest thing, which is the whole job for a coach glancing between
   sessions.
2. **B.** Best copy and a timeline that fits a coach's day, but the answer
   sits under a sentence and a request card, and its geometry (two name
   columns, overrunning rail, grey "future") is still loose.
3. **C.** The week strip answers a question the 課表 tab already answers,
   pushes the next class lowest of the three, and its selected-day slab is
   the loudest object on screen.

## Is A ready to become the system?

**Not yet.** Blockers, in order:

1. The wedge (round-1 fail, still open) and the 40/20/16dp padding mess it
   causes. Remove it and set one card padding.
2. The pending card treatment (peach / brown slab) is a system component,
   used on every screen with a request; fix it before it spreads.
3. Type scale: collapse to 3 text sizes + the display numeral; no 12dp
   sublines.
4. No state coverage. Before it is a system, show: English (long strings in
   "Cancellation requested", buttons), a long name in the hero, no more
   classes today (what does the hero become?), 0 pending, 5+ pending,
   offline, loading skeleton, and 1.3x font scale. The "no class today" hero
   is the biggest open design question.

Borrow from B: the status chip, the one-line summary copy. Borrow from C:
nothing structural; its 20dp grid discipline is already in A.
