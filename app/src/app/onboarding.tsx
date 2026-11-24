import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Body, Button, ErrorText, Field, Heading, Screen, Title, useAction, usePalette } from '@/components/kit';
import type { Role } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function Onboarding() {
  const { t, errorText } = useI18n();
  const { me, onboard } = useSession();
  const [name, setName] = useState(me?.display_name ?? '');
  const [role, setRole] = useState<Role | null>(null);
  const { busy, error, run } = useAction();

  return (
    <Screen>
      <View style={{ height: 32 }} />
      <Title>{t('onboardTitle')}</Title>
      <Field label={t('onboardName')} hint={t('onboardNameHint')} value={name} onChangeText={setName} maxLength={30} />
      <Heading>{t('onboardRole')}</Heading>
      <RoleOption title={t('roleProvider')} hint={t('roleProviderHint')} selected={role === 'provider'} onPress={() => setRole('provider')} />
      <RoleOption title={t('roleClient')} hint={t('roleClientHint')} selected={role === 'client'} onPress={() => setRole('client')} />
      <ErrorText>{error ? errorText(error) : null}</ErrorText>
      <Button label={t('start')} busy={busy} disabled={!role || !name.trim()} onPress={() => run(() => onboard(name.trim(), role!))} />
    </Screen>
  );
}

function RoleOption({ title, hint, selected, onPress }: { title: string; hint: string; selected: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        borderWidth: 2,
        borderColor: selected ? p.primary : p.border,
        backgroundColor: selected ? p.primarySoft : p.card,
        borderRadius: 12,
        padding: 16,
        gap: 4,
      }}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: p.text }}>{title}</Text>
      <Body sub>{hint}</Body>
    </Pressable>
  );
}
