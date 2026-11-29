// A small warning triangle with an exclamation mark (feature 005 PD4, behavior 2). Warning states
// show the words as well as this icon, so it's decorative and hidden from screen readers.
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/useTheme';

export interface WarningIconProps {
  /** Width and height in density-independent pixels. */
  size?: number;
  /** Defaults to the theme's warning color. */
  color?: string;
}

export function WarningIcon({ size = 20, color }: WarningIconProps) {
  const { colors } = useTheme();
  const fill = color ?? colors.warning;

  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 2.5L22.5 21H1.5Z" fill={fill} />
        <Rect x="10.75" y="8.5" width="2.5" height="7.5" rx="1.25" fill={colors.background} />
        <Rect x="10.75" y="17.25" width="2.5" height="2.5" rx="1.25" fill={colors.background} />
      </Svg>
    </View>
  );
}
