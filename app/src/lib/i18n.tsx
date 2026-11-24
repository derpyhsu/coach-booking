import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Locale } from './api';
import { getItem, setItem } from './storage';

const zh = {
  appName: '教練約課',
  ok: '確定',
  cancel: '取消',
  back: '返回',
  save: '儲存',
  saved: '已儲存',
  loading: '載入中…',
  retry: '重試',
  delete: '刪除',
  defaultTitle: '教練',
  offlineTitle: '目前沒有網路',
  offlineBody: '連上網路後再試一次。剛才的操作沒有送出。',
  errorTitle: '載入失敗',
  emptyProviderTitle: '先設定每週固定時段',
  emptyProviderBody: '設定後，學生就能在課表上看到可以約的時間。',
  emptyProviderAction: '設定時段',
  emptyClientTitle: '先跟教練配對',
  emptyClientBody: '輸入教練給您的邀請碼，就能開始約課。',
  emptyClientAction: '輸入邀請碼',
  emptyStudentsAction: '查看我的邀請碼',
  cellMine: '我的',
  cellOpen: '可約',
  cellHeld: '待確認',
  inviteCodeLabel: '邀請碼',
  bookingFor: '{name} 的課',

  // login
  loginTitle: '登入',
  loginSubtitle: '用 Google 或 LINE 帳號登入，不需要另外設定密碼。',
  loginGoogle: '使用 Google 登入',
  loginLine: '使用 LINE 登入',
  loginNotReady: '尚未開放（之後串接）',
  devLogin: '開發用登入',
  devLoginHint: '輸入任意代號與名字。同一個代號會登入同一個帳號。',
  devSub: '帳號代號',
  devName: '名字',
  signIn: '登入',

  // onboarding
  onboardTitle: '歡迎！',
  onboardName: '您的名字',
  onboardNameHint: '對方會看到這個名字',
  onboardRole: '您想要…',
  roleProvider: '我要開課',
  roleProviderHint: '例如教練、老師，讓學生跟您約時間',
  roleClient: '我要上課',
  roleClientHint: '跟教練或老師約上課時間',
  start: '開始使用',

  // tabs
  tabToday: '今日',
  tabSchedule: '課表',
  tabPeople: '配對',
  tabSettings: '設定',
  tabStudents: '學生',
  tabBook: '約課',
  pushPromptTitle: '開啟通知',
  pushPromptBodyClient: '教練確認、取消或改時間時，馬上告訴您。',
  pushPromptBodyProvider: '學生預約或申請取消時，馬上告訴您。',
  pushEnable: '開啟通知',
  pushLater: '以後再說',
  pushDeniedNote: '通知已關閉。要開啟的話，請到手機的設定裡打開。',
  pushOpenSettings: '打開手機設定',
  pushUnsupported: '這個裝置收不到推播通知。',
  notifications: '通知',
  pushOn: '已開啟',
  scanQr: '掃描 QR code',
  showQr: '我的 QR code',
  qrHint: '請對方用手機相機或 App 裡的「掃描 QR code」掃這個圖案。',
  scanTitle: '掃描邀請 QR code',
  scanHint: '把對方的 QR code 放進框裡。',
  cameraNeeded: '需要相機權限才能掃描。',
  allowCamera: '允許使用相機',
  notInvite: '這不是教練約課的邀請 QR code。',
  orEnterCode: '或輸入邀請碼',
  tomorrow: '明天',
  tabCoaches: '教練',
  accountAndSettings: '我的帳號與設定',
  until: '到 {time}',
  weekRange: '{from} 到 {to}',
  thisWeek: '本週',
  dateLong: '{m} 月 {d} 日 星期{w}',
  nextIn: '下一堂・{n} 分鐘後',
  nextNow: '下一堂・現在',
  nextToday: '下一堂・今天',
  nextTomorrow: '下一堂・明天',
  nextOn: '下一堂・{day}',
  todayMore: '今天還有',
  totalCount: '共 {n} 堂',
  laterClasses: '之後的課',
  bookNext: '約下一堂',

  // today
  actionNeeded: '需要您處理',
  todayClasses: '今天的課',
  noClassesToday: '今天沒有課',
  nextClass: '下一堂課',
  noNextClass: '目前沒有之後的課',
  withPerson: '與 {name}',

  // statuses
  status_pending_approval: '待確認',
  status_booked: '已預約',
  status_cancel_requested: '申請取消中',
  status_provider_cancelled_unacked: '{title}已取消',
  status_cancelled: '已取消',
  status_completed: '已完成',

  // actions
  action_approve: '接受',
  action_reject: '婉拒',
  action_cancel: '取消這堂課',
  action_approve_cancel_request: '同意取消',
  action_reject_cancel_request: '不同意',
  action_ack: '知道了',
  reasonLabel: '原因',
  reasonRequired: '請填寫原因',
  reasonOptional: '原因（選填）',
  lateCancelNote: '距離上課時間太近，取消需要{title}同意。',
  cancelReason: '取消原因：{reason}',
  bookingDetail: '預約內容',
  feedback: '意見回饋',
  privacyPolicy: '隱私權政策',
  loginAgree: '登入即表示您同意我們的隱私權政策。',
  feedbackIntro: '有想法、遇到問題，都可以寫給我們，回覆會出現在這裡，也會通知您。',
  feedbackOpen: '寫給我們、看回覆',
  feedbackUnread: '{n} 則新回覆',
  feedbackNew: '想告訴我們什麼？',
  feedbackPlaceholder: '例如：希望可以一次約好幾堂課',
  feedbackSend: '送出',
  feedbackSent: '已送出，謝謝您！我們回覆時會通知您。',
  feedbackMine: '我的回饋',
  feedbackNone: '還沒有寫過回饋。',
  feedbackReplied: '已回覆',
  feedbackWaiting: '等待回覆',
  feedbackThread: '回饋內容',
  feedbackTeam: '教練約課團隊',
  feedbackMe: '我',
  feedbackReply: '回覆',
  feedbackReplyPlaceholder: '再補充些什麼…',
  err_invalid_feedback: '請輸入內容（最多 2000 字）。',
  err_feedback_not_found: '找不到這則回饋。',

  // schedule
  pickCoach: '選擇要約的對象',
  noCoaches: '還沒有配對。在上方輸入教練給您的邀請碼。',
  prevWeek: '上一週',
  nextWeek: '下一週',
  legendAvailable: '可預約',
  legendMine: '我的預約',
  legendUnavailable: '不可預約',
  legendOpen: '開放中',
  legendBooked: '已被預約',
  legendHeld: '待確認',
  legendClosed: '已關閉',
  noSlots: '這段時間沒有開放的時段。',
  noSlotsProvider: '還沒有時段。到「設定」新增每週固定時段。',
  confirmBook: '預約這堂課？',
  confirmBookNeedsApproval: '送出後需要對方確認。',
  book: '預約',
  booked: '預約成功',
  requestSent: '已送出，等待對方確認',
  closeSlot: '關閉這個時段？',
  openSlot: '重新開放這個時段？',
  closeSlotHint: '關閉後學生就看不到這個時段。',
  closed: '關',

  // people
  myCode: '我的邀請碼',
  myCodeHint: '請對方在 App 裡輸入這個代碼，就能互相配對。',
  resetCode: '換一組新代碼',
  resetCodeConfirm: '舊的代碼會失效，確定要換嗎？',
  enterCode: '輸入對方的邀請碼',
  lookUp: '查詢',
  pairWith: '要與 {name} 配對嗎？',
  pair: '配對',
  paired: '配對成功',
  myStudents: '我的學生',
  myCoaches: '我的{title}',
  myCoachesDefault: '我的教練',
  noStudents: '還沒有學生。把邀請碼給學生就能配對。',
  unpair: '解除配對',
  unpairConfirm: '確定要與 {name} 解除配對嗎？之後已預約的課會一併取消。',

  // settings
  language: '語言',
  profile: '個人資料',
  displayName: '名字',
  providerSettings: '開課設定',
  title: '稱呼',
  titleHint: '學生看到的稱呼，例如：教練、老師',
  requireApproval: '預約需要我確認',
  cutoffHours: '幾小時內取消需要我同意',
  horizonDays: '學生可以預約幾天內的課',
  horizonHint: '免費版最多 14 天',
  weeklySlots: '每週固定時段',
  addSlots: '新增時段',
  weekday: '星期',
  from: '開始',
  to: '結束',
  slotMinutes: '每堂分鐘',
  location: '地點（選填）',
  noTemplates: '還沒有固定時段。',
  deleteTemplateConfirm: '刪除後，還沒被預約的時段會一併移除。',
  stats: '每月上課統計',
  statsCount: '{n} 堂',
  noStats: '還沒有完成的課。',
  signOut: '登出',
  deletedUser: '已刪除的使用者',
  deleteAccount: '刪除帳號',
  deleteAccountTitle: '要刪除帳號嗎？',
  deleteAccountWhatGoes: '您的名字、登入方式、通知設定和邀請碼會被刪除，所有配對會解除。',
  deleteAccountProvider: '之後的課會全部取消，學生會收到通知；每週時段會停止開放。',
  deleteAccountClient: '之後的課會全部取消，教練會收到通知。',
  deleteAccountWhatStays: '已經上過的課會留在對方的紀錄裡，但不會再顯示您的名字。',
  deleteAccountAck: '我了解刪除後無法復原',
  deleteAccountConfirm: '永久刪除我的帳號',
  err_confirm_required: '請先確認要刪除帳號。',
  hoursUnit: '小時',
  daysUnit: '天',

  weekdays: ['日', '一', '二', '三', '四', '五', '六'],

  // errors
  err_network: '連不到伺服器，請檢查網路。',
  err_internal: '發生錯誤，請稍後再試。',
  err_rate_limited: '操作太頻繁了，請等一分鐘再試。',
  err_unauthorized: '請重新登入。',
  err_bad_request: '資料格式不正確。',
  err_invite_not_found: '找不到這個邀請碼。',
  err_cannot_pair_self: '不能跟自己配對。',
  err_same_role: '對方跟您是同一種身分，無法配對。',
  err_slot_unavailable: '這個時段剛被別人約走了。',
  err_not_paired: '你們已經沒有配對了。',
  err_too_late: '已經開始上課，不能再更改。',
  err_not_allowed: '目前不能這樣做。',
  err_reason_required: '請填寫原因。',
  err_reason_too_long: '原因最多 200 字。',
  err_invalid_display_name: '名字長度不正確。',
  err_invalid_title: '稱呼最多 20 字。',
  err_invalid_horizon: '天數需要在 1 到 56 之間。',
  err_invalid_cancel_cutoff: '小時數需要在 0 到 168 之間。',
  err_invalid_time_range: '結束時間要晚於開始時間。',
  err_invalid_slot_minutes: '每堂需要 15 到 240 分鐘。',
  err_slot_longer_than_range: '每堂時間比整段時間還長。',
  err_invalid_weekday: '請選擇星期。',
  err_invalid_location: '地點太長了。',
  err_slot_not_changeable: '這個時段已被預約，不能更改。',
};

type Dict = typeof zh;
export type MessageKey = { [K in keyof Dict]: Dict[K] extends string ? K : never }[keyof Dict];

const en: Dict = {
  appName: 'Coach Booking',
  ok: 'OK',
  cancel: 'Cancel',
  back: 'Back',
  save: 'Save',
  saved: 'Saved',
  loading: 'Loading…',
  retry: 'Retry',
  delete: 'Delete',
  defaultTitle: 'coach',
  offlineTitle: "You're offline",
  offlineBody: 'Connect to the internet and try again. Nothing was sent.',
  errorTitle: "Couldn't load",
  emptyProviderTitle: 'Set your weekly times first',
  emptyProviderBody: 'Once set, students can see when they can book you.',
  emptyProviderAction: 'Set times',
  emptyClientTitle: 'Connect with your coach first',
  emptyClientBody: 'Enter the invite code your coach gave you to start booking.',
  emptyClientAction: 'Enter invite code',
  emptyStudentsAction: 'Show my invite code',
  cellMine: 'Mine',
  cellOpen: 'Open',
  cellHeld: 'Pending',
  inviteCodeLabel: 'Invite code',
  bookingFor: "{name}'s class",

  loginTitle: 'Sign in',
  loginSubtitle: 'Sign in with Google or LINE. No password needed.',
  loginGoogle: 'Continue with Google',
  loginLine: 'Continue with LINE',
  loginNotReady: 'Coming soon',
  devLogin: 'Developer sign-in',
  devLoginHint: 'Enter any ID and name. The same ID signs in to the same account.',
  devSub: 'Account ID',
  devName: 'Name',
  signIn: 'Sign in',

  onboardTitle: 'Welcome!',
  onboardName: 'Your name',
  onboardNameHint: 'Others will see this name',
  onboardRole: 'I want to…',
  roleProvider: 'Teach classes',
  roleProviderHint: 'Coaches and teachers: let students book your time',
  roleClient: 'Take classes',
  roleClientHint: 'Book time with your coach or teacher',
  start: 'Get started',

  tabToday: 'Today',
  tabSchedule: 'Schedule',
  tabPeople: 'Connections',
  tabSettings: 'Settings',
  tabStudents: 'Students',
  tabBook: 'Book',
  pushPromptTitle: 'Turn on notifications',
  pushPromptBodyClient: 'Know right away when your coach confirms, cancels or changes a class.',
  pushPromptBodyProvider: 'Know right away when a student books or asks to cancel.',
  pushEnable: 'Turn on',
  pushLater: 'Not now',
  pushDeniedNote: 'Notifications are off. You can turn them on in your phone settings.',
  pushOpenSettings: 'Open phone settings',
  pushUnsupported: "This device can't receive push notifications.",
  notifications: 'Notifications',
  pushOn: 'On',
  scanQr: 'Scan QR code',
  showQr: 'My QR code',
  qrHint: 'Ask the other person to scan this with their phone camera or with Scan QR code in the app.',
  scanTitle: 'Scan an invite QR code',
  scanHint: "Fit the other person's QR code inside the frame.",
  cameraNeeded: 'Camera access is needed to scan.',
  allowCamera: 'Allow camera',
  notInvite: "This isn't a Coach Booking invite QR code.",
  orEnterCode: 'Or enter an invite code',
  tomorrow: 'Tomorrow',
  tabCoaches: 'Coaches',
  accountAndSettings: 'Account and settings',
  until: 'to {time}',
  weekRange: '{from} to {to}',
  thisWeek: 'This week',
  dateLong: '{w}, {m}/{d}',
  nextIn: 'Next class · in {n} min',
  nextNow: 'Next class · now',
  nextToday: 'Next class · today',
  nextTomorrow: 'Next class · tomorrow',
  nextOn: 'Next class · {day}',
  todayMore: 'Later today',
  totalCount: '{n} total',
  laterClasses: 'Coming up',
  bookNext: 'Book a class',

  actionNeeded: 'Needs your attention',
  todayClasses: "Today's classes",
  noClassesToday: 'No classes today',
  nextClass: 'Next class',
  noNextClass: 'No upcoming classes',
  withPerson: 'with {name}',

  status_pending_approval: 'Awaiting approval',
  status_booked: 'Booked',
  status_cancel_requested: 'Cancellation requested',
  status_provider_cancelled_unacked: 'Cancelled by {title}',
  status_cancelled: 'Cancelled',
  status_completed: 'Completed',

  action_approve: 'Accept',
  action_reject: 'Decline',
  action_cancel: 'Cancel this class',
  action_approve_cancel_request: 'Approve cancellation',
  action_reject_cancel_request: 'Decline cancellation',
  action_ack: 'Got it',
  reasonLabel: 'Reason',
  reasonRequired: 'Please give a reason',
  reasonOptional: 'Reason (optional)',
  lateCancelNote: 'This is close to class time, so your {title} needs to approve the cancellation.',
  cancelReason: 'Reason: {reason}',
  bookingDetail: 'Booking',
  feedback: 'Feedback',
  privacyPolicy: 'Privacy policy',
  loginAgree: 'By signing in you agree to our privacy policy.',
  feedbackIntro: 'Ideas or problems, tell us here. Our replies show up here, and we will notify you.',
  feedbackOpen: 'Write to us, see replies',
  feedbackUnread: '{n} new replies',
  feedbackNew: 'What would you like to tell us?',
  feedbackPlaceholder: 'For example: let me book several classes at once',
  feedbackSend: 'Send',
  feedbackSent: 'Sent, thank you! We will notify you when we reply.',
  feedbackMine: 'My feedback',
  feedbackNone: 'You have not sent any feedback yet.',
  feedbackReplied: 'Replied',
  feedbackWaiting: 'Waiting for a reply',
  feedbackThread: 'Feedback',
  feedbackTeam: 'Coach Booking team',
  feedbackMe: 'Me',
  feedbackReply: 'Reply',
  feedbackReplyPlaceholder: 'Add something…',
  err_invalid_feedback: 'Please write something (up to 2000 characters).',
  err_feedback_not_found: 'This feedback could not be found.',

  pickCoach: 'Who do you want to book?',
  noCoaches: 'No coaches yet. Enter the invite code your coach gave you above.',
  prevWeek: 'Previous week',
  nextWeek: 'Next week',
  legendAvailable: 'Available',
  legendMine: 'My booking',
  legendUnavailable: 'Unavailable',
  legendOpen: 'Open',
  legendBooked: 'Booked',
  legendHeld: 'Awaiting approval',
  legendClosed: 'Closed',
  noSlots: 'No open times in this period.',
  noSlotsProvider: 'No times yet. Add weekly times in Settings.',
  confirmBook: 'Book this class?',
  confirmBookNeedsApproval: 'It will need to be approved.',
  book: 'Book',
  booked: 'Booked',
  requestSent: 'Request sent, awaiting approval',
  closeSlot: 'Close this time?',
  openSlot: 'Reopen this time?',
  closeSlotHint: 'Students will no longer see it.',
  closed: 'Off',

  myCode: 'My invite code',
  myCodeHint: 'Ask the other person to enter this code in the app to connect.',
  resetCode: 'Get a new code',
  resetCodeConfirm: 'The old code will stop working. Continue?',
  enterCode: "Enter someone's invite code",
  lookUp: 'Look up',
  pairWith: 'Connect with {name}?',
  pair: 'Connect',
  paired: 'Connected',
  myStudents: 'My students',
  myCoaches: 'My {title}s',
  myCoachesDefault: 'My coaches',
  noStudents: 'No students yet. Share your invite code to connect.',
  unpair: 'Disconnect',
  unpairConfirm: 'Disconnect from {name}? Upcoming bookings will be cancelled.',

  language: 'Language',
  profile: 'Profile',
  displayName: 'Name',
  providerSettings: 'Class settings',
  title: 'Title',
  titleHint: 'What students call you, e.g. Coach, Teacher',
  requireApproval: 'I approve each booking',
  cutoffHours: 'Cancellations within this many hours need my approval',
  horizonDays: 'How many days ahead students can book',
  horizonHint: 'Up to 14 days on the free plan',
  weeklySlots: 'Weekly times',
  addSlots: 'Add times',
  weekday: 'Day',
  from: 'From',
  to: 'To',
  slotMinutes: 'Minutes per class',
  location: 'Location (optional)',
  noTemplates: 'No weekly times yet.',
  deleteTemplateConfirm: 'Times that are not booked yet will be removed too.',
  stats: 'Classes per month',
  statsCount: '{n} classes',
  noStats: 'No completed classes yet.',
  signOut: 'Sign out',
  deletedUser: 'Deleted user',
  deleteAccount: 'Delete account',
  deleteAccountTitle: 'Delete your account?',
  deleteAccountWhatGoes: 'Your name, sign-in, notification settings and invite code are deleted, and every connection ends.',
  deleteAccountProvider: 'All upcoming classes are cancelled and your students are told. Your weekly hours stop.',
  deleteAccountClient: 'All upcoming classes are cancelled and your coaches are told.',
  deleteAccountWhatStays: 'Past classes stay in the other person\'s history, without your name.',
  deleteAccountAck: 'I understand this cannot be undone',
  deleteAccountConfirm: 'Delete my account for good',
  err_confirm_required: 'Please confirm that you want to delete your account.',
  hoursUnit: 'hours',
  daysUnit: 'days',

  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],

  err_network: "Can't reach the server. Check your connection.",
  err_internal: 'Something went wrong. Please try again.',
  err_rate_limited: 'Too many tries. Please wait a minute and try again.',
  err_unauthorized: 'Please sign in again.',
  err_bad_request: 'Something in the form is not valid.',
  err_invite_not_found: 'That invite code was not found.',
  err_cannot_pair_self: "You can't connect with yourself.",
  err_same_role: 'You both have the same role, so you cannot connect.',
  err_slot_unavailable: 'Someone just booked this time.',
  err_not_paired: 'You are no longer connected.',
  err_too_late: 'The class has started and can no longer be changed.',
  err_not_allowed: "That can't be done right now.",
  err_reason_required: 'Please give a reason.',
  err_reason_too_long: 'The reason can be at most 200 characters.',
  err_invalid_display_name: 'Please check the name.',
  err_invalid_title: 'The title can be at most 20 characters.',
  err_invalid_horizon: 'Days must be between 1 and 56.',
  err_invalid_cancel_cutoff: 'Hours must be between 0 and 168.',
  err_invalid_time_range: 'The end time must be after the start time.',
  err_invalid_slot_minutes: 'Classes must be 15 to 240 minutes.',
  err_slot_longer_than_range: 'The class is longer than the time range.',
  err_invalid_weekday: 'Please pick a day.',
  err_invalid_location: 'The location is too long.',
  err_slot_not_changeable: 'This time is booked and cannot be changed.',
};

// Adding a language: add its code to Locale (api.ts) and LANGUAGES below, then
// a dictionary here. It may be partial: any missing text falls back to
// English, then Chinese, so a half-translated language never shows a blank.
// The server's push templates (server/internal/push/templates.go) need the
// same language added too.
const dicts: Record<Locale, Partial<Dict>> = { 'zh-TW': zh, en };

/** Languages offered in the picker, each named in its own language. */
export const LANGUAGES: { code: Locale; name: string }[] = [
  { code: 'zh-TW', name: '繁體中文' },
  { code: 'en', name: 'English' },
];

export function deviceLocale(): Locale {
  // first phone language we support wins; Chinese of any script gets
  // Traditional for now; everything else gets English
  for (const l of getLocales()) {
    const tag = l.languageTag ?? '';
    const hit = LANGUAGES.find((x) => tag === x.code || tag.split('-')[0] === x.code.split('-')[0]);
    if (hit) return hit.code;
  }
  return 'en';
}

type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  weekdays: string[];
  /** The provider's title, or the default word when they did not set one. */
  titleOf: (title: string | null | undefined) => string;
  /** A person's name, or "deleted user" when their account is gone (the server blanks it). */
  nameOf: (name: string | null | undefined) => string;
  /** Translates a server error code. */
  errorText: (e: unknown) => string;
};

const I18nContext = createContext<Ctx | null>(null);
const LOCALE_KEY = 'locale';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);

  useEffect(() => {
    getItem(LOCALE_KEY).then((v) => {
      const hit = LANGUAGES.find((x) => x.code === v);
      if (hit) setLocaleState(hit.code);
    });
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    setItem(LOCALE_KEY, l);
  }, []);

  const value = useMemo<Ctx>(() => {
    const d = { ...zh, ...en, ...dicts[locale] } as Dict;
    const t = (key: MessageKey, vars?: Vars) => fill(d[key] as string, vars);
    return {
      locale,
      setLocale,
      t,
      weekdays: d.weekdays,
      titleOf: (title) => title?.trim() || d.defaultTitle,
      nameOf: (name) => name?.trim() || d.deletedUser,
      errorText: (e: unknown) => {
        const code = (e as { code?: string })?.code ?? 'internal';
        const key = `err_${code}` as MessageKey;
        return key in d ? t(key) : t('err_internal');
      },
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const c = useContext(I18nContext);
  if (!c) throw new Error('useI18n outside I18nProvider');
  return c;
}
