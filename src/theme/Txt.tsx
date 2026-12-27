import React from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { fonts, useTheme } from './theme';

type Variant = keyof typeof variants;

export interface TxtProps extends TextProps {
  variant?: Variant;
  quiet?: boolean;
}

/** Uygulamanın yazısı. Telefonun yazı tipini değil Lexend'i kullanır. */
export function Txt({ variant = 'body', quiet, style, ...rest }: TxtProps) {
  const { colors } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[variants[variant], { color: quiet ? colors.quiet : colors.ink }, style]}
    />
  );
}

const variants = StyleSheet.create({
  title: { fontFamily: fonts.strong, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fonts.strong, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.strong, fontSize: 15, lineHeight: 20 },
  move: { fontFamily: fonts.strong, fontSize: 20, lineHeight: 26 },
});
