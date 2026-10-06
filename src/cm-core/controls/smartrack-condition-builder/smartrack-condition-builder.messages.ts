/**
 * Legacy texts used by the SmarTrack condition builder, carried verbatim (D-8). Both legacy screens
 * (`IndicatorRuleDefn.vb`, `WorklistRuleDefn.vb`) share these through `Utilities/CustomizeLogic.vb`.
 */
export const StConditionMessages = {
  /** `IndicatorRuleDefn.vb` leave-Custom prompt (OKCancel); `{op}` is "AND" or "OR". */
  leaveCustom: (op: string): string =>
    'This indicator contains custom condition logic.\n' +
    `This operation will remove that logic and reset the condition operators to ${op}.\n` +
    'Click OK to continue or choose Cancel to halt this operation and keep the existing logic.',
  leaveCustomTitle: 'Condition Logic',
  /** `CustomizeLogic.vb` OK with an empty group. */
  groupEmpty: (name: string): string => `${name} has no conditions.`,
  /** `CustomizeLogic.vb` MoveNodeUp/MoveNodeDown refusal (group into group). */
  moveNotAllowed: 'Attempted move is not allowed.',
  /** `CustomizeLogic.vb` with fewer than 2 conditions. */
  customNeedsTwo: 'Customized logic can only be defined on two or more conditions.',
  /** Elapsed grid Attribute column (`IndicatorRuleDefn.vb` grdElapCombo). */
  elapsedAttribute: 'Entry must be "<",">", or "="',
  /** IsLike value rule (`:2556-2575`). */
  isLikeChars:
    'The Is Like value can have any combination of alpha-numeric characters and the following characters: "%", "_", and "\\".',
  /** D-21 (PO): a checkbox-field condition with Has Value needs a Y or N value. */
  checkboxValueRequired: 'Select Yes or No for this checkbox field.',
  /** Module:Field is mandatory on every condition row. */
  fieldRequired: 'Module:Field is required',
  /** A Has Value / Does Not Have Value condition with no value row (legacy saves it, the row then never matches). */
  valueRequired: 'Enter at least one value, or choose Is Not Entered.',
  /** The server named no dictionary we can open for a `Dictionary` condition (never a free-text fallback). */
  dictionaryUnavailable: 'The values for this field cannot be loaded. Remove the condition or contact support.',
  /** D-18 (PO): dates take no specific value. */
  dateNoValue: 'Date fields take no value: the condition matches any entered date.',
} as const;

/** Escapes text for the `innerHTML` the shared `cm-message` uses, and turns line breaks into `<br>`. */
export const messageHtml = (text: string): string =>
  `${text ?? ''}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
