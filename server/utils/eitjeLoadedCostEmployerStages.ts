/**
 * @registry-id: eitjeLoadedCostEmployerStages
 * @created: 2026-05-14T00:00:00.000Z
 * @last-modified: 2026-11-30T17:30:00.000Z
 * @description: Nul-uren payroll cph override + per-shift loaded_cost for Eitje rebuild pipeline.
 * @last-fix: [2026-11-30] Nul-uren = hourly × 1.05 payroll fee (not FT 1.56)
 *
 * @adr-ref: ADR-001, ADR-020
 *
 * @exports-to:
 *   ✓ server/services/eitjeRebuildAggregationService.ts
 */

import { aggIsNumeric, LOADED_FALLBACK_RATIO, NUL_UREN_PAYROLL_RATIO } from './eitjeLoadedCostShared'

/**
 * When matched contract_type contains "nul", replace resolved cost_per_hour with
 * bruto hourly_rate × NUL_UREN_PAYROLL_RATIO (5% payroll bureau fee).
 */
export const EITJE_NUL_UREN_EMPLOYER_CPH_OVERRIDE = {
  $addFields: {
    cost_per_hour: {
      $cond: [
        {
          $and: [
            {
              $regexMatch: {
                input: {
                  $toString: {
                    $ifNull: [
                      { $arrayElemAt: ['$memberDoc.contract_type', 0] },
                      { $arrayElemAt: ['$contractDoc.contract_type', 0] },
                      '',
                    ],
                  },
                },
                regex: 'nul',
                options: 'i',
              },
            },
            aggIsNumeric('$hourly_rate'),
          ],
        },
        { $multiply: ['$hourly_rate', NUL_UREN_PAYROLL_RATIO] },
        '$cost_per_hour',
      ],
    },
  },
}

export const EITJE_LOADED_COST_FIELDS = {
  $addFields: {
    loaded_cost: {
      $cond: [
        { $and: [aggIsNumeric('$hours'), aggIsNumeric('$cost_per_hour')] },
        { $multiply: ['$hours', '$cost_per_hour'] },
        {
          $cond: [
            { $and: [aggIsNumeric('$hours'), aggIsNumeric('$hourly_rate')] },
            { $multiply: ['$hours', { $multiply: ['$hourly_rate', LOADED_FALLBACK_RATIO] }] },
            0,
          ],
        },
      ],
    },
    loaded_cost_source: {
      $let: {
        vars: {
          contractType: {
            $toString: {
              $ifNull: [{ $arrayElemAt: ['$memberDoc.contract_type', 0] }, ''],
            },
          },
          memberCph: { $arrayElemAt: ['$memberDoc.cost_per_hour', 0] },
        },
        in: {
          $cond: [
            {
              $and: [
                { $regexMatch: { input: '$$contractType', regex: 'zzp', options: 'i' } },
                aggIsNumeric('$hourly_rate'),
              ],
            },
            'zzp-hourly-rate',
            {
              $cond: [
                {
                  $and: [
                    { $regexMatch: { input: '$$contractType', regex: 'nul', options: 'i' } },
                    aggIsNumeric('$hourly_rate'),
                  ],
                },
                'nul-uren-payroll-1.05',
                {
                  $cond: [
                    aggIsNumeric('$$memberCph'),
                    'members',
                    { $cond: [aggIsNumeric('$hourly_rate'), 'fallback-1.56', 'none'] },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  },
}
