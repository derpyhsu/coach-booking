// Shared building blocks and design tokens. Screens use these tokens only:
// no raw colours, spacing or font sizes in screen code.
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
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

/** 8pt grid (4 for fine adjustments). */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
/** Minimum touch target (Android 48dp; iOS 44pt). */
export const TOUCH = 48;
/** Type scale ~1.2: caption 12 · label 14 · body 16 · title 20 · headline 24 · display 30. */
export const type = {
  caption: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  headline: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
} as const;

// Deep teal on warm paper: calm, sporty, and not the default app blue.
// Every text/background pair below is ≥4.5:1 in both themes.
const light = {
  bg: '#F6F5F1',
  card: '#FFFFFF',
  text: '#1A1C1E',
  sub: '#5B6170',
  border: '#E1DFD8',
  primary: '#0F6E66',
  onPrimary: '#FFFFFF',
  primarySoft: '#D5EEEA',
  danger: '#B4322A',
  dangerSoft: '#FBE4E1',
  warn: '#8A5300',
  warnSoft: '#FFF0D2',
  muted: '#E9E7E1',
  placeholder: '#8A8F99',
  ok: '#1E7A46',
};
const dark: typeof light = {
  bg: '#121414',
  card: '#1C1F1F',
  text: '#EEF0EF',
  sub: '#A7ADAC',
  border: '#2E3332',
  primary: '#3FC1B0',
  onPrimary: '#0B1A18',
  primarySoft: '#173A36',
  danger: '#F08A80',
  dangerSoft: '#3A1D1A',
  warn: '#F0B455',
  warnSoft: '#3A2A10',
  muted: '#262A2A',
  placeholder: '#7D8483',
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
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {inner}
    </Pressable>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger';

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
  const bg = { primary: p.primary, secondary: p.card, danger: p.dangerSoft }[kind];
  const fg = { primary: p.onPrimary, secondary: p.text, danger: p.danger }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? p.border : bg, opacity: off ? 0.45 : pressed ? 0.75 : 1 },
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={fg} size={18} /> : null}
          <Text style={[type.bodyStrong, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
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
        style={[styles.input, type.body, { color: p.text, backgroundColor: p.card, borderColor: p.border }, props.style]}
      />
      {hint ? <Text style={[type.caption, { color: p.sub }]}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? p.primary : p.card, borderColor: selected ? p.primary : p.border }]}>
      {selected ? <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} color={p.onPrimary} size={16} /> : null}
      <Text style={[type.label, { color: selected ? p.onPrimary : p.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const p = usePalette();
  if (!children) return null;
  return (
    <Row style={{ flexWrap: 'nowrap', gap: space.xs + 2 }}>
      <Icon name={{ ios: 'exclamationmark.circle', android: 'error', web: 'error' }} color={p.danger} size={18} />
      <Text accessibilityLiveRegion="polite" style={[type.label, { color: p.danger, flex: 1 }]}>
        {children}
      </Text>
    </Row>
  );
}

/** A banner for success (✓) or a heads-up (!). Colour is never the only cue. */
export function Notice({ children, tone = 'ok' }: { children: ReactNode; tone?: 'ok' | 'warn' }) {
  const p = usePalette();
  if (!children) return null;
  const fg = tone === 'ok' ? p.primary : p.warn;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: tone === 'ok' ? p.primarySoft : p.warnSoft, padding: space.md - 4, borderRadius: radius.md, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <Icon
        name={tone === 'ok' ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } : { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
        color={fg}
      />
      <Text style={[type.body, { color: p.text, flex: 1 }]}>{children}</Text>
    </View>
  );
}

/** Grey blocks shaped like the content that is loading. */
export function Skeleton({ rows = 3, height = 72 }: { rows?: number; height?: number }) {
  const p = usePalette();
  const { t } = useI18n();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={t('loading')} style={{ gap: space.sm }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ height, borderRadius: radius.md, backgroundColor: p.muted }} />
      ))}
    </View>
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
    <View style={{ alignItems: 'center', paddingVertical: space.xl, paddingHorizontal: space.md, gap: space.sm }}>
      <Icon name={icon} color={kind === 'empty' ? p.primary : p.sub} size={40} />
      <Text style={[type.title, { color: p.text, textAlign: 'center' }]}>{title}</Text>
      {message ? <Text style={[type.body, { color: p.sub, textAlign: 'center' }]}>{message}</Text> : null}
      {action && onAction ? (
        <View style={{ marginTop: space.sm, alignSelf: 'stretch' }}>
          <Button label={action} kind={kind === 'empty' ? 'primary' : 'secondary'} onPress={onAction} />
        </View>
      ) : null}
    </View>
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
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, gap: space.xs + 2 },
  button: {
    minHeight: TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { minHeight: TOUCH, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md - 4 },
  chip: {
    minHeight: TOUCH,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.xs + 2,
    alignItems: 'center',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    padding: space.lg,
    paddingTop: space.sm + 4,
    paddingBottom: space.xl,
    gap: space.md - 4,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.xs },
});
