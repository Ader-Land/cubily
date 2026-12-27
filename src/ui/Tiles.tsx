import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/theme';

interface TilesProps {
  total: number;
  filled: number;
}

/** İlerleme: küpün kareleri gibi yan yana, yapılanlar dolu. Sayısı yanındaki yazıda okunur. */
export function Tiles({ total, filled }: TilesProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.tile,
            { borderColor: colors.accent },
            i < filled && { backgroundColor: colors.accent },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  tile: { width: 11, height: 11, borderRadius: 3, borderWidth: 1.5 },
});
