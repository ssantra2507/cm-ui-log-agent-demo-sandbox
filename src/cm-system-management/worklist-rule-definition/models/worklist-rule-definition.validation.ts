import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { SmarTrackRules } from 'projects/cm-midas-api';
import { RESERVED_CODE } from 'src/cm-core/classes/smartrack-definition-header-checks';
import {
  AHRQ_PSO_ACUTE_CARE_CODE,
  ELAPSED_TIME_LABEL,
  ELAPSED_TIME_PATTERN,
  EditableRuleType,
  TARGET_TABLE_ENCOUNTER,
  TARGET_TABLE_REGISTRANT,
  WRD_MESSAGES,
} from './worklist-rule-definition.constants';
import { DictValue, hasTerm, RuleFormValue } from './worklist-rule-definition.model';

/*
 * Pure validation rules of the editor, each anchored to the legacy check it carries
 * (WorklistRuleDefn.vb `FormDataSave` L3625-3865 and the field `Validating` handlers).
 * The component runs them in the legacy order; this file only decides.
 */

/** Wraps a validator so it only runs while `active()` is true (conditional mandatory fields). */
export const when =
  (active: () => boolean, validator: ValidatorFn): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null =>
    active() ? validator(control) : null;

/**
 * Sample Rate 1-100 (`txtSampleRate_Validating` L2694-2710). Legacy only objects to a numeric value
 * outside the range; a non-integer is rejected here too (executor decision: the M side stores a percentage,
 * and a free-text value would otherwise reach it). Blank is left to `required`.
 */
export const hasInvalidCacheCharacters = (text: string): boolean => /[\^~\\]/.test(text);

export const sampleRateValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const text = `${control?.value ?? ''}`.trim();
  if (text === '' || hasInvalidCacheCharacters(text)) {
    return null;
  }
  const value = /^\d+$/.test(text) ? Number(text) : NaN;
  return value >= 1 && value <= 100 ? null : { customPattern: WRD_MESSAGES.sampleRateInline };
};

/** Follow-up Date `Days` is numeric with at most 3 digits (resx `grdFollowupDate`: Numeric, 3). */
export const followupDaysValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const text = `${control?.value ?? ''}`.trim();
  return text === '' || hasInvalidCacheCharacters(text) || /^\d{1,3}$/.test(text)
    ? null
    : { customPattern: WRD_MESSAGES.positiveInteger };
};

/** `txtCode_Validating` L2737: `true` when the code has the reserved `...:nnn...` system-rule shape. */
export const isReservedCode = (code: string | null | undefined): boolean => RESERVED_CODE.test(code ?? '');

/**
 * Elapsed-time check (`FormDataSave` L3701-3716, Worklist + Monitor = Elapsed Time only).
 * Returns the legacy message, or `null` when the value is acceptable.
 */
export const elapsedTimeError = (text: string | null | undefined): string | null => {
  const value = text ?? '';
  if (!/^\d*\.?\d*$/.test(value)) {
    return WRD_MESSAGES.positiveNumber;
  }
  if (!ELAPSED_TIME_PATTERN.test(value)) {
    return WRD_MESSAGES.elapsedDecimals(ELAPSED_TIME_LABEL);
  }
  const hours = parseFloat(value);
  if (!(hours > 0)) {
    return WRD_MESSAGES.elapsedPositive(ELAPSED_TIME_LABEL);
  }
  return null;
};

/** Follow-up Date check (`FormDataSave` L3740-3756, Worklist only). Legacy message or `null`. */
export const followupError = (form: Pick<RuleFormValue, 'FollowupDays' | 'FollowupAttribute' | 'ReferenceDate'>): string | null => {
  const days = (form.FollowupDays ?? '').trim();
  const attribute = (form.FollowupAttribute ?? '').trim();
  const hasReferenceDate = hasTerm(form.ReferenceDate);
  if (!hasReferenceDate && (days !== '' || attribute !== '')) {
    return WRD_MESSAGES.followupNoReferenceDate;
  }
  if (hasReferenceDate) {
    if (days === '' && attribute !== '') {
      return WRD_MESSAGES.followupDaysMissing;
    }
    if (days !== '' && attribute === '') {
      return WRD_MESSAGES.followupAttributeMissing;
    }
  }
  return null;
};

/**
 * Has the monitored table of a loaded Worklist rule changed (`FormDataSave` L3655-3668)? Mirrors legacy
 * exactly, including its asymmetry: a Module / Multiples change only counts when the loaded rule had a
 * target table at all.
 */
export const monitorTableChanged = (base: SmarTrackRules | null, form: RuleFormValue): boolean => {
  if (!base) {
    return false;
  }
  const target = base.TargetTable;
  if (form.Monitor === 'Encounter') {
    return !target || Number(target.OID) !== TARGET_TABLE_ENCOUNTER;
  }
  if (form.Monitor === 'Registrant') {
    return !target || Number(target.OID) !== TARGET_TABLE_REGISTRANT;
  }
  return hasTerm(form.Module) && !!target && Number(target.OID) !== Number(form.Module.OID);
};

/** Has Appear More Than Once changed on a loaded Worklist rule (`FormDataSave` L3683)? */
export const appearMoreThanOnceChanged = (base: SmarTrackRules | null, form: RuleFormValue): boolean =>
  !!base && !!base.WorklistDupsOK !== !!form.AppearMoreThanOnce;

/** `SmarTrackDefnFocusCheck`'s Monitor argument (`FormDataSave` L3632-3639). */
export const focusCheckMonitor = (form: RuleFormValue): string => {
  if (form.Monitor === 'Encounter') {
    return 'Encounter';
  }
  if (form.Monitor === 'Registrant') {
    return 'Patient';
  }
  return form.Module?.Name ?? '';
};

/** Is the Focus-level check due (`FormDataSave` L3629: Focus rules not monitoring an indicator)? */
export const focusCheckDue = (ruleType: EditableRuleType, form: RuleFormValue): boolean =>
  ruleType === 'Focus' && form.Monitor !== 'Indicator';

/** No primary assignee on a Worklist rule (`FormDataSave` L3723). */
export const noPrimaryAssignee = (form: RuleFormValue): boolean => !hasTerm(form.AssignTo) && !hasTerm(form.ProviderAssignTo);

/** `true` when the save must run the virtual-worklist table check (`FormDataSave` L3801). */
export const virtualWorklistCheckDue = (form: RuleFormValue): boolean => form.Monitor !== 'Indicator';

export const isAhrqPsoTarget = (term: DictValue | undefined): boolean => hasTerm(term) && term.Code === AHRQ_PSO_ACUTE_CARE_CODE;

/** Monitor types legacy treats as patient/encounter level for Appear More Than Once (L2353-2354). */
export const isFixedTargetMonitor = (form: RuleFormValue): boolean =>
  form.Monitor === 'Registrant' || form.Monitor === 'Encounter';
