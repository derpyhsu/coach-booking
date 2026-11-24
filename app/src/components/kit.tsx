// Shared building blocks and design tokens. Screens use these tokens only:
// no raw colours, spacing or font sizes in screen code.
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/lib/i18n';
import { useMe } from '@/lib/session';

import Animated from 'react-native-reanimated';
import { enterFade, haptic, PressableScale, usePulse, useSlideIn } from './motion';

/** 8pt grid (4 for fine adjustments). */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Minimum touch target (Android 48dp; iOS 44pt). */
export const TOUCH = 48;
/** Type scale ~1.2: caption 12 · label 14 · body 16 · title 20 · headline 26 · display 30. */
export const type = {
  caption: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 26, lineHeight: 34, fontWeight: '900' },
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
} as const;

/**
 * Numerals (times, dates, counts) use Barlow Condensed italic: the sporty
 * "start line" voice of the brand. Chinese text stays on the system font
 * (Noto Sans CJK on Android, PingFang on iOS).
 */
export const NUM_FONT = 'BarlowCondensed_800ExtraBold_Italic';
export const NUM_FONT_BOLD = 'BarlowCondensed_700Bold_Italic';
export const num = {
  hero: { fontFamily: NUM_FONT, fontSize: 64, lineHeight: 64 },
  big: { fontFamily: NUM_FONT, fontSize: 48, lineHeight: 50 },
  week: { fontFamily: NUM_FONT, fontSize: 26, lineHeight: 30 },
  row: { fontFamily: NUM_FONT_BOLD, fontSize: 22, lineHeight: 26 },
  small: { fontFamily: NUM_FONT_BOLD, fontSize: 16, lineHeight: 20 },
} as const;

// Direction B "起跑線": deep navy with one orange accent. Orange always
// carries navy text (white on orange fails contrast); orange text uses the
// deeper accentText. Every text/background pair is ≥4.5:1 in both themes.
const light = {
  bg: '#F3F5F9',
  card: '#FFFFFF',
  text: '#10172A',
  sub: '#586274',
  border: '#E3E7EE',
  outline: '#D5DBE5',
  /** Solid buttons and selected states. */
  primary: '#16223A',
  onPrimary: '#FFFFFF',
  primarySoft: '#E6EAF2',
  /** The hero card. */
  ink: '#16223A',
  onInk: '#FFFFFF',
  inkSub: '#AEB8CC',
  accent: '#FF6A2B',
  onAccent: '#16223A',
  accentText: '#B03A0A',
  accentSoft: '#FFE3D4',
  danger: '#B42318',
  onDanger: '#FFFFFF',
  dangerSoft: '#FDE7E4',
  warn: '#B03A0A',
  warnSoft: '#FFE3D4',
  muted: '#E3E7EE',
  placeholder: '#687284',
  ok: '#1E7A46',
};
const dark: typeof light = {
  bg: '#0C1220',
  card: '#161E30',
  text: '#EEF1F6',
  sub: '#A3ADBF',
  border: '#252F45',
  outline: '#36425C',
  primary: '#EEF1F6',
  onPrimary: '#10172A',
  primarySoft: '#252F45',
  ink: '#1C2A4A',
  onInk: '#FFFFFF',
  inkSub: '#B4BED2',
  accent: '#FF7A3D',
  onAccent: '#16223A',
  accentText: '#FF9C6B',
  accentSoft: '#3A2418',
  danger: '#F5897C',
  onDanger: '#10172A',
  dangerSoft: '#3A1A17',
  warn: '#FF9C6B',
  warnSoft: '#3A2418',
  muted: '#222C42',
  placeholder: '#7D879A',
  ok: '#6FD39A',
};
export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export function Icon({ name, color, size = 20 }: { name: SymbolViewProps['name']; color: string; size?: number }) {
  return <SymbolView name={name} tintColor={color} size={size} />;
}

export function Screen({
  children,
  scroll = true,
  footer,
  underHeader,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  /** The screen has a navigation header, which already covers the top inset. */
  underHeader?: boolean;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.screenBody} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenBody, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={underHeader ? ['left', 'right'] : ['top', 'left', 'right']}>
      {body}
      {/* primary actions sit at the bottom, in thumb reach */}
      {footer ? <View style={[styles.footer, { backgroundColor: p.bg, borderTopColor: p.border, paddingBottom: space.md + insets.bottom }]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <Text accessibilityRole="header" style={[type.headline, { color: p.text }]}>
      {children}
    </Text>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <Text accessibilityRole="header" style={[type.label, { color: p.sub, marginTop: space.sm }]}>
      {children}
    </Text>
  );
}

export function Body({ children, sub, strong, style }: { children: ReactNode; sub?: boolean; strong?: boolean; style?: object }) {
  const p = usePalette();
  return <Text style={[strong ? type.bodyStrong : type.body, { color: sub ? p.sub : p.text }, style]}>{children}</Text>;
}

export function Card({
  children,
  onPress,
  style,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const p = usePalette();
  const inner = <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }, style]}>{children}</View>;
  if (!onPress) return inner;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} scaleTo={0.98}>
      {inner}
    </PressableScale>
  );
}

type ButtonKind = 'primary' | 'accent' | 'secondary' | 'danger' | 'plain';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  icon,
}: {
  label: string;
  onPress: () => void | Promise<void>;
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
  icon?: SymbolViewProps['name'];
}) {
  const p = usePalette();
  const bg = { primary: p.primary, accent: p.accent, secondary: p.card, danger: p.danger, plain: 'transparent' }[kind];
  const fg = { primary: p.onPrimary, accent: p.onAccent, secondary: p.text, danger: p.onDanger, plain: p.text }[kind];
  const off = disabled || busy;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={[styles.button, { backgroundColor: bg, borderColor: kind === 'secondary' ? p.outline : bg, opacity: off && !busy ? 0.45 : 1 }]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={fg} size={18} /> : null}
          <Text style={[type.bodyStrong, { color: fg }]}>{label}</Text>
        </>
      )}
    </PressableScale>
  );
}

/** Runs an async action with a busy flag and the error to show. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  const p = usePalette();
  return (
    <View style={{ gap: space.xs + 2 }}>
      <Text style={[type.label, { color: p.text }]}>{label}</Text>
      <TextInput
        placeholderTextColor={p.placeholder}
        accessibilityLabel={label}
        {...props}
        style={[styles.input, type.body, { color: p.text, backgroundColor: p.card, borderColor: p.outline }, props.style]}
      />
      {hint ? <Text style={[type.caption, { color: p.sub }]}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      style={[styles.chip, { backgroundColor: selected ? p.primary : p.card, borderColor: selected ? p.primary : p.outline }]}>
      {selected ? <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} color={p.onPrimary} size={16} /> : null}
      <Text style={[type.label, { color: selected ? p.onPrimary : p.text }]}>{label}</Text>
    </PressableScale>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const p = usePalette();
  if (!children) return null;
  return (
    <Animated.View entering={enterFade} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 }}>
      <Icon name={{ ios: 'exclamationmark.circle', android: 'error', web: 'error' }} color={p.danger} size={18} />
      <Text accessibilityLiveRegion="polite" style={[type.label, { color: p.danger, flex: 1 }]}>
        {children}
      </Text>
    </Animated.View>
  );
}

/** A banner for success (✓) or a heads-up (!). Colour is never the only cue. */
export function Notice({ children, tone = 'ok' }: { children: ReactNode; tone?: 'ok' | 'warn' }) {
  const p = usePalette();
  if (!children) return null;
  const fg = tone === 'ok' ? p.ok : p.warn;
  return (
    <Animated.View
      entering={enterFade}
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: tone === 'ok' ? p.card : p.warnSoft, borderWidth: tone === 'ok' ? 1.5 : 0, borderColor: p.outline, padding: space.md - 4, borderRadius: radius.md, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <Icon
        name={tone === 'ok' ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } : { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
        color={fg}
      />
      <Text style={[type.body, { color: p.text, flex: 1 }]}>{children}</Text>
    </Animated.View>
  );
}

/** Grey blocks shaped like the content that is loading. */
export function Skeleton({ rows = 3, height = 72 }: { rows?: number; height?: number }) {
  const p = usePalette();
  const { t } = useI18n();
  const pulse = usePulse();
  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={[{ gap: space.sm }, pulse]}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ height, borderRadius: radius.md, backgroundColor: p.muted }} />
      ))}
    </Animated.View>
  );
}

/**
 * The non-ideal states of a screen: empty (why + one action), error, and
 * offline (both with retry).
 */
export function StateView({
  kind,
  title,
  message,
  action,
  onAction,
}: {
  kind: 'empty' | 'error' | 'offline';
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
}) {
  const p = usePalette();
  const icon: SymbolViewProps['name'] = {
    empty: { ios: 'calendar.badge.plus', android: 'event_available', web: 'event_available' } as const,
    error: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' } as const,
    offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' } as const,
  }[kind];
  return (
    <Animated.View entering={enterFade} style={{ alignItems: 'center', paddingVertical: space.xl, paddingHorizontal: space.md, gap: space.sm }}>
      <Icon name={icon} color={kind === 'empty' ? p.accentText : p.sub} size={40} />
      <Text style={[type.title, { color: p.text, textAlign: 'center' }]}>{title}</Text>
      {message ? <Text style={[type.body, { color: p.sub, textAlign: 'center' }]}>{message}</Text> : null}
      {action && onAction ? (
        <View style={{ marginTop: space.sm, alignSelf: 'stretch' }}>
          <Button label={action} kind={kind === 'empty' ? 'accent' : 'secondary'} onPress={onAction} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Shows the right state for a failed load: offline when the network is down. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t, errorText } = useI18n();
  const offline = (error as { code?: string })?.code === 'network';
  return offline ? (
    <StateView kind="offline" title={t('offlineTitle')} message={t('offlineBody')} action={t('retry')} onAction={onRetry} />
  ) : (
    <StateView kind="error" title={t('errorTitle')} message={errorText(error)} action={t('retry')} onAction={onRetry} />
  );
}

/** A bottom sheet for confirmations and short forms. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const p = usePalette();
  const { t } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('cancel')}>
        <Pressable style={[styles.sheet, { backgroundColor: p.card }]} onPress={() => {}} accessibilityViewIsModal>
          <View style={[styles.grabber, { backgroundColor: p.border }]} />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenBody: { padding: space.md, gap: space.md - 4, paddingBottom: space.xxl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  footer: { paddingHorizontal: space.md, paddingTop: space.sm + 4, paddingBottom: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  card: { borderWidth: 0, borderRadius: 14, padding: space.md, gap: space.xs + 2 },
  button: {
    minHeight: TOUCH,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { minHeight: TOUCH, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: space.md - 4 },
  chip: {
    minHeight: TOUCH,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.xs + 2,
    alignItems: 'center',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(16,23,42,0.45)', justifyContent: 'flex-end' },
  sheet: {
    padding: space.lg,
    paddingTop: space.sm + 4,
    paddingBottom: space.xl,
    gap: space.md - 4,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.xs },
});

/**
 * The top of a tab screen: an optional small line above, the big title, and
 * the avatar that opens settings (there is no settings tab).
 */
export function ScreenHeader({ title, eyebrow }: { title: string; eyebrow?: string }) {
  const p = usePalette();
  const me = useMe();
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={[type.label, { color: p.sub, fontWeight: '700' }]}>{eyebrow}</Text> : null}
        <Text accessibilityRole="header" style={[type.headline, { color: p.text }]}>
          {title}
        </Text>
      </View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('accountAndSettings')}
        onPress={() => router.push('/settings')}
        hitSlop={4}
        scaleTo={0.9}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: p.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[type.bodyStrong, { color: p.onInk }]}>{[...me.display_name.trim()][0] ?? '?'}</Text>
      </PressableScale>
    </View>
  );
}

/** A small left-aligned section label with an optional count on the right. */
export function Section({ title, count, aside }: { title: string; count?: number; aside?: string }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space.sm }}>
      <Text accessibilityRole="header" style={[type.label, { color: p.text, fontWeight: '700', fontSize: 15 }]}>
        {title}
      </Text>
      {count !== undefined ? <Text style={[num.small, { color: p.accentText, fontSize: 18 }]}>{count}</Text> : null}
      {aside ? <Text style={[type.label, { color: p.sub, fontWeight: '400' }]}>{aside}</Text> : null}
    </View>
  );
}

/** One line of a list: separated by hairlines, not boxed in cards. */
export function ListRow({
  children,
  onPress,
  label,
  last,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  last?: boolean;
}) {
  const p = usePalette();
  const style: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md - 2,
    minHeight: 56,
    paddingVertical: space.sm,
    borderBottomWidth: last ? 0 : 1,
    borderBottomColor: p.border,
  };
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} scaleTo={0.98} style={style}>
      {children}
    </PressableScale>
  );
}

/**
 * The signature element: a navy card with a slanted orange "start line" and
 * a huge italic time. Used once per screen, for the one thing that matters.
 */
export function Hero({
  eyebrow,
  time,
  until,
  title,
  sub,
  badge,
  onPress,
  label,
}: {
  eyebrow: string;
  time: string;
  until?: string;
  title?: string;
  sub?: string;
  badge?: string;
  onPress?: () => void;
  label?: string;
}) {
  const p = usePalette();
  const { t } = useI18n();
  // the orange start line sweeps in, then the time rises into place
  const block = useSlideIn(160, 0, 420);
  const timeStyle = useSlideIn(-16, 120);
  return (
    <PressableScale
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      scaleTo={0.98}
      style={{
        backgroundColor: p.ink,
        borderRadius: radius.lg,
        paddingHorizontal: space.md + 4,
        paddingTop: space.md + 2,
        paddingBottom: space.md + 4,
        gap: space.sm + 2,
        overflow: 'hidden',
      }}>
      <Animated.View
        pointerEvents="none"
        style={[block, { position: 'absolute', right: -40, top: -40, bottom: -40, width: 150 }]}>
        <View style={{ flex: 1, backgroundColor: p.accent, transform: [{ skewX: '-14deg' }] }} />
      </Animated.View>
      <Text style={[type.caption, { color: p.inkSub, fontWeight: '700', letterSpacing: 1 }]}>{eyebrow}</Text>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm + 2 }, timeStyle]}>
        <Text style={[num.hero, { color: p.onInk }]}>{time}</Text>
        {until ? <Text style={[num.small, { color: p.inkSub, fontSize: 20 }]}>{t('until', { time: until })}</Text> : null}
      </Animated.View>
      {title || badge ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={[type.title, { color: p.onInk, fontSize: 18, lineHeight: 26 }]}>{title}</Text> : null}
            {sub ? <Text style={[type.label, { color: p.inkSub, fontWeight: '400' }]}>{sub}</Text> : null}
          </View>
          {badge ? (
            <Text style={[type.label, { color: '#16223A', backgroundColor: '#FFFFFF', fontWeight: '700', borderRadius: radius.pill, paddingHorizontal: space.md - 4, paddingVertical: space.sm, overflow: 'hidden' }]}>
              {badge}
            </Text>
          ) : null}
        </View>
      ) : null}
    </PressableScale>
  );
}
