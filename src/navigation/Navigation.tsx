import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { StatusBar } from 'react-native';
import { EntryScreen } from '../screens/entry/EntryScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { LearnScreen } from '../screens/learn/LearnScreen';
import { LessonScreen } from '../screens/learn/LessonScreen';
import { PlayScreen } from '../screens/play/PlayScreen';
import { PuzzleScreen } from '../screens/puzzle/PuzzleScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { SolutionScreen } from '../screens/solution/SolutionScreen';
import { useTheme } from '../theme/theme';
import type { Routes } from './routes';

const Stack = createNativeStackNavigator<Routes>();

export function Navigation() {
  const { colors, dark } = useTheme();
  const theme = React.useMemo(
    () => ({ ...DefaultTheme, dark, colors: { ...DefaultTheme.colors, background: colors.mat } }),
    [colors, dark],
  );
  return (
    <NavigationContainer theme={theme}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Puzzle" component={PuzzleScreen} />
        <Stack.Screen name="Entry" component={EntryScreen} />
        <Stack.Screen name="Solution" component={SolutionScreen} />
        <Stack.Screen name="Learn" component={LearnScreen} />
        <Stack.Screen name="Lesson" component={LessonScreen} />
        <Stack.Screen name="Play" component={PlayScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
