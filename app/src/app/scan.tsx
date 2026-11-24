import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, Screen, space, type, usePalette } from '@/components/kit';
import { haptic } from '@/components/motion';
import { inviteCodeFrom } from '@/components/qr';
import { useI18n } from '@/lib/i18n';

// Scans an invite QR code and hands the code to the pairing screen.
export default function ScanScreen() {
  const p = usePalette();
  const { t } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [wrong, setWrong] = useState(false);
  const done = useRef(false);

  if (!permission) return <Screen underHeader>{null}</Screen>;
  if (!permission.granted) {
    return (
      <Screen underHeader>
        <Body>{t('cameraNeeded')}</Body>
        <Button label={t('allowCamera')} onPress={async () => void (await requestPermission())} />
      </Screen>
    );
  }

  const FRAME = 240;
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (done.current) return;
          const code = inviteCodeFrom(data);
          if (!code) {
            setWrong(true);
            return;
          }
          done.current = true;
          haptic.success();
          router.replace({ pathname: '/people', params: { code } });
        }}
      />
      {/* the frame to aim with, corners in the accent colour */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: space.lg }]}>
        <View style={{ width: FRAME, height: FRAME }}>
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
            <View
              key={c}
              style={{
                position: 'absolute',
                width: 36,
                height: 36,
                borderColor: p.accent,
                [c[0] === 't' ? 'top' : 'bottom']: 0,
                [c[1] === 'l' ? 'left' : 'right']: 0,
                [c[0] === 't' ? 'borderTopWidth' : 'borderBottomWidth']: 4,
                [c[1] === 'l' ? 'borderLeftWidth' : 'borderRightWidth']: 4,
                borderRadius: 6,
              }}
            />
          ))}
        </View>
        <Text style={[type.body, { color: '#FFFFFF', textAlign: 'center', paddingHorizontal: space.xl }]}>{wrong ? t('notInvite') : t('scanHint')}</Text>
      </View>
    </View>
  );
}
