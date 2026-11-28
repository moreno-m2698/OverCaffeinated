// The My drinks screen (feature 003b behavior 2, decisions D3 and D4). It lists the user's presets,
// the built-in presets that are shown, and the hidden built-in presets. The source view and Hide
// and Show are here too (behaviors 3, 5, and 6).
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PresetSourceDetails } from '@/components/PresetSourceDetails';
import { useUndo } from '@/components/UndoBar';
import { useDataVersion, useHiddenPresets, useUserPresets } from '@/data/StorageProvider';
import { BUILTIN_PRESETS } from '@/domain/presets/builtin';
import type { BuiltinPreset, UserPreset } from '@/domain/presets/types';
import { useTheme } from '@/theme/useTheme';

interface Loaded {
  user: UserPreset[];
  hidden: ReadonlySet<string>;
}

/** The milligrams shown in whole numbers, for example "1,200 mg" (feature 003 rule S9 display). */
function formatMg(mg: number): string {
  return `${new Intl.NumberFormat().format(Math.round(mg))} mg`;
}

export default function MyDrinks() {
  const router = useRouter();
  const userPresets = useUserPresets();
  const hiddenPresets = useHiddenPresets();
  const dataVersion = useDataVersion();
  const { show } = useUndo();
  const { colors, spacing } = useTheme();

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState(false);
  // The IDs of built-in presets whose source view is open.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  // Re-reads both lists whenever a write happens (dataVersion changes).
  useEffect(() => {
    let active = true;
    Promise.all([userPresets.list(), hiddenPresets.list()]).then(
      ([user, hidden]) => {
        if (active) {
          setLoaded({ user, hidden: new Set(hidden) });
          setLoadFailed(false);
        }
      },
      () => {
        if (active) {
          setLoadFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [userPresets, hiddenPresets, dataVersion]);

  /** Runs a write. A failure shows a message and changes nothing else on the screen. */
  async function run(action: () => Promise<void>) {
    setProblem(false);
    try {
      await action();
    } catch {
      setProblem(true);
    }
  }

  /** Soft-deletes a preset right away, and offers Undo (feature 003 behavior 25, D11). */
  async function remove(preset: UserPreset) {
    await userPresets.softDelete(preset.id);
    show({
      text: `Deleted ${preset.name}`,
      onUndo: () => {
        void run(() => userPresets.restore(preset.id));
      },
    });
  }

  function toggleSource(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const heading = (
    <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
      My drinks
    </Text>
  );

  if (loaded === null) {
    return (
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(4) }]}>
        {heading}
        {loadFailed ? (
          <Text style={[styles.warning, { color: colors.warning }]}>
            {"Couldn't load your drinks. Close and reopen this page to try again."}
          </Text>
        ) : null}
      </ScrollView>
    );
  }

  const visibleBuiltins = BUILTIN_PRESETS.filter((p) => !loaded.hidden.has(p.id));
  const hiddenBuiltins = BUILTIN_PRESETS.filter((p) => loaded.hidden.has(p.id));

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(5) }]}>
      {heading}

      <ActionButton
        label="Add a drink to My drinks"
        accessibilityLabel="Add a drink to My drinks"
        primary
        onPress={() => router.push('/my-drinks/new')}
      />

      {problem ? (
        <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
          {"That didn't work. Try again."}
        </Text>
      ) : null}

      <Section title="Your drinks">
        {loaded.user.length === 0 ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {"You haven't added any drinks yet."}
          </Text>
        ) : (
          loaded.user.map((preset) => (
            <View key={preset.id} style={[styles.row, { gap: spacing(2) }]}>
              <PresetLine name={preset.name} serving={preset.servingLabel} mg={preset.caffeineMg} />
              <View style={[styles.actions, { gap: spacing(3) }]}>
                <ActionButton
                  label="Edit"
                  accessibilityLabel={`Edit ${preset.name}`}
                  onPress={() => router.push({ pathname: '/my-drinks/[id]', params: { id: preset.id } })}
                />
                <ActionButton
                  label="Delete"
                  accessibilityLabel={`Delete ${preset.name}`}
                  onPress={() => {
                    void run(() => remove(preset));
                  }}
                />
              </View>
            </View>
          ))
        )}
      </Section>

      <Section title="Built-in">
        {visibleBuiltins.map((preset) => (
          <BuiltinRow
            key={preset.id}
            preset={preset}
            open={expanded.has(preset.id)}
            onToggleSource={() => toggleSource(preset.id)}
            onHide={() => {
              void run(() => hiddenPresets.hide(preset.id));
            }}
          />
        ))}
      </Section>

      {hiddenBuiltins.length === 0 ? null : (
        <Section title="Hidden">
          {hiddenBuiltins.map((preset) => (
            <View key={preset.id} style={[styles.row, { gap: spacing(2) }]}>
              <PresetLine name={preset.name} serving={preset.servingLabel} mg={preset.caffeineMg} />
              <View style={styles.actions}>
                <ActionButton
                  label="Show"
                  accessibilityLabel={`Show ${preset.name}`}
                  onPress={() => {
                    void run(() => hiddenPresets.show(preset.id));
                  }}
                />
              </View>
            </View>
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

interface BuiltinRowProps {
  preset: BuiltinPreset;
  open: boolean;
  onToggleSource(): void;
  onHide(): void;
}

/** A built-in preset with its source toggle (behavior 3) and Hide button (behavior 6). */
function BuiltinRow({ preset, open, onToggleSource, onHide }: BuiltinRowProps) {
  const { spacing } = useTheme();

  return (
    <View style={[styles.row, { gap: spacing(2) }]}>
      <PresetLine name={preset.name} serving={preset.servingLabel} mg={preset.caffeineMg} />
      <View style={[styles.actions, { gap: spacing(3) }]}>
        <ActionButton
          label="Source"
          accessibilityLabel={`Source of ${preset.name}`}
          expanded={open}
          onPress={onToggleSource}
        />
        <ActionButton label="Hide" accessibilityLabel={`Hide ${preset.name}`} onPress={onHide} />
      </View>
      {open ? <PresetSourceDetails preset={preset} /> : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing(3) }}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

interface PresetLineProps {
  name: string;
  serving: string | null;
  mg: number;
}

/** A preset's name, serving label (if any), and whole mg. */
function PresetLine({ name, serving, mg }: PresetLineProps) {
  const { colors } = useTheme();
  return (
    <View>
      <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
      {serving === null || serving === '' ? null : (
        <Text style={[styles.body, { color: colors.textMuted }]}>{serving}</Text>
      )}
      <Text style={[styles.body, { color: colors.text }]}>{formatMg(mg)}</Text>
    </View>
  );
}

interface ActionButtonProps {
  label: string;
  accessibilityLabel: string;
  /** Set on the Source toggle, so screen readers hear whether it's open. */
  expanded?: boolean;
  primary?: boolean;
  onPress(): void;
}

function ActionButton({ label, accessibilityLabel, expanded, primary, onPress }: ActionButtonProps) {
  const { colors, spacing } = useTheme();
  const accent = primary === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      // react-native-web doesn't map accessibilityState to ARIA, so set aria-expanded too.
      aria-expanded={expanded}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: accent ? colors.accent : colors.surface,
          borderColor: accent ? colors.accent : colors.border,
          paddingHorizontal: spacing(3),
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={[styles.buttonLabel, { color: accent ? colors.background : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  row: {
    paddingBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
  },
  warning: {
    fontSize: 16,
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
