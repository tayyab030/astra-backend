export const FARM_INVENTORY_CATEGORIES = [
  'feed',
  'medicine',
  'supplies',
] as const;

export type FarmInventoryCategory = (typeof FARM_INVENTORY_CATEGORIES)[number];
