// The inline "Are you sure?" check for large amounts (feature 003 behavior 13 and rule S11,
// 003b behavior 8). It's part of the page, never a browser dialog, and it moves keyboard focus to
// "Go back" when it appears.
import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  type HostInstance,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '@/theme/useTheme';

export interface LargeAmountCheckProps {
  caffeineMg: number;
  /** The confirm button's label, for example "Yes, log it" or "Yes, save it". */
  confirmLabel: string;
  onConfirm(): void;
  onCancel(): void;
}

/**
 * Moves focus to a view. On the web the view is a DOM element with focus(). On native there's no
 * focus() on the view, so the accessibility layer moves focus to it instead. The web never reaches
 * findNodeHandle, because the web DOM always has focus().
 */
function moveFocusTo(element: HostInstance | null): void {
  if (element === null) {
    return;
  }
  const domElement = element as unknown as { focus?: () => void };
  if (typeof domElement.focus === 'function') {
    domElement.focus();
    return;
  }
  const tag = findNodeHandle(element);
  if (tag !== undefined && tag !== null) {
    AccessibilityInfo.setAccessibilityFocus(tag);
  }
}

export function LargeAmountCheck({
  caffeineMg,
  confirmLabel,
  onConfirm,
  onCancel,
}: LargeAmountCheckProps) {
  const { colors, spacing } = useTheme();
  const goBackRef = useRef<HostInstance>(null);

  useEffect(() => {
    moveFocusTo(goBackRef.current);
  }, []);

  const formatted = new Intl.NumberFormat().format(Math.round(caffeineMg));

  return (
    <View
      accessibilityLiveRegion="assertive"
      style={[
        styles.panel,
        {
          backgroundColor: colors.surface,
          borderColor: colors.warning,
          padding: spacing(4),
          gap: spacing(3),
        },
      ]}>
      <Text style={[styles.message, { color: colors.text }]}>
        {`That's ${formatted} mg in one drink. Are you sure?`}
      </Text>
      <View style={[styles.buttons, { gap: spacing(3) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={confirmLabel}
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.accent,
              borderColor: colors.accent,
              paddingHorizontal: spacing(4),
              opacity: pressed ? 0.8 : 1,
            },
          ]}>
          <Text style={[styles.buttonLabel, { color: colors.background }]}>{confirmLabel}</Text>
        </Pressable>
        <Pressable
          ref={goBackRef}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onCancel}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.surface,
              borderColor: colors.text,
              paddingHorizontal: spacing(4),
              opacity: pressed ? 0.8 : 1,
            },
          ]}>
          <Text style={[styles.buttonLabel, { color: colors.text }]}>Go back</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 2,
    borderRadius: 8,
  },
  message: {
    fontSize: 18,
    fontWeight: '600',
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
