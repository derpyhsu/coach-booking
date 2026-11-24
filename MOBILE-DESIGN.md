# 教練約課 Mobile Design

The design source of truth for the app. Code in `app/src/components/kit.tsx`
implements it; screens use the kit's tokens and components only (no raw
colours, sizes or fonts in screen code). Mockups: the "起跑線：主要畫面" design
canvas.

## App read

- **Who:** one coach and their students. The coach opens the app many times a
  day between sessions; a student opens it a few times a week to book.
- **Job of the home screen:** "when is my next class, and is anything waiting
  on me?" Answered in one glance, before any scrolling.
- **Feel:** sporty and confident, like a start line. Not a medical calendar,
  not a social app.
- **Dials:** expression 6/10 (one bold signature, everything else calm),
  motion 3/10 (system transitions, sheet slide, press feedback only),
  density 5/10 (lists, not cards).

## Brand: direction B 起跑線

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | #F3F5F9 | #0C1220 | screen background |
| `card` | #FFFFFF | #161E30 | sheets, inputs, tab bar |
| `text` | #10172A | #EEF1F6 | body text |
| `sub` | #586274 | #A3ADBF | secondary text |
| `border` | #E3E7EE | #252F45 | hairlines between rows |
| `outline` | #D5DBE5 | #36425C | outline buttons, inputs |
| `ink` | #16223A | #1C2A4A | hero card, avatar, coach's booked cells |
| `primary` | #16223A | #EEF1F6 | solid buttons, selected chips |
| `accent` | #FF6A2B | #FF7A3D | the one accent: start-line block, main call to action, "my class" |
| `onAccent` | #16223A | #16223A | text on orange (never white: fails contrast) |
| `accentText` | #B03A0A | #FF9C6B | orange-coloured text (counts, today, pending) |
| `accentSoft` | #FFE3D4 | #3A2418 | pending / waiting states |
| `danger` | #B42318 | #F5897C | destructive buttons only |

Every text/background pair is 4.5:1 or better in both themes.

**Rules**
- Orange is for at most one call to action per screen, plus "mine" and
  "waiting on you" markers. Never decorative fills elsewhere.
- Colour is never the only cue: every status has an icon or a word too.

## Type

- Chinese and Latin text: the system font (Noto Sans CJK on Android, PingFang
  on iOS). A compact phone scale: caption 11, label 13, body 15/22, title
  17/24, screen title 22/28 weight 800. Sizes grow with the phone's font-size
  setting.
- Numerals (times, dates, counts): **Barlow Condensed italic** (`num.*`
  tokens): hero 48, sheet 38, list 18, "到 20:00" 16, grid 14. 800 for big
  times, 700 for the rest. This is the brand's voice; don't use it for words.
- No dashes in visible strings: time ranges read "19:00 到 20:00" / "19:00 to
  20:00" (`span()` in `lib/time.ts`).

## Layout and shape

- 8pt grid (`space`), 20px side margins on phones (16 + 4).
- Radius: 8 grid cells and small pills, 12 buttons and inputs, 14 to 16
  cards, 20 sheet top corners.
- Lists are rows separated by hairlines (`ListRow`), not stacks of cards.
  Cards are only for the hero and grouped forms in settings.
- Touch targets are at least 48 high. Known exception: week grid cells are
  about 42 wide on a 390 wide phone (7 days must fit).

## Signature element

`Hero`: a navy card with a slanted orange block on the right and the next
class's start time in huge Barlow italic ("19:00 到 20:00"). It appears once,
at the top of Today. The booking sheet and the booking detail reuse the big
time (with an orange left rule in the sheet), but never the full hero.

## Navigation

- Three tabs per role, from real destinations:
  - coach: 今日 / 課表 / 學生
  - student: 今日 / 約課 / 教練
- No settings tab. Settings (language, name, class rules, weekly slots, sign
  out) open from the avatar button at the top right of each tab screen.
- Booking detail and settings are pushed stack screens with the native back
  header. Confirmations are bottom sheets.

## Screens

- **Today:** date line + 今日 + avatar; hero for the next class; "需要您處理"
  with the answer buttons inline (no for outline on the left, yes in navy on
  the right); "今天還有" hairline list. Students get a sticky orange
  "約下一堂" footer.
- **Schedule (課表 / 約課):** week arrows around "11/23 到 11/29", Barlow
  dates, today's column in `accentText`. Cells:
  - student: available = white with navy outline and "可約"; mine = orange
    with a navy check; unavailable = muted grey.
  - coach: open = white dashed; booked = navy with the student's name;
    waiting = soft orange with an hourglass; closed = grey with a block icon.
- **Booking sheet:** "預約這堂課？", day, big time with orange rule, location
  row, 取消 (1/3) and 預約 in orange (2/3).
- **Booking detail:** status pill, day, big time, person and place rows;
  actions in the bottom footer, cancel in solid red.

## States

Every data screen has loading (skeleton shaped like the content), empty (why
plus one action), error and offline (both with retry). First-run empty states
point the coach to weekly slots and the student to pairing.

## Motion

Everything that changes moves a little, so the app feels responsive, but
nothing makes you wait. All motion lives in `app/src/components/motion.tsx`.

- **Durations:** fast 120ms (press), base 220ms (enter, state change), slow
  380ms (logo, hero). Curve: decelerate `bezier(0.2, 0, 0, 1)`; springs for
  things the finger touched.
- **Press:** every tappable thing (`PressableScale`) dips to 0.97 (cards and
  rows 0.98, small round buttons and grid cells 0.9) and springs back.
- **Enter:** list rows rise in with a 40ms stagger (capped at 6), sections fade
  in, the week grid cross-fades when the week changes. Items that leave fade
  out and their neighbours slide into place.
- **State:** a grid cell pops when it becomes booked, open or closed; the
  selected tab icon hops and its orange dash grows in; skeletons breathe.
- **Sheets:** the dimmed backdrop only fades in and out; the panel slides up
  on its own (and back down on close, before the sheet unmounts).
- **Hero:** the orange start line sweeps in from the right, then the time
  rises into place.
- **Logo:** on a cold start the native splash hands over to a navy intro where
  the two white bars dash in and the orange bar lands last with a small
  overshoot, then the app fades in (about 1.1s in total). The login screen
  plays the same mark once.
- **Haptics:** selection tick on tabs, chips, week arrows and grid cells;
  success on a booking or answer that went through; warning before a
  cancellation. Nothing else buzzes. (No haptics on web.)
- **Reduce motion:** Reanimated's default `ReduceMotion.System` turns all of
  this into instant changes when the phone asks for less motion, and the logo
  intro is skipped.
- Animations run on the UI thread (Reanimated). No JS timers or
  `useNativeDriver: false`.

## App icon and splash

- Icon "時段條": three slanted schedule bars on navy; the middle orange bar is
  your booked slot. Source: `design/icon/concepts.js` (concept B);
  `node design/icon/render.js B final` (needs Playwright, and `barlow.ttf` next
  to the script only for concept C) writes all PNGs, which go in
  `app/assets/images/`.
- Android adaptive icon: navy background layer, bars on a transparent
  foreground kept inside the 66dp safe circle; a black monochrome layer for
  themed icons.
- Splash: the bars, 200 wide, on navy (#0C1220 in dark mode).

## Languages

- Every visible string lives in `app/src/lib/i18n.tsx` (Traditional Chinese
  and English today). Screens never contain literal text.
- The picker lists each language in its own name (`LANGUAGES`). The app
  starts in the phone's language when supported, else English; the account's
  saved language wins after sign-in, and push notifications use it too.
- A new language may be partly translated: missing text falls back to
  English, then Chinese. Add it to `Locale`, `LANGUAGES`, a dictionary, and
  the server's push templates.
- Write layouts for the longer language: English labels run about 2x the
  width of Chinese, so side-by-side buttons and pills must allow wrapping or
  shrinking, and never fix a width around a Chinese word.
- Dates and time ranges go through `lib/time.ts` (`dayLabel`, `span`), never
  hand-built strings.

## Permissions

- **Notifications:** never asked on launch. Today shows a card in our own
  words ("開啟通知", what you will hear about, for your role) with 以後再說
  and 開啟通知; only 開啟通知 triggers the one-time system dialog. 以後再說
  hides the card for good; settings keeps the way back (turn on, or open the
  phone's settings when the dialog was refused for good).
- **Camera:** asked only when the user taps 掃描 QR code, with the reason on
  screen first.

## Pairing by QR code

- The invite QR code encodes the link `coachbooking://invite/<code>`, so the
  phone's own camera opens the app on it, as does the in-app scanner.
- The QR code is always dark on white with a quiet zone, in both themes.
- Scanning or opening the link lands on the pairing screen with the
  "要與 X 配對嗎？" confirmation already open; nothing pairs without that tap.
