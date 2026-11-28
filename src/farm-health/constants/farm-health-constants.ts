export const FARM_HEALTH_KINDS = [
  'vaccination',
  'treatment',
  'deworming',
] as const;

export const FARM_HEALTH_STATUSES = ['completed', 'scheduled'] as const;

export const FARM_HEALTH_ROUTES = [
  'oral',
  'injection',
  'topical',
  'pour-on',
  'other',
] as const;

export type FarmHealthKind = (typeof FARM_HEALTH_KINDS)[number];
export type FarmHealthStatus = (typeof FARM_HEALTH_STATUSES)[number];
export type FarmHealthRoute = (typeof FARM_HEALTH_ROUTES)[number];
