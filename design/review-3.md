# Design review 3: key screens (A 起跑線, real app, web preview)

Reviewer: independent critic, screenshots only (390x844 @2x).
All sizes in dp (screenshot px / 2). Colours sampled from the PNGs.
Out of scope: haptics, animation smoothness, browser font rendering.

---

## Cross-screen fails (fix once, fixes many)

| # | Fail | Evidence | Fix |
|---|---|---|---|
| X1 | Side margin is 16, system says 20 | Page edges at x 32 @2x on every screen; sheets at 24 (x 48 @2x) | One token `space.page = 20` for pages and sheets |
| X2 | Stack header is a web default | Detail, settings: white bar (light), **#121212** bar (dark, not a token), title 17 regular, no back chevron visible | Header bg = `bg`, no bottom border, title 17 semibold, back chevron 24 in a 48x48 target at x 20 |
| X3 | Orange used as decoration | Tab indicator bar (#FF6A2B), notification-card peach border (#FFE3D4) and bell icon, booking-sheet left rule | Tab indicator = `primary`; notification card border = `border`, bell = `sub`; delete the sheet rule |
| X4 | Dark-mode primary button is the brightest object | "同意取消", "開啟通知", selected "清單" pill = #EEF1F6 slabs on #0C1220 | Dark `primary` button bg #2A3A5E (or `card` + 1 outline), text `text`; reserve near-white for nothing |
| X5 | Avatar target 44 | 44x44 circle top right on Today and 約課 | 48x48 hit area (`hitSlop` 2) or 48 circle |
| X6 | Date format "11/25（三）" | Full-width parens add ~1 em of air; "（二）・今日" doubles punctuation | "11/25 週三"; today/tomorrow as "今天" / "明天" ("Today", "Tomorrow") |
| X7 | "今日" vs "今天" | Tab/title "今日", section "今天還有", detail "・今日" | "今天" in running text, "今日" only as the tab/title |

---

## 1. Checklist fails per screen

### today-coach (light, dark, en)
- Focal point: hero wins, but the 22-size orange "1" and the dark-mode white "同意取消" pull.
- Sizes: 6 text sizes (11, 13, 15, 17, ~20 count, 22) + display. Max is 3.
- Secondary by size: upcoming dates "11/25（三）" at 11.
- Left edges: hero text 56, request text 32, today-row name 94, upcoming names 110. Four columns.
- "等您回覆 1": count is ~20 regular next to a 13 bold label, baselines differ.
- Request card left edge: 4 dp border on a radius-16 card, so the orange curves into a crescent at both ends.
- Copy: "今天還有 · 共 2 堂" above one row (en "Later today · 2 total"). Count and list disagree.
- Copy (en): "Approve" alone. Approve what.
- en: today row truncates "Amelia Richa..." to fit a 160 wide "Cancellation requested" tag.
- Notification card: second pair of 48 buttons on screen; peach border + orange bell (X3).
- Dark: X4.

### today-student (light, dark)
- Focal point: two solid primaries (orange "約下一堂", navy "開啟通知"); dark makes "開啟通知" white (X4).
- Copy: notification card title "開啟通知" repeats its own button label.
- Rows repeat "陳教練" on every row in a one-coach app.
- Chrome: tab bar + action bar = 140 of fixed bottom chrome; acceptable only if the notification card shrinks.
- Sizes: 5 (11, 13, 15, 17, 22) + display.

### book-list (light, dark, en)
- Orange: "預約" in orange on every row (10+ per screen). System: one main action per screen.
- Segment control: two loose pills, radius 24 (system 12), 6 gap (off grid), widths differ; dark selected pill is a white slab.
- Rows: identical place repeated on every row; en truncates every row to "Riverside Strength Studio, ...".
- "預約" is a text link with no row affordance; unclear whether the row or the word is the target.
- Trailing hairline under the last row.
- Date headers have no "今天 / 明天".

### book-sheet (light, dark)
- Copy: dismiss button is "取消". In a booking app 取消 means cancel the class. Ambiguous on the one screen where it matters.
- Copy: main button "預約" should say the action ("預約這堂課").
- Sheet rule: missing consequence line (cancellation policy), which system.md requires.
- Orange 4 dp rule beside the time: decoration, and it borrows the "waiting on you" meaning.
- Left edges: title 24, date/time 42, pin icon 27, place 56. Three columns in a 5-line sheet.
- Unneeded hairline above the buttons.
- Button layout side by side here, stacked in cancel-sheet. Two sheet patterns.

### detail (light, dark, en)
- X2 header (no back, #121212 in dark).
- Missing "how soon" ("66 分鐘後"), the one number a student opens this for.
- Place row does not link out (no chevron to a map), unlike Mindbody.
- 50% of the screen is empty between the info rows and the footer; fine, but the info rows end at a hairline-free edge with nothing to anchor them.
- Date line "11/24（二）・今日" (X6, X7).

### cancel-sheet (light, dark)
- Copy: button "取消這堂課" but the banner says it needs coach approval. It sends a request. Say "送出取消申請".
- Disabled button reads as a pink button: #DD9B96 with white text (2.3:1); dark #7B4E52 with navy text (~2.2:1).
- Reason field: no placeholder, no "必填 / 選填", so the reason for the disabled state is invisible.
- Warning banner uses accentSoft + orange icon: OK as "how soon", but it is the loudest thing on the sheet, above the title's weight.
- Stacked buttons vs book-sheet side-by-side (see above).
- Sheet margin 24 vs page 16 (X1).

### settings-coach (light, dark)
- X2 header.
- Switch is the web default: track ~40x16, thumb overhangs; dark thumb (#1F2638) nearly vanishes on its track. Not Material (52x32).
- "每月上課統計": a card around one sentence, and the empty state is a grey sentence with "。".
- Copy: "這台不支援" reads as slang; "此裝置不支援通知".
- Value text and chevron: chevron 14 wide at 16 inset, OK; values sit 24 left of chevron but "這台不支援" (no chevron) sits flush right, so the value column breaks.

---

## 2. Side by side: three most visible gaps each

### today-coach vs Things 3 今天, Mindbody home (Upcoming)
1. **One left edge.** Things aligns every item at one x. Fix: row time column fixed 72, names at x 20+72 = 92 for today and upcoming rows; request card padding 20 so text sits at 40; hero left padding stays (stripe), everything else on 40.
2. **One count style.** Mindbody: small green "2" pill beside "Upcoming". Fix: `等您回覆` count = 13 bold `accentText` on `accentSoft` pill, height 20, radius 8, 8 after the label, same baseline. Delete right-aligned "1".
3. **Request card edge.** Fix: card `overflow: hidden`, child View `position:absolute; left:0; top:0; bottom:0; width:4; bg: accent`. No `borderLeftWidth`.

### today-student vs Mindbody home, ClassPass detail (bottom bar)
1. **One primary.** ClassPass shows one blue button. Fix: notification prompt becomes one row: bell (`sub`, 20), text 15, trailing text button "開啟" (`text`, 15 semibold, 48 high); "以後再說" becomes a 24 close icon with label "關閉".
2. **Rows say something new.** Fix: drop coach name from student rows; show date/time left, place right.
3. **Bottom bar weight.** Fix: action bar padding 12 top / 12 bottom (now ~12 / 16), no top hairline; button 48 high, radius 12 (now ~14).

### book-list vs Mindbody list + date strip, ClassPass search list
1. **Orange once.** Mindbody uses grey "SCHEDULE" chips, colour only on the selection. Fix: whole row is the target (`PressableScale`, min 56), trailing chevron 20 in `sub`; remove "預約" text. Orange only on the sheet's button.
2. **Real segmented control.** Mindbody/ClassPass chips are compact. Fix: one 40-high track (`border` bg, radius 12, padding 4), two equal segments, selected = `card` bg + `text` 15 semibold, no check icon. 48 touch via vertical hitSlop.
3. **Place once.** Fix: if all slots share a place, show it once under the title (13 `sub`, pin icon 16) and drop it from rows; otherwise show it as a second line under the time at 13 `sub`, never truncated mid-row.

### book-sheet vs ClassPass detail (Reserve), Mindbody class detail (Next)
1. **Button copy.** ClassPass: "Reserve" + clear dismiss by back arrow. Fix: primary "預約這堂課" / "Book this class"; dismiss "先不要" / "Not now". Never "取消" in this sheet.
2. **Consequence line.** ClassPass: "Instant Book. Book without waiting...". Fix: one 13 `sub` line under the place: "開課前 24 小時內取消需要教練同意". (en "Cancelling within 24 h needs your coach's OK.")
3. **One column.** Fix: delete the orange rule; title, date, time, place all at x 20 (page margin); pin icon 16 inline before place text with 4 gap. Delete the hairline. Buttons stacked like cancel-sheet: primary full width, then dismiss.

### detail vs ClassPass detail, Mindbody class detail
1. **Header.** Both refs: back arrow left, quiet title. Fix: X2.
2. **How soon.** Fix: under the date line, add "66 分鐘後" in `accentText` 13 semibold (the system's "how soon" orange). Same line as the date: "今天 · 66 分鐘後".
3. **Rows link out.** Mindbody rows end in an arrow. Fix: place row tappable to maps with chevron 20 `sub`; coach row with chevron if a profile exists; row min height 64.

### cancel-sheet vs ClassPass detail (footer), CUBE 安全健檢 (status rows)
1. **Disabled state.** Fix: disabled = bg `border` (#E3E7EE / #252F45), text `sub`; enabled = `danger` bg, white text.
2. **Say what happens.** Fix: button "送出取消申請" when approval is needed, "取消這堂課" only when it cancels at once.
3. **Field.** Fix: label "原因（教練會看到）", placeholder "例如：臨時要加班" in `sub`; if required, state it in the label.

### settings-coach vs CUBE 帳戶安全健檢, CUBE 投資總覽
1. **Switch.** CUBE's toggles are full platform size. Fix: Material 3 switch 52x32, thumb 24 (on) / 16 (off); dark off-track `outline` #36425C with thumb `sub` #A3ADBF.
2. **Header.** Fix: large title "設定" 22 bold on `bg` like 今日/約課; no bar.
3. **Stats empty.** CUBE never shows a card for nothing. Fix: hide the stats group until there is one completed class, or make it a row "每月上課統計 · 尚無紀錄" with no card of its own.

---

## 3. Against design/system.md

- Spacing: page margin 16 (system 20); sheet margin 24; segment gap 6; hero padding 40 left / 20 right. Everything else sits on 8/4.
- Stray colours: #121212 header (dark); disabled #DD9B96 / #7B4E52 (not tokens); orange tab indicator, peach card border, sheet rule (decorative accent).
- Radii: segment pills 24 (system 12 for buttons, 8 for tags).
- Text sizes per screen (excluding display): today-coach 6, today-student 5, book-list 4 (13, 15, 22, 11 tab), book-sheet 3, detail 3, cancel 3, settings 3. Fails on both Today screens and book-list.
- Italic numerals once per screen: **pass everywhere** (hero, sheet 38, detail). Good.
- Start line execution: slope ~14 deg matches Barlow's italic; width 7.5. Two problems: it exits through the left edge at 72% height, leaving the bottom 42 of the left edge bare, so it reads as a clipped corner, not a line. Fix: let it exit through the bottom edge (bottom x 8, top x 50) and set hero left padding 64. Second: keep it the only orange on the hero except "66 分鐘後" (pass now).
- Rows: min 52 pass; status tag icon + word pass; today row omits place (system allows tag instead).

---

## 4. Verdict

| Screen | Verdict | Blocker |
|---|---|---|
| today-coach | one more round | left edges, sizes, count, crescent edge, "Approve", "共 2 堂" |
| today-student | one more round | two primaries, repeated coach name |
| book-list | one more round | orange on every row, pill segment, truncated place |
| book-sheet | one more round | "取消" dismiss, no consequence line, decorative rule |
| detail | one more round | header (no back, #121212), no "how soon" |
| cancel-sheet | one more round | disabled colour, button says cancel but sends a request |
| settings-coach | one more round | web switch, header, empty stats card |

Nothing ships yet; every blocker is small and mechanical. Fix X1 to X7 first.
