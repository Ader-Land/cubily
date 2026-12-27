import './src/i18n';
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Navigation } from './src/navigation/Navigation';
import { loadSaved } from './src/storage/savedCubes';
import { useTheme } from './src/theme/theme';

export default function App() {
  const { colors } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSaved().then(() => setReady(true));
  }, []);
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.mat }]}>
      <SafeAreaProvider>{ready && <Navigation />}</SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
