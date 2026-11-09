import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';

/** `M/yyyy` or `MM/YYYY` — legacy's indicator month format (`ControlFunctions/validate.vb:708-713`). */
const MONTH_PATTERN = /^(1[0-2]|0?[1-9])\/(\d{4})$/;

/** Normalise to legacy `M/yyyy` (drops a leading zero); anything that is not a month is returned trimmed. */
export const normaliseMonth = (text: string): string => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? `${Number(match[1])}/${match[2]}` : (text ?? '').trim();
};

/** Month text → a comparable number (`year * 12 + month`), or `null` when it is not a month. */
export const monthValue = (text: string): number | null => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? Number(match[2]) * 12 + Number(match[1]) : null;
};

/** An indicator asks for a month range unless its operator says otherwise; legacy leaves it unset (enum 0 = Between). */
export const indicatorHasMonthRange = (operator: string | undefined | null): boolean =>
  !operator || operator === 'Between' || operator === 'NotBetween';

/**
 * Run-time payload for a prompted indicator: legacy `M/yyyy` Start/End months plus the facility scope.
 * The picked facilities go in `IndicatorFacilities`, never in `PredicateValues`.
 */
export const indicatorPromptValues = (
  param: ReporTrackReportParameter,
  model: Record<string, unknown>,
  facilities: DictTerm[] | undefined,
  allFacilities: boolean
): Pick<ReporTrackReportParameter, 'PredicateValues' | 'IndAllFacilities' | 'IndicatorFacilities'> => {
  const key = param.OID?.toString() || param.DisplayName;
  const month = (suffix: string): DictTerm => ({ OID: 0, Name: normaliseMonth((model[`${key}_${suffix}`] as string) || '') });
  const range = indicatorHasMonthRange(param.Operator) ? [month('start'), month('end')] : [];
  return {
    // An unfilled month never posts as an empty-name placeholder pair (callers that skip isValid()).
    PredicateValues: range.every((m) => m.Name) ? range : [],
    IndAllFacilities: allFacilities,
    IndicatorFacilities: allFacilities
      ? []
      : (facilities || [])
          .filter((v) => Number(v.OID ?? 0) > 0)
          .map((v) => ({ OID: Number(v.OID), Name: v.Name ?? '', Code: v.Code ?? '' })),
  };
};
