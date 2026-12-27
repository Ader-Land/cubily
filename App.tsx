import './src/i18n';
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Navigation } from './src/navigation/Navigation';
import { loadSaved, useSaved } from './src/storage/savedCubes';
import { applyTheme, useTheme } from './src/theme/theme';
import { UpdatePrompt } from './src/update/UpdatePrompt';

export default function App() {
  const { colors } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSaved().then(() => setReady(true));
  }, []);
  const { theme } = useSaved().settings;
  useEffect(() => applyTheme(theme), [theme]);
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.mat }]}>
      <SafeAreaProvider>
        {ready && <Navigation />}
        {ready && <UpdatePrompt />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
