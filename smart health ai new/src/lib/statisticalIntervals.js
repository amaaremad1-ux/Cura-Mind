/**
 * Statistical interval helpers.
 *
 * These functions only describe sampling uncertainty for metrics that were
 * actually computed. They never invent an estimate. Every interval is returned
 * with its method so a report can state how it was derived.
 *
 * Two methods are used:
 *
 *   - Wilson score interval for a binomial proportion (sensitivity,
 *     specificity, precision, NPV, accuracy). It behaves better than the
 *     Wald interval near 0 and 1 and never leaves [0, 1].
 *   - Hanley–McNeil normal approximation for the area under the ROC curve.
 *     It is a large-sample approximation and is clipped to [0, 1]; clipping is
 *     reported explicitly rather than hidden.
 *
 * No p-value is produced and no interval is treated as a clinical claim.
 */

function round(value, digits = 4) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Inverse standard-normal CDF (Acklam's rational approximation).
 * Accurate to roughly 1.15e-9 across the usable probability range, which is
 * more than enough for a confidence multiplier.
 */
export function inverseNormalCdf(probability) {
  if (!(probability > 0 && probability < 1)) return null;

  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.38357751867269e2,
    -3.066479806614716e1,
    2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838,
    -2.549732539343734,
    4.374664141464968,
    2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996,
    3.754408661907416,
  ];
  const low = 0.02425;
  const high = 1 - low;

  if (probability < low) {
    const q = Math.sqrt(-2 * Math.log(probability));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (probability > high) {
    const q = Math.sqrt(-2 * Math.log(1 - probability));
    return -(
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  const q = probability - 0.5;
  const r = q * q;
  return (
    (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
}

/** Two-sided normal multiplier for a confidence level (e.g. 0.95 -> 1.96). */
export function normalMultiplier(confidence = 0.95) {
  if (!(confidence > 0 && confidence < 1)) return null;
  return inverseNormalCdf(1 - (1 - confidence) / 2);
}

/**
 * Wilson score interval for `successes / total`.
 * Returns null when the proportion is undefined (total <= 0 or invalid input).
 */
export function wilsonInterval(successes, total, confidence = 0.95) {
  const z = normalMultiplier(confidence);
  if (z === null) return null;
  if (
    !Number.isFinite(successes) ||
    !Number.isFinite(total) ||
    total <= 0 ||
    successes < 0 ||
    successes > total
  ) {
    return null;
  }

  const proportion = successes / total;
  const denominator = 1 + (z * z) / total;
  const centre = (proportion + (z * z) / (2 * total)) / denominator;
  const margin =
    (z * Math.sqrt((proportion * (1 - proportion) + (z * z) / (4 * total)) / total)) /
    denominator;

  return {
    estimate: round(proportion),
    lower: round(clamp01(centre - margin)),
    upper: round(clamp01(centre + margin)),
    confidence,
    successes,
    total,
    method: 'Wilson score interval',
    limitation:
      'Sampling uncertainty conditional on the supplied rows; it does not model label error, selection bias or dataset shift.',
  };
}

/**
 * Hanley–McNeil normal-approximation interval for an ROC AUC.
 *
 * Q1 = AUC / (2 - AUC)
 * Q2 = 2 * AUC² / (1 + AUC)
 * SE = sqrt((AUC(1-AUC) + (n₊-1)(Q1-AUC²) + (n₋-1)(Q2-AUC²)) / (n₊ n₋))
 */
export function aucInterval(area, positives, negatives, confidence = 0.95) {
  const z = normalMultiplier(confidence);
  if (z === null) return null;
  if (
    !Number.isFinite(area) ||
    !Number.isFinite(positives) ||
    !Number.isFinite(negatives) ||
    area < 0 ||
    area > 1 ||
    positives < 2 ||
    negatives < 2
  ) {
    return null;
  }

  const q1 = area / (2 - area);
  const q2 = (2 * area * area) / (1 + area);
  const variance =
    (area * (1 - area) +
      (positives - 1) * (q1 - area * area) +
      (negatives - 1) * (q2 - area * area)) /
    (positives * negatives);
  if (!(variance >= 0)) return null;

  const standardError = Math.sqrt(variance);
  const rawLower = area - z * standardError;
  const rawUpper = area + z * standardError;

  return {
    estimate: round(area),
    lower: round(clamp01(rawLower)),
    upper: round(clamp01(rawUpper)),
    confidence,
    positives,
    negatives,
    standardError: round(standardError),
    clipped: rawLower < 0 || rawUpper > 1,
    method: 'Hanley–McNeil normal approximation',
    limitation:
      'Large-sample normal approximation. It assumes independent observations and does not account for clustering, label noise or multiple comparisons.',
  };
}

/** Human-readable interval, or an explicit reason when unavailable. */
export function formatInterval(interval, { digits = 3 } = {}) {
  if (!interval) return 'Not computed';
  const factor = 10 ** digits;
  const lower = Math.round(interval.lower * factor) / factor;
  const upper = Math.round(interval.upper * factor) / factor;
  return `${lower}–${upper} (${Math.round(interval.confidence * 100)}% ${interval.method})`;
}
