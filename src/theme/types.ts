// Contract: theme types for feature 001 (docs/features/001-project-setup/plan.md).
// Written by the orchestrator. Read-only to subagents.

export type ColorSchemeName = 'light' | 'dark';

/**
 * Color tokens every theme provides. Each comment states the minimum
 * Web Content Accessibility Guidelines (WCAG) 2.2 AA contrast the token must meet.
 * Colors are 6-digit hex strings, for example '#1A1A1A'.
 */
export interface ThemeColors {
  /** Screen background. */
  background: string;
  /** Cards and inputs. */
  surface: string;
  /** Body text: 4.5:1 or better on background and surface. */
  text: string;
  /** Secondary text: 4.5:1 or better on background and surface. */
  textMuted: string;
  /** Links and primary buttons: 4.5:1 or better on background. */
  accent: string;
  /** Warning text and icons: 4.5:1 or better on background and surface. */
  warning: string;
  /** Input and card borders: 3:1 or better on background. */
  border: string;
}

export interface Theme {
  scheme: ColorSchemeName;
  colors: ThemeColors;
  /** Spacing in density-independent pixels for a number of 4-pixel steps, for example spacing(4) === 16. */
  spacing: (steps: number) => number;
}
