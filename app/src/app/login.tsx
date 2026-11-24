import { useState } from 'react';
import { useColorScheme, View } from 'react-native';

import { Body, Button, Card, ErrorText, Field, Heading, Row, Screen, Title, Chip, useAction } from '@/components/kit';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { LogoMark } from '@/components/motion';

export default function Login() {
  const { t, errorText, locale, setLocale } = useI18n();
  const { signIn } = useSession();
  const scheme = useColorScheme();
  const [sub, setSub] = useState('');
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();

  return (
    <Screen>
      <View style={{ height: 24 }} />
      <LogoMark size={88} light={scheme !== 'dark'} />
      <View style={{ height: 8 }} />
      <Title>{t('appName')}</Title>
      <Body sub>{t('loginSubtitle')}</Body>

      {/* Real Google / LINE sign-in gets connected once the accounts are set up. */}
      <Button label={`${t('loginGoogle')}（${t('loginNotReady')}）`} onPress={() => {}} disabled />
      <Button label={`${t('loginLine')}（${t('loginNotReady')}）`} onPress={() => {}} disabled kind="secondary" />

      {__DEV__ && (
        <Card>
          <Heading>{t('devLogin')}</Heading>
          <Body sub>{t('devLoginHint')}</Body>
          <Field label={t('devSub')} value={sub} onChangeText={setSub} autoCapitalize="none" autoCorrect={false} placeholder="coach1" />
          <Field label={t('devName')} value={name} onChangeText={setName} placeholder="陳教練" />
          <ErrorText>{error ? errorText(error) : null}</ErrorText>
          <Button
            label={t('signIn')}
            busy={busy}
            disabled={!sub.trim() || !name.trim()}
            onPress={() => run(() => signIn('dev', `dev:${sub.trim()}:${name.trim()}`))}
          />
        </Card>
      )}

      <Row>
        <Chip label="中文" selected={locale === 'zh-TW'} onPress={() => setLocale('zh-TW')} />
        <Chip label="English" selected={locale === 'en'} onPress={() => setLocale('en')} />
      </Row>
    </Screen>
  );
}
