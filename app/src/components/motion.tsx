// Motion: one vocabulary for the whole app, so every screen moves the same way.
//
// - Durations: fast 120 (press), base 220 (enter/state), slow 380 (logo, hero).
// - Curve: a quick start that settles gently (decelerate); springs for things
//   the finger touched.
// - Everything honours the phone's "reduce motion" setting: Reanimated's
//   default ReduceMotion.System turns animations into instant jumps.
// - Animations run on the UI thread (Reanimated), never with JS timers.
import * as Haptics from 'expo-haptics';
import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export const dur = { fast: 120, base: 220, slow: 380 } as const;
export const ease = Easing.bezier(0.2, 0, 0, 1);
export const spring = { damping: 16, stiffness: 260, mass: 0.8 } as const;

/** List items: rise in, staggered a little by position (capped so long lists don't wait). */
export const enterItem = (i = 0) => FadeInDown.duration(dur.base).delay(Math.min(i, 6) * 40).easing(ease);
export const enterFade = FadeIn.duration(dur.base).easing(ease);
export const exitFade = FadeOut.duration(dur.fast);
/** Siblings slide into place when an item leaves. */
export const layout = LinearTransition.duration(dur.base).easing(ease);

/** Haptics: a small vocabulary, used on purpose rather than on every tap. */
export const haptic = {
  /** picking a cell, chip or tab */
  select: () => fire(() => Haptics.selectionAsync()),
  /** a booking or answer went through */
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** about to do something destructive */
  warn: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
function fire(fn: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A Pressable that dips slightly while held and springs back: the press
 * feedback for every tappable thing in the app.
 */
export function PressableScale({
  children,
  style,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(e) => {
        s.value = withTiming(scaleTo, { duration: dur.fast, easing: ease });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, spring);
        onPressOut?.(e);
      }}
      style={[style, a]}>
      {children}
    </AnimatedPressable>
  );
}

/** Pops a view when `trigger` changes: a cell that just became "mine", a count that changed. */
export function usePop(trigger: unknown) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(0.88, { duration: 80 }), withSpring(1, { damping: 9, stiffness: 300 }));
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

/** A soft breathing opacity, for skeletons. */
export function usePulse() {
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withSequence(withTiming(0.55, { duration: 700, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) })), -1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return useAnimatedStyle(() => ({ opacity: o.value }));
}

/** Slides in from `dx` and fades up once, on mount. */
export function useSlideIn(dx: number, delay = 0, duration: number = dur.slow) {
  const x = useSharedValue(dx);
  const o = useSharedValue(0);
  useEffect(() => {
    x.value = withDelay(delay, withTiming(0, { duration, easing: ease }));
    o.value = withDelay(delay, withTiming(1, { duration, easing: ease }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }] }));
}

// ── The logo ────────────────────────────────────────────────────────────────

const NAVY = '#16223A';
const ORANGE = '#FF6A2B';
const WHITE = '#FFFFFF';

// Bar geometry from the icon (1024 grid): top, left, length. The slant is
// the icon's 60px over 110px.
const BARS = [
  { y: 300, x: 260, len: 380, color: WHITE },
  { y: 457, x: 300, len: 440, color: ORANGE },
  { y: 614, x: 230, len: 300, color: WHITE },
] as const;
const SKEW = `${-Math.atan(60 / 110) * (180 / Math.PI)}deg`;

/**
 * The 時段條 mark, built from views so it can move. `play` runs the intro:
 * the white bars dash in from the left, then the orange "your slot" bar
 * lands last with a little overshoot. `loop` keeps the bars breathing in
 * sequence, for longer waits.
 */
export function LogoMark({
  size = 96,
  play = true,
  loop = false,
  onDone,
  light,
}: {
  size?: number;
  play?: boolean;
  loop?: boolean;
  onDone?: () => void;
  /** white bars drawn navy, for light backgrounds */
  light?: boolean;
}) {
  // fit the three bars' bounding box (x 230..800, y 300..724) into `size`
  const box = { x: 230, y: 300, w: 570, h: 424 };
  const scale = size / box.w;
  return (
    <View style={{ width: size, height: box.h * scale }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BARS.map((b, i) => (
        <Bar
          key={i}
          index={i}
          left={(b.x - box.x) * scale}
          top={(b.y - box.y) * scale}
          width={b.len * scale}
          height={110 * scale}
          color={b.color === WHITE && light ? NAVY : b.color}
          play={play}
          loop={loop}
          onDone={i === 1 ? onDone : undefined}
        />
      ))}
    </View>
  );
}

function Bar({
  index,
  left,
  top,
  width,
  height,
  color,
  play,
  loop,
  onDone,
}: {
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
  color: string;
  play: boolean;
  loop: boolean;
  onDone?: () => void;
}) {
  const reduced = useReducedMotion();
  const isAccent = index === 1;
  // white bars first (0, 2), the orange one last
  const delay = isAccent ? 260 : index === 0 ? 0 : 110;
  const x = useSharedValue(play && !reduced ? -width * 0.9 : 0);
  const o = useSharedValue(play && !reduced ? 0 : 1);
  const sx = useSharedValue(1);

  useEffect(() => {
    if (!play || reduced) {
      if (onDone) onDone();
      return;
    }
    o.value = withDelay(delay, withTiming(1, { duration: 180 }));
    x.value = withDelay(
      delay,
      isAccent
        ? withSpring(0, { damping: 11, stiffness: 170, mass: 0.9 }, (finished) => {
            if (finished && onDone) runOnJS(onDone)();
          })
        : withTiming(0, { duration: dur.slow, easing: ease }),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loop || reduced) return;
    sx.value = withDelay(
      700 + index * 140,
      withRepeat(withSequence(withTiming(0.72, { duration: 420, easing: ease }), withTiming(1, { duration: 520, easing: ease }), withTiming(1, { duration: 300 })), -1),
    );
  }, [loop]); // eslint-disable-line react-hooks/exhaustive-deps

  const a = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateX: x.value }, { translateX: (-(1 - sx.value) * width) / 2 }, { scaleX: sx.value }, { skewX: SKEW }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: left + height * 0.27, top, width, height, backgroundColor: color, borderRadius: height * 0.04 }, a]} />;
}

/**
 * The cold-start intro: the native splash (still navy, static) hands over to
 * this navy screen, the logo plays, and the app fades in underneath. Skipped
 * when the phone asks for reduced motion.
 */
export function Intro({ onFinish }: { onFinish: () => void }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  useEffect(() => {
    if (reduced) onFinish();
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (reduced) return;
    // fade out on a fixed beat (the orange bar has landed by ~750ms); don't
    // wait for its spring to fully settle
    o.value = withDelay(850, withTiming(0, { duration: 260, easing: ease }, (f) => {
      if (f) runOnJS(onFinish)();
    }));
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  if (reduced) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' }, a]}>
      <LogoMark size={200} />
    </Animated.View>
  );
}
