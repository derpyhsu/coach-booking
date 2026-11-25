# Design review 6: key screens + class credits (A 起跑線, web preview)

Reviewer: independent critic, screenshots only (390x844 @2x, sizes in dp).
Sets: `shots/key7` (today, booking, detail, cancel, settings) and
`shots/credits3` (people, person page, adjust, low credits, clash, stop).
Out of scope: people-tab restructure, upcoming classes on person page,
maps link, stack header x, web preview limits.
Codes as in review-5 (craft-checklist.md). Every point tagged **craft** or **product**.

---

## 1. Review-5 status

Fixed
- Full-width parens gone: "週五 11/27", "週三 11/25 12:16" everywhere.
- Request card edge now full height, clipped by the card.
- Today rows (zh): status tag moved under the name.
- Book-sheet buttons stacked (orange 48, then outlined 48), matches other sheets.
- Detail: status, date and time in one card; info rows in a second card; "約 6 小時後" in `accentText`.
- Cancel-sheet: disabled button = `border` fill + `sub` label (both themes); label "原因（必填，對方會看到）" + placeholder.
- One disabled style: 配對 uses the same token as cancel.
- 查詢 → 配對.
- 剩 1 堂 spacing even.
- People rows: 40 ink initial avatars.
- Person page: low-credit banner gone (one orange line instead); meter added.
- Adjust-sheet button says the verb: 加 10 堂.
- Stop-sheet: `primary`, not `danger`.
- Notification ask: one row card with a text button and close (was card + 2 buttons).

Not fixed
- Hero start line still exits through the bottom-left 16 corner (bottom x 27 to 37), clipped into a curve.
- Stripe to eyebrow gap still ~12 at the eyebrow line.
- Today left edges: 20 / 40 / 84 / 122.
- en: "in about 6 h" (today, detail); en row name and place truncated, tag still 2 lines.
- Notification card peeks 13 above the tab bar (zh coach).
- Avatar 44.
- Student: action-bar hairline, 140 bottom chrome; rows repeat 陳教練.
- Book-list / clash / book-sheet: no 今天 / 明天; chevron right edge 363 vs hairline 370.
- Book-sheet: title 預約這堂課？ = button; hairline above rules.
- Detail: info hairlines start at card padding (x 36), not at text (x 70); footer hairline over one button; 340 empty.
- Cancel-sheet: banner still `accentSoft` fill, 15 text.
- Dismiss word: 先不要 / 返回 / 取消 / Cancel.
- Settings: 這台不支援 in value column (ends 354, others 320); 登出 red.
- People: three labels for one field; orphan "對。"; ragged button pair; centred QR link (student).
- Person page: number still ~44 tall (not 60); "堂數 / 9 堂" label repeats; two full-width buttons; 停止記堂數 floats; red slab.
- Adjust: consequence still 11 `sub`; focus ring 2 `text`.
- Clash: chip + segment stacked; clash note at x 154.
- Stop-sheet: title = button; body in `text`.

Worse / new
- 剩 1 堂 row: a lone orange bar under the text pushes the label up 8 off the name's line; reads as a stray mark.
- Person meter: 9 solid ink bars 7x22 read as a barcode, as heavy as the number; no track for used classes, so 1 left = one orphan bar.
- Student Today: 開啟 in orange + orange 約下一堂 = two orange actions.
- Coach Today: orange tag 申請取消中 repeats the request card right above it (6 orange touches on one screen).
- Detail tick sits at x 34, 6 left of the card's content edge (40); time moved to x 64, off the date line.
- Dark: people avatars #1C2A4A on card #161E30 (~1.2:1), nearly invisible.
- Four section-label styles now: 13 bold `text` (今天還有, 紀錄), 13 regular `sub` (帳號, 我的學生), 13 bold `sub` (堂數).

---

## 2. Brand touches (dial 6/10)

| Touch | Verdict |
|---|---|
| Hero start line | Lands. Execution: corner exit still wrong. |
| Tab indicator parallelogram 18x4 | Lands, quiet. Floats 4 below the bar's top hairline: set top 0. |
| Detail tick | Lands. Fix alignment (detail list). |
| Credit meter (person page) | Overdone: too heavy, no track. Fix below. |
| Lone bar in people row | Fails: reads as a glitch. Use the 3-bar mini meter or nothing. |
| Empty states | Not in this set; not judged. |

No second italic number anywhere: good.

---

## 3. Per screen: remaining fails

### today-coach (light, dark, en)
- S4 **craft**: start line bottom exits in the corner. Move bottom point +10 so its inner edge is ≥ 38 from card left; it must leave through the flat bottom edge.
- S1 **craft**: stripe to eyebrow ~12. Hero text left 84 → 92.
- S2 **craft**: four left edges. Row name x 122 → 84 (time column 64 wide), same as hero text.
- S4 **craft**: request edge shows as a crescent (inner content keeps its own radius). Edge = absolute rect `left 0 top 0 bottom 0 width 4`, card `overflow hidden`, content square.
- C1 **craft**: row tag 申請取消中 orange under an orange request card for the same class. Tag icon + text `sub`, fill `border`.
- N1 **craft**: en row truncates name and place; tag wraps. Name full width line 1; tag on line 2; place drops when it matches the screen's one place.
- T1 **craft**: en "in about 6 h" → "in about 6 hours".
- S4 **craft**: notification card peeks 13 over the tab bar. List paddingBottom so last item ends ≥ 24 above the bar, or ≥ 40 visible.
- K2 **craft**: avatar 44 → 48.
- S4 **craft**: tab indicator 4 below the bar hairline. `top: 0`.
- H3 **craft**: 13, 15, 17, 22 + display (4). Request title 17 → 15 bold.
- Most polish: one left column (rows at 84).

### today-student (light, dark)
- C1 / H2 **craft**: 開啟 `accentText` → `text` 15 bold. One orange: 約下一堂.
- N2 **craft**: card title 開啟通知 repeats 開啟. Drop the title; one line "確認、取消或改時間時通知您" 15 `text`.
- T4 **craft**: body breaks inside 馬上 ("馬 / 上告訴您"). Shorter copy (above) fits one line.
- S4 **craft**: action-bar hairline. Remove; bar padding 12 top and bottom.
- K2 **craft**: avatar 44 → 48.
- N1 **product**: rows repeat 陳教練 and the place.
- Most polish: 開啟 in `text`.

### book-list (light, dark, en)
- N2 **craft**: header on today "週三 11/25" → "今天 11/25"; "明天 11/26"; en "Today", "Tomorrow".
- S4 **craft**: chevron right edge 363 → 370 (row paddingRight 0).
- Most polish: 今天 / 明天 headers.

### book-sheet (light, dark)
- N2 **craft**: title 預約這堂課？ = button. Title "今天 11/25 週三" 24 bold; drop the date caption.
- K3 **craft**: hairline above the rules. Remove; rules 13 `sub` + info icon 16; 24 above the button (now 14).
- N2 **craft**: dismiss 先不要 vs 返回 / 取消. Pick 取消 / Cancel app-wide.
- Most polish: date as title.

### detail (light, dark, en)
- S2 **craft**: tick at x 34, content at 40. Tick left 40; time x = tick right + 12.
- S4 **craft**: tick 51 high, top 7 above the digits. Height = digit cap height (44), bottom on baseline.
- N2 **craft**: "週三 11/25・今天・約 6 小時後". → "今天 11/25 · 約 6 小時後" (weekday only when not today/tomorrow).
- S4 **craft**: info hairlines x 36 to 354. Start at text x 70, run to card edge 370.
- K3 **craft**: footer hairline over one outlined button. Remove.
- T1 **craft**: en "in about 6 h" → "in about 6 hours".
- Most polish: tick + time on the card's content edge.

### cancel-sheet (light, dark)
- H2 **craft**: banner louder than title. Plain line: icon 16 `accentText` + 13 `accentText`, no fill, 8 under title.
- S4 **craft**: placeholder hugs the top of the input (8 above, 28 below). Multiline: min height 96, padding 12, text top; or single line centred.
- N2 **craft**: 返回 → app-wide dismiss word.
- Most polish: banner to plain line.

### settings-coach (light, dark)
- N2 / S4 **craft**: 這台不支援 (ends 354). → 13 `sub` second line "此裝置不支援通知" under 通知; value column empty.
- C2 **craft**: dark switch off: thumb #161E30 = card colour, invisible. Thumb `sub` (#A3ADBF) when off.
- C1 **product**: 登出 red; 刪除帳號 renders `text` bold. Swap: 登出 `text`, 刪除帳號 13 `danger` text button 48.
- Most polish: notification line.

### people-coach (light, dark)
- S4 / K3 **craft**: lone orange bar under 剩 1 堂. Replace with 3-bar mini meter inline before the text (bars 4x12, gap 3, remaining `accent` at ≤1, used `outline`), vertically centred with the name; or remove.
- C2 **craft**: dark avatar #1C2A4A on #161E30. Avatar bg dark `primary` #2E4066.
- T4 **craft**: orphan "對。". Copy "請對方輸入這個代碼就能配對" (one line).
- S1 **craft**: description to buttons 11. → 16.
- S4 **craft**: 我的 QR code 155 / 換一組新代碼 124 wide, ragged right. Each flex 1, gap 12.
- N2 **craft**: three labels (輸入對方的邀請碼, 或輸入邀請碼, 邀請碼). Keep "或輸入邀請碼" only, as the input label.
- T1 **craft**: invite code system bold + wide tracking. Barlow Condensed 700 upright 28, letter-spacing 2.
- K2 **craft**: section labels four styles. One: 13 bold `sub`, 24 above, 8 below (all screens).
- Most polish: replace the lone bar.

### people-student (light, dark)
- S2 **craft**: 讓教練掃我的 QR code centred. Left-aligned row (icon 20 + 15 text + chevron) in a card.
- N2 **craft**: label 輸入對方的邀請碼 sits over a scan button. Same one-label fix as coach.
- C2 **craft**: dark avatars (same fix).
- Most polish: left-align the QR row.

### person page, coach (pairing-coach light, dark, en)
- H2 / S4 **craft**: number ~44 tall. `num.hero` 60; unit 17 `sub` on baseline.
- Brand **craft**: meter too heavy. Bars 5 wide x 16 high, gap 4; remaining `ink` (dark `text`), used `outline`, total = last set value (cap 10, then "+N" 13 `sub`).
- S1 **craft**: meter to buttons 10. → 24.
- N2 **craft**: "堂數 / 9 堂", "Classes / 10 classes". Label 剩下 / Left.
- H2 **craft**: two full-width 48 buttons. Side by side flex 1, gap 12, or 重設 as 15 bold text button.
- N2 **craft**: en "Reset the number" → "Set a new total".
- S1 / C1 **craft**: 停止記堂數 floats, 解除配對 red slab. Two rows in one card at the bottom, 32 above; 解除配對 15 `danger` text.
- Most polish: number 60 + lighter meter with track.

### person page, low (pairing-low light, dark)
- Brand **craft**: one orange bar alone reads as a mark, not a meter. With the track fix: 1 `accent` + used bars `outline`.
- Everything else as coach view.
- Most polish: meter track.

### person page, student (pairing-student light, dark)
- C1 **craft**: 解除配對 outlined red slab is the only button. 15 `danger` text row in a card at the bottom.
- K3 **craft**: card 70% blank. Number 60 + meter track fills it; no other change.
- Most polish: red slab to text row.

### adjust-sheet (light, dark)
- H3 **craft**: 調整後剩 19 堂 11 `sub`. → "9 → 19 堂" 17 bold, 19 in `text`, 8 under input.
- K2 **craft**: focus ring 2 `text`. → 2 `primary` (dark `inkAccent`).
- N2 **craft**: 取消 → app-wide dismiss word.
- Most polish: consequence at 17.

### book-clash (light, dark)
- K2 **craft**: chips (radius 24, navy) over segment (radius 12). Chips in segment style (track `border`, thumb `card`), or both chips.
- S2 **craft**: clash note at x 154. Second line under the time, x 20, icon 16 + 13 `sub`.
- N2 **craft**: 今天 / 明天 headers.
- Most polish: clash note under the time.

### stop-sheet (en)
- N2 **craft**: title = button. Title "Stop counting classes for Amelia?"; button "Stop counting".
- H4 **craft**: body 15 `text` → 15 `sub`.
- Most polish: title as a question.

---

## 4. Verdict

| Screen | Verdict | Blocker |
|---|---|---|
| today-coach | one more round | start-line corner, left column, en truncation |
| today-student | one more round | two orange actions |
| book-list | ship | 今天 / 明天 next round |
| book-sheet | ship | title = date next round |
| detail | ship | tick alignment next round |
| cancel-sheet | ship | banner next round |
| settings-coach | one more round | dark switch, notification value |
| people-coach | one more round | lone bar, dark avatars |
| people-student | one more round | dark avatars, centred link |
| person (coach) | one more round | number 60, meter weight + track |
| person (low) | one more round | meter track |
| person (student) | one more round | red slab |
| adjust-sheet | ship | consequence size next round |
| book-clash | ship | clash note next round |
| stop-sheet | ship | title copy next round |

Do first (fixes many): meter track + weight (3 screens); dark avatar token;
one section-label style; `dayLabel` with 今天 / 明天; one dismiss word.

---

## Product points (separate)

- Settings: 登出 not red; 刪除帳號 is the only red.
- Student Today rows repeat coach and place.
- Notification ask copy: one line, no title.
- Credit notes visible to students: check coach examples read fine to a student.
