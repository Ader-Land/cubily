import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../../theme/Txt';
import { useTheme } from '../../theme/theme';

const KEY = 60;

interface KeyProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  main?: boolean;
  children: (color: string) => React.ReactNode;
}

function Key({ label, onPress, disabled, main, children }: KeyProps) {
  const { colors } = useTheme();
  const background = disabled ? colors.keyOff : main ? colors.accent : colors.key;
  const color = disabled ? colors.body : main ? colors.onAccent : colors.onKey;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        { backgroundColor: background },
        pressed && styles.pressed,
      ]}
    >
      {children(color)}
    </Pressable>
  );
}

function Triangle({ color, flip }: { color: string; flip?: boolean }) {
  return (
    <View style={[styles.triangle, { borderLeftColor: color }, flip && styles.flipped]} />
  );
}

const Bar = ({ color }: { color: string }) => (
  <View style={[styles.bar, { backgroundColor: color }]} />
);

interface ControlsProps {
  playing: boolean;
  atStart: boolean;
  atEnd: boolean;
  ready: boolean;
  speed: number;
  viewMoved: boolean;
  onToggle: () => void;
  onStep: (direction: 1 | -1) => void;
  onSpeed: () => void;
  onResetView: () => void;
}

/** Düğmeler, küpün bir sırası gibi yan yana üç karedir. */
export function Controls(props: ControlsProps) {
  const { playing, atStart, atEnd, ready, speed, viewMoved } = props;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const mainLabel = playing ? 'pause' : atEnd ? 'replay' : 'play';
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('solution.speed', { value: speed })}
        accessibilityHint={t('solution.speedHint')}
        onPress={props.onSpeed}
        style={({ pressed }) => [
          styles.side,
          { backgroundColor: colors.raised },
          pressed && styles.pressed,
        ]}
      >
        <Txt variant="label">{`${String(speed).replace('.', ',')}x`}</Txt>
      </Pressable>
      <View style={[styles.keys, { backgroundColor: colors.body }]}>
        <Key
          label={t('solution.previous')}
          disabled={!ready || atStart}
          onPress={() => props.onStep(-1)}
        >
          {color => (
            <>
              <Bar color={color} />
              <Triangle color={color} flip />
            </>
          )}
        </Key>
        <Key
          label={t(`solution.${mainLabel}`)}
          disabled={!ready}
          main
          onPress={props.onToggle}
        >
          {color =>
            playing ? (
              <View style={styles.pause}>
                <Bar color={color} />
                <Bar color={color} />
              </View>
            ) : (
              <Triangle color={color} />
            )
          }
        </Key>
        <Key
          label={t('solution.next')}
          disabled={!ready || atEnd}
          onPress={() => props.onStep(1)}
        >
          {color => (
            <>
              <Triangle color={color} />
              <Bar color={color} />
            </>
          )}
        </Key>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('solution.resetView')}
        accessibilityElementsHidden={!viewMoved}
        importantForAccessibility={viewMoved ? 'yes' : 'no-hide-descendants'}
        disabled={!viewMoved}
        onPress={props.onResetView}
        style={({ pressed }) => [
          styles.side,
          !viewMoved && styles.hidden,
          pressed && styles.pressed,
        ]}
      >
        <Txt variant="label" style={styles.sideText}>
          {t('solution.resetViewShort')}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  keys: { flexDirection: 'row', gap: 5, padding: 5, borderRadius: 16 },
  key: {
    width: KEY,
    height: KEY,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  side: {
    width: 58,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideText: { textAlign: 'center' },
  hidden: { opacity: 0 },
  pressed: { opacity: 0.65 },
  triangle: {
    width: 0,
    height: 0,
    borderTopWidth: 10,
    borderBottomWidth: 10,
    borderLeftWidth: 16,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  flipped: { transform: [{ scaleX: -1 }] },
  bar: { width: 5, height: 20, borderRadius: 1.5 },
  pause: { flexDirection: 'row', gap: 6 },
});
