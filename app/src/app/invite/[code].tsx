import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Opened by an invite link (coachbooking://invite/<code>), e.g. from the
 * phone camera scanning a QR code. Hands the code to the pairing screen,
 * which looks it up and asks to confirm.
 */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <Redirect href={{ pathname: '/people', params: { code: String(code ?? '').toLowerCase() } }} />;
}
