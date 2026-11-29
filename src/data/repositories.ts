// Builds the repositories the screens call (003a A5). Shared helpers live in repositoryHelpers.ts.

import { createDrinkRepository } from '@/data/drinks';
import { createHiddenPresetRepository } from '@/data/hiddenPresets';
import { createSettingsRepository } from '@/data/settings';
import type {
  DrinkRepository,
  HiddenPresetRepository,
  RepositoryDeps,
  SettingsRepository,
  UserPresetRepository,
} from '@/data/types';
import { createUserPresetRepository } from '@/data/userPresets';

export function createRepositories(deps: RepositoryDeps): {
  drinks: DrinkRepository;
  userPresets: UserPresetRepository;
  hiddenPresets: HiddenPresetRepository;
  settings: SettingsRepository;
} {
  return {
    drinks: createDrinkRepository(deps),
    userPresets: createUserPresetRepository(deps),
    hiddenPresets: createHiddenPresetRepository(deps),
    settings: createSettingsRepository(deps),
  };
}
