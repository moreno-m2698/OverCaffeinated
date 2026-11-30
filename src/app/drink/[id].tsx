// Edit drink (`/drink/[id]`; feature 003 behaviors 14–15, feature 003c behavior 8, rule C2a). The drink
// form, pre-filled. A volume-mode drink opens in volume mode. Saving calls update. Delete soft-deletes
// the drink, offers Undo, and returns to Today. An unknown or deleted ID shows a message.
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { type CaffeineAmount } from '@/components/CaffeineAmountInput';
import { DrinkForm, type DrinkFormInitial } from '@/components/DrinkForm';
import { useUndo } from '@/components/UndoBar';
import { useDrinks } from '@/data/StorageProvider';
import type { DrinkEntry, NewDrink } from '@/data/types';
import { useTheme } from '@/theme/useTheme';

type Lookup =
  | { phase: 'loading' }
  | { phase: 'failed' }
  | { phase: 'missing' }
  | { phase: 'found'; drink: DrinkEntry };

/** The form's starting values for a logged drink. Volume mode when it was entered as volume × concentration. */
function initialOf(drink: DrinkEntry): DrinkFormInitial {
  const amount: CaffeineAmount =
    drink.volumeMl !== null && drink.mgPer100ml !== null
      ? { mode: 'volume', volumeMl: drink.volumeMl, mgPer100ml: drink.mgPer100ml }
      : { mode: 'total', caffeineMg: drink.caffeineMg };
  return {
    name: drink.name,
    servingLabel: drink.servingLabel,
    presetId: drink.presetId,
    amount,
    takenAt: drink.takenAt,
  };
}

export default function EditDrink() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const drinks = useDrinks();
  const { show } = useUndo();
  const { colors, spacing } = useTheme();
  const [lookup, setLookup] = useState<Lookup>({ phase: 'loading' });
  const [deleteFailed, setDeleteFailed] = useState(false);

  // The repositories have no lookup by ID, so this reads every non-deleted drink once and picks
  // the one with this ID. The cost grows with the size of the log. It's fine at current sizes, and a
  // by-ID read can replace it later. Saving or deleting leaves the screen, so it runs once per ID.
  useEffect(() => {
    let active = true;
    drinks
      .listInRange({ start: Number.MIN_SAFE_INTEGER, end: Number.MAX_SAFE_INTEGER })
      .then(
        (all) => {
          if (!active) {
            return;
          }
          const drink = all.find((entry) => entry.id === id);
          setLookup(drink === undefined ? { phase: 'missing' } : { phase: 'found', drink });
        },
        () => {
          if (active) {
            setLookup({ phase: 'failed' });
          }
        },
      );
    return () => {
      active = false;
    };
  }, [drinks, id]);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  const screenStyle = [styles.screen, { backgroundColor: colors.background }];

  if (lookup.phase === 'loading') {
    return <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5) }} />;
  }

  if (lookup.phase === 'failed') {
    return (
      <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5), gap: spacing(4) }}>
        <Text style={[styles.message, { color: colors.warning }]}>
          {"Couldn't load this drink. Go back and try again."}
        </Text>
      </ScrollView>
    );
  }

  if (lookup.phase === 'missing') {
    return (
      <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5), gap: spacing(4) }}>
        <Text style={[styles.message, { color: colors.text }]}>This drink no longer exists.</Text>
        <Link href="/" accessibilityRole="link" style={[styles.link, { color: colors.accent }]}>
          Back to Today
        </Link>
      </ScrollView>
    );
  }

  const { drink } = lookup;

  async function remove() {
    setDeleteFailed(false);
    try {
      await drinks.softDelete(drink.id);
    } catch {
      setDeleteFailed(true);
      return;
    }
    show({
      text: `Deleted ${drink.name}`,
      onUndo: () => {
        void drinks.restore(drink.id).catch(() => undefined);
      },
    });
    goBack();
  }

  return (
    <ScrollView
      style={screenStyle}
      contentContainerStyle={{ padding: spacing(5), gap: spacing(5) }}
      keyboardShouldPersistTaps="handled">
      <DrinkForm
        mode="edit"
        initial={initialOf(drink)}
        showSaveToMyDrinks={false}
        replacingId={drink.id}
        onSubmit={async (updated: NewDrink) => {
          await drinks.update(drink.id, updated);
          goBack();
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${drink.name}`}
        onPress={() => {
          void remove();
        }}
        style={({ pressed }) => [
          styles.deleteButton,
          { borderColor: colors.warning, opacity: pressed ? 0.8 : 1 },
        ]}>
        <Text style={[styles.deleteLabel, { color: colors.warning }]}>Delete</Text>
      </Pressable>
      {deleteFailed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.warning }]}>
          {"Couldn't delete this drink. Try again."}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    fontSize: 18,
  },
  link: {
    fontSize: 18,
    fontWeight: '600',
    textDecorationLine: 'underline',
    minHeight: 44,
  },
  deleteButton: {
    minHeight: 44,
    minWidth: 44,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  deleteLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
