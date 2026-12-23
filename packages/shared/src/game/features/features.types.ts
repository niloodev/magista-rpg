import type { FEATURE_KEYS } from "./features.constants";

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export interface ISpecialFeature {
  key: FeatureKey;
  label: string;
  description: string;
  d20Bonus: number;
  bonusLabel: string;
}

export interface IFeatureBonusTerm {
  label: string;
  value: number;
}

export interface ICharacterFeaturesEvent {
  id: string;
  features: FeatureKey[];
}
