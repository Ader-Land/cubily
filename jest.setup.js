/* globals jest */
// Çizim ve hareket kütüphanelerinin cihaz kodu testlerde yoktur; yerlerine sahteleri konur.
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (run, ...args) => run(...args),
  scheduleOnUI: (run, ...args) => run(...args),
}));
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  return {
    Easing: {},
    ReduceMotion: {},
    useSharedValue: value => useRef({ value }).current,
    useDerivedValue: compute => ({ value: compute() }),
    useAnimatedReaction: () => {},
    withTiming: value => value,
    withDelay: (_, value) => value,
    cancelAnimation: () => {},
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }) => children,
  GestureHandlerRootView: 'GestureHandlerRootView',
  usePanGesture: () => ({}),
  useTapGesture: () => ({}),
  useCompetingGestures: () => ({}),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Picture: 'Picture',
  createPicture: () => null,
  Skia: {},
  PaintStyle: {},
  StrokeCap: {},
  StrokeJoin: {},
}));
jest.mock('react-native-safe-area-context', () => ({
  ...require('react-native-safe-area-context/jest/mock').default,
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('@react-native-async-storage/async-storage', () => {
  const files = new Map();
  return {
    __esModule: true,
    default: {
      getItem: async key => files.get(key) ?? null,
      setItem: async (key, value) => {
        files.set(key, value);
      },
    },
  };
});
// Testler internete çıkmaz; gereken test kendi yanıtını verir.
global.fetch = jest.fn(async () => {
  throw new Error('Testlerde ağ yok');
});
