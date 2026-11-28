type FarmAnimal = {
  tag?: string;
  species?: string;
  breed?: string | null;
  sex?: string | null;
  status?: string | null;
  price?: number;
  weight?: number | null;
  vaccination_status?: string | null;
  notes?: string | null;
};

type FarmGroup = {
  name?: string;
  species?: string | null;
  breed?: string | null;
  count?: number;
  animal_count?: number;
  unit_price?: number;
  total_value?: number;
  health_status?: string | null;
  production_type?: string | null;
  notes?: string | null;
};

type FarmProduction = {
  type?: string;
  quantity?: number | string;
  unit?: string;
  date?: string;
  animal_tag?: string | null;
  group_name?: string | null;
  session?: string | null;
  quality_grade?: string | null;
  broken_count?: number | null;
  notes?: string | null;
};

type FarmTx = {
  description?: string;
  amount?: number;
  category?: string;
  date?: string;
  meta?: unknown;
};

type FarmWealth = {
  net_worth?: number;
  monthly_income?: number;
  monthly_expenses?: number;
  net_savings?: number;
  category_totals?: Array<{ label: string; total: number }>;
  income_category_totals?: Array<{ label: string; total: number }>;
  transactions?: FarmTx[];
};

export type FarmOperationsSnapshot = {
  scope: 'farm';
  animal_count: number;
  group_count: number;
  herd_headcount: number;
  herd_value: number;
  animals_by_status: Record<string, number>;
  production_count: number;
  production_totals: Array<{ type: string; quantity: number; unit: string }>;
  production_truncated: boolean;
  wealth: {
    net_worth: number;
    period_income: number;
    period_expenses: number;
    period_net: number;
    expense_categories: Array<{ label: string; total: number }>;
    income_categories: Array<{ label: string; total: number }>;
    transaction_count: number;
    transactions_truncated: boolean;
    transactions: Array<{
      date?: string;
      description?: string;
      category?: string;
      amount?: number;
      animal_id?: string;
      group_id?: string;
    }>;
  };
  animals: FarmAnimal[];
  groups: FarmGroup[];
  production: FarmProduction[];
};

const PRODUCTION_LIMIT = 80;
const TRANSACTION_LIMIT = 80;

function nonZeroCategories(rows: Array<{ label: string; total: number }> | undefined) {
  return (rows ?? []).filter((row) => Math.abs(row.total) > 0);
}

function linkId(meta: unknown, key: string) {
  if (!meta || typeof meta !== 'object') return undefined;
  const value = (meta as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function toFarmOperationsSnapshot(input: {
  animals: FarmAnimal[];
  groups: FarmGroup[];
  production: FarmProduction[];
  wealth: FarmWealth | null;
}): FarmOperationsSnapshot {
  const animals = input.animals;
  const groups = input.groups;
  const productionAll = input.production;
  const production = productionAll.slice(0, PRODUCTION_LIMIT);
  const transactionsAll = input.wealth?.transactions ?? [];
  const transactions = transactionsAll.slice(0, TRANSACTION_LIMIT);

  const animalsByStatus: Record<string, number> = {};
  let individualValue = 0;
  for (const animal of animals) {
    const status = animal.status || 'unknown';
    animalsByStatus[status] = (animalsByStatus[status] ?? 0) + 1;
    individualValue += animal.price || 0;
  }

  let groupHeadcount = 0;
  let groupValue = 0;
  for (const group of groups) {
    const count = group.count || group.animal_count || 0;
    groupHeadcount += count;
    groupValue += group.total_value || (group.unit_price || 0) * count;
  }

  const productionTotals = new Map<string, { quantity: number; unit: string }>();
  for (const row of productionAll) {
    const type = row.type || 'other';
    const current = productionTotals.get(type) ?? { quantity: 0, unit: row.unit || '' };
    current.quantity += Number(row.quantity) || 0;
    if (!current.unit && row.unit) current.unit = row.unit;
    productionTotals.set(type, current);
  }

  return {
    scope: 'farm',
    animal_count: animals.length,
    group_count: groups.length,
    herd_headcount: animals.length + groupHeadcount,
    herd_value: individualValue + groupValue,
    animals_by_status: animalsByStatus,
    production_count: productionAll.length,
    production_totals: [...productionTotals.entries()].map(([type, row]) => ({
      type,
      quantity: row.quantity,
      unit: row.unit,
    })),
    production_truncated: productionAll.length > production.length,
    wealth: {
      net_worth: input.wealth?.net_worth ?? 0,
      period_income: input.wealth?.monthly_income ?? 0,
      period_expenses: input.wealth?.monthly_expenses ?? 0,
      period_net: input.wealth?.net_savings ?? 0,
      expense_categories: nonZeroCategories(input.wealth?.category_totals),
      income_categories: nonZeroCategories(input.wealth?.income_category_totals),
      transaction_count: transactionsAll.length,
      transactions_truncated: transactionsAll.length > transactions.length,
      transactions: transactions.map((tx) => ({
        date: tx.date,
        description: tx.description,
        category: tx.category,
        amount: tx.amount,
        animal_id: linkId(tx.meta, 'animal_id'),
        group_id: linkId(tx.meta, 'group_id'),
      })),
    },
    animals,
    groups,
    production,
  };
}

/** Short farm block for Astra life-OS insights so the prompt stays inside the model limit. */
export function compactFarmOperations(snapshot: FarmOperationsSnapshot) {
  return {
    scope: snapshot.scope,
    animal_count: snapshot.animal_count,
    group_count: snapshot.group_count,
    herd_headcount: snapshot.herd_headcount,
    herd_value: snapshot.herd_value,
    animals_by_status: snapshot.animals_by_status,
    groups: snapshot.groups.slice(0, 8).map((group) => ({
      name: group.name,
      species: group.species,
      count: group.count || group.animal_count || 0,
      unit_price: group.unit_price,
      health_status: group.health_status,
    })),
    production_count: snapshot.production_count,
    production_totals: snapshot.production_totals,
    recent_production: snapshot.production.slice(0, 6),
    wealth: {
      net_worth: snapshot.wealth.net_worth,
      period_income: snapshot.wealth.period_income,
      period_expenses: snapshot.wealth.period_expenses,
      period_net: snapshot.wealth.period_net,
      expense_categories: snapshot.wealth.expense_categories,
      income_categories: snapshot.wealth.income_categories,
      transaction_count: snapshot.wealth.transaction_count,
      recent_transactions: snapshot.wealth.transactions.slice(0, 8),
    },
  };
}

export function buildFarmOperationsBlock(
  snapshot: FarmOperationsSnapshot,
  currency: string,
): string {
  const money = (value: number) => `${currency} ${value}`;
  const animals = snapshot.animals
    .map(
      (animal) =>
        `${animal.tag} (${animal.species}${animal.breed ? `/${animal.breed}` : ''}, ${animal.status || 'unknown'}, ${animal.sex || 'sex n/a'}, price ${money(animal.price || 0)}${animal.notes ? `, notes: ${animal.notes}` : ''})`,
    )
    .join('; ');
  const groups = snapshot.groups
    .map((group) => {
      const count = group.count || group.animal_count || 0;
      return `${group.name} (${group.species || 'group'}, ${count} head, unit ${money(group.unit_price || 0)}, total ${money(group.total_value || (group.unit_price || 0) * count)}, ${group.health_status || 'health n/a'}${group.notes ? `, notes: ${group.notes}` : ''})`;
    })
    .join('; ');
  const production = snapshot.production
    .map(
      (row) =>
        `${row.date}: ${row.type} ${row.quantity}${row.unit || ''} (${row.animal_tag || row.group_name || 'unassigned'})`,
    )
    .join('; ');
  const transactions = snapshot.wealth.transactions
    .map(
      (tx) =>
        `${tx.date}: ${tx.description || 'Transaction'} (${tx.category}) ${money(tx.amount || 0)}`,
    )
    .join('; ');
  const productionTotals = snapshot.production_totals
    .map((row) => `${row.type} ${row.quantity}${row.unit}`)
    .join('; ');

  return [
    'FARM OPERATIONS CONTEXT (live FarmPilot data for the signed-in user only).',
    'Covers animals, groups, production, and farm-scoped wealth. Amounts are as entered. Do not invent rows. Counts below are complete even when a list says it is truncated.',
    `Herd headcount: ${snapshot.herd_headcount}. Herd book value: ${money(snapshot.herd_value)}.`,
    `Animals (${snapshot.animal_count}, by status ${JSON.stringify(snapshot.animals_by_status)}): ${animals || 'none'}`,
    `Groups (${snapshot.group_count}): ${groups || 'none'}`,
    `Production totals: ${productionTotals || 'none'}`,
    `Production records (${snapshot.production_count}${snapshot.production_truncated ? `, showing latest ${snapshot.production.length}` : ''}): ${production || 'none'}`,
    `Farm net worth: ${money(snapshot.wealth.net_worth)}`,
    `Farm period income (last 5 calendar years): ${money(snapshot.wealth.period_income)}`,
    `Farm period expenses (last 5 calendar years): ${money(snapshot.wealth.period_expenses)}`,
    `Farm period net: ${money(snapshot.wealth.period_net)}`,
    `Farm expense categories with spend: ${snapshot.wealth.expense_categories.map((row) => `${row.label} ${money(row.total)}`).join('; ') || 'none'}`,
    `Farm income categories with income: ${snapshot.wealth.income_categories.map((row) => `${row.label} ${money(row.total)}`).join('; ') || 'none'}`,
    `Farm transactions (${snapshot.wealth.transaction_count}${snapshot.wealth.transactions_truncated ? `, showing latest ${snapshot.wealth.transactions.length}` : ''}): ${transactions || 'none'}`,
  ].join('\n');
}
