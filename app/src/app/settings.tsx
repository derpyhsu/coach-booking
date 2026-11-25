import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Body, Button, ErrorText, Field, LanguagePicker, Notice, Row, Screen, SettingRow, SettingsGroup, Sheet, space, Title, useAction, usePalette } from '@/components/kit';
import { api, type FeedbackThread, type Locale, type MonthCount, type ProviderSettings, type Template } from '@/lib/api';
import { LANGUAGES, useI18n } from '@/lib/i18n';
import { useMe, useSession } from '@/lib/session';
import { enablePush, openSystemSettings, pushStatus, type PushStatus } from '@/lib/push';
import { useLoad } from '@/lib/use-load';
import { openPrivacy } from '@/lib/links';
import { haptic } from '@/components/motion';

export default function SettingsScreen() {
  const me = useMe();
  const { reloadMe, signOut } = useSession();
  const { t, locale, setLocale } = useI18n();
  const [edit, setEdit] = useState<null | 'name' | 'language'>(null);
  const stats = useLoad(() => api<MonthCount[]>('GET', '/v1/stats/monthly'));
  const feedback = useLoad(() => api<FeedbackThread[]>('GET', '/v1/me/feedback'));
  const unread = feedback.data?.filter((f) => f.unread).length ?? 0;

  const changeLocale = (l: Locale) => {
    setLocale(l);
    // the server sends push notifications in this language too
    api('PATCH', '/v1/me', { locale: l }).catch(() => {});
    setEdit(null);
  };

  return (
    <Screen underHeader>
      <SettingsGroup title={t('account')}>
        <SettingRow label={t('displayName')} value={me.display_name} onPress={() => setEdit('name')} />
        <SettingRow label={t('language')} value={LANGUAGES.find((l) => l.code === locale)?.name} onPress={() => setEdit('language')} />
        <NotificationRow />
      </SettingsGroup>

      {me.role === 'provider' && <ProviderSection />}

      {stats.data?.length ? (
        <SettingsGroup title={t('stats')}>
          {stats.data.slice(0, 3).map((m, i, all) => (
            <SettingRow key={m.month} label={m.month} value={t('statsCount', { n: m.count })} last={i === all.length - 1} />
          ))}
        </SettingsGroup>
      ) : null}

      <SettingsGroup title={t('support')}>
        <SettingRow label={t('feedback')} value={unread > 0 ? t('feedbackUnread', { n: unread }) : undefined} tone={unread > 0 ? 'accent' : undefined} onPress={() => router.push('/feedback')} />
        <SettingRow label={t('privacyPolicy')} onPress={openPrivacy} last />
      </SettingsGroup>

      <View style={{ height: space.sm }} />
      <Button label={t('signOut')} kind="dangerOutline" onPress={signOut} />
      <DeleteAccount />

      <TextSheet
        visible={edit === 'name'}
        title={t('displayName')}
        value={me.display_name}
        maxLength={30}
        onClose={() => setEdit(null)}
        onSave={async (v) => {
          await api('PATCH', '/v1/me', { display_name: v });
          await reloadMe();
        }}
      />
      <Sheet visible={edit === 'language'} onClose={() => setEdit(null)}>
        <Title>{t('language')}</Title>
        <LanguagePicker value={locale} onChange={changeLocale} />
      </Sheet>
    </Screen>
  );
}

/** One value edited in a sheet: a field, save, cancel. */
function TextSheet({
  visible,
  title,
  hint,
  value,
  numeric,
  maxLength,
  onClose,
  onSave,
}: {
  visible: boolean;
  title: string;
  hint?: string;
  value: string;
  numeric?: boolean;
  maxLength?: number;
  onClose: () => void;
  onSave: (v: string) => Promise<void>;
}) {
  const { t, errorText } = useI18n();
  const [v, setV] = useState(value);
  const save = useAction();
  useEffect(() => {
    if (visible) {
      setV(value);
      save.setError(null);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Title>{title}</Title>
      <Field
        label={title}
        hint={hint}
        value={v}
        onChangeText={(x) => setV(numeric ? x.replace(/\D/g, '') : x)}
        keyboardType={numeric ? 'number-pad' : undefined}
        maxLength={maxLength}
        autoFocus
      />
      <ErrorText>{save.error ? errorText(save.error) : null}</ErrorText>
      <Button
        label={t('save')}
        busy={save.busy}
        disabled={!v.trim() || v.trim() === value}
        onPress={() =>
          save.run(async () => {
            await onSave(v.trim());
            haptic.success();
            onClose();
          })
        }
      />
      <Button label={t('cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

/**
 * Deleting the account (Google Play requires it in the app). Two steps: a
 * plain button opens a sheet that says what goes and what stays, and the
 * red button there only wakes up after "I understand" is switched on.
 */
function DeleteAccount() {
  const me = useMe();
  const { deleteAccount } = useSession();
  const { t, errorText } = useI18n();
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const del = useAction();
  const close = () => (setOpen(false), setAck(false));
  return (
    <>
      <Button label={t('deleteAccount')} kind="plain" onPress={() => (haptic.warn(), setOpen(true))} />
      <Sheet visible={open} onClose={close}>
        <Title>{t('deleteAccountTitle')}</Title>
        <Notice tone="warn">{t('deleteAccountWhatGoes')}</Notice>
        <Body>{t(me.role === 'provider' ? 'deleteAccountProvider' : 'deleteAccountClient')}</Body>
        <Body sub>{t('deleteAccountWhatStays')}</Body>
        <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
          <Body style={{ flex: 1 }}>{t('deleteAccountAck')}</Body>
          <Switch
            value={ack}
            onValueChange={setAck}
            accessibilityLabel={t('deleteAccountAck')}
            trackColor={{ true: p.danger, false: p.muted }}
            thumbColor={ack ? p.card : p.sub}
            // react-native-web paints the "on" thumb teal unless told otherwise
            {...({ activeThumbColor: p.card } as object)}
          />
        </Row>
        <ErrorText>{del.error ? errorText(del.error) : null}</ErrorText>
        <Button
          label={t('deleteAccountConfirm')}
          kind="danger"
          busy={del.busy}
          disabled={!ack}
          onPress={() => del.run(deleteAccount)}
        />
        <Button label={t('cancel')} kind="secondary" onPress={close} />
      </Sheet>
    </>
  );
}

function ProviderSection() {
  const { t } = useI18n();
  const p = usePalette();
  const settings = useLoad(() => api<ProviderSettings>('GET', '/v1/provider/settings'));
  const templates = useLoad(() => api<Template[]>('GET', '/v1/provider/templates'));
  const [edit, setEdit] = useState<null | 'title' | 'cutoff' | 'horizon'>(null);
  const s = settings.data;
  // each change saves at once: there is no form-wide save button to forget
  const patch = async (body: Partial<{ title: string; require_approval: boolean; cancel_cutoff_hours: number; horizon_days: number }>) => {
    settings.setData(await api<ProviderSettings>('PATCH', '/v1/provider/settings', body));
  };
  if (!s) return null;
  return (
    <>
      <SettingsGroup title={t('providerSettings')}>
        <SettingRow label={t('weeklySlots')} value={templates.data?.length ? t('hoursCount', { n: templates.data.length }) : t('noTemplatesShort')} onPress={() => router.push('/hours')} />
        <SettingRow label={t('rowTitle')} value={s.title} onPress={() => setEdit('title')} />
        <SettingRow
          label={t('requireApproval')}
          right={
            <Switch
              value={s.require_approval}
              onValueChange={(v) => {
                settings.setData({ ...s, require_approval: v });
                patch({ require_approval: v }).catch(() => settings.reload());
              }}
              accessibilityLabel={t('requireApproval')}
              trackColor={{ true: p.primary, false: p.outline }}
              thumbColor={s.require_approval ? p.card : p.sub}
              {...({ activeThumbColor: p.card } as object)}
            />
          }
        />
        <SettingRow label={t('rowCutoff')} value={t('valueCutoff', { n: s.cancel_cutoff_hours })} onPress={() => setEdit('cutoff')} />
        <SettingRow label={t('rowHorizon')} value={t('valueHorizon', { n: s.horizon_days })} onPress={() => setEdit('horizon')} last />
      </SettingsGroup>

      <TextSheet visible={edit === 'title'} title={t('rowTitle')} hint={t('titleHint')} value={s.title} maxLength={20} onClose={() => setEdit(null)} onSave={(v) => patch({ title: v })} />
      <TextSheet
        visible={edit === 'cutoff'}
        title={`${t('cutoffHours')}（${t('hoursUnit')}）`}
        value={String(s.cancel_cutoff_hours)}
        numeric
        onClose={() => setEdit(null)}
        onSave={(v) => patch({ cancel_cutoff_hours: Number(v) })}
      />
      <TextSheet
        visible={edit === 'horizon'}
        title={`${t('horizonDays')}（${t('daysUnit')}）`}
        hint={t('horizonHint')}
        value={String(s.horizon_days)}
        numeric
        onClose={() => setEdit(null)}
        onSave={(v) => patch({ horizon_days: Number(v) })}
      />
    </>
  );
}

/** Where notifications stand, as a row whose tap does the one thing that changes it. */
function NotificationRow() {
  const { t } = useI18n();
  const [status, setStatus] = useState<PushStatus | null>(null);
  useEffect(() => {
    pushStatus().then(setStatus);
  }, []);
  if (!status) return <SettingRow label={t('notifications')} last />;
  if (status === 'unsupported') return <SettingRow label={t('notifications')} value={t('pushNotHere')} last />;
  if (status === 'granted') return <SettingRow label={t('notifications')} value={t('pushOn')} last />;
  if (status === 'denied') return <SettingRow label={t('notifications')} value={t('pushOff')} onPress={openSystemSettings} last />;
  return <SettingRow label={t('notifications')} value={t('pushEnable')} tone="accent" onPress={async () => setStatus(await enablePush().catch(() => 'undetermined' as const))} last />;
}
