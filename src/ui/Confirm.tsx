import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../theme/Txt';
import { useTheme } from '../theme/theme';
import { Button } from './Button';

interface ConfirmProps {
  visible: boolean;
  title: string;
  detail: string;
  /** Onay düğmesinde yapılacak işin adı yazar. */
  action: string;
  /** Vazgeçme düğmesinin yazısı; verilmezse "Vazgeç". */
  dismiss?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Bir işten önce sorulan soru. */
export function Confirm({
  visible,
  title,
  detail,
  action,
  dismiss,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.screen}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.mat }]}>
          <Txt variant="heading" accessibilityRole="header">
            {title}
          </Txt>
          <Txt quiet>{detail}</Txt>
          <View style={styles.actions}>
            <Button label={dismiss ?? t('common.cancel')} onPress={onCancel} style={styles.grow} />
            <Button main label={action} onPress={onConfirm} style={styles.grow} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 28, backgroundColor: '#0E1013A6' },
  card: { borderRadius: 18, padding: 22, gap: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  grow: { flex: 1 },
});
