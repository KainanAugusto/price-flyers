export function normalizeText(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;

  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function buildStoreKey(input: {
  name: string;
  branch?: string | null;
  city?: string | null;
}): string {
  return [input.name, input.branch, input.city]
    .map((value) => normalizeText(value) ?? 'NULL')
    .join('|');
}

export type PackageUnit = 'g' | 'kg' | 'ml' | 'l' | 'un';

export function toBasePackage(
  quantity: number | null,
  unit: PackageUnit | null,
): { quantity: number | null; unit: 'g' | 'ml' | 'un' | null } {
  if (quantity === null || unit === null) return { quantity: null, unit: null };
  if (unit === 'kg') return { quantity: quantity * 1000, unit: 'g' };
  if (unit === 'l') return { quantity: quantity * 1000, unit: 'ml' };
  return { quantity, unit };
}

export function buildProductKey(input: {
  name: string;
  brand?: string | null;
  variant?: string | null;
  packageQuantity?: number | null;
  packageUnit?: PackageUnit | null;
  packageType: 'package' | 'bulk' | 'unknown';
}): string {
  const base = toBasePackage(
    input.packageQuantity ?? null,
    input.packageUnit ?? null,
  );
  return [
    normalizeText(input.brand) ?? 'NULL',
    normalizeText(input.name) ?? 'NULL',
    normalizeText(input.variant) ?? 'NULL',
    base.quantity === null ? 'NULL' : String(Number(base.quantity.toFixed(3))),
    base.unit?.toUpperCase() ?? 'NULL',
    input.packageType.toUpperCase(),
  ].join('|');
}

export function comparisonPrice(input: {
  price: number;
  basisQuantity: number;
  basisUnit: PackageUnit;
}): { price: number; unit: 'kg' | 'l' | 'un' } | null {
  const { price, basisQuantity, basisUnit } = input;
  if (basisQuantity <= 0 || price <= 0) return null;
  if (basisUnit === 'kg') return { price: price / basisQuantity, unit: 'kg' };
  if (basisUnit === 'g') {
    return { price: (price / basisQuantity) * 1000, unit: 'kg' };
  }
  if (basisUnit === 'l') return { price: price / basisQuantity, unit: 'l' };
  if (basisUnit === 'ml') {
    return { price: (price / basisQuantity) * 1000, unit: 'l' };
  }
  return { price: price / basisQuantity, unit: 'un' };
}
