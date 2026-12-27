import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking } from 'react-native';
import { Confirm } from '../ui/Confirm';
import { checkUpdate, installed } from './checkUpdate';
import type { Release } from './release';

/** Uygulama açılınca ya da yeniden öne gelince sürümü denetler, yenisi varsa sorar. */
export function UpdatePrompt() {
  const { t } = useTranslation();
  const [release, setRelease] = useState<Release>();

  useEffect(() => {
    const check = () => checkUpdate().then(found => found && setRelease(found));
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        check();
      }
    });
    return () => subscription.remove();
  }, []);

  const close = () => setRelease(undefined);
  return (
    <Confirm
      visible={release !== undefined}
      title={t('update.title')}
      detail={t('update.detail', { version: release?.version, installed })}
      action={t('update.action')}
      dismiss={t('update.later')}
      onCancel={close}
      onConfirm={() => {
        close();
        // APK'yı tarayıcı indirir, kurulumu Android sorar.
        Linking.openURL(release!.url).catch(() => {});
      }}
    />
  );
}
