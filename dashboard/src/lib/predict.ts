/** The linear regression this repo trained, applied in the browser.
 *
 * src/disease/train_baselines.py fits Pipeline(StandardScaler, LinearRegression) on the
 * 2018 rows. export_data.py writes out that scaler and those coefficients, so this is the
 * same fitted line, not a re-estimate.
 */

import type { Models } from "../data/types";

type LinearModel = Models["linear_model"];

/** How far each input moves the prediction away from the intercept, in percentage points. */
export function contributions(model: LinearModel, values: Record<string, number>) {
  return model.features.map((feature, i) => ({
    feature,
    value: (((values[feature] ?? model.mean[i]) - model.mean[i]) / model.scale[i]) * model.coef[i],
  }));
}

export function predictIncidence(model: LinearModel, values: Record<string, number>): number {
  return contributions(model, values).reduce((total, part) => total + part.value, model.intercept);
}

export function defaultValues(model: LinearModel): Record<string, number> {
  return Object.fromEntries(model.inputs.map((input) => [input.key, input.median]));
}
