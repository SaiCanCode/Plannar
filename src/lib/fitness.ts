/**
 * Small, dependency-free fitness helpers.
 * Calorie formula: kcal/min = MET x 3.5 x body weight (kg) / 200.
 */

export const DEFAULT_WEIGHT_KG = 65;

export function caloriesFor(met: number, minutes: number, weightKg?: number | null): number {
  const kg = weightKg && weightKg > 0 ? weightKg : DEFAULT_WEIGHT_KG;
  return Math.max(1, Math.round(((met * 3.5 * kg) / 200) * minutes));
}

export function bmiFor(heightCm?: number | null, weightKg?: number | null): number | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export type BmiTone = "accent" | "success" | "danger";

export function bmiCategory(bmi: number | null): { label: string; tone: BmiTone } | null {
  if (bmi === null) return null;
  if (bmi < 18.5) return { label: "Below healthy range", tone: "accent" };
  if (bmi < 25) return { label: "Healthy range", tone: "success" };
  if (bmi < 30) return { label: "Above healthy range", tone: "accent" };
  return { label: "High range", tone: "danger" };
}

/** Healthy-weight window (BMI 18.5-24.9) for a given height, in kg. */
export function healthyWeightRange(heightCm?: number | null): [number, number] | null {
  if (!heightCm || heightCm <= 0) return null;
  const m = heightCm / 100;
  return [Math.round(18.5 * m * m * 10) / 10, Math.round(24.9 * m * m * 10) / 10];
}

export function formatKg(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} kg`;
}
