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
  /** Elapsed grid Attribute column (`IndicatorRuleDefn.vb` grdElapCombo). */
  elapsedAttribute: 'Entry must be "<",">", or "="',
  /** IsLike value rule (`:2556-2575`). */
  isLikeChars:
    'The Is Like value can have any combination of alpha-numeric characters and the following characters: "%", "_", and "\\".',
  /** D-21 (PO): a checkbox-field condition with Has Value needs a Y or N value. */
  checkboxValueRequired: 'Select Yes or No for this checkbox field.',
  /** Module:Field is mandatory on every condition row. */
  fieldRequired: 'Module:Field is required',
  valueCheckFailed: 'This value could not be checked. Try again.',
  /** The server named no dictionary we can open for a `Dictionary` condition (never a free-text fallback). */
  dictionaryUnavailable: 'The values for this field cannot be loaded. Remove the condition or contact support.',
  /** Changing or clearing the field of a condition that already holds values discards them. */
  changeFieldTitle: 'Field name',
  changeField: 'If you change the Field for this Condition, current Condition values will be deleted.',
} as const;

/** Escapes text for the `innerHTML` the shared `cm-message` uses, and turns line breaks into `<br>`. */
export const messageHtml = (text: string): string =>
  `${text ?? ''}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
