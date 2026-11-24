import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * A QR code drawn as one SVG path. Always dark modules on white with a quiet
 * zone, whatever the app theme: scanners need the contrast.
 */
export function QRCode({ value, size = 220, label }: { value: string; size?: number; label?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
      }
    }
    return { d: path, n: count };
  }, [value]);
  const quiet = 4;
  const vb = n + quiet * 2;
  return (
    <Svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${vb} ${vb}`} accessibilityLabel={label}>
      <Rect x={-quiet} y={-quiet} width={vb} height={vb} fill="#FFFFFF" />
      <Path d={d} fill="#10172A" />
    </Svg>
  );
}

/** The link inside an invite QR code. The phone camera opens the app on it too. */
export const INVITE_PATH = 'invite';
const INVITE_RE = /(?:^|[/:])invite\/([a-z0-9]{6,32})(?:[/?#]|$)/i;

/** The invite code inside a scanned QR value, or null when it isn't one of ours. */
export function inviteCodeFrom(scanned: string): string | null {
  const m = INVITE_RE.exec(scanned.trim());
  return m ? m[1].toLowerCase() : null;
}
