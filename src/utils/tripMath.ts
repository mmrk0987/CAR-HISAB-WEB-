export const COMMISSION_PRESETS = [0, 10, 15, 20, 25, 30] as const;

export function clampCommissionPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value * 100) / 100;
}

export function computeTripFinancials(params: {
  rent: number;
  commissionPercent: number;
  gratuity: number;
  maintenanceCost: number;
}): {
  rent: number;
  driverCommissionPercent: number;
  driverCommissionAmount: number;
  gratuity: number;
  maintenanceCost: number;
  income: number;
  profit: number;
} {
  const rent = Number.isFinite(params.rent) && params.rent >= 0 ? params.rent : 0;
  const driverCommissionPercent = clampCommissionPercent(params.commissionPercent);
  const driverCommissionAmount = Math.round(((rent * driverCommissionPercent) / 100) * 100) / 100;
  const gratuity = Number.isFinite(params.gratuity) && params.gratuity >= 0 ? params.gratuity : 0;
  const maintenanceCost =
    Number.isFinite(params.maintenanceCost) && params.maintenanceCost >= 0 ? params.maintenanceCost : 0;

  const income = Math.round((rent - driverCommissionAmount - gratuity) * 100) / 100;
  const profit = Math.round((income - maintenanceCost) * 100) / 100;

  return {
    rent,
    driverCommissionPercent,
    driverCommissionAmount,
    gratuity,
    maintenanceCost,
    income,
    profit,
  };
}

export function formatCommissionPercent(pct: number): string {
  const clean = clampCommissionPercent(pct);
  return Number.isInteger(clean) ? `${clean}%` : `${clean.toFixed(1)}%`;
}
