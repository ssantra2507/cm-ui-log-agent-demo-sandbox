import { Injectable } from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { FormlyFieldConfig } from '@ngx-formly/core';
import moment from 'moment';
import { UIUXHasFacility } from 'projects/cm-midas-api';
import { PatientService, RiskEventService } from 'src/cm-services/public-api';
import { delay, map, Observable, of } from 'rxjs';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { hasValue, isEmpty } from './utilities';

export type ValidationFnReturnType = (control: AbstractControl) => { [key: string]: string | boolean };
/** Export class CMValidators. Contains generic validators for use on Care Management forms. */
@Injectable()
export class CMValidators {
  /** Empty Dictionary Entry Object */
  /** dictionaryRequiredValidator Validator that checks to see if field is equal to an empty dictionary entry, which is what the form control is initialized to.
   * @return a JSON object with the validation error ({required: true}) or null
   */
  dictionaryRequiredValidator() {
    // If control value is an empty DictTerm, it is not populated and therefore invalid (required field)
    return (control: AbstractControl): { required: boolean } | null => {
      if (control?.value && +control?.value?.OID === 0) return { required: true };
      return null;
    };
  }

  /**
   * multiDictionaryRequiredValidator validator validate the multidictionary has some value
   * @param keyValue - dictionary key
   * @returns ({required: true}) or null
   */
  public multiDictionaryRequiredValidator(keyValue: string) {
    return (control: AbstractControl): { required: boolean } | null => {
      let fieldValue = control?.value;
      if (fieldValue?.length > 0) {
        for (let dictvalue of fieldValue) {
          if (+dictvalue[keyValue]?.OID > 0) {
            return null;
          }
        }
        return { required: true };
      } else {
        return { required: true };
      }
    };
  }

  /**
   * Validator for dictionary control inside user fields forms
   */
  userFieldsDictionaryRequiredValidator(model, fieldID) {
    // because madatory requirement can be set after form initialized (by rules)
    // we have to always add this validator and use model to dynamically determine if field is really required
    return (control: AbstractControl, field: FormlyFieldConfig): { required: boolean } | null => {
      if (
        field?.templateOptions?.model?.isMandatory?.get(field?.templateOptions?.fieldID) ||
        model.isMandatory?.get(fieldID)
      ) {
        if (control.value) {
          return +control.value?.OID === 0 ? { required: true } : null;
        } else {
          return { required: true };
        }
      }
    };
  }

  /**
   * Validator for multiselect dictionary "control" inside user fields forms
   */
  userFieldsMultiDictionaryRequiredValidator(model, fieldID) {
    // because madatory requirement can be set after form initialized (by rules)
    // we have to always add this validator and use model to dynamically determine if field is really required
    return (control: AbstractControl, field: FormlyFieldConfig): { required: boolean } | null => {
      //multi dictionary is a very weird control with dynamic rendering
      //because of it, we need to set/clear errors manually
      if (
        field?.templateOptions?.model?.isMandatory?.get(field?.templateOptions?.fieldID) ||
        model.isMandatory?.get(fieldID)
      ) {
        let fieldValue = control?.parent?.value[field?.templateOptions?.fieldID ?? fieldID];
        if (fieldValue?.length > 0) {
          for (let dictvalue of fieldValue) {
            if (+dictvalue[field?.templateOptions?.fieldID ?? fieldID]?.OID > 0) {
              control.setErrors(null);
              return null;
            }
          }
          control.setErrors({ required: true });
          return { required: true };
        }
        // If parent is hidden, field does not required to be validated for mandatory as field will also be hidden.
        else if (!fieldValue && !model.isVisible?.get(fieldID)) {
          control.setErrors(null);
          return null;
        } else {
          control.setErrors({ required: true });
          return { required: true };
        }
      }
    };
  }

  /** notBeforeOtherDateValidator Validator that checks to see if referenced field is before otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the text value of the other date to compare to
   * @return a JSON object with the validation error or null
   */
  public notBeforeOtherDateValidator(
    otherDate: string,
    otherDateLabel?: string,
    fieldDisplayName?: string,
    checkParent: boolean = false
  ) {
    return (
      control: AbstractControl
    ): { dateBeforeEvent: string; fieldDisplayName: string; parentField?: string } | null => {
      if (control.parent && control.value) {
        const otherValue = control?.parent?.get(otherDate)?.value;
        if (!otherValue && checkParent) {
          return { dateBeforeEvent: 'Empty Parent', fieldDisplayName, parentField: otherDate };
        }
        // No comparison is possible against an absent or unparseable peer date. Legacy guards every
        // such comparison with `If datX.Text <> ""`; without this, `new Date(null)` silently becomes
        // the 1970 epoch (NOT an Invalid Date), so a blank peer would report a false violation and
        // make the form unsaveable. Only reachable when checkParent is false — the checkParent
        // contract above deliberately treats a blank peer as its own error.
        if (!otherValue) {
          return null;
        }
        const eventDate: Date = new Date(otherValue);
        const date = new Date(control?.value);
        if (isNaN(eventDate.getTime()) || isNaN(date.getTime())) {
          return null;
        }
        const label = otherDateLabel || otherDate;
        return date < eventDate ? { dateBeforeEvent: label, fieldDisplayName } : null;
      }
      return null;
    };
  }
  /** notAfterTimeValidater Validator that checks to see if referenced field is before otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the text value of the other date to compare to
   * @return a JSON object with the validation error or null
   */
  public notAfterTimeValidater(
    parentDate: string,
    parentTime: string,
    otherDate: string,
    fieldDisplayMessage?: string
  ) {
    return (control: AbstractControl): { beforeTime: string; fieldDisplayMessage: string } | null => {
      if (control?.parent && control?.value && control?.parent?.get(parentTime)?.value) {
        const parentDateLocal: Date = new Date(control?.parent?.get(parentDate)?.value);
        const otherDateLocal: Date = new Date(control?.parent?.get(otherDate)?.value);
        const parentTimeLocal = this.convertToMinutes(control?.parent?.get(parentTime)?.value);
        const otherTimeLocal = this.convertToMinutes(control?.value);
        if (parentDateLocal?.getTime() === otherDateLocal?.getTime()) {
          if (parentTimeLocal > otherTimeLocal) {
            return { beforeTime: 'After Time', fieldDisplayMessage };
          }
        }
      }
      return null;
    };
  }
  /** notBeforeTimeValidater Validator that checks to see if referenced field is before otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the text value of the other date to compare to
   * @return a JSON object with the validation error or null
   */
  public notBeforeTimeValidater(
    parentDate: string,
    parentTime: string,
    otherDate: string,
    fieldDisplayMessage?: string
  ) {
    return (control: AbstractControl): { beforeTime: string; fieldDisplayMessage: string } | null => {
      if (control?.parent && control?.value && control?.parent?.get(parentTime)?.value) {
        const parentDateLocal: Date = new Date(control?.parent?.get(parentDate)?.value);
        const otherDateLocal: Date = new Date(control?.parent?.get(otherDate)?.value);
        const parentTimeLocal = this.convertToMinutes(control?.parent?.get(parentTime)?.value);
        const otherTimeLocal = this.convertToMinutes(control?.value);
        if (parentDateLocal?.getTime() === otherDateLocal?.getTime()) {
          if (parentTimeLocal < otherTimeLocal) {
            return { beforeTime: 'Before Time', fieldDisplayMessage };
          }
        }
      }
      return null;
    };
  }
  public convertToMinutes(timeString) {
    // eslint-disable-next-line no-unsafe-optional-chaining
    let [time, period] = timeString?.split(' ');
    // eslint-disable-next-line no-unsafe-optional-chaining
    let [hours, minutes] = time?.split(':');

    hours = parseInt(hours);
    minutes = parseInt(minutes);

    if (period?.toUpperCase() === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period?.toUpperCase() === 'AM' && hours === 12) {
      hours = 0;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return hours * 60 + minutes;
  }
  /** notBeforeOtherDateValidator Validator that checks to see if referenced field is before otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the form control to compare to.
   * @return a JSON object with the validation error or null
   */
  notBeforeOtherDateValidatorFC(otherDate: UntypedFormControl, otherDateLabel?: string) {
    return (control: AbstractControl): { dateBeforeEvent: string | UntypedFormControl } | null => {
      if (control.parent && control.value) {
        const eventDate: Date = new Date(otherDate.value);
        const date = new Date(control?.value);
        const label = otherDateLabel || otherDate;
        return date < eventDate ? { dateBeforeEvent: label } : null;
      }
      return null;
    };
  }

  /** notAfterOtherDateValidator Validator that checks to see if referenced field is after otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the text value of the other date to compare to
   * @return a JSON object with the validation error or null
   */
  notAfterOtherDateValidator(otherDate: string, otherDateLabel?: string, fieldDisplayName?: string) {
    return (control: AbstractControl): { dateAfterEvent: string; fieldDisplayName: string } | null => {
      if (control.parent && control.value) {
        const otherValue = control?.parent?.get(otherDate)?.value;
        // See notBeforeOtherDateValidator: an absent peer must not be compared. `new Date(null)` is
        // the 1970 epoch rather than an Invalid Date, so `date > eventDate` would be true for any
        // real date and a blank peer would report a false violation.
        if (!otherValue) {
          return null;
        }
        const eventDate: Date = new Date(otherValue);
        const date = new Date(control?.value);
        if (isNaN(eventDate.getTime()) || isNaN(date.getTime())) {
          return null;
        }
        const label = otherDateLabel || otherDate;
        return date > eventDate ? { dateAfterEvent: label, fieldDisplayName } : null;
      }
      return null;
    };
  }

  /** notAfterOtherDateValidator Validator that checks to see if referenced field is after otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param otherDate is the form control to compare to.
   * @return a JSON object with the validation error or null
   */
  notAfterOtherDateValidatorFC(otherDate: UntypedFormControl, otherDateLabel?: string) {
    return (control: AbstractControl): { dateAfterEvent: string | UntypedFormControl } | null => {
      if (control.parent && control.value) {
        const eventDate: Date = new Date(otherDate.value);
        const date = new Date(control?.value);
        const label = otherDateLabel || otherDate;
        return date > eventDate ? { dateAfterEvent: label } : null;
      }
      return null;
    };
  }

  /** startNotAfterEndValidator Group-level validator: ensures a start date is not after an end date
   *  within the same FormGroup. Both control names are read by name off the group, so unlike the
   *  control-level notBefore/notAfter validators this re-runs whenever EITHER date changes (Angular
   *  re-runs group validators on any child change), so editing the start date re-validates the pair.
   *  Mirrors the shape of the row-builders' personInterviewedRequired() group validator.
   *  Matches legacy CheckMinDate/CheckMaxDate behaviour with a generic message.
   * @param startName control name of the start/from date
   * @param endName control name of the end/to date
   * @param label optional human label for the range (used in the error payload)
   * @return a JSON object with the validation error ({ dateRangeInvalid }) or null
   */
  startNotAfterEndValidator(startName: string, endName: string, label?: string): ValidatorFn {
    return (group: AbstractControl): { dateRangeInvalid: string } | null => {
      const start = group.get(startName)?.value;
      const end = group.get(endName)?.value;
      if (!start || !end) {
        return null;
      }
      const startDate = new Date(start);
      const endDate = new Date(end);
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return null;
      }
      return endDate < startDate ? { dateRangeInvalid: label || 'End date cannot be before start date.' } : null;
    };
  }

  /** startDateTimeNotAfterEndDateTimeValidator Group-level validator: same contract as
   *  startNotAfterEndValidator (same `dateRangeInvalid` key), but the paired time-of-day controls are
   *  folded into the comparison, so a same-day range whose end time precedes its start time fails too.
   *  A missing or unparseable time degrades that side of the comparison to midnight, which keeps the
   *  date-only behaviour while the user is still filling the row in.
   * @param startDateName control name of the start/from date
   * @param startTimeName control name of the start/from time (an "h:mm A" string, as cm-time emits)
   * @param endDateName control name of the end/to date
   * @param endTimeName control name of the end/to time (an "h:mm A" string, as cm-time emits)
   * @param label optional human label for the range (used in the error payload)
   * @param allowToday when true, also validates that neither side is in the past: both dates must be
   *        today or later (date-level comparison, today is valid), and the end time must not already
   *        have passed when the end date is today. The end-time check is skipped while the end time is
   *        empty or unparseable, so the midnight degradation above can't read as a past time mid-entry.
   * @return a JSON object with the validation errors
   *         ({ dateRangeInvalid, startDatePast, endDatePast, endTimePast }) or null
   */
  startDateTimeNotAfterEndDateTimeValidator(
    startDateName: string,
    startTimeName: string,
    endDateName: string,
    endTimeName: string,
    label?: string,
    allowToday?: boolean
  ): ValidatorFn {
    return (group: AbstractControl): ValidationErrors | null => {
      const start = this.toDateWithTimeOfDay(group.get(startDateName)?.value, group.get(startTimeName)?.value);
      const end = this.toDateWithTimeOfDay(group.get(endDateName)?.value, group.get(endTimeName)?.value);

      const errors: ValidationErrors = {};

      if (allowToday) {
        const now = new Date();
        const today = this.toDateWithTimeOfDay(now, null);
        const startDate = this.toDateWithTimeOfDay(group.get(startDateName)?.value, null);
        const endDate = this.toDateWithTimeOfDay(group.get(endDateName)?.value, null);
        const pastMsg = today
          ? `Date cannot be before ${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(
              2,
              '0'
            )}/${today.getFullYear()}`
          : '';
        if (today && startDate && startDate < today) {
          errors.startDatePast = pastMsg;
        }
        if (today && endDate && endDate < today) {
          errors.endDatePast = pastMsg;
        } else if (end && this.hasParsableTime(group.get(endTimeName)?.value)) {
          // Truncated to the minute so an end time equal to the current minute stays valid - the
          // controls only carry h:mm, so comparing against seconds would reject the current minute.
          const nowToMinute = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
          if (end < nowToMinute) {
            errors.endTimePast = `Time cannot be before ${moment(nowToMinute).format('h:mm A')}`;
          }
        }
      }

      if (start && end && end < start) {
        errors.dateRangeInvalid = label || 'End date cannot be before start date.';
      }

      return Object.keys(errors).length ? errors : null;
    };
  }

  private hasParsableTime(timeValue: unknown): boolean {
    return !!timeValue && this.isTimeValid(timeValue);
  }

  /** private toDateWithTimeOfDay combines a date control value with an "h:mm A" time control value into
   *  a single comparable Date. Returns null when the date is absent or unparseable.
   */
  private toDateWithTimeOfDay(dateValue: unknown, timeValue: unknown): Date | null {
    if (!dateValue) {
      return null;
    }
    const date = new Date(dateValue as string);
    if (isNaN(date.getTime())) {
      return null;
    }
    const minutes = timeValue && this.isTimeValid(timeValue) ? Number(this.convertToMinutes(timeValue)) : NaN;
    const combined = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    combined.setMinutes(Number.isFinite(minutes) ? minutes : 0);
    return combined;
  }

  /** isBeforeBirthDate Validator that checks to see if referenced field is after otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param patientService is the patient Service to use to reference the DOB.
   * @return a JSON object with the validation error or null
   */
  isBeforeBirthDate(patientService: PatientService) {
    return (control: AbstractControl): { dateBeforeBirth: boolean } | null => {
      if (control?.parent && control?.value && patientService?.getPatient()) {
        const birthDate: Date = new Date(patientService.getPatient().Info.DOB);
        const date = new Date(control?.value);
        return date < birthDate ? { dateBeforeBirth: true } : null;
      }
      return null;
    };
  }

  /** isBeforeEncounterStartDate Validator that checks to see if referenced field is after otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param patientService is the patient Service to use to reference the Encounter End Date.
   * @return a JSON object with the validation error or null
   */
  public isBeforeEncounterStartDate(patientService: PatientService): null | object {
    return (control: AbstractControl): { dateBeforeEncounterStart: boolean } | null => {
      if (control.parent && control.value) {
        const pt = patientService.getPatient();
        if (pt) {
          const encEndDate: Date = new Date(pt.Info.EncStartDate);
          const date = new Date(control.value);
          return date < encEndDate ? { dateBeforeEncounterStart: true } : null;
        }
      }
      return null;
    };
  }

  public mandatoryAsyncValidator(errorField: string, formControls: Array<string>): AsyncValidatorFn {
    return (formGroup: AbstractControl): Observable<ValidationErrors | null> => {
      const control1 = formGroup?.get(errorField);

      if (!control1 || control1.disabled) {
        return of(null);
      }

      const value1 = control1?.value?.hasOwnProperty('Name') ? control1?.value?.Name : control1?.value;
      let counter = 0;
      formControls.forEach((control) => {
        const field = formGroup?.get(control);
        const value = field?.value?.hasOwnProperty('Name') ? field?.value?.Name : field?.value;
        if ((!value || value === '') && (value1 || value1 !== '')) {
          counter = 0;
        }

        if ((value || value !== '') && (!value1 || value1 === '')) {
          counter = counter + 1;
        }
      });

      return of({}).pipe(
        delay(1),
        map(() => {
          if (counter > 0 && (!value1 || value1 === '')) {
            control1.setErrors({ required: true });
            return { required: true };
          }

          if (counter === 0 && (value1 || value1 !== '')) {
            control1.setErrors(null);
          }

          return null;
        })
      );
    };
  }

  /** isAfterEncounterEndDate Validator that checks to see if referenced field is after otherdate text value provided.
   *  Requires access to form at runtime so cannot be refactored into generic validation library.
   * @param patientService is the patient Service to use to reference the Encounter End Date.
   * @return a JSON object with the validation error or null
   */
  isAfterEncounterEndDate(patientService: PatientService) {
    return (control: AbstractControl): { dateAfterEncounterEnd: boolean } | null => {
      if (control.parent && control.value) {
        const pt = patientService.getPatient();
        if (pt) {
          const encEndDate: Date = new Date(pt.Info.EncEndDate);
          const date = new Date(control?.value);
          return date > encEndDate ? { dateAfterEncounterEnd: true } : null;
        }
      }
      return null;
    };
  }

  /** noFutureDateValidator Validator that checks to see if date field represents a future date.
   * @return a JSON object with the validation error ({futureDate: true}) or null
   */
  noFutureDateValidator() {
    const now: Date = new Date();
    return (control: AbstractControl): { futureDate: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      const date = new Date(control?.value);
      return date > now ? { futureDate: true } : null;
    };
  }

  /** noPastDateValidator Validator that checks to see if date field represents a past date.
   * @return a JSON object with the validation error ({pastDate: true}) or null
   */
  noPastDateValidator(currentDateCheck?) {
    const now: Date = new Date();
    return (control: AbstractControl): { pastDate: boolean; currentDate?: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      const date = new Date(control?.value);
      return date < now
        ? {
            pastDate: true,
            currentDate: currentDateCheck && date.toLocaleDateString() === now.toLocaleDateString() ? true : false,
          }
        : null;
    };
  }

  /** Month/Year Validator (M/YYYY or M/YY)
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  monthYearValidator() {
    return (
      control: AbstractControl
    ): { invalidMonthYear: boolean; yearTooLow?: boolean } | { yearTooHigh: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let current = '';
      if (control.value) {
        current = control.value;
      }
      // AB#1787288: accept any 4-digit year syntactically (the old regex only matched 19xx/20xx, which
      // rejected legitimate legacy years like 1850 or 2200), then apply the same [1800, 2700) legacy
      // business rule `dateSyntaxValidator()` already enforces for full dates below.
      const match = RegExp('^(1[0-2]|0[1-9]|[0-9])[/]([0-9]{4}|0(?!0)[0-9]|[1-9][0-9])$').exec(current);
      if (!match) {
        return { invalidMonthYear: true };
      }
      const year = this.yearAdjust(Number(match[2]));
      if (year >= 2700) {
        return { yearTooHigh: true };
      }
      if (year < 1800) {
        return { invalidMonthYear: true, yearTooLow: true };
      }
      return null;
    };
  }

  monthYearSyntaxValidator(fieldDisplayName?: string) {
    return (
      control: AbstractControl
    ): { invalidDate?: boolean; yearTooLow?: boolean; yearTooHigh?: boolean; fieldDisplayName?: string } | null => {
      if (!control?.value) {
        return null;
      }

      let current = control?.value.toString().trim();

      // Allow MM/YYYY with / . - space
      if (!RegExp('^[0-9]{1,2}[/ .-]{1}[0-9]{4}$').test(current)) {
        return { invalidDate: true, fieldDisplayName };
      }

      current = current.replace(/ /g, '/').replace(/-/g, '/').replace(/\./g, '/');

      const [monthStr, yearStr] = current.split('/');
      const month = +monthStr;
      const year = +yearStr;

      if (year >= 2700) {
        return { yearTooHigh: true, fieldDisplayName };
      }
      if (year < 1800) {
        return { invalidDate: true, yearTooLow: true, fieldDisplayName };
      }
      if (month < 1 || month > 12) {
        return { invalidDate: true, fieldDisplayName };
      }

      return null;
    };
  }

  /** Date Syntax Validator
   * @returns a JSON object with the validation error ({dateSyntax: true}) or null
   */
  dateSyntaxValidator(fieldDisplayName?: string) {
    return (
      control: AbstractControl
    ):
      | { dateSyntax: boolean; yearTooLow?: boolean; fieldDisplayName?: string }
      | { yearTooHigh: boolean; fieldDisplayName?: string }
      | null => {
      if (!control) {
        return null;
      }
      if (control.value === undefined) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let ok = false;
      let current = '';
      let date = null;
      if (control.value) {
        current = control.value.toLowerCase();
      }

      if (RegExp('(0{3}[0-9])').test(control.value)) {
        return { dateSyntax: true, fieldDisplayName };
      }

      if (current === 't') {
        ok = true;
      }
      if (RegExp('^[t]?[+-]{1}[0-9]*$').test(current)) {
        ok = true;
      }
      if (RegExp('^[a-z]{3,9}[/ .-]?[0-9]*$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{1,2}[/ .-]?[a-z]{3,9}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{1,2}[/]{1}[0-9]{1,2}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{6,8}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{1,2}[/ .-]?[a-z]{3,9}[/ .-]?[0-9]{1,4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[a-z]{3,9}[/ .-]{1}[0-9]{1,2}[/ .-]{1}[0-9]{1,4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{1,2}[/ .-]{1}[0-9]{1,2}[/ .-]{1}[0-9]{1,4}$').test(current)) {
        ok = true;
        const max = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        current = current.replace(/ /g, '/');
        current = current.replace(/-/g, '/');
        current = current.replace(/\./g, '/');
        const parts = current.split('/');
        const day = +parts[1];
        const month = +parts[0];
        const year = this.yearAdjust(+parts[2]);
        if (year % 4 === 0) {
          max[1] = 29;
        }
        if (year % 100 === 0) {
          max[1] = 28;
        }
        if (year % 400 === 0) {
          max[1] = 29;
        }
        if (month < 1 || month > 12) {
          ok = false;
        }
        // AB#1787288: `yearTooLow` is additive alongside the existing `dateSyntax` key (never replaces
        // it), so every pre-existing `hasError('dateSyntax')` consumer app-wide keeps working unchanged;
        // only a caller that also checks the new key gets the more specific message.
        if (year < 1800) {
          return { dateSyntax: true, yearTooLow: true, fieldDisplayName };
        }
        if (year >= 2700) {
          ok = false;
          // errorMsg = 'Must be before 2700';
          return { yearTooHigh: true };
        }
        if (ok) {
          if (day < 1 || day > max[month - 1]) {
            ok = false;
          }
        }
      }
      if (ok) {
        date = new Date(control?.value);
        ok = !(date === 'Invalid Date');
      }
      return ok ? null : { dateSyntax: true };
    };
  }

  /** Adjust year to be 4-digits
   * @param year is the seed-year
   * @returns year number in 4 digits
   */
  yearAdjust(year: number): number {
    if (year < 100) {
      year += 2000;
    }
    return year;
  }

  /** noDuplicateValidator Validator that checks to see there are duplicate entries in the form array.
   * @param keyValue The name of the control on the form to be fetched and analyzed for duplicates.
   * @return a JSON object with the validation error ({duplicates: true}) or null
   */
  noDuplicateValidator(keyValue: string) {
    // If multi select dictionary has duplicate entries it is invalid
    return (control: AbstractControl): { duplicates: boolean } | null => {
      if (control.value && Array.isArray(control.value)) {
        let textTocompare = ',';
        let dFound = false;
        for (const item of control.value) {
          if (item[keyValue]?.OID !== undefined) {
            // Starting compare with a comma means the value will always be comma bound.
            // Using a comma bound search criteria (e.g. ",1,") eliminates false positives (e.g. searching for 1 after 11 has already been found)
            // Concatenating commas might not be the cleanest, but it is definitely the fastest when looping through the array.
            // O(n) is greatly superior to O(n)^2. String compares eliminate O(n)^2 at the cost of some memory while the string is around.

            if (textTocompare.indexOf(',' + item[keyValue]?.OID + ',') > -1) {
              dFound = true;
              break;
            } else {
              if (item[keyValue]?.OID !== '') {
                textTocompare = textTocompare.concat(item[keyValue]?.OID, ',');
              }
            }
          }
        }
        return dFound ? { duplicates: true } : null;
      } else {
        return null;
      }
    };
  }

  /**User field no duplicate validator for multi dictionary */
  userFieldsNoDuplicateValidator(keyValue: string) {
    // If multi select dictionary has duplicate entries it is invalid.
    // Pure on purpose: Angular assigns this validator's result to the control's errors right after it runs, so
    // calling `setErrors()` from inside it (as `checkDuplicateMultiSelectValue` does) changed nothing but
    // re-propagated status through every ancestor group on every validation pass, which on a 1000-field
    // form was the largest single cost of rendering it.
    return (control: AbstractControl, field: FormlyFieldConfig): { duplicates: boolean } | null => {
      const fieldID = field?.templateOptions?.fieldID;
      // During validation the parent's `value` still holds the previous value (a group refreshes after its
      // children), so read the control directly when it is the field's own control.
      const fieldValue = control?.parent?.get(fieldID) === control ? control.value : control?.parent?.value[fieldID];
      return this.hasDuplicateMultiSelectValue(fieldValue, keyValue) ? { duplicates: true } : null;
    };
  }

  /**
   * Whether a multi-select dictionary value holds the same OID more than once.
   * @param fieldValue - the multi-select rows
   * @param keyValue - the row property holding the dictionary item
   * @returns true when a duplicate OID is found
   */
  hasDuplicateMultiSelectValue(fieldValue, keyValue: string): boolean {
    if (!fieldValue || !(fieldValue.length > 0)) {
      return false;
    }
    const seen = new Set<unknown>();
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < fieldValue.length; i++) {
      const oid = fieldValue[i]?.[keyValue]?.OID;
      if (oid !== undefined) {
        if (seen.has(String(oid))) {
          return true;
        }
        seen.add(String(oid));
      }
    }
    return false;
  }

  /**
   * Explicit (outside-validation) duplicate check that also writes the result onto the field's control,
   * keeping any other errors it has. Used by `formly-select`'s `onChange`.
   */
  checkDuplicateMultiSelectValue(control, field, keyValue) {
    let fieldValue = control?.parent?.value[field?.templateOptions?.fieldID];
    if (fieldValue && fieldValue.length > 0) {
      let existingError = { ...field.formControl.errors };
      //delete the duplicates error, to handle formcontrol.valid statement
      delete existingError?.duplicates;
      const dFound = this.hasDuplicateMultiSelectValue(fieldValue, keyValue);
      if (dFound) {
        field.formControl.setErrors({ ...existingError, duplicates: true });
      } else {
        if (existingError !== null && Object.keys(existingError)?.length)
          field.formControl.setErrors({ ...existingError });
        else field.formControl.setErrors(null);
      }
      return dFound ? { duplicates: true } : null;
    } else {
      return null;
    }
  }

  /** completeEntry Validator that checks to see if the control is populated based on other control.
   * @param keyValue The name of the control on the form that if populated, requires control is populated.
   * @return a JSON object with the validation error ({incompleteEntry: true}) or null
   */
  completeEntry(keyValue: string, emptyValue) {
    // control and keyValue are siblings. If the keyValue is populated, the control must be populated.
    return (control: AbstractControl): { incompleteEntry: boolean } | null => {
      if (control.parent) {
        const value = control.parent.get(keyValue).value;
        if (value && value !== '' && value !== emptyValue) {
          // The key value is populated, check the value of the control.
          if (!control.value || control.value === emptyValue) {
            // If the control is null or equal to the "empty value" it is incomplete.
            return { incompleteEntry: true };
          }
        }
      }
      return null;
    };
  }

  /** validUniversalID Validator will return as invalidUniversalID
   * when the Universal ID is invalid.
   * @return a JSON object with the validation error ({invalidUniversalID: true}) or null
   */
  validUniversalID() {
    return (control: AbstractControl): { invalidUniversalID: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null || control.value === undefined) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      const newPatient = control.parent.get('OID').value;
      if (newPatient && newPatient !== '') {
        return null;
      }
      let current = '';
      let startsWith = '';
      let invalidUniversalID = false;
      if (control.value) {
        current = control.value.toUpperCase();
      }
      if (current && current.length >= 2) {
        startsWith = current.slice(0, 2);
      }
      if (startsWith === 'U-' && current.length > 2) {
        invalidUniversalID = true;
      }
      return invalidUniversalID ? { invalidUniversalID: true } : null;
    };
  }

  /** conditionallyRequired Validator will return as conditionallyRequired
   * when the control's parent is not empty and the control is empty.
   * @param fields is an optional parameter to check specific fields for existence of data - so that this can be used in a dependent grid model
   * @param fieldDisplayName is an optional parameter to pass to error
   * @return a JSON object with the validation error ({conditionallyRequired: true}) or null
   */
  conditionallyRequired(fields: string[] = null, fieldDisplayName: string = null) {
    // control and keyValue are siblings. If the keyValue is populated, the control must be populated.
    return (control: AbstractControl): { conditionallyRequired: boolean; fieldDisplayName?: string } | null => {
      let isConditionallyRequired = false;
      if (control?.parent && hasValue(control?.parent) && !hasValue(control)) {
        if (fields) {
          // check the field values
          const fg: UntypedFormGroup = control.parent as UntypedFormGroup;
          // eslint-disable-next-line @typescript-eslint/prefer-for-of
          for (let i = 0; i < fields.length; i++) {
            if (fg.get(fields[i])) {
              if (hasValue(fg.get(fields[i]))) {
                isConditionallyRequired = true;
              }
            }
          }
        } else {
          isConditionallyRequired = true;
        }
      }
      return isConditionallyRequired ? { conditionallyRequired: true, fieldDisplayName } : null;
    };
  }

  /** This is a conditionallyRequired Validator to handle QM Events Conditionally Required validations
   * return as conditionallyRequired when the control's parent is not empty and the control is empty.
   * @return a JSON object with the validation error ({conditionallyRequired: true}) or null
   */
  public qmConditionallyRequired() {
    // control and keyValue are siblings. If the keyValue is populated, the control must be populated.
    return (control: AbstractControl): { conditionallyRequired: boolean } | null => {
      let isConditionallyRequired = false;
      if (control?.parent && hasValue(control?.parent) && !hasValue(control)) {
        /* In case of QM events with/without Physician's rows, Users can manually remove the row data. In those scenarios
          ideally the conditionally required validators should not trigger, however, for QM events, there is a parent and child relationship
        between events and Physician rows where each row has OrigianlIndexValue which has row number and this data is part control.parent
          so even when user  manually removes the row data, this OriginalIndexValue still exists and hasvValue(control.parent) beccomes true
          and returns conditionally required error which will not allow further save of QM event with the removed Empty rows
          This additional check is required to bypass the Validators in that scenario*/
        if (
          control?.parent?.value?.DateOfEvent === '' &&
          control?.parent?.value?.Event?.OID === 0 &&
          control?.parent?.value?.Physician?.value?.OID === 0 &&
          control?.parent?.value?.ServiceCommittee?.value?.OID === 0
        ) {
          if (control?.parent?.value.Physicians.length > 1) {
            for (let i = 0; i < control?.parent?.value?.Physicians?.length; i++) {
              if (
                control?.parent?.value?.Physicians[i]?.Physician?.value?.OID === 0 &&
                control?.parent?.value?.Physicians[i]?.ServiceCommittee.value.OID === 0
              ) {
                isConditionallyRequired = false;
              }
            }
          }
        } else {
          isConditionallyRequired = true;
        }
      }
      return isConditionallyRequired ? { conditionallyRequired: true } : null;
    };
  }

  /** completeOtherEntry Validator that checks to see if the desired control is populated.
   * @param otherValue The name of the control on the form that must be populated if control is populated.
   * @return a JSON object with the validation error ({incompleteOtherEntry: true}) or null
   */
  completeOtherEntry(otherValue: string, emptyValue: string = '') {
    // control and otherValue are siblings. If the control value is populated, the otherValue must also be populated.
    return (control: AbstractControl): { incompleteOtherEntry: boolean } | null => {
      if (
        control?.parent &&
        control?.value &&
        control?.value !== '' &&
        JSON.stringify(control?.value) !== JSON.stringify(emptyValue)
      ) {
        // The control is populated, check the value of the otherValue.
        const value = control?.parent?.get(otherValue)?.value;
        if (!value || JSON.stringify(value) === JSON.stringify(emptyValue)) {
          // If the otherValue is null or equal to the "empty value" it is incomplete.
          return { incompleteOtherEntry: true };
        }
      }
      return null;
    };
  }

  /** validateURL Validator checks for a valid URL.
   * @return string
   */
  validateURL() {
    const urlPattern =
      /^((http|https):\/\/)[-a-zA-Z0-9@:%._\+~#?&//=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%._\+~#?&//=]*)$/;
    return (control: AbstractControl): { [key: string]: boolean } | null => {
      if (!control.value) {
        return null;
      }

      const isValid = urlPattern.test(control.value);
      return isValid ? null : { invalidUrl: true };
    };
  }
  /** noInvalidCacheCharacters Validator checks to see characters deemed invalid by Cache (~, \, ^) are in string.
   * @return a JSON object with the validation error ({invalidCacheCharacters: true}) or null
   */
  noInvalidCacheCharacters() {
    return (control: AbstractControl): { invalidCacheCharacters: string } | null => {
      const chars = [];
      let message = '';
      const val = control.value;
      // Error message needs to return the specific characters in question.
      if (val && typeof val === 'string') {
        if (val.indexOf('^') >= 0) {
          chars.push('^');
        }
        if (val.indexOf('~') >= 0) {
          chars.push('~');
        }
        if (val.indexOf('\\') >= 0) {
          chars.push('\\');
        }

        if (chars.length === 1) {
          message = chars[0];
        } else if (chars.length === 2) {
          message = chars[0] + ' or ' + chars[1];
        } else if (chars.length === 3) {
          message = chars[0] + ', ' + chars[1] + ', or ' + chars[2];
        }
      }
      return message.length > 0 ? { invalidCacheCharacters: message } : null;
    };
  }
  /** noInvalidGroupNameCharacters Validator checks to see if a rule Group Name contains @, =, \, ^, ` or ~.
   * Reuses the `invalidCacheCharacters` error key so `Utilities.validationError` surfaces "Cannot contain ...".
   * @return a JSON object with the validation error ({invalidCacheCharacters: string}) or null
   */
  noInvalidGroupNameCharacters(): ValidatorFn {
    return (control: AbstractControl): { invalidCacheCharacters: string } | null => {
      const val = control.value;
      if (typeof val !== 'string') {
        return null;
      }
      const found = ['@', '=', '\\', '^', '`', '~'].filter((char) => val.includes(char));
      if (!found.length) {
        return null;
      }
      const message =
        found.length === 1
          ? found[0]
          : found.length === 2
            ? `${found[0]} or ${found[1]}`
            : `${found.slice(0, -1).join(', ')}, or ${found[found.length - 1]}`;
      return { invalidCacheCharacters: message };
    };
  }

  /** The characters a definition name may not contain: Cache's own `^ ~ \` delimiters, which
   * `noInvalidCacheCharacters` already rejected on this field, plus the rest of the path-reserved set
   * `/ : * ? < > | "` — a definition name reaches the filesystem through document/export naming,
   * where these are illegal.
   *
   * `^ ~ \` lead deliberately: the message lists the characters in this order, and keeping them first
   * means an existing name's wording (`Cannot contain ^, ~, or \`) is unchanged by the additions.
   */
  public static readonly invalidFormNameCharacters: ReadonlyArray<string> = [
    '^',
    '~',
    '\\',
    '/',
    ':',
    '*',
    '?',
    '<',
    '>',
    '|',
    '"',
  ];

  /** noInvalidFormNameCharacters Validator checks a definition name (Focus Study / RDE / Medical Records /
   * User Fields) for the characters above, on create, edit and duplicate alike.
   * Reuses the `invalidCacheCharacters` error key so the existing "Cannot contain ..." message and the
   * commit gates that read it keep working unchanged.
   * @return a JSON object with the validation error ({invalidCacheCharacters: string}) or null
   */
  noInvalidFormNameCharacters(): ValidatorFn {
    return (control: AbstractControl): { invalidCacheCharacters: string } | null => {
      const val = control.value;
      if (typeof val !== 'string') {
        return null;
      }
      const found = CMValidators.invalidFormNameCharacters.filter((char) => val.includes(char));
      if (!found.length) {
        return null;
      }
      const message =
        found.length === 1
          ? found[0]
          : found.length === 2
            ? `${found[0]} or ${found[1]}`
            : `${found.slice(0, -1).join(', ')}, or ${found[found.length - 1]}`;
      return { invalidCacheCharacters: message };
    };
  }
  /** noInvalidFieldNameCharacters Validator checks to see if Field (Criteria) names contain a backtick,
   * tilde, backslash, pipe or caret; all cause downstream lookup/delimiter failures.
   * @return a JSON object with the validation error ({invalidFieldNameCharacter: string}) or null
   */
  noInvalidFieldNameCharacters(): ValidatorFn {
    return (control: AbstractControl): { invalidFieldNameCharacter: string } | null => {
      const val = control.value;
      if (typeof val !== 'string') {
        return null;
      }
      const found = ['`', '~', '\\', '|', '^'].filter((char) => val.includes(char));
      if (!found.length) {
        return null;
      }
      const message = found.length === 1 ? found[0] : `${found.slice(0, -1).join(', ')} or ${found[found.length - 1]}`;
      return { invalidFieldNameCharacter: message };
    };
  }

  /** The server prefixes a deactivated field's name (Criteria) with this on save; it is not part of the
   * name the user typed and must not count toward the name's length. */
  public static readonly deactivatedFieldNamePrefix = 'deact - ';

  /** The length of a field name, excluding a leading `deact - ` (case-insensitive). */
  public static fieldNameLength(value: unknown): number {
    const name = typeof value === 'string' ? value : '';
    const prefix = CMValidators.deactivatedFieldNamePrefix;
    return name.toLowerCase().startsWith(prefix) ? name.length - prefix.length : name.length;
  }

  /** The `maxlength` to put on a field-name input: `max`, plus room for a `deact - ` prefix already on it. */
  public static fieldNameInputMaxLength(value: unknown, max: number): number {
    const name = typeof value === 'string' ? value : '';
    return max + (name.length - CMValidators.fieldNameLength(name));
  }

  /** fieldNameMaxLength Validator is `Validators.maxLength` for a field (Criteria) name, ignoring the
   * server's `deact - ` prefix — a deactivated 80-character name reopened as `deact - <80 chars>` stays valid.
   * @return a JSON object with the validation error ({maxlength: {requiredLength, actualLength}}) or null
   */
  fieldNameMaxLength(max: number): ValidatorFn {
    return (control: AbstractControl): { maxlength: { requiredLength: number; actualLength: number } } | null => {
      const actualLength = CMValidators.fieldNameLength(control.value);
      return actualLength > max ? { maxlength: { requiredLength: max, actualLength } } : null;
    };
  }

  public noWhitespaceValidator() {
    return (control: AbstractControl): { whitespace: boolean } | null => {
      const isWhitespace = control.value !== '' && (control.value || '').trim().length === 0;
      return isWhitespace ? { whitespace: true } : null;
    };
  }

  public static noInvalidCacheCharactersErrMsg(message: string): string {
    return `Cannot contain ${message}`;
  }

  /** validateTime is a time validator required by all Time Controls. */
  validateTime() {
    return (control: AbstractControl): { invalidTime: boolean } | null => {
      return !this.isTimeValid(control.value) ? { invalidTime: true } : null;
    };
  }

  /** private method isTimeValid is the value validator for time controls.
   * @return boolean value, true if valid, false otherwise.
   */
  private isTimeValid(value) {
    // method will determine if the time entered in the control is a valid time, and if it is not we'll clear the value
    // and display a toast message.
    if (value) {
      if (value === null) {
        return true;
      }
      let invalid = false;
      let hours = '';
      let minutes = '';
      let ampm = '';
      let minnum: number = null;
      let hournum: number = null;
      let thevalue = value.replace(/ /g, '').toUpperCase();

      if (thevalue === 'N') {
        return true;
      }

      if (Number(thevalue) === 0) {
        return true;
      }

      if (thevalue.includes('P')) {
        ampm = 'PM';
        thevalue = thevalue.substring(0, thevalue.indexOf('P'));
      }
      if (thevalue.includes('A')) {
        ampm = 'AM';
        thevalue = thevalue.substring(0, thevalue.indexOf('A'));
      }
      if (thevalue.includes(':')) {
        hours = thevalue.split(':')[0];
        minutes = thevalue.split(':')[1];
      } else {
        if (thevalue.length < 3) {
          hours = thevalue;
          if (hours === '') {
            hours = null;
            invalid = true;
          }
          minutes = '0';
        }
        if (thevalue.length === 3) {
          hours = thevalue.substring(0, 1);
          minutes = thevalue.substring(1, 3);
        } else if (thevalue.length === 4) {
          hours = thevalue.substring(0, 2);
          minutes = thevalue.substring(2, 4);
        }
      }
      // parsing into hours minutes and ampm done.  Translate to numbers.
      // parsing into hours minutes and ampm done.  Translate to numbers.
      if (minutes === '' && hours === '') {
        minnum = null;
        hours = null;
      } else {
        if (!Number.isNaN(Number(minutes))) {
          minnum = Number(minutes);
        }
        if (!Number.isNaN(Number(hours))) {
          hournum = Number(hours);
        }
      }

      if (!ampm) {
        if (hournum > 12 && hournum < 24) {
          ampm = 'PM';
          hournum = hournum - 12;
        } else if (hournum >= 0 && hournum < 12) {
          ampm = 'AM';
        } else if (hournum === 12) {
          ampm = 'PM';
        }
      }

      if (hournum === null || hournum < 0 || hournum > 12) {
        invalid = true;
      }
      if (ampm !== 'AM' && ampm !== 'PM') {
        invalid = true;
      }
      if (minnum === null || minnum < 0 || minnum > 59) {
        invalid = true;
      }
      if (hournum === 0 && ampm === 'PM') {
        invalid = true;
      }

      if (invalid) {
        return false;
      }

      const mom = moment('01012019 ' + hours + ':' + minutes + ' ' + ampm, 'MMDDYYYY hh:mm A');
      thevalue = mom.format('h:mm A');
      if (thevalue === 'Invalid date') {
        return false;
      }
    }
    return true;
  }

  /** Event Number Duplicate function is an asynchronous validator function
   * @param service takes the Risk Event Service for checking for event number duplicates
   * @return an Async Validator Function
   */
  eventNumberDuplicate(service: RiskEventService): AsyncValidatorFn {
    return (control: AbstractControl): Promise<ValidationErrors | null> => {
      const eventNo: string = control.value;
      const OID = control.parent.get('OID').value;

      return new Promise((resolve) => {
        if (control.value === '') {
          resolve(null);
        } else {
          service.isRiskManagementIncidentUnique(OID, eventNo).subscribe((res) => {
            return res ? resolve({ duplicate: true }) : resolve(null);
          });
        }
      });
    };
  }

  /** nameValidator Validator that checks to see if name has a , between words.
   * @return a JSON object with the validation error or null
   */
  nameValidator() {
    return (control: AbstractControl): { invalidName: boolean } | null => {
      if (!control) {
        return null;
      }
      const name = control.value;
      if (name === null || name === undefined) {
        return null;
      }
      if (name === '') {
        return null;
      }
      // Name Format 'LastName,FirstName' - allow for any characters (outside Cache invalid characters)
      // First Group: Matches at least one non-whitespace character, ends with comma
      // Second Group: First Character must not be white space, then matches any character between 1 - unlimited
      //  Note: Multiple commas allowed in legacy - carrying this over to Angular
      const regex = /^(.*\S.*\,)([^\s]+(\s+[^\s]+)*)/;
      if (regex.test(name)) {
        return null;
      }
      return { invalidName: true };
    };
  }

  /** nameFirstLastValidator — Name Format 'LastName,FirstName' - mirrors legacy's ValidateField.Name()
   * (ControlFunctions/validate.vb:192): must start with a letter, and the character immediately
   * after the comma must also be a letter. Multiple commas are still allowed (the trailing `.*`
   * can contain more commas), matching legacy's own leniency there.
   * @return a JSON object with the validation error or null
   */
  nameFirstLastValidator() {
    return (control: AbstractControl): { invalidName: boolean } | null => {
      if (!control) {
        return null;
      }
      const name = control.value;
      if (name === null || name === undefined) {
        return null;
      }
      if (name === '') {
        return null;
      }
      const regex = /^[A-Za-z].*,[A-Za-z].*$/;
      if (regex.test(name)) {
        return null;
      }
      return { invalidName: true };
    };
  }

  /** noCommaValidator — the value may never contain a comma. Used by Role names
   * (ValidateField.RoleName(), ControlFunctions/validate.vb:208-227) — the comma is what legacy
   * uses to tell a Role name apart from a User name, which requires one.
   * @return a JSON object with the validation error or null
   */
  noCommaValidator() {
    return (control: AbstractControl): { commaNotAllowed: boolean } | null => {
      if (!control) {
        return null;
      }
      const name = control.value;
      if (name === null || name === undefined || name === '') {
        return null;
      }
      return name.includes(',') ? { commaNotAllowed: true } : null;
    };
  }

  /** Zip Code Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  zipCodeValidator() {
    return (control: AbstractControl): { invalidZip: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null || control.value === undefined) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let ok = false;
      let current = '';
      if (control.value) {
        current = control.value;
      }
      if (RegExp('^[0-9]{5}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{9}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{5}-[0-9]{4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^00000(|-0000)$').test(current)) {
        ok = false;
      }

      return ok ? null : { invalidZip: true };
    };
  }

  /** SSN Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  ssnValidator() {
    return (control: AbstractControl): { invalidSSN: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let ok = false;
      let current = '';
      if (control.value) {
        current = control.value;
      }
      if (control.value === '<Blocked>') {
        ok = true;
      }
      if (RegExp('^[0-9]{9}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{3}-[0-9]{2}-[0-9]{4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{3} [0-9]{2} [0-9]{4}$').test(current)) {
        ok = true;
      }

      return ok ? null : { invalidSSN: true };
    };
  }

  /** Email Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  emailValidator() {
    return (control: AbstractControl): { invalidEmail: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null || control.value === undefined) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let ok = false;
      let current = '';
      const regex = /^([a-zA-Z0-9_\-\.]+)@([a-zA-Z0-9_\-\.]+)\.([a-zA-Z]{2,7})$/;
      if (control.value) {
        current = control.value;
      }
      if (regex.test(current)) {
        ok = true;
      }

      return ok ? null : { invalidEmail: true };
    };
  }

  /** Phone Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  phoneValidator() {
    return (control: AbstractControl): { invalidPhone: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null || control.value === undefined) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      let ok = false;
      let current = '';
      if (control.value) {
        current = control.value;
      }
      if (RegExp('^[0-9]{10}$').test(current)) {
        ok = true;
      }
      if (RegExp('^[0-9]{3}-[0-9]{3}-[0-9]{4}$').test(current)) {
        ok = true;
      }
      if (RegExp('^\\([0-9]{3}\\)[0-9]{3}-[0-9]{4}$').test(current)) {
        ok = true;
      }
      return ok ? null : { invalidPhone: true };
    };
  }
  /** Weight Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   */
  weightValidator() {
    return (control: AbstractControl): { invalidWeight: boolean } | null => {
      if (!control?.value) {
        return null;
      }
      let ok = false;
      let current = '';
      let lbs: number;
      let ozs: number;
      current = control?.value;
      if (RegExp('^\\d{3,5}$').test(current)) {
        // Input entered as grams nnn or nnnn
        ok = true;
      } else if (RegExp('^\\d+,\\d+$').test(current)) {
        // input entered as lbs,oz, then need further validation
        let inpVals: string[];
        ok = true;
        inpVals = current?.split(',');
        lbs = Number(inpVals[0]?.toString());
        ozs = Number(inpVals[1]?.toString());
        if (Number.isNaN(lbs) || lbs > 29) {
          ok = false;
        }
        if (Number.isNaN(ozs) || ozs > 15) {
          ok = false;
        }
      }
      return ok ? null : { invalidWeight: true };
    };
  }

  /** rowRequired Validator that checks to see there is at least one row in a grid.
   * @return a JSON object with the validation error ({requiredmissing: true}) or null
   */
  rowRequired() {
    return (control: AbstractControl): { rowRequired: boolean } | null => {
      if (control.value) {
        for (const item of control.value) {
          if (!isEmpty(item)) {
            return null;
          }
        }
      }
      return { rowRequired: true };
    };
  }

  /** gridFieldRequired Validator that checks to see there is at least one row in a grid with a specific value on a field in that row.
   * Must be run on the FormArray level, it sets the child field that is missing but marked required.
   * @return a JSON object with the validation error ({required: true}) or null
   */
  gridFieldRequired(field: string, fieldDisplayName?: string) {
    return (control: AbstractControl): { gridFieldRequired: boolean; fieldDisplayName: string } | null => {
      const fgArray: UntypedFormArray = control as UntypedFormArray;
      for (let i = 0; i < fgArray.length; i++) {
        const fg: UntypedFormGroup = fgArray.controls[i] as UntypedFormGroup;
        const fControl = fg.get(field);
        if (fControl) {
          if (hasValue(fControl)) {
            return null;
          }
        }
      }
      return { gridFieldRequired: true, fieldDisplayName };
    };
  }

  /** gridFieldAllRequired Validator that checks to see that all values for a required field in a grid are filled in.
   * Must be run on the FormArray level, it sets the child field that is missing but marked required.
   * @return a JSON object with the validation error ({required: true}) or null
   */
  gridFieldAllRequired(field: string) {
    return (control: AbstractControl): { gridFieldAllRequired: boolean } | null => {
      const fgArray: UntypedFormArray = control as UntypedFormArray;
      for (let i = 0; i < fgArray.length; i++) {
        if (
          fgArray.length === 1 ||
          (i < fgArray.length - 1 && fgArray.controls[i].get(field).hasError('conditionallyRequired'))
        ) {
          return { gridFieldAllRequired: true };
        }
      }
      return null;
    };
  }

  /** gridFieldConditionallyRequired Validator checks for a conditionally required field on the grid level.
   * Must be run on the FormArray level
   * @param field string is the field to check in the array for conditionally requiredness
   * @param label is the label for the error message, optional..
   * @param fields optionally contains an array of strings which indicate the fields specific to check on a parent row of a dependent grid.
   * @return a JSON object with the validation error ({conditionallyRequired: true}) or null
   */
  gridFieldConditionallyRequired(field: string, label: string = '', fields: string[] = null) {
    return (control: AbstractControl): { conditionallyRequired: string } | null => {
      const fgArray: UntypedFormArray = control as UntypedFormArray;
      for (let i = 0; i < fgArray.length; i++) {
        if (hasValue(fgArray.controls[i])) {
          if (!hasValue(fgArray.controls[i].get(field))) {
            let hasError = false;
            if (fields) {
              const fg = fgArray.controls[i];
              for (const _field of fields) {
                if (fg.get(_field)) {
                  if (hasValue(fg.get(_field))) {
                    hasError = true;
                  }
                }
              }
            } else {
              hasError = true;
            }

            if (hasError) {
              return label
                ? { conditionallyRequired: label + ' is required when the row has data.' }
                : { conditionallyRequired: field + ' is required when the row has data.' };
            }
          }
        }
      }
      return null;
    };
  }

  /** conditionalGridFieldValueRequired Validator that checks to see that if the grid has values, then at least one row
   * must have specific a specific value in a specific field.
   * Must be run on the FormArray level, it sets the child field that is missing but marked required.
   * @return a JSON object with the validation error ({required: true}) or null
   */
  conditionalGridFieldValueRequired(field: string, value: string, isDictionary: boolean) {
    return (control: AbstractControl): { conditionalGridFieldValueRequired: boolean } | null => {
      const fgArray: UntypedFormArray = control as UntypedFormArray;
      if (!fgArray || (fgArray && fgArray.length === 0) || !hasValue(fgArray)) {
        return null;
      }
      for (let i = 0; i < fgArray.length; i++) {
        if (fgArray.length === 1 || i < fgArray.length - 1) {
          const fControl = fgArray.controls[i].get(field);
          if (isDictionary) {
            if (fControl?.value?.Name === value) {
              return null;
            }
          } else {
            if (fControl?.value === value) {
              return null;
            }
          }
        }
      }
      return { conditionalGridFieldValueRequired: true };
    };
  }

  /** noGridFieldValueDuplicate Validator that checks to see that if the grid has values, then at least one row
   * must have specific a specific value in a specific field.
   * Must be run on the FormArray level, it sets the child field that is missing but marked required.
   * @return a JSON object with the validation error ({required: true}) or null
   */
  noGridFieldValueDuplicate(field: string, value: string, isDictionary: boolean) {
    return (control: AbstractControl): { noGridFieldValueDuplicate: boolean; value: string } | null => {
      const fgArray: UntypedFormArray = control as UntypedFormArray;
      if (!fgArray || (fgArray && fgArray.length === 0) || !hasValue(fgArray)) {
        return null;
      }
      for (let i = 0; i < fgArray.length; i++) {
        if (fgArray.length === 1 || i < fgArray.length - 1) {
          const fControl = fgArray.controls[i].get(field);
          for (let j = 0; j < fgArray.length; j++) {
            if (i !== j) {
              const fControl2 = fgArray.controls[j].get(field);
              if (isDictionary) {
                if (fControl?.value?.Name === value && fControl2?.value?.Name === value) {
                  return { noGridFieldValueDuplicate: true, value };
                }
              } else {
                if (fControl?.value === value && fControl2?.value === value) {
                  return { noGridFieldValueDuplicate: true, value };
                }
              }
            }
          }
        }
      }
      return null;
    };
  }

  /** Integer Validator
   * @returns a JSON object with the validation error ({integer: true}) or null
   */
  public integer(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { integer: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { integer: true };
      }

      if (!RegExp('^[-+]?\\d+$').test(control.value)) {
        return { integer: true };
      }
      // JT 20200317 if we get here, cool.  no errors in the integer validation.
      return null;
    };
  }

  /** Currency Validator
   * @returns a JSON object with the validation error ({currency: true}) or null
   */
  public currency(maxLength?: number, min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { currency: boolean; message?: string } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }
      if (isNaN(Number(control.value.replace(/,/g, '')))) {
        return { currency: true, message: 'Invalid currency format' };
      }
      if (min !== undefined) {
        if (Number(control.value.replace(/,/g, '')) < min) {
          return { currency: true, message: 'Amount should be more than {min}' };
        }
      }
      if (max !== undefined) {
        if (Number(control.value.replace(/,/g, '')) > max) {
          return { currency: true, message: 'Amount should be less than {max}' };
        }
      }

      if (control.value !== undefined && !RegExp('^-?[0-9]{1,3}(?:,?[0-9]{3})*.[0-9]{2}$').test(control.value)) {
        return { currency: true, message: 'Invalid currency format' };
      }
      if (maxLength !== undefined) {
        const valueWithoutDecimal = control.value.replace(/,/g, '').split('.')[0];
        if (valueWithoutDecimal.length > maxLength) {
          return { currency: true, message: `Cannot exceed ${maxLength} characters.` };
        }
      }
      // JT 20200317 if we get here, cool.  no errors in the integer validation.
      return null;
    };
  }

  public decimalValidator(): ValidationFnReturnType {
    return (control: AbstractControl) => {
      const value = control.value;
      const isValid = /^[0-9]*\.?[0-9]*$/.test(value);
      return isValid ? null : { message: 'Enter a Positive Number' };
    };
  }

  /**
   * nonNegativeInteger - validate non negative integer
   * @param min
   * @param max
   * @returns
   */
  public nonNegativeInteger(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { invalidNonNegativeInteger: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { invalidNonNegativeInteger: true };
      }

      if (!RegExp('^(\\+?\\d+|-?0+)$').test(control.value)) {
        return { invalidNonNegativeInteger: true };
      }

      return null;
    };
  }

  /**
   * nonNegativeNumeric - validate non  negative numeric
   * @param min
   * @param max
   * @returns
   */
  public nonNegativeNumeric(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { invalidNonNegativeNumeric: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { invalidNonNegativeNumeric: true };
      }

      if (!RegExp('^(\\+?\\d*\\.?\\d+)$').test(control.value)) {
        return { invalidNonNegativeNumeric: true };
      }

      return null;
    };
  }

  /**
   * positiveInteger - validate positive Integer
   * @param min
   * @param max
   * @returns
   */
  public positiveInteger(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { invalidPositiveInteger: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { invalidPositiveInteger: true };
      }

      if (control.value !== undefined && !RegExp('^\\+?[1-9]\\d*$').test(control.value)) {
        return { invalidPositiveInteger: true };
      }

      return null;
    };
  }

  public positiveNumeric(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { invalidPositiveNumeric: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { invalidPositiveNumeric: true };
      }

      if (Number(control.value) === 0) {
        return { invalidPositiveNumeric: true };
      }
      // above if block handle the exclude 0 condition
      if (!RegExp('^(\\+?\\d*\\.?\\d+)$').test(control.value)) {
        return { invalidPositiveNumeric: true };
      }

      return null;
    };
  }

  /**
   * validate number
   * @param min
   * @param max
   * @returns
   */
  public validNumber(min?: number, max?: number): ValidationFnReturnType {
    return (control: AbstractControl): { invalidNumber: boolean } | null => {
      if (this.isNullControlValue(control)) {
        return null;
      }

      if (this.isInvalidNumber(control, min, max)) {
        return { invalidNumber: true };
      }

      if (control.value !== undefined && !RegExp('^[+-]?\\d*\\.?\\d+$').test(control.value)) {
        return { invalidNumber: true };
      }

      return null;
    };
  }

  /**
   * check if the control have null or empty string
   * @param control
   * @returns
   */
  private isNullControlValue(control: AbstractControl): boolean {
    if (!control) {
      return true;
    }
    if (control.value === null || control.value === undefined) {
      return true;
    }
    if (control.value === '') {
      return true;
    }

    return false;
  }

  /**
   *check if the input is number and is in the range of max and min
   * @param control
   * @param min
   * @param max
   * @returns
   */
  private isInvalidNumber(control: AbstractControl, min: number, max: number): boolean {
    if (isNaN(Number(control.value)) && control.value !== undefined) {
      return true;
    }
    if (min !== undefined) {
      if (Number(control.value) < min) {
        return true;
      }
    }
    if (max !== undefined) {
      if (Number(control.value) > max) {
        return true;
      }
    }

    return false;
  }

  /** custom validator for Patient Registration ID Grid Facility Conditionally Required field */
  /** When the control's parent is not empty and the control's parent's PatientIDType is equal
   * to an id that requires a facility then return conditionally required.
   * @param hasFacility is an array of OID's and their values of true or false whether the field requires a facility.
   * @return a JSON object with the validation error ({conditionallyRequired: true}) or null
   */
  ptRegFacilityConditionallyRequired(hasFacility: UIUXHasFacility[]) {
    // control and keyValue are siblings. If the keyValue is populated, the control must be populated.
    return (control: AbstractControl): { conditionallyRequired: boolean } | null => {
      let isConditionallyRequired = false;
      if (control.parent && hasFacility !== undefined) {
        if (hasValue(control.parent)) {
          if (!hasValue(control)) {
            if (control.parent.get('PatientIDType')?.value?.OID) {
              let facility = hasFacility.find((fc) => fc.OID === control.parent.get('PatientIDType').value.OID);
              if (facility?.YN) {
                isConditionallyRequired = true;
              }
            }
          }
        }
      }
      return isConditionallyRequired ? { conditionallyRequired: true } : null;
    };
  }

  /** custom validator for Patient Registration ID Grid to search for duplicate ID Types */
  ptRegIDGridDups() {
    return (control: AbstractControl): { duplicate: boolean } | null => {
      let cnt = 0;
      if (!hasValue(control)) {
        return null;
      }
      if (control.parent) {
        const fg: UntypedFormGroup = control.parent as UntypedFormGroup;
        const fa: UntypedFormArray = fg.parent as UntypedFormArray;
        if (fa) {
          for (let i = 0; i < fa.length; i++) {
            if (fa.controls[i].get('PatientIDType').value && control.value) {
              if (fa.controls[i].get('PatientIDType').value.OID.toString() === control.value.OID.toString()) {
                if (fa.controls[i].get('Facility').value && fg.get('Facility').value) {
                  if (fa.controls[i].get('Facility').value.OID.toString() === fg.get('Facility').value.OID.toString()) {
                    cnt++;
                  }
                } else {
                  cnt++;
                }
              }
            }
            if (cnt >= 2) {
              return { duplicate: true };
            }
          }
        }
      }
      return null;
    };
  }

  /** hexCode Validator
   * @returns a JSON object with the validation error ({hexcode: 'Invalid Hex Code'}) or null
   */
  hexCode() {
    return (control: AbstractControl): { hexcode: string } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null) {
        return null;
      }
      if (control.value === '') {
        return null;
      }

      if (!/^#[0-9A-F]{6}$/i.test(control.value)) {
        return { hexcode: 'Invalid hexadecimal color code' };
      }
      // JT 20200317 if we get here, cool.  no errors in the hex code validation.
      return null;
    };
  }

  /** Validator for duplicate dashboard name
   * @param dashboardService is the Dashboard Service
   */
  noDuplicateDashboardName(dashboardService: DashboardService) {
    return (control: AbstractControl): { duplicateDashboardName: boolean } | null => {
      if (!control) {
        return null;
      }
      if (control.value === null || control.value === undefined) {
        return null;
      }
      if (control.value === '') {
        return null;
      }
      const selectedName = dashboardService.selectedDashboard.Name;
      const result = dashboardService.dashboards.find((d) => d.Name === control.value);
      // Get changing dashboard oid: null = Editing current dashboard, 0 = Adding new dashboard
      const changingDasbhoardOid = dashboardService.changeDashboardOid?.getValue();
      // Return duplicate dashboard name validation error if name is equal to an existing name in database AND NOT editing currently selected dashboard
      return !result || (result?.Name === selectedName && changingDasbhoardOid === null)
        ? null
        : { duplicateDashboardName: true };
    };
  }

  monthRangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
    const start = group.get('startMonth')?.value;
    const end = group.get('endMonth')?.value;

    if (!start || !end) {
      return null;
    }

    // Expect MM/YYYY
    const [sm, sy] = start.split('/').map(Number);
    const [em, ey] = end.split('/').map(Number);

    if (!sm || !sy || !em || !ey) {
      return { invalidMonthFormat: true };
    }

    const startValue = sy * 12 + sm;
    const endValue = ey * 12 + em;

    return endValue < startValue ? { invalidMonthRange: true } : null;
  };

  maxTwelveMonthRangeWhenComparisonValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const startMonth = control.get('startMonth')?.value;
    const endMonth = control.get('endMonth')?.value;
    const profileTypeControl = control.get('profileType');
    const comparisonYears = control.get('numberOfComparisonYears')?.value;

    if (!startMonth || !endMonth) {
      return null;
    }

    // Only validate when numberOfComparisonYears has a value (not empty/null)
    if (comparisonYears == null || comparisonYears === '') {
      return null;
    }

    // Only check profileType constraint if the form has that field (profile tab)
    if (profileTypeControl && profileTypeControl.value !== 'Total') {
      return null;
    }

    const startIndex = this.toMonthIndex(startMonth);
    const endIndex = this.toMonthIndex(endMonth);

    if (startIndex == null || endIndex == null) {
      return null;
    }

    const totalMonths = endIndex - startIndex;

    // Check if range is >= 12 months (inclusive)
    // totalMonths is the difference, so we need to add 1 for inclusive count
    if (totalMonths >= 12) {
      return {
        maxRangeExceededWithComparison: true,
      };
    }

    return null;
  };

  /** encounterTypesValidator Validator that checks the value is a comma-separated list of only the codes
   * allowed for this report/field (from its dictionary-driven Values[0].Name, e.g. "I,O,E,S,P") and is not empty.
   * @param validCsv comma-separated list of allowed codes, sourced from the field's ValidationCode="Enc Types" Values entry.
   * @return a JSON object with the validation error ({encounterTypes: {message}}) or null
   */
  encounterTypesValidator(validCsv: string) {
    const validCodes = (validCsv ?? '')
      .split(',')
      .map((v) => v.trim().toUpperCase())
      .filter((v) => v);
    const message =
      validCodes.length > 1
        ? `Enter ${validCodes.slice(0, -1).join(', ')}, or ${validCodes[validCodes.length - 1]} separated by commas.`
        : `Enter ${validCodes[0] ?? ''} separated by commas.`;

    return (control: AbstractControl): { encounterTypes: { message: string } } | null => {
      const raw = (control?.value ?? '').toString().trim();
      // Blank is not an error — it gets auto-filled with the report's default codes at compile/schedule time.
      if (!raw) {
        return null;
      }
      const entered = raw.split(',').map((v: string) => v.trim().toUpperCase());
      const hasInvalid = entered.some((v: string) => !v || !validCodes.includes(v));
      return hasInvalid ? { encounterTypes: { message } } : null;
    };
  }

  toMonthIndex(value: string): number | null {
    if (!value) return null;

    const [month, year] = value.split('/').map(Number);

    if (!month || !year) return null;

    return year * 12 + (month - 1);
  }
}
