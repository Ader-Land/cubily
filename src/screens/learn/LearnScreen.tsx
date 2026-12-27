import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { puzzleOf, type ScreenProps } from '../../navigation/routes';
import { useSaved } from '../../storage/savedCubes';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';
import { Header } from '../../ui/Header';

/** Küpün dersleri, öğrenilme sırasıyla. */
export function LearnScreen({ navigation, route }: ScreenProps<'Learn'>) {
  const puzzle = puzzleOf(route);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const done = useSaved().lessons[puzzle.id] ?? [];
  const next = puzzle.lessons.find(l => !done.includes(l.id));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.mat }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Header title={t('learn.title')} onBack={navigation.goBack} />
        {puzzle.lessons.map((lesson, i) => {
          const finished = done.includes(lesson.id);
          const current = lesson === next;
          const ink = current && { color: colors.onAccent };
          return (
            <Pressable
              key={lesson.id}
              accessibilityRole="button"
              accessibilityLabel={`${t('learn.lesson', { index: i + 1 })}, ${t(lesson.name.key)}. ${
                finished ? t('learn.finished') : ''
              }`}
              onPress={() =>
                navigation.navigate('Lesson', { puzzleId: puzzle.id, lessonId: lesson.id })
              }
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: current ? colors.accent : colors.raised },
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.tile,
                  { borderColor: current ? colors.onAccent : colors.accent },
                  finished && { backgroundColor: colors.accent },
                ]}
              >
                {finished ? (
                  <View style={[styles.check, { borderColor: colors.onAccent }]} />
                ) : (
                  <Txt variant="label" maxFontSizeMultiplier={1.1} style={ink}>
                    {i + 1}
                  </Txt>
                )}
              </View>
              <View style={styles.text}>
                <Txt variant="heading" style={ink}>
                  {t(lesson.name.key)}
                </Txt>
                <Txt quiet style={ink}>
                  {t(lesson.goal.key)}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, padding: 14 },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 16,
    height: 9,
    marginTop: -4,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    transform: [{ rotate: '-45deg' }],
  },
  text: { flex: 1 },
  pressed: { opacity: 0.65 },
});
