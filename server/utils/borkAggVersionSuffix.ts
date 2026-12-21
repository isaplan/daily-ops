/**
 * Bork aggregate collections have one version: `_v2` (bork_sales_by_hour_v2, …).
 * The v1 (unsuffixed) collections are retired and archived; nothing reads or writes them.
 * Function names are kept so existing call sites stay unchanged.
 */

export const BORK_AGG_SUFFIX = '_v2'

export function resolveBorkAggReadSuffix (): string {
  return BORK_AGG_SUFFIX
}

/** Single candidate; kept as a list for callers that loop. No v1 fallback. */
export function listBorkAggReadSuffixCandidates (): string[] {
  return [BORK_AGG_SUFFIX]
}

export function resolveBorkAggRebuildSuffix (): string {
  return BORK_AGG_SUFFIX
}

/** Alias kept for rebuild scripts and ops notifications. */
export function resolveV2RebuildCollectionSuffix (): string {
  return BORK_AGG_SUFFIX
}
