// The Undo message (feature 003b behavior 9): a bar at the bottom of the screen with a message and
// an "Undo" button. It stays for at least 5 seconds, and a new message replaces the old one.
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

export interface UndoMessage {
  id: string;
  text: string;
  onUndo(): void;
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
    announce(next.text);
  }, []);

  // Hides the message after UNDO_VISIBLE_MS. A new message has a new id, so its timer starts fresh.
  const activeId = message?.id;
  useEffect(() => {
    if (activeId === undefined) {
      return;
    }
    const timer = setTimeout(() => {
      setMessage((current) => (current?.id === activeId ? null : current));
    }, UNDO_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [activeId]);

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
              <Text style={[styles.text, { color: colors.text }]}>{message.text}</Text>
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
  text: {
    flex: 1,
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
