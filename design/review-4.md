# Design review 4: key screens (A 起跑線, real app, web preview)

Reviewer: independent critic, screenshots only (390x844 @2x, sizes in dp).
Out of scope: web switch look, missing back chevron on direct URL, orange tab
indicator, disabled-button contrast, haptics, animation.

---

## 1. Checklist fails per screen

### today-coach (light, dark, en)
- Sizes: 13, 15, 17, 22 + 11 tab + display. Max is 3.
- Left edges: hero text 84, request text 36, row names 122, page 20. Four columns.
- Count pill "1" sits flush right at 370, 300 away from its label "等您回覆".
- Request card orange edge: 4 wide bar inset 16 top and bottom; reads as a loose tab, not the card's edge.
- Upcoming dates still "11/25（三）" (full-width parens, 13 regular).
- Two pairs of 48 buttons on one screen (request card + notification card), two solid navy primaries.
- Notification card cut by the tab bar mid-title ("開啟通知" half visible) at first paint in zh.
- en: today row truncates "Amelia ..." to fit a 160 wide "Cancellation requested" tag. Worse than review 3.
- Avatar still 44 visible circle.
- Start line: bottom tip runs into the 16 radius corner and is clipped into a curve (x 24 to 34, last 8 of height).
- Start line to text: 9 at the eyebrow line ("下一堂課" at 84, stripe top edge at ~75). Tight next to the 20 everywhere else.

### today-student (light, dark)
- Two solid primaries: orange "約下一堂" and navy "開啟通知". Focal point split.
- Notification card title "開啟通知" = its own button label.
- Every row repeats "陳教練" (one-coach app).
- Bottom chrome 140 (action bar + tab bar) with a hairline over the action bar.
- Sizes: 13, 15, 17, 22 + 11 + display.
- Dates "11/25（三）".

### book-list (light, dark, en)
- Date headers "11/24（二）": no "今天 / 明天" ("Today / Tomorrow" missing in en too).
- Dark segment: selected segment (#121A2B-ish) is darker than its track, reads as a hole, opposite of light.
- Place line sits 34 above the first date header, 40 between day groups: page meta reads as part of the list.
- Chevron right edge at 363, hairlines end at 370: chevron 7 short of the margin.

### book-sheet (light, dark)
- Title "預約這堂課？" and button "預約這堂課" say the same words twice in 220.
- Buttons side by side; cancel-sheet stacks them. Two sheet patterns.
- Sheet title 20 here, 24 in cancel-sheet. Two title sizes for one component.
- Dark: the sheet (#161E30) has no top hairline or shadow on a #0C1220 scrim; edge is only 1 step.

### detail (light, dark, en)
- Header title 17 regular at x 16 with a bottom hairline (system: 20, semibold, no border).
- No "how soon" ("57 分鐘後"), the number a student opens this for.
- Date line "11/24（二）・今日": full-width parens + 今日 in running text.
- Place row does not link out (no chevron, not tappable).
- Info row hairlines run under the icons (x 20 to 370); should start at the text (54).
- 380 of empty ground between the last row and the footer, nothing anchors the block.

### cancel-sheet (light, dark)
- Disabled button is danger at reduced opacity (#DD9B96 / #7B4E52, not tokens); still reads as a soft enabled red button.
- Reason field: no placeholder, no 必填 / 選填. Why the button is off is invisible.
- Warning banner (accentSoft + orange icon, 15) is louder than anything but the title.
- Stacked buttons vs book-sheet side by side; title 24 vs 20.
- Header behind the scrim still the web header (x 16, hairline).

### settings-coach (light, dark)
- Header "我的帳號與設定" 17 regular at x 16 with hairline; tabs use 22 bold large titles.
- "這台不支援": slang, and it sits flush right (no chevron), breaking the value column 32 left of it.
- "每月上課統計": white card around one grey sentence with "。".
- Group label to card 16, card to next label 24 + 16: fine; but section labels are 15 sub, same size as rows. Use 13.

---

## 2. Review-3 points

Fixed
- X1 side margin 20 on pages and sheets (except stack header title at 16, see detail/settings).
- X3 bell now `sub`; notification card border gone; booking-sheet rule deleted.
- X4 dark primary is #2F4470-ish navy, no white slabs.
- X2 dark header #121212 replaced by `bg`.
- today-coach: "共 2 堂" gone; "Approve" now "Yes, cancel it"; request card crescent gone.
- book-list: orange "預約" gone, whole row + chevron; segment is one 48 track radius 12; place shown once, no truncation.
- book-sheet: dismiss "先不要", consequence line added, one left column.
- cancel-sheet: button "送出取消申請".
- Start line now exits through the bottom edge.

Partly fixed
- X2 header: colour fixed; weight (regular), x 16 and bottom hairline remain.
- Count: now a pill, but flush right instead of beside the label.
- Request card edge: bar, but inset top/bottom instead of full height.
- Text sizes on Today: 6 to 4 (+ tab). Still over 3.

Not fixed
- X5 avatar 44.
- X6 "11/25（三）" everywhere; no 今天 / 明天 on book-list.
- X7 "・今日" on detail.
- today-coach four left edges.
- today-student: two primaries, title repeats button, coach name on every row.
- detail: no "how soon", place row does not link out.
- cancel-sheet: no placeholder / required state; disabled colour not a token; stacked vs side by side.
- settings: "這台不支援", stats card for one sentence, header.

Worse
- en today row: "Amelia ..." (review 3 showed "Amelia Richa..."). The tag now eats most of the row.
- Dark segment selected state is darker than the track (new control, new problem).

---

## 3. Side by side: remaining gaps and exact fixes

### today-coach vs Things 3 今天, Mindbody home
1. Left edges. Things holds one x. Fix: request card padding 20 (text at 40); today and upcoming rows: time column 64, name at 84 (matches hero text 84). Three edges: 20, 40, 84 -> make hero text 84 and rows 84 the shared column.
2. Count beside label. Fix: pill 8 after "等您回覆", same baseline, 13 bold `accentText` on `accentSoft`, h 20, r 8. Remove right alignment.
3. en row tag. Fix: status tag drops to a second line under the name (13, icon + word), name gets full width; or shorten to "Wants to cancel". Never truncate a name to fit a tag.
(also: request edge = absolute child, top 0 bottom 0 left 0 width 4, card overflow hidden; start line bottom x +8 so it clears the corner radius; hero text left 92.)

### today-student vs ClassPass detail (one blue Reserve), Mindbody home
1. One primary. Fix: notification prompt as one row: bell 20 `sub`, text 15 "教練確認或改時間時通知您", trailing text button "開啟" 15 semibold `text`, close icon 24 (label "關閉"). No navy button.
2. Rows say something new. Fix: drop "陳教練"; left date+time, right place.
3. Bottom bar. Fix: remove the action bar hairline; padding 12/12; or move "約下一堂" into the hero footer and drop the bar (saves 76).

### book-list vs Mindbody list + date strip, ClassPass list
1. Today / tomorrow. Fix: headers "今天 11/24"、"明天 11/25"、"週四 11/26"; en "Today", "Tomorrow", "Thu 11/26".
2. Dark segment. Fix: dark selected = `outline` #36425C bg, `text` label; track `card`. Same rule as light: selected is lighter than track.
3. Grouping. Fix: place line 8 under the segment, then 24 to the first header; chevron right edge at 370 (paddingRight 0).

### book-sheet vs ClassPass Reserve, Mindbody class detail (Next)
1. One sheet pattern. Fix: stack like cancel-sheet: primary full width 48, then "先不要" outlined full width; or switch cancel-sheet to side by side. Pick one, apply to both.
2. Title. Fix: title = date "11/24 週二" 20 semibold, drop "預約這堂課？" (button carries the verb); same title size 20 on both sheets.
3. Dark edge. Fix: sheet top 1 hairline `outline` or bg `card` + 1 step (#1C2640).

### detail vs ClassPass detail, Mindbody class detail
1. Header. Fix: title 17 semibold at x 20 (with back chevron at 20, title 68), no bottom border.
2. How soon. Fix: date line "今天 · 57 分鐘後", "57 分鐘後" 13 semibold `accentText`; date "11/24 週二" when not today.
3. Rows link out. Mindbody rows end in an arrow. Fix: place row tappable to maps, chevron 20 `sub` at 370; hairlines from x 54 to 370.

### cancel-sheet vs ClassPass footer, CUBE 安全健檢
1. Disabled state. Fix: bg `border` (#E3E7EE / #252F45), label `sub`; enabled `danger` + white.
2. Field explains itself. Fix: label "原因（必填，教練會看到）", placeholder "例如：臨時要加班" `sub`.
3. Banner weight. Fix: banner text 13, icon 16, padding 12; or plain 13 `accentText` line under the title with the icon. Title stays the loudest.

### settings-coach vs CUBE 帳戶安全健檢, CUBE 帳務總覽
1. Header. Fix: large title "設定" 22 bold on `bg` at x 20, no bar, like 今日/約課.
2. Value column. Fix: "此裝置不支援通知" as a 13 `sub` second line under "通知"; values all end at the chevron column (x 338) even without a chevron.
3. Stats. CUBE never boxes "nothing". Fix: hide the group until one completed class, or a row "每月上課統計" with value "尚無紀錄" in the 開課設定 card.

---

## 4. Verdict

| Screen | Verdict | Blocker |
|---|---|---|
| today-coach | one more round | left edges, count placement, en name truncation |
| today-student | one more round | two primaries, repeated coach name |
| book-list | ship after 1 fix | dark segment selected state (today/tomorrow can follow) |
| book-sheet | ship after 1 fix | one sheet button pattern shared with cancel-sheet |
| detail | one more round | header weight/margin, no "how soon", date format |
| cancel-sheet | one more round | disabled look, field with no required hint |
| settings-coach | one more round | header, "這台不支援", one-sentence card |

Do first (fixes many): X6 date format + 今天/明天, stack header (20, semibold, no border), one sheet button pattern.
