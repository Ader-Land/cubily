import React from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ScreenProps } from '../../navigation/routes';
import { saveSettings, SPEEDS, THEMES, useSaved } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { tick } from '../../ui/haptics';
import { Header } from '../../ui/Header';
import { Segments } from '../../ui/Segments';

export function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { theme, speed, vibrate } = useSaved().settings;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header title={t('settings.title')} onBack={navigation.goBack} />
        <View style={styles.section}>
          <Txt variant="heading">{t('settings.theme')}</Txt>
          <Segments
            label={t('settings.theme')}
            options={THEMES.map(value => ({ value, label: t(`settings.${value}`) }))}
            selected={theme}
            onSelect={value => saveSettings({ theme: value })}
          />
        </View>
        <View style={styles.section}>
          <View>
            <Txt variant="heading">{t('settings.speed')}</Txt>
            <Txt quiet>{t('settings.speedHint')}</Txt>
          </View>
          <Segments
            label={t('settings.speed')}
            options={SPEEDS.map(value => ({ value, label: t(`settings.speeds.${SPEEDS.indexOf(value)}`) }))}
            selected={speed}
            onSelect={value => saveSettings({ speed: value })}
          />
        </View>
        <View style={styles.line}>
          <View style={styles.grow}>
            <Txt variant="heading">{t('settings.vibrate')}</Txt>
            <Txt quiet>{t('settings.vibrateHint')}</Txt>
          </View>
          <Switch
            accessibilityLabel={t('settings.vibrate')}
            value={vibrate}
            onValueChange={value => {
              saveSettings({ vibrate: value });
              tick();
            }}
            trackColor={{ true: colors.accent, false: colors.keyOff }}
            thumbColor={vibrate ? colors.onAccent : colors.key}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 28 },
  section: { gap: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  grow: { flex: 1 },
});
