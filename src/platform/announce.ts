// Native (iOS and Android) screen-reader announcements (feature 003b behavior 9). The web version
// is in announce.web.ts.
import { AccessibilityInfo } from 'react-native';

/** Reads `message` to the screen reader once, politely (feature 003b behavior 9). */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
