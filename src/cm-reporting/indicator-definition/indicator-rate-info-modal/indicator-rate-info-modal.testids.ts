/** Test ids for cm-indicator-rate-info-modal. Imported by the component and by its e2e page object. */
export const IndicatorRateInfoModalTestIds = {
  modal: 'indicator-rate-info-modal',
  name: 'indicator-rate-info-name',
  close: 'indicator-rate-info-close',
  empty: 'indicator-rate-info-empty',
  code: 'indicator-rate-info-code',
  type: 'indicator-rate-info-type',
  status: 'indicator-rate-info-status',
  conditions: 'indicator-rate-info-conditions',
  /** Per condition row: `condition + '-' + index`. */
  condition: 'indicator-rate-info-condition',
  /** Per condition: `variable + '-' + index`. */
  variable: 'indicator-rate-info-variable',
  /** Per condition badge: `badge + '-' + conditionIndex + '-' + badgeIndex`. */
  badge: 'indicator-rate-info-badge',
  /** Per condition: `operator + '-' + index` (the operator after that condition). */
  operator: 'indicator-rate-info-operator',
  closeButton: 'indicator-rate-info-close-button',
} as const;
