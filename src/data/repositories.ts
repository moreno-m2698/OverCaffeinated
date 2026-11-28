// Builds the repositories the screens call (003a A5). Shared helpers live in repositoryHelpers.ts.

import { createDrinkRepository } from '@/data/drinks';
import { createHiddenPresetRepository } from '@/data/hiddenPresets';
import type {
  DrinkRepository,
  HiddenPresetRepository,
  RepositoryDeps,
  UserPresetRepository,
} from '@/data/types';
import { createUserPresetRepository } from '@/data/userPresets';

export function createRepositories(deps: RepositoryDeps): {
  drinks: DrinkRepository;
  userPresets: UserPresetRepository;
  hiddenPresets: HiddenPresetRepository;
} {
  return {
    drinks: createDrinkRepository(deps),
    userPresets: createUserPresetRepository(deps),
    hiddenPresets: createHiddenPresetRepository(deps),
  };
}
