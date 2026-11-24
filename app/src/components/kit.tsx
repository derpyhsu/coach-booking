// Small shared building blocks. Styling is intentionally plain for now;
// the look gets tuned later in one place (palette below).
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
import { SafeAreaView } from 'react-native-safe-area-context';

const light = {
  bg: '#F5F6F8',
  card: '#FFFFFF',
  text: '#16181D',
  sub: '#5F6470',
  border: '#DADDE3',
  primary: '#1F7AE0',
  onPrimary: '#FFFFFF',
  primarySoft: '#DDEBFB',
  danger: '#C8372D',
  dangerSoft: '#FBE3E1',
  warn: '#B86E00',
  warnSoft: '#FFF1D6',
  muted: '#E6E8EC',
  mutedText: '#A0A5AF',
  ok: '#1E8E4E',
};
const dark: typeof light = {
  bg: '#0E0F12',
  card: '#1A1C21',
  text: '#F1F2F4',
  sub: '#A3A8B3',
  border: '#30333A',
  primary: '#4C9BF0',
  onPrimary: '#0E0F12',
  primarySoft: '#1B3250',
  danger: '#F07068',
  dangerSoft: '#3D1E1C',
  warn: '#F2B04A',
  warnSoft: '#3A2C12',
  muted: '#24262C',
  mutedText: '#5C616B',
  ok: '#5BC98A',
};
export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const p = usePalette();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.screenBody} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenBody, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={['top', 'left', 'right']}>
      {body}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={[styles.title, { color: p.text }]}>{children}</Text>;
}

export function Heading({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={[styles.heading, { color: p.sub }]}>{children}</Text>;
}

export function Body({ children, sub, style }: { children: ReactNode; sub?: boolean; style?: object }) {
  const p = usePalette();
  return <Text style={[styles.body, { color: sub ? p.sub : p.text }, style]}>{children}</Text>;
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  const inner = <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }, style]}>{children}</View>;
  if (!onPress) return inner;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.7 }} accessibilityRole="button">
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
}: {
  label: string;
  onPress: () => void | Promise<void>;
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
}) {
  const p = usePalette();
  const bg = { primary: p.primary, secondary: p.card, danger: p.dangerSoft }[kind];
  const fg = { primary: p.onPrimary, secondary: p.text, danger: p.danger }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? p.border : bg, opacity: off ? 0.5 : pressed ? 0.75 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

/** Runs an async action with a busy flag and a translated error message. */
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
    <View style={{ gap: 6 }}>
      {label ? <Text style={[styles.label, { color: p.text }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={p.mutedText}
        {...props}
        style={[styles.input, { color: p.text, backgroundColor: p.card, borderColor: p.border }, props.style]}
      />
      {hint ? <Text style={[styles.hint, { color: p.sub }]}>{hint}</Text> : null}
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
      <Text style={{ color: selected ? p.onPrimary : p.text, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  const p = usePalette();
  if (!children) return null;
  return <Text style={{ color: p.danger, fontSize: 15 }}>{children}</Text>;
}

export function Notice({ children, tone = 'ok' }: { children: ReactNode; tone?: 'ok' | 'warn' }) {
  const p = usePalette();
  if (!children) return null;
  return (
    <View style={{ backgroundColor: tone === 'ok' ? p.primarySoft : p.warnSoft, padding: 12, borderRadius: 10 }}>
      <Text style={{ color: p.text, fontSize: 15 }}>{children}</Text>
    </View>
  );
}

export function Loading() {
  const p = usePalette();
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <ActivityIndicator color={p.primary} />
    </View>
  );
}

/** A bottom sheet for confirmations and short forms. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const p = usePalette();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="close">
        <Pressable style={[styles.sheet, { backgroundColor: p.card }]} onPress={() => {}}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screenBody: { padding: 16, gap: 14, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '700' },
  heading: { fontSize: 14, fontWeight: '600', marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { fontSize: 16, lineHeight: 22 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 6 },
  button: { minHeight: 48, borderRadius: 10, borderWidth: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 13 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    padding: 20,
    paddingBottom: 36,
    gap: 14,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
});
