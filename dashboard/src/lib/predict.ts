/** The linear regression this repo trained, applied in the browser.
 *
 * src/disease/train_baselines.py fits Pipeline(StandardScaler, LinearRegression) on the
 * 2018 rows. export_data.py writes out that scaler and those coefficients, so this is the
 * same fitted line, not a re-estimate.
 */

import type { Models } from "../data/types";

export function predictIncidence(
  model: Models["linear_model"],
  values: Record<string, number>,
): number {
  let total = model.intercept;
  model.features.forEach((feature, i) => {
    const scaled = ((values[feature] ?? model.mean[i]) - model.mean[i]) / model.scale[i];
    total += scaled * model.coef[i];
  });
  return total;
}

/** Each feature's share of the prediction, so the slider's effect is visible. */
export function contributions(
  model: Models["linear_model"],
  values: Record<string, number>,
): { feature: string; value: number }[] {
  return model.features.map((feature, i) => ({
    feature,
    value: (((values[feature] ?? model.mean[i]) - model.mean[i]) / model.scale[i]) * model.coef[i],
  }));
}

export function defaultValues(model: Models["linear_model"]): Record<string, number> {
  return Object.fromEntries(model.inputs.map((input) => [input.key, input.median]));
}
