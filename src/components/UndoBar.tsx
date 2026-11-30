// The Undo message (feature 003b behavior 9, and feature 006 PD6): a bar at the bottom of the screen
// with a message, an optional second line, and an "Undo" button. It stays for at least 5 seconds (10
// seconds with a second line), and a new message replaces the old one.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { announce } from '@/platform/announce';
import { useTheme } from '@/theme/useTheme';

/** How long the message stays, in ms. Feature 003 requires at least 5 seconds. */
export const UNDO_VISIBLE_MS = 6000;

/** How long a message with a `detail` line stays, in ms (feature 006 PD6), so there's time to read it. */
export const UNDO_WARNING_VISIBLE_MS = 10000;

export interface UndoMessage {
  id: string;
  text: string;
  /** An optional second line under `text`, such as an intake warning (feature 006 PD6). */
  detail?: string;
  onUndo(): void;
}

/** What screen readers read for a message: the text, then the detail, as one announcement. */
function announcementOf(message: Omit<UndoMessage, 'id' | 'onUndo'>): string {
  return message.detail === undefined ? message.text : `${message.text}. ${message.detail}`;
}

interface UndoContextValue {
  show(message: Omit<UndoMessage, 'id'>): void;
}

const UndoContext = createContext<UndoContextValue | null>(null);

/**
 * Renders its children and the Undo bar. The bar's live region stays mounted even when empty,
 * so screen readers on the web announce each new message (behavior 9).
 */
export function UndoProvider({ children }: { children: ReactNode }) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<UndoMessage | null>(null);
  const lastId = useRef(0);

  const show = useCallback((next: Omit<UndoMessage, 'id'>) => {
    lastId.current += 1;
    setMessage({ ...next, id: String(lastId.current) });
    announce(announcementOf(next));
  }, []);

  // Hides the message after its time (10 seconds with a detail line, else UNDO_VISIBLE_MS). A new
  // message has a new id, so its timer starts fresh.
  const activeId = message?.id;
  const visibleMs = message?.detail === undefined ? UNDO_VISIBLE_MS : UNDO_WARNING_VISIBLE_MS;
  useEffect(() => {
    if (activeId === undefined) {
      return;
    }
    const timer = setTimeout(() => {
      setMessage((current) => (current?.id === activeId ? null : current));
    }, visibleMs);
    return () => clearTimeout(timer);
  }, [activeId, visibleMs]);

  const undo = useCallback(() => {
    if (message === null) {
      return;
    }
    setMessage(null);
    message.onUndo();
  }, [message]);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <UndoContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        <View
          aria-live="polite"
          accessibilityLiveRegion="polite"
          pointerEvents="box-none"
          style={styles.region}>
          {message === null ? null : (
            <View
              style={[
                styles.bar,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  paddingLeft: spacing(4),
                  paddingRight: spacing(3),
                  paddingTop: spacing(3),
                  paddingBottom: insets.bottom + spacing(3),
                  gap: spacing(3),
                },
              ]}>
              <View style={[styles.texts, { gap: spacing(1) }]}>
                <Text style={[styles.text, { color: colors.text }]}>{message.text}</Text>
                {message.detail === undefined ? null : (
                  <Text style={[styles.text, { color: colors.text }]}>{message.detail}</Text>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Undo: ${message.text}`}
                onPress={undo}
                style={({ pressed }) => [
                  styles.button,
                  { opacity: pressed ? 0.8 : 1, paddingHorizontal: spacing(3) },
                ]}>
                <Text style={[styles.buttonLabel, { color: colors.accent }]}>Undo</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </UndoContext.Provider>
  );
}

/** Shows Undo messages. Must be used inside UndoProvider. */
export function useUndo(): UndoContextValue {
  const context = useContext(UndoContext);
  if (context === null) {
    throw new Error('useUndo must be used inside UndoProvider.');
  }
  return context;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  region: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
  },
  texts: {
    flex: 1,
  },
  text: {
    fontSize: 16,
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
});
