# Design review 5: key screens + class credits (A 起跑線, web preview)

Reviewer: independent critic, screenshots only (390x844 @2x, sizes in dp).
Sets: `shots/key6` (today, booking, detail, cancel, settings) and
`shots/credits2` (people, person page, adjust, low credits, clash, stop).
Out of scope: web header/back chevron, web form controls, haptics, motion.

Checklist codes (craft-checklist.md):
H1 one-second read · H2 one focal point · H3 ≤3 sizes / 2 weights · H4 secondary by colour ·
S1 spacing scale / grouping · S2 left edges · S3 margins · S4 no near-misses ·
T1 CJK/Latin match · T2 tabular figures · T3 line length/height · T4 no CJK orphans ·
C1 neutrals + one accent · C2 dark designed · C3 no gradients/glow ·
K1 one icon set · K2 shared radii/heights · K3 containers have a reason · K4 shadows ·
N1 real content · N2 copy specific · N3 states designed ·
M1 to M4 motion: not judged (stills) · P1 Android feel · P2 font scale: not testable here.

---

## 1. Checklist per screen

### today-coach (light, dark, en)
Pass: H1, H4, S3, T2, T3, T4, C2, C3, K1, K4.
- H2 fail **craft**: two navy solid buttons (同意取消, 開啟通知 on scroll) plus orange hero; request card and notification card compete.
- H3 fail **craft**: 11, 13, 15, 17, 22 (+ display). Five sizes.
- S1 fail **craft**: hero stripe to eyebrow gap ~12 at the eyebrow line, 20 everywhere else.
- S2 fail **craft**: four left edges: 20 (dates), 36 (request text), 84 (hero text), 122 (row names).
- S4 fail **craft**: request card orange edge inset 16 top and bottom (y 310 to 418 in a 294 to 434 card); reads as a loose tab.
- S4 fail **craft**: start line bottom (x 27 to 37) runs into the 16 radius corner and is clipped into a curve.
- S4 fail **craft**: notification card top peeks 13 above the tab bar at first paint.
- T1 fail **craft**: en "in about 6 h" abbreviates; zh says 約 6 小時後. Use "in about 6 hours".
- N1 fail **craft**: en row: "Amelia Richard..." and "Riverside Streng..." both truncated; tag "Cancellation requested" wraps to 2 lines (40 high pill).
- N2 fail **craft**: dates "11/27（五）" full-width parens in running UI.
- K2 fail **craft**: avatar 44 visible circle (system tap size 48; others 40 or 48).
- C1 pass (orange = start line, how soon, waiting).

### today-student (light, dark)
Pass: H1, H4, S3, T2, T3, C1, C2, C3, K1, K4.
- H2 fail **craft**: orange 約下一堂 + navy 開啟通知: two solid primaries.
- H3 fail **craft**: 11, 13, 15, 17, 22 (+ display).
- S2 fail **craft**: three columns: 20, 84 (hero), 122 (rows).
- S4 fail **craft**: hairline over the action bar; bottom chrome 140 (action bar 64 + tab 76).
- N2 fail **craft**: card title 開啟通知 = its own button label; dates with full-width parens.
- K3 fail **craft**: notification card: card with 2 buttons for one optional ask.
- N1 fail **product**: every row repeats 陳教練 and 大安館・重訓區.

### book-list (light, dark, en)
Pass: H1, H2, H3, H4, S1, S3, T1, T2, T3, C1, C2 (dark segment fixed), C3, K1, K2, K3, K4.
- N2 fail **craft**: headers "11/25（三）" on today, no 今天 / 明天; en "Wed 11/25" not "Today".
- S4 fail **craft**: chevron right edge 363, hairlines end 370.
- S2 pass.

### book-sheet (light, dark)
Pass: H1, H2, H4, S3, T2, T3, C1, C2, C3, K1, K4.
- N2 fail **craft**: title 預約這堂課？ = button 預約這堂課 (220 apart).
- N2 fail **craft**: date "11/25（三）" for today; should say 今天.
- K2 fail **craft**: side-by-side buttons; cancel, adjust and stop sheets now stack. Odd one out.
- H3 pass (13, 15, 24 + big number).

### detail (light, dark, en)
Pass: H1, H2, H3, H4, T1, T2, T3, C1, C2, C3, K1, K4.
- S3 fail **craft**: header title at x 16, content at 20.
- S4 fail **craft**: row hairlines start under the icons (x 20), not at the text (x 54).
- S1 fail **craft**: 380 empty between last row and footer; block floats.
- N2 fail **craft**: "11/25（三）・今天": parens + 今天 as a suffix; no "how soon".
- K3 fail **craft**: footer bar hairline over a single outlined button.

### cancel-sheet (light, dark)
Pass: H1, S3, T1, T3, C3, K1, K4.
- H2 fail **craft**: warning banner (accentSoft fill, 15 text) is louder than the title and the action.
- C2 fail **craft**: dark disabled button = muted red #7B4E52 with navy label; label unreadable.
- K2 fail **craft**: disabled = danger at reduced opacity (#DD9B96), not a token; reads as an enabled soft button.
- N2 fail **craft**: field label 原因 with no 必填 / placeholder; why the button is off is invisible.
- N2 fail **craft**: dismiss is 返回 here, 先不要 in book-sheet, 取消 in adjust, Cancel in stop. Pick one.

### settings-coach (light, dark)
Pass: H1, H2, H3 (13, 17, 22), H4, S1, T2, T3, C1, C2, C3, K1, K3 (stats card gone), K4.
- S3 fail **craft**: header 我的帳號與設定 at x 16; tabs use 22/800 at 20.
- S4 fail **craft**: 這台不支援 ends at 354, other values end at 320 (chevron column).
- N2 fail **craft**: 這台不支援 is slang; 此裝置不支援通知 as a 13 sub second line under 通知.
- C1 fail **product**: 登出 in red outlined; sign out is not destructive. Red only for 刪除帳號.

### people-coach (light, dark)
Pass: H4, S3, T2, C2, C3, K1, K4.
- H1 fail **product**: two pairing blocks (我的邀請碼 and 輸入對方的邀請碼) sandwich the student list; the list is not the focus.
- H2 fail **craft**: navy 我的 QR code, outlined 換一組新代碼, outlined 掃描 QR code, grey 查詢: four buttons, no lead.
- H3 fail **craft**: 11, 13, 15, 17, 22, plus the code at 22 bold with wide tracking (a sixth voice).
- S4 fail **craft**: 我的 QR code 155 wide, 換一組新代碼 124 wide; right edge 323 vs card content 354. Ragged.
- T4 fail **craft**: orphan "對。" on line 2 of the invite description.
- N2 fail **craft**: three labels for one field: 輸入對方的邀請碼 (13 sub), 或輸入邀請碼 (15 sub), 邀請碼 (13 text).
- N2 fail **craft**: 查詢 says nothing; the action pairs. Use 配對.
- K2 fail **craft**: disabled 查詢 is solid grey #9A9EA8 with white text (light) and dimmed navy (dark); cancel-sheet uses dimmed red. Three disabled styles.
- C1 pass: 剩 1 堂 accentText bold, 剩 9 堂 sub.
- T2 fail **craft**: 剩 1堂 vs 剩 9 堂: spacing around the number differs (bold run).

### people-student (light, dark)
Pass: H3, H4, S1, S3, T2, C2, C3, K1, K4.
- H1/H2 fail **product**: orange 掃描 QR code is the first and loudest thing though the student already has two coaches.
- S2 fail **craft**: 讓教練掃我的 QR code centred under left-aligned cards; only centred text on the screen.
- N2 / K2 fail **craft**: same three-label field and grey disabled 查詢 as people-coach.

### person page, coach view (pairing-coach light, dark, en)
Pass: H1, H3 (13, 15, 17 + number), H4, S3, T1, T2, T3, C1, C2, C3, K1, K4.
- H2 fail **craft**: two full-width 48 buttons under a small number; buttons outweigh the number.
- S2 fail **craft**: header title x 16, cards at 20.
- S4 fail **craft**: big number ~46 tall in a 230 wide empty card; "堂" floats 8 right of it; right 60% of the card is blank.
- N2 fail **craft**: record dates "11/25（三） 12:05" parens; en "Reset the number" vague ("Set a new total").
- N2 fail **craft**: en label "Classes" then "10 classes": says it twice. zh "堂數 / 9 堂" same. Label "剩下" / "Left".
- K3 pass (records grouped in one card).
- S1 fail **craft**: 停止記堂數 floats 48 below the records with no grouping to 解除配對.

### person page, low credits (pairing-low light, dark)
Same as above, plus:
- C1 fail **craft**: three orange signals stacked: orange "1", orange icon, accentSoft banner. Keep one: the banner (or the number), not both.
- S4 fail **craft**: narrow "1" leaves "堂" sitting at x 61, tight to the italic overhang.

### person page, student view (pairing-student light, dark)
Pass: H3, H4, S3, T2, T3, C2, C3, K1, K4.
- H2 fail **craft**: outlined red 解除配對 is the only button and the second-loudest thing; sits right under the records.
- K3 fail **craft**: card holds one number and a label; 75% blank.
- N3 fail **product**: page has nothing to do: no upcoming classes with this coach, no 約課 link.

### adjust-sheet (light, dark)
Pass: H1, H2, H4, S1, S3, T1, T2, C1, C2, C3, K1, K4.
- H3 fail **craft**: consequence "調整後剩 19 堂" is 11 sub; the one number the coach checks is the smallest text.
- N2 fail **craft**: 儲存 is generic; say 加 10 堂 / 扣 10 堂.
- K2 fail **craft**: focused input has a 2 `text` ring; other inputs 1 `outline`. If this is the app's focus style, use 2 `primary` (dark: `inkAccent`) to stay in palette.

### book-clash (light, dark)
Pass: H1, H3, H4, S3, T2, C1, C2, C3, K1, K3, K4.
- K2 fail **craft**: coach chips (radius 24, navy fill + check) stacked over the segment (radius 12, white thumb). Two selector looks 16 apart.
- S2 fail **craft**: clash note starts at x 154, aligned to nothing.
- N2 fail **craft**: header "11/25（三）" on today (same as book-list).

### stop-sheet (en)
Pass: H1, H3, H4, S1, S3, T1, T3, C2, C3, K1, K2, K4.
- C1 fail **product**: solid danger for a reversible action ("The history stays"). Use `primary`.
- N2 fail **craft**: title "Stop tracking" = button "Stop tracking"; title as a question "Stop counting classes for Amelia?".

---

## 2. Side by side: three gaps per screen, exact fixes

### today-coach vs Things 今天, Mindbody home
1. One left column. Things holds one x. Fix: rows use a 64 time column then name at 84 (= hero text 84); request card padding 20 (text 40 is fine as card inset). Drop row name x 122.
2. Request edge. Fix: edge as absolute child `top 0 bottom 0 left 0 width 4`, card `overflow hidden`, radius follows the card.
3. Start line. Fix: move bottom point x +10 (bottom inner edge ≥ 38) so it exits the flat bottom edge, not the corner; hero text left 92 for 20 clear of the stripe at the eyebrow line.
(also en: tag to a second line under the name, name full width; never truncate a name.)

### today-student vs ClassPass detail (one Reserve), Mindbody home
1. One primary. Fix: notification as one row: bell 20 `sub`, text 15, trailing text button 開啟 15 bold `text`, close 24. No card, no navy button.
2. Rows add something. Fix: drop 陳教練 and place when all match; show 週四 11/26 caption + time.
3. Bottom chrome. Fix: remove action-bar hairline; bar padding 12 top/bottom; or put 約下一堂 under the list as a full-width 48 button and drop the bar.

### book-list vs Mindbody date strip list, ClassPass list
1. Today / tomorrow. Fix: dayLabel → "今天 11/25", "明天 11/26", "週五 11/27"; en "Today", "Tomorrow", "Fri 11/27".
2. Chevron. Fix: row paddingRight 0; chevron right edge 370.
3. Day header weight. Fix: header 13 bold `sub` + 24 above, 8 below (now 15 bold `text`, competes with row times).

### book-sheet vs ClassPass Reserve, Mindbody class detail
1. One sheet pattern. Fix: stack: 預約這堂課 full width 48 orange, then 先不要 outlined full width (matches cancel / adjust / stop).
2. Title. Fix: title = "今天 11/25 週三" 24 bold; drop 預約這堂課？.
3. Rules line. Fix: rules 13 `sub` with an info icon 16; hairline above deleted, 16 gap instead.

### detail vs ClassPass detail, Mindbody class detail
1. Header margin. Fix: title x 20 (with chevron, 68).
2. How soon. Fix: date line "今天 · 約 6 小時後", the second part 13 bold `accentText`.
3. Anchor. Fix: info rows in one white card radius 16 (settings style), hairlines from text x 54 to card edge; place row chevron 20 `sub` and opens maps; footer hairline removed.

### cancel-sheet vs ClassPass footer, CUBE 安全健檢
1. Disabled. Fix: one token for all disabled buttons: bg `border`, label `sub` (both themes).
2. Field. Fix: label "原因（必填，教練會看到）", placeholder "例如：臨時要加班" `sub`.
3. Banner. Fix: plain line under title: icon 16 `accentText` + text 13 `accentText`, no fill.

### settings-coach vs CUBE 帳戶安全健檢, CUBE 帳務總覽
1. Header. Fix: large title 設定 22/800 at x 20 on `bg`.
2. Value column. Fix: 此裝置不支援通知 as 13 `sub` second line under 通知; nothing in the value column.
3. Sign out. Fix: 登出 outlined `text` label; 刪除帳號 stays the only red, 13 `danger` text button 48 high.

### people-coach vs CUBE 帳務總覽, Mindbody favourites list
1. List first. Fix: order: 我的學生 card, then one row card 邀請學生 (QR icon, chevron) opening a sheet with the code, QR and 換一組新代碼. The "enter their code" block moves into that sheet.
2. Buttons. Fix: in the sheet, 我的 QR code and 換一組 each flex 1, gap 12, both 48.
3. Rows. Fix: leading 40 ink initial avatar (white initial 15 bold), name at 72; Mindbody rows lead with a logo.

### people-student vs Mindbody favourites, CUBE home
1. Same order: 我的教練 first, 加入教練 row second.
2. Centred link. Fix: 讓教練掃我的 QR code as a left-aligned row in the same card as 加入教練.
3. Field. Fix: one label "或輸入邀請碼", placeholder "abcd efgh jkmn", button 配對.

### person page (coach) vs CUBE 投資總覽 (one big figure, chips below), ClassPass credits footer
1. Number scale. Fix: `num.hero` 60 for the count, unit "堂" 17 `sub` on its baseline, label "剩下" 13 `sub`.
2. Buttons. Fix: 加減堂數 and 重設 side by side, 48, flex 1 each (two neutral answers, like the request card), or 重設 as a 15 bold text button.
3. Destructive group. Fix: 停止記堂數 and 解除配對 as two rows in one card at the bottom (label left, 解除配對 in `danger`), 32 above.

### person page (student) vs ClassPass detail, Mindbody class detail
1. Give it content. Fix: "接下來的課" rows with this coach above 紀錄.
2. Red button. Fix: 解除配對 as a `danger` text row at the bottom, not outlined 48 slab.
3. Number card: same fix as coach view.

### adjust-sheet vs ClassPass Reserve (price line), CUBE 換匯
1. Consequence first. Fix: "9 → 19 堂" line at 17 bold, the 19 in `text`; or `num.big` 38 italic 19 (sheet's one big number).
2. Button verb. Fix: 加 10 堂 / 扣 10 堂, updates with the input.
3. Stepper. Fix: −/＋ 48 buttons around the number for the common ±1 case.

### book-clash vs Mindbody filters + date strip
1. One selector style. Fix: coach chips become the segment style (track `border`, thumb `card`), or segment becomes chips; never both looks stacked.
2. Clash note. Fix: second line under the time, x 20, 13 `sub` with icon 16.
3. Same today/tomorrow headers as book-list.

### stop-sheet vs CUBE confirm sheets
1. Button colour `primary`, not `danger`.
2. Title as question, button says the verb ("Stop counting").
3. Body 15 `sub` (now `text`) so title leads.

---

## 3. Review-4 status

Fixed
- Count pill beside 等您回覆 (8 after label, same baseline).
- Dark segment: selected thumb lighter than the track.
- Today rows: 明天 caption added.
- Detail header now bold, bottom hairline gone.
- Settings: one-sentence stats card gone; section labels 13 `sub`.
- Book-list: place line now 8 under the segment, clear gap to first header.
- Sheet title size: book-sheet and cancel-sheet both 24.

Partly fixed
- Stack header: weight and hairline fixed; x 16 remains (detail, settings, person page).
- Date format: 明天 on Today; "11/25（三）" parens everywhere else; no 今天 / 明天 on book-list.
- One sheet pattern: cancel, adjust, stop stack; book-sheet still side by side.

Not fixed
- Request card edge inset 16 top/bottom.
- Today: four left edges; start line clipped by the corner; stripe-to-eyebrow 12.
- Two navy primaries on Today (notification card); notification card title = button.
- Student rows repeat 陳教練; action-bar hairline; 140 bottom chrome.
- Book-list chevron 7 short of the margin.
- Book-sheet title repeats the button.
- Detail: no how soon; "・今天" suffix; hairlines under icons; place not tappable; empty ground.
- Cancel-sheet: disabled colour not a token; no required hint / placeholder; banner too loud.
- Settings: 這台不支援; header title.
- Avatar 44.

Worse
- en today row: now the place truncates too ("Riverside Streng...") and the tag wraps to two lines.
- New screens add two more disabled styles (grey solid, dimmed navy): three in the app.
- New screens repeat old fails: header x 16, "（三）" parens, plain-text red slab buttons.

---

## 4. Brand expression: 5 most under-expressed places (ranked)

Dial 6/10: one bold thing per screen; everything else calm. All fixes use
existing tokens, the start-line angle, and Barlow once per screen.

1. **Person page credits card** **craft**. Looks like a form card; the number is small and the card is 60% blank.
   Fix: count in `num.hero` 60; under it a meter of N slanted bars (6 wide, 20 high, gap 4, skewed to the start-line angle, the app icon's 時段條): remaining bars `ink` (dark `inkAccent` at 1 or 0 only), used bars `outline`. Cap at 10, then "+N". At ≤1 the last bar is `accent` and the banner goes (one orange signal). No other change.
2. **Booking detail top block** **craft**. Big time floats on bare `bg`, nothing says "this is your class".
   Fix: put status, date line and time in one white card radius 16, 20 padding; a 4 wide `accent` slanted tick (start-line angle, 56 high) at the card's left edge beside the time; "約 6 小時後" 13 bold `accentText` on the date line. Info rows in a second card below. Still one big number, no stripe card.
3. **Tab bar and selected states** **craft**. The orange dash over the tab is a flat 16x3 bar; selectors are generic pills.
   Fix: tab indicator a parallelogram 18x4 skewed to the start-line angle; segment thumb keeps radius 12. That puts the motif on every tab screen at minimum cost.
4. **People lists** **craft**. Name and grey text in a white card: engineer table.
   Fix: leading 40 `ink` circle with white initial (same as the header avatar); "剩 N 堂" as text plus a 3-bar mini meter (same bars as point 1, 4x12) at ≤3. Invite code in the sheet shown in Barlow Condensed 700 upright (not italic, the italic stays the person page's), letter-spacing 2.
5. **Empty states** **craft** (not in this set; check them). The brand has a ready illustration in the icon.
   Fix: empty Today, no students, no slots: the three slanted icon bars at 64, outline `outline` with the middle bar `accent`, above one 17 bold line and one action. Same drawing everywhere, no new art.

Not recommended: more stripes, orange headers, gradients, or a second italic number on any screen.

---

## 5. Verdict

| Screen | Verdict | Blocker |
|---|---|---|
| today-coach | one more round | request edge, left edges, start-line corner, en truncation |
| today-student | one more round | two primaries, notification card |
| book-list | ship | today/tomorrow headers next round |
| book-sheet | one more round | stack buttons, title = date |
| detail | one more round | how soon, anchor card, x 16 header |
| cancel-sheet | one more round | disabled token, required hint |
| settings-coach | one more round | header, 這台不支援 |
| people-coach | one more round | list first, pairing into a sheet |
| people-student | one more round | list first |
| person (coach) | one more round | number scale + meter, button weight |
| person (low) | one more round | one orange signal |
| person (student) | one more round | red slab, no content |
| adjust-sheet | ship | verb button + bigger consequence next round |
| book-clash | ship | one selector style next round |
| stop-sheet | one more round | danger colour on a reversible action |

Do first (fixes many): one disabled-button token; stack header x 20;
dayLabel with 今天 / 明天 and no full-width parens; one sheet button
pattern and one dismiss word.

---

## Product points (separate)

- People tabs: the list leads; invite / enter-code move into one 邀請 sheet (coach and student).
- People-coach shows "enter their code" to the coach as well as their own code: two pairing directions on one screen.
- Person page (student) has no purpose: add upcoming classes with this coach and a 約課 link.
- Person page (coach): add upcoming classes with this student.
- Today rows repeat place (all one place) and, for students, the coach name.
- Notification ask: one row, not a card with two buttons.
- Settings: 登出 not red.
- Stop tracking is reversible: not a danger button.
- 查詢 → 配對.
- Clash row: say when and tap to see the clashing class.
- Detail place row opens maps.
- Credit notes are visible to the student (adjust sheet says so); check the coach's examples ("上週忘了記") read fine to a student.
