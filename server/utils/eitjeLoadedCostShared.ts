/**
 * @registry-id: eitjeLoadedCostShared
 * @created: 2026-05-14T00:00:00.000Z
 * @last-modified: 2026-11-30T17:30:00.000Z
 * @description: Shared constants and Mongo $expr helpers for Eitje loaded-cost aggregation.
 * @last-fix: [2026-11-30] PT/nul-uren payroll fee 1.05; FT-missing fallback stays 1.56
 *
 * @exports-to:
 *   ✓ server/utils/eitjeLoadedCostStages.ts
 *   ✓ server/utils/eitjeLoadedCostEmployerStages.ts
 */

/** PT / nul-uren: wage × (1 + 5% payroll bureau fee). */
export const NUL_UREN_PAYROLL_RATIO = 1.05

/** Fallback when cost_per_hour missing on non–nul-uren rows (FT-style employer load). */
export const LOADED_FALLBACK_RATIO = 1.56

/** True in aggregation when `path` is double/int/long/decimal (not missing/null). */
export const aggIsNumeric = (path: string): Record<string, unknown> => ({
  $in: [{ $type: path }, ['double', 'int', 'long', 'decimal']],
})
