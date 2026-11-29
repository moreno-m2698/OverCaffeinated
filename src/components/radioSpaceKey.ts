// Space selects a radio button (Web Content Accessibility Guidelines (WCAG) radio pattern). On the
// web, react-native-web presses a Pressable on Enter, but on Space only when its role is button or
// menuitem, so a radio needs its own Space handler. Native platforms don't send key events, so this
// does nothing there. Used by every radio in the app: CaffeineAmountInput and ChoiceGroup.
import type { PressableProps } from 'react-native';

type KeyDownEvent = Parameters<NonNullable<PressableProps['onKeyDown']>>[0];

/** True for the Space key, including the old "Spacebar" name some browsers used. */
export function isSpaceKey(key: string): boolean {
  return key === ' ' || key === 'Spacebar';
}

/**
 * An `onKeyDown` handler for a radio that calls `select` on Space. It also stops the page from
 * scrolling, which is what Space does by default.
 */
export function selectOnSpace(select: () => void): (event: KeyDownEvent) => void {
  return (event) => {
    if (isSpaceKey(event.nativeEvent.key)) {
      event.preventDefault();
      select();
    }
  };
}
