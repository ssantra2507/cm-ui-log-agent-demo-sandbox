/* eslint-disable prefer-arrow/prefer-arrow-functions */
import { ElementRef, Injectable } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import escapeStringRegexp from 'escape-string-regexp';
import moment from 'moment';
import { BaseFieldTypes, DictTerm, RuleAction, UserFormFieldData, UserFormForm } from 'projects/cm-midas-api';
import { Subscription, timer } from 'rxjs';
import { MidasUser } from 'src/cm-model/public-api';
import { SortEvent } from 'primeng/api';
import { MessageAction, MessageButtonType } from '../modal/message/message.component';

export interface ModalResponseButton {
  text?: string;
  value?: string;
  buttonType?: MessageButtonType;
  action?: MessageAction;
  icon?: string;
}

type Nullable<T> = { [P in keyof T]?: T[P] };

type NullableOptional<T> = Nullable<T>;

export class ModalOptions<T> {
  initialState: NullableOptional<T>;
  animated: boolean;
  keyboard: boolean;
  backdrop: boolean;
  ignoreBackdropClick: boolean;
  class: string;
}

/** Max width constant for ipad for resolution below 900px */
export const MAX_WINDOW_WIDTH_IPAD: number = 900;

/** Export class Utilities. Contains generic helper functions for use on Care Management forms. */
@Injectable()
export class Utilities {
  /** Clear Empty
   * @param arrayObj is the array object to remove entries from
   */
  clearEmpty(arrayObj: unknown[], clearAll: boolean = false) {
    if (arrayObj) {
      const lengths = clearAll ? arrayObj.length : arrayObj.length - 1;
      for (let i = lengths; i >= 0; i--) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        if (isEmpty(arrayObj[i])) {
          arrayObj.splice(i, 1);
        }
      }
    }
  }

  /**
   * Base web path that relative User Fields images (`../clientimages/...`) resolve onto, derived from the
   * `FOCUS STUDY WEB PATH` site parameter by dropping its last two segments - e.g.
   * `https://host/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx` -> `https://host/MidasWeb/SITE/FQA/FocusStudy`.
   * @param focusStudyWebPath - the `FOCUS STUDY WEB PATH` site parameter value
   * @returns the base path, or `undefined` when the parameter is empty
   */
  public static getFocusStudyBasePath(focusStudyWebPath: string): string | undefined {
    if (!focusStudyWebPath?.length) {
      return undefined;
    }
    const lastTwoSegments = focusStudyWebPath.split('/').slice(-2).join('/');
    return focusStudyWebPath.substring(0, focusStudyWebPath.indexOf(lastTwoSegments) - 1);
  }

  public static getModalOptions<T = never>(
    modalInitialState: NullableOptional<T>,
    modalClass: string,
    animated = true
  ): ModalOptions<T> {
    return {
      initialState: modalInitialState,
      animated,
      keyboard: true,
      backdrop: animated,
      ignoreBackdropClick: false,
      class: modalClass,
    };
  }

  /** Reusable function for grid styles */
  public static setClasses(
    btnClicked: boolean,
    gridLength: number,
    numOfRows: number,
    tabExpandStatus?: boolean,
    gridName?: string
  ): Object {
    const id = gridName + (gridLength - 1);
    const padLastRow = document.getElementById(id)?.getElementsByClassName('dictionary-no-results')[0];
    let classes = {
      'cm-view-more': !btnClicked || gridLength <= numOfRows,
      'cm-view-more-2': (!btnClicked || gridLength <= numOfRows) && numOfRows === 2,
      'cm-view-more-3': (!btnClicked || gridLength <= numOfRows) && numOfRows === 3,
      'cm-view-more-4': (!btnClicked || gridLength <= numOfRows) && numOfRows === 4,
      'cm-view-less': btnClicked && gridLength >= numOfRows + 1,
      'cm-h-auto': (btnClicked && gridLength >= numOfRows && gridLength <= 14) || padLastRow,
      'cm-border-bottom': gridLength >= numOfRows + 1,
      'cm-height-fixed': !btnClicked && gridLength >= numOfRows && !tabExpandStatus,
      'cm-padding-bottom': padLastRow,
    };
    return classes;
  }

  /**
   *
   * @param str - The text need to convert in camelCase
   * @returns converted string
   */
  public toPascalCase(str: string): string {
    return str
      .toLowerCase()
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
  }

  /** Reusable function for set value to css property */
  public static setStyleProperty(value: string, name): void {
    document.documentElement.style.setProperty(name, value);
  }

  /** Reusable function if control press enter key, should not take any action */
  public static onKeyPress(event: KeyboardEvent): boolean {
    if (event.code === 'Enter') {
      return false;
    } else {
      return true;
    }
  }

  /** Reusable function for dictionarylocal dropdown position */
  public static dictionaryDropdownLeftAlignment(value: string): void {
    Utilities.setStyleProperty(value, '--dictionary-left');
  }

  /** Whether a dictionary typeahead should open above its input: the 5-row scrollable list (~220px) doesn't
   * fit below the input inside the window, and there is more room above. Decided before the list opens —
   * ngx-bootstrap's own flip measures the list before its rows render, so it never sees it overflow. */
  public static typeaheadDropup(inputRect: DOMRect | undefined, listHeight = 220): boolean {
    if (!inputRect) {
      return false;
    }
    const below = window.innerHeight - inputRect.bottom;
    return below < listHeight && inputRect.top > below;
  }

  public static setTypeaheadAt(x: string, y: string, z: string): void {
    Utilities.setStyleProperty(x, '--typeahead-x');
    Utilities.setStyleProperty(y, '--typeahead-y');
    Utilities.setStyleProperty(z, '--typeahead-z');
  }

  /** Reusable function for dependent grid styles */
  public static getDependentGridClass(isDependentGridExpanded: boolean): string {
    return isDependentGridExpanded ? 'cm-twisty-icon-expand' : 'cm-twisty-icon-collapse';
  }
  /** CopyRight label */
  public static getCopyRightLabel(): string {
    return 'Copyright 1987-' + new Date().getFullYear() + ', Midas Healthcare Analytics Solutions.';
  }

  /** basepath */
  public static getbasepath(): string {
    return window.location.href.split('#')[0];
  }

  /** Resizing the Initial Number of rows when Expand/Collapse status happens*/
  public static getResizeInitialRows(tabStatus: boolean, defaultRows: number, gridLenth: number): number {
    let initialNumofRows = defaultRows;
    if (!tabStatus) {
      if (gridLenth > defaultRows && gridLenth <= defaultRows + 3) {
        initialNumofRows += gridLenth - defaultRows;
      } else if (gridLenth > defaultRows + 3) {
        initialNumofRows += 3;
      }
    }
    return initialNumofRows;
  }

  /**
   * Returning first error from grid row validation
   */
  public static gridValidationError(
    field: UntypedFormGroup | UntypedFormArray,
    submittedInvalid?: boolean
  ): string | boolean {
    let controls: AbstractControl[] = [];
    Utilities.collectInvalidControls(field, controls);

    if (controls.length > 0) {
      if (controls[0].errors.conditionallyRequired) {
        if (controls[0].errors.fieldDisplayName) {
          return `${controls[0].errors.fieldDisplayName} is required when the row has data.`;
        } else {
          return 'Field(s) are required when the row has data.';
        }
      } else {
        return this.validationError(controls[0], controls[0].errors?.fieldDisplayName, submittedInvalid);
      }
    }
  }

  /**
   * Index of the row blocking a further Add on a grid FormArray — the first row flagged `isNew`
   * (pushed this session, not loaded from the server) that is still invalid — or -1 if none.
   *
   * Deliberately NOT `hasError`-based: `hasError` suppresses a lone `required` error until the
   * field is touched or a Save attempt has failed, so a row added and immediately left blank would
   * never actually be caught. NOT `array?.invalid` for the whole array either: a pre-existing loaded
   * row can be legitimately invalid forever (e.g. a field that was optional under legacy and only
   * required going forward), and that would block Add for a record no single new entry can fix.
   * Scoping to `isNew` rows and their raw validity catches exactly the entry just added, not a
   * historical one.
   *
   * @param array the row FormArray; each row FormGroup is expected to carry an `isNew` control
   */
  public static blockingRowIndex(array: UntypedFormArray): number {
    return (array?.controls ?? []).findIndex(
      (row) => (row as UntypedFormGroup)?.get('isNew')?.value === true && row.invalid
    );
  }

  private static collectInvalidControls(
    form: UntypedFormGroup | UntypedFormArray,
    invalidControls: AbstractControl[]
  ): void {
    Object.keys(form.controls).forEach((key: string) => {
      const abstractControl = form.controls[key];

      if (abstractControl instanceof UntypedFormGroup || abstractControl instanceof UntypedFormArray) {
        this.collectInvalidControls(abstractControl, invalidControls);
      } else if (abstractControl.invalid && abstractControl.errors) {
        invalidControls.push(abstractControl);
      }
    });
    if (form.invalid && form.errors) {
      invalidControls.push(form);
    }
  }

  /** validationError returns the error message for the field in error
   * order of the validation will be important in some use cases.
   * Date order: Syntax/Future/BeforeEvent/AfterEvent
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  public static validationError(
    field: AbstractControl,
    fieldLabel: string = '',
    submittedInvalid?: boolean
  ): string | boolean {
    if (!field) {
      return 'Invalid field';
    }
    if (field.valid) {
      return '';
    }

    if (submittedInvalid && field.hasError('required')) {
      return fieldLabel === '' ? 'Required' : fieldLabel + ' is required';
    }

    if (submittedInvalid && field.hasError('conditionallyRequired')) {
      return field.errors.conditionallyRequired as boolean;
    }
    if (submittedInvalid && field.hasError('gridFieldRequired')) {
      return fieldLabel + ' is required';
    }

    if (field.hasError('rowRequired')) {
      return 'At least one row is required';
    }

    if (field.hasError('duplicates')) {
      return 'Duplicate entries found';
    }

    if (field.hasError('pattern')) {
      return 'Enter a number';
    }

    if (field.hasError('integer')) {
      return 'Enter an integer';
    }

    if (field.hasError('invalidNumber')) {
      return 'Enter a number';
    }
    if (field.hasError('customPattern')) {
      return field.errors.customPattern + '';
    }

    if (field.hasError('invalidCacheCharacters')) {
      return 'Cannot contain ' + field.errors.invalidCacheCharacters;
    }
    if (field.hasError('invalidUrl')) {
      return 'Invalid URL';
    }

    if (field.hasError('whitespace')) {
      return 'Please enter valid data';
    }

    if (field.errors?.dateSyntax) {
      return 'Invalid date';
    }

    if (field.hasError('futureDate')) {
      return 'Cannot be in the future';
    }

    if (field.hasError('pastDate')) {
      return 'Should be future date';
    }

    if (field.hasError('dateBeforeEvent')) {
      if (field?.errors?.dateBeforeEvent === ' Birth Date') {
        return field?.errors?.fieldDisplayName
          ? `${field?.errors?.fieldDisplayName} must be after ${field?.errors?.dateBeforeEvent}`
          : `Must be after ${field?.errors?.dateBeforeEvent}`;
      } else if (field?.errors?.dateBeforeEvent === 'Empty Parent') {
        return field?.errors?.fieldDisplayName
          ? `Must enter the  ${field?.errors?.parentField} if there is a value in the  ${field?.errors?.fieldDisplayName}  field `
          : `Must enter the  ${field?.errors?.parentField} if there is a value in the  ${field?.errors?.fieldDisplayName}  field `;
      } else {
        return field?.errors?.fieldDisplayName
          ? `${field?.errors?.fieldDisplayName} cannot be before ${field?.errors?.dateBeforeEvent}`
          : `Cannot be before ${field?.errors?.dateBeforeEvent}`;
      }
    }

    if (field?.hasError('beforeTime')) {
      return field.errors?.fieldDisplayMessage
        ? `${field.errors?.fieldDisplayMessage}`
        : `${field.errors?.fieldDisplayMessage}`;
    }
    if (field.hasError('dateAfterEvent')) {
      return field.errors?.fieldDisplayName
        ? `${field.errors?.fieldDisplayName} cannot be after ${field.errors.dateAfterEvent}`
        : `Cannot be after ${field.errors.dateAfterEvent}`;
    }
    if (field.hasError('dateBeforeBirth')) {
      return 'Cannot be before Birth Date';
    }

    if (field.hasError('dateAfterEncounterEnd')) {
      return 'Cannot be after Encounter End Date';
    }

    if (field.hasError('invalidTime')) {
      return 'Invalid time';
    }

    if (field.errors?.message) {
      return field.errors?.message as string;
    }

    if (field.hasError('currency')) {
      return 'Enter a currency amount';
    }

    if (field.hasError('versionvalid')) {
      return (
        'Select another ' +
        fieldLabel +
        '. The dictionary version for this discharge date does not have a value available.'
      );
    }

    if (field.hasError('invalid')) {
      return (field.errors?.invalid != null ? field.errors.invalid + '' : 'invalid field');
    }
    if (field.hasError('required')) {
      return 'Required';
    }
    if (field.hasError('invalidName')) {
      return 'Enter in LastName,FirstName format';
    }

    // check for PatRegistration UniversalID errors
    // return this.universalIDValidationError(field);
    if (field.hasError('invalidUniversalID')) {
      return 'Enter U- only for auto assignment';
    }

    if (field.hasError('duplicate')) {
      return 'Duplicate entry found';
    }

    if (field.hasError('invalidZip')) {
      return 'Invalid ZIP';
    }

    if (field.hasError('invalidEmail')) {
      return 'Enter a valid Email';
    }

    // TODO: Refactor this so that we just use the message from the validation for all future validators.
    if (field.hasError('duplicateeventno')) {
      return field.errors.duplicateeventno as boolean;
    }

    if (field.hasError('duplicateQMNo')) {
      return field.errors.duplicateQMNo as boolean;
    }

    if (field.hasError('maxlength')) {
      return 'Exceeds max length.';
    }

    if (field.hasError('duplicateUniversalID')) {
      return field.errors.duplicateUniversalID as boolean;
    }

    if (field.hasError('duplicateID')) {
      return 'ID already in use';
    }

    if (field.hasError('invalidSSN')) {
      return 'Enter a valid SSN.';
    }

    if (field.hasError('invalidNonNegativeInteger')) {
      return 'Enter a non-negative integer';
    }

    if (field.hasError('invalidNonNegativeNumeric')) {
      return 'Enter a non-negative number';
    }

    if (field.hasError('invalidPositiveInteger')) {
      return 'Enter a positive integer';
    }

    if (field.hasError('invalidPositiveNumeric')) {
      return 'Enter a positive number';
    }
    if (field.hasError('invalidWeight')) {
      return 'Invalid Weight';
    }
    if (field.hasError('invalidPhone')) {
      return 'Enter a valid Phone';
    }
    if (field.hasError('duplicateDashboardName')) {
      return 'A dashboard with this name already exists';
    }
    if (field.hasError('duplicateCode')) {
      return 'Code already exists';
    }
    return '';
  }

  /** hasError determines if the field has an error. */
  public static hasError(field: AbstractControl, submittedInvalid?: boolean) {
    if (!field) {
      return false;
    } else if (!field.errors) {
      return false;
    } else if (field.valid) {
      return false;
    } else if (Object.keys(field.errors)?.length > 1) {
      return true;
    } else if (submittedInvalid || (!field.hasError('required') && !field.hasError('conditionallyRequired'))) {
      return true;
    }
  }

  /**
   * Get the closest field label text of the passed element
   * @param elementSelector$ - element selector
   * @returns Label text
   */
  public static getFieldLabelText(elementSelector$: Element): string {
    let label$: HTMLLabelElement;
    if (elementSelector$) {
      label$ = elementSelector$.closest('.form-row')?.querySelector('div>label');
      if (!label$) {
        //fallback condition in case form-row class is not present
        label$ = elementSelector$.closest('.row')?.querySelector('div>label');
      }
    }
    return label$?.innerText;
  }

  /**
   * Scrolls a freshly expanded accordion row fully into view and focuses its first editable control.
   *
   * Callers set their expansion state (`expandedIndex` / `expandedKey`) synchronously, but the expanded
   * `<tr>` only exists after the next change-detection pass — hence the `requestAnimationFrame`. Mirrors
   * the avoidable-denied grid's `scrollToTop()` (`cm-case-management/avoidable-denied/grid/grid.component.ts`).
   *
   * `block: 'center'` (not `'start'`) because the expanded editor is tall enough that top-aligning it still
   * clips the lower fields. Focus is scoped to `.accordion-expanded-body` so the expanded header's
   * Delete / Duplicate / Close buttons cannot win it.
   *
   * @param host the component's `ElementRef` (the grid root to search within)
   * @returns the `requestAnimationFrame` handle, so the caller can cancel it on destroy
   */
  public static revealExpandedAccordionRow(host: ElementRef): number {
    return requestAnimationFrame(() => {
      const expandedCell: HTMLElement = host?.nativeElement?.querySelector('.expandedBackground');
      if (!expandedCell) {
        return;
      }
      expandedCell.scrollIntoView({ behavior: 'instant', block: 'center' });
      const firstField: HTMLElement = expandedCell.querySelector(
        '.accordion-expanded-body input:not([readonly]):not([disabled]), .accordion-expanded-body textarea:not([readonly]):not([disabled])'
      );
      firstField?.focus();
    });
  }

  /**
   *  Calculating width of typeahead drop down, using 270 as minimum width, otherwise input control length
   * @param clientWidth client width of parent input control
   */
  public static typeAheadWidth(clientWidth: number): number {
    const is_iPad =
      /iPad|iPhone|iPod/.test(navigator.platform) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    if (is_iPad) {
      return clientWidth - 50;
    } else {
      return Math.max((clientWidth ?? 0) - 50, 270);
    }
    //old-code
    //return Math.max((clientWidth ?? 0) - 50, 270);
  }

  /** For evaluatiing if it's a Ipad screen size */
  public static isIPadScreen(): boolean {
    return window.innerWidth < MAX_WINDOW_WIDTH_IPAD;
  }

  /**
   * Calculates age
   *
   * @param sBirthDate the start date as a string
   * @param sEndDate the end date as a string
   * @returns age as a string
   */
  calculateAge(sBirthDate: string = '', sEndDate: string = ''): string {
    // takes birthdate and end date (defaults to Today) and calculates age
    // returns age as 30Y or 26M or 27D as appropriate
    // if no endDate, assumes today
    // if no birthDate, returns empty string
    // NOTE:  this is meant to duplicate the M code AGE^M2DT

    // one day in milliseconds (86,400,000 milli-seconds)
    const ONE_DAY = 1000 * 60 * 60 * 24;
    let dtBirth: Date;
    let dtEnd: Date;
    let sAge: string;
    let iYears: number;
    let iDays: number;
    let iMonths: number;

    try {
      if (sBirthDate === '') {
        return '';
      }
      dtBirth = new Date(sBirthDate);

      if (sEndDate === '') {
        dtEnd = new Date();
      } else {
        dtEnd = new Date(sEndDate);
      }

      // Check if either date is invalid.
      if (isNaN(dtBirth.getTime()) || isNaN(dtEnd.getTime())) {
        return '';
      }

      // if birthdate after end date return null
      if (dtBirth.getTime() - dtEnd.getTime() > 0) {
        return '';
      }

      iYears = dtEnd.getFullYear() - dtBirth.getFullYear();

      if (dtBirth.getMonth() > dtEnd.getMonth()) {
        // haven't reached birthdate yet this year
        iYears -= 1;
      } else if (dtBirth.getMonth() === dtEnd.getMonth()) {
        if (dtBirth.getDate() > dtEnd.getDate()) {
          iYears -= 1;
        }
      }

      sAge = iYears + 'Y';

      if (iYears < 3) {
        // < 3 years old, > 30 days display age in months
        // < 30 days old, display age in days
        iDays = Math.floor((dtEnd.getTime() - dtBirth.getTime()) / ONE_DAY);
        sAge = iDays + 'D';
        if (iDays > 30) {
          iMonths = Math.round(iDays / 30.4);
          sAge = iMonths + 'M';
        }
      }
      return sAge;
    } catch (err) {
      console.log('error calculating age:', err);
      return '';
    }
  }

  /**
   * calculates the Elapsed Time between 2 Times.  Note, there will be a separate function for Date/Times.
   *
   * @param startTime: string representing the start time
   * @param endTime: string representing the end time
   * @param hoursMinutesOnly: boolean if true, show hours and minutes only.
   * @return elapsed time
   */
  elapsedTime(startTime: string, endTime: string, hoursMinutesOnly: boolean): string {
    // This overload assumes since no dates entered, times must be within 24 hours
    //   of each other...thus if end date before start date, it is next day
    let elapsedTime = '';
    try {
      if (startTime && endTime) {
        const sdt = moment(startTime, 'hh:mm a');
        const edt = moment(endTime, 'hh:mm a');

        if (sdt.isAfter(edt)) {
          edt.add(1, 'day');
        }

        elapsedTime = this.elapsedDateTime(sdt, edt, hoursMinutesOnly);
      }
    } catch (_e) {
      // do nothing
    }
    return elapsedTime;
  }

  /**
   * calculates the Elapsed Time between 2 Date-Times.  Note, there will be a separate function for Date/Times.
   *
   * @param startDT: Khronos (moment.js) representing the start time and date
   * @param endDT: Khronos (moment.js) representing the end time and date
   * @param hoursMinutesOnly: boolean if true, show hours and minutes only.
   * @return elapsed time
   */
  elapsedDateTime(momentStartDT: moment.Moment, momentEndDT: moment.Moment, hoursMinutesOnly: boolean): string {
    if (!momentStartDT.isValid() || !momentEndDT.isValid()) {
      return '';
    }
    const diff = momentStartDT < momentEndDT ? momentEndDT.diff(momentStartDT) : momentStartDT.diff(momentEndDT);
    const remainingTime = moment(
      `${Math.floor(moment.duration(diff).hours()).toString().padStart(2, '0')}:${moment
        .duration(diff)
        .minutes()
        .toString()
        .padStart(2, '0')}`,
      'HH:mm'
    ).format('HH:mm');
    const totalHours = `${Math.floor(moment.duration(diff).asHours()).toString().padStart(2, '0')}:${moment
      .duration(diff)
      .minutes()
      .toString()
      .padStart(2, '0')}`;
    return hoursMinutesOnly
      ? totalHours
      : `${
          momentStartDT <= momentEndDT
            ? Math.floor(moment.duration(diff).asDays())
            : Math.floor(moment.duration(diff).asDays()) * -1
        } Days ${remainingTime}`;
  }

  /**
   * calculates the Elapsed Time between 2 Date-Times.  Note, there will be a separate function for Date/Times.
   *
   * @param startDT: Khronos (moment.js) representing the start time and date
   * @param endDT: Khronos (moment.js) representing the end time and date
   * @param hoursMinutesOnly: boolean if true, show hours and minutes only.
   * @return elapsed time
   */
  elapsedDateTimeFromString(startDT: string, endDT: string, hoursMinutesOnly: boolean = false): string {
    /* convert a timespan to a string in the form: hrs:min
    takes a start and end date/time value in the form of date#time - example '1/1/2020#12:00 PM'
    returns as dd Days hh:mm (for example: "4 Days 23:33")
    */
    const momentStartDT = moment(this.getProcessedDateTimeString(startDT), 'MM/DD/YYYY hh:mm a');
    const momentEndDT = moment(this.getProcessedDateTimeString(endDT), 'MM/DD/YYYY hh:mm a');
    return this.elapsedDateTime(momentStartDT, momentEndDT, hoursMinutesOnly);
  }

  /**
   * Converts combo date time string (example '1/1/2020#12:00 PM') to datetime string
   *
   * @param dateTime dateTime string
   */
  getProcessedDateTimeString(dateTime: string): string {
    const splitDateTime = dateTime.split('#');
    const date: string = splitDateTime[0];
    const time: string = splitDateTime[1];
    return `${date} ${time}`;
  }

  /**
   * Calculates days
   *
   * @param sStartDate the start date as a string
   * @param sEndDate the end date as a string
   * @returns days as a string
   */
  calculateDays(sStartDate: string = '', sEndDate: string = ''): string {
    // takes startDate and end date (defaults to Today) and calculates days
    // returns date as a string
    // if no endDate, assumes today
    // if no birthDate, returns empty string

    // one day in milliseconds (86,400,000 milli-seconds)
    const ONE_DAY = 1000 * 60 * 60 * 24;
    let dtStart: Date;
    let dtEnd: Date;
    let iDays: number;
    let sDays: string;

    try {
      if (sStartDate === '') {
        return '';
      }
      dtStart = new Date(sStartDate);

      if (sEndDate === '') {
        dtEnd = new Date();
      } else {
        dtEnd = new Date(sEndDate);
      }

      iDays =
        dtStart <= dtEnd
          ? Math.floor((dtEnd.getTime() - dtStart.getTime()) / ONE_DAY)
          : Math.floor((dtStart.getTime() - dtEnd.getTime()) / ONE_DAY) * -1;
      // if 0 days have passed, we use 1 day instead of 0 days to match functionality in .NET
      if (iDays === 0) {
        iDays = dtStart.getTime() < dtEnd.getTime() ? 1 : dtStart.getTime() > dtEnd.getTime() ? -1 : 0;
      }
      sDays = iDays + '';

      return sDays;
    } catch (err) {
      console.log('error calculating days:', err);
      return '';
    }
  }

  /** changes the state name value form object to the abbreviated state name to match .net */
  stateAbbreviator(stateDictObject: DictTerm) {
    if (stateDictObject) {
      if (stateDictObject.Code !== stateDictObject.Name) {
        return { OID: stateDictObject.OID, Code: stateDictObject.Code, Name: stateDictObject.Code };
      }
    }
    return;
  }

  /** method for inserting the hyphen inside the zip code field */
  formatZipCode(form, key, formArray?, index?) {
    if (formArray) {
      const ref: UntypedFormArray = form.get(formArray) as UntypedFormArray;
      const zip = ref.controls[index].get(key).value;
      if (zip.length === 9) {
        ref.controls[index].get(key).setValue(zip.slice(0, 5) + '-' + zip.slice(5, 9));
      }
    } else {
      const zip = form.get(key).value;
      if (zip.length === 9 && zip.indexOf('-') < 0) {
        form.get(key).setValue(zip.slice(0, 5) + '-' + zip.slice(5, 9));
      }
    }
  }

  /** method for inserting the hyphen inside the SSN field */
  formatSSN(form, key, formArray?, index?) {
    if (formArray) {
      const ref: UntypedFormArray = form.get(formArray) as UntypedFormArray;
      const ssn = ref.controls[index].get(key).value;
      if (ssn.length === 9) {
        ref.controls[index].get(key).setValue(ssn.slice(0, 3) + '-' + ssn.slice(3, 5) + '-' + ssn.slice(5, 9));
      }
    } else {
      const ssn = form.get(key).value;
      if (ssn.length === 9) {
        form.get(key).setValue(ssn.slice(0, 3) + '-' + ssn.slice(3, 5) + '-' + ssn.slice(5, 9));
      }
    }
  }

  /** Remove Empty Form Arrays */
  removeEmptyFormArrays(form) {
    const controls = form.controls;
    for (const name in controls) {
      if (controls[name]) {
        if (controls[name].value && controls[name].value instanceof Array) {
          controls[name].value.forEach((control, index) => {
            if (this.allPropertiesNull(control)) {
              controls[name].removeAt(index);
            }
          });
        }
      }
    }
  }

  /** Check if all properties are null */
  allPropertiesNull(object) {
    const valuesArray = [];
    for (const property in object) {
      if (object.hasOwnProperty(property) && object[property]) {
        valuesArray.push(object[property]);
      }
    }
    return valuesArray.length > 0 ? false : true;
  }

  isBsTooltipHidden = true;

  public setBsTooltipVisibility(hide: boolean): void {
    this.isBsTooltipHidden = hide;
  }

  /**
   * getColorHexCode - get the hexcode of the color
   * @param color - color name
   * @returns - hexcode
   */
  public static getColorHexCode(color: string): string {
    let hexcode: string;
    switch (color.toLowerCase()) {
      case 'aqua':
        hexcode = '#1FAFC9';
        break;
      case 'black':
        hexcode = '#000000';
        break;
      case 'blue':
        hexcode = '#0047BA';
        break;
      case 'fuchsia':
        hexcode = '#FF47FF';
        break;
      case 'gray':
        hexcode = '#555B5A';
        break;
      case 'green':
        hexcode = '#70C370';
        break;
      case 'lime':
        hexcode = '#01FF02';
        break;
      case 'maroon':
        hexcode = '#8A1E20';
        break;
      case 'navy':
        hexcode = '#274463';
        break;
      case 'olive':
        hexcode = '#7D7F00';
        break;
      case 'purple':
        hexcode = '#663AB6';
        break;
      case 'red':
        hexcode = '#C92500';
        break;
      case 'silver':
      case 'white':
        hexcode = '#888888';
        break;
      case 'teal':
        hexcode = '#00837B';
        break;
      case 'yellow':
        hexcode = '#FFCC00';
        break;
      default:
        hexcode = color;
    }
    return hexcode;
  }

  /**
   * sendBeacon - invoke this method to send small amount of data to backend (less then 64KB)
   * the api POST call will be invoke in background and will not be cancelled if browser is closed
   * @param url - action method endpoint
   * @param data - payload to be send in request body
   */
  public static sendBeacon<T>(url: string, data: T) {
    let headers = {
      type: 'application/json',
    };
    let blobData = new Blob([JSON.stringify(data)], headers);
    navigator.sendBeacon(url, blobData);
  }

  public static isString(value): boolean {
    return typeof value === 'string' || value instanceof String;
  }
  /**
   * appVarUpdateDateTimeCombo - will update the hidden control value by combining Date and time for appVars for User fields
   * There are some rules that are set up on these appVars and we need updated values from these appvars for the rules to work
   * @param dateControl - Date control
   * @param timeControl  - Time control
   * @param hiddenControl - This is a simple input control with the id matching to the appVars.PropertyName
   * This is not a property in Cache Server object. Foe ex:In Encounter, we have  appvars with PropertyNames 'DateTimeStart' and 'DateTimeEnd' which is not a property in Encounter class
   */
  public static appVarUpdateDateTimeCombo(
    dateControl: AbstractControl,
    timeControl: AbstractControl,
    hiddenControl: AbstractControl
  ): void {
    if (dateControl && timeControl) {
      hiddenControl.setValue(dateControl.value + '#' + timeControl.value);
    } else {
      hiddenControl.setValue('');
    }
    hiddenControl.updateValueAndValidity();
  }

  /**
   * updateCommentValue - will extract the latest comment text from the old comments after removing the secure header from it.
   * @param comment - comments
   * @returns - Only comment text without the date time stamp or null
   */
  public static updateCommentValue(comment: string) {
    if (comment) {
      let regex = /---(\s*)(?=\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{1,2})(.*)---/g;
      if (regex.test(comment)) {
        let comments = comment.split(regex).filter((val) => val.trim()); // filter to remove empty strings
        if (comments.length >= 2) {
          return comments[1].includes('---E IsEditMode:') ? comments[1].split(/---E IsEditMode:/g)[0] : comments[1];
        }
      } else {
        return comment;
      }
    }
    return null;
  }

  /**
   * True when the current route is a Focus study entry. Focus study refreshes Keyoti once (shared) for comments
   * that get a value without focus — on load or filled by a rule/template — and per comment when it is first
   * focused, instead of on every comment's init — each refresh re-runs the spell-check API for every textbox.
   */
  public static isFocusStudyRoute(): boolean {
    return window.location.hash?.includes('focusstudy') || window.location.hash?.startsWith('#/focus/');
  }

  /** Pending refresh queued by requestKeyotiRefresh, cleared once it runs or is cancelled */
  private static pendingKeyotiRefresh: ReturnType<typeof setTimeout> = null;

  /**
   * Request a Keyoti refresh; requests made within 300ms of each other run a single refresh. Since one refresh
   * scans and checks every textbox on the page, N comments asking at load need only one call, not N.
   */
  public static requestKeyotiRefresh(): void {
    clearTimeout(Utilities.pendingKeyotiRefresh);
    Utilities.pendingKeyotiRefresh = setTimeout(() => {
      Utilities.pendingKeyotiRefresh = null;
      Utilities.refreshKeyotiControls();
    }, 300);
  }

  /**
   * Drop a refresh queued by requestKeyotiRefresh. Call this right before an immediate refreshKeyotiControls():
   * that one scans every textbox anyway, and the late queued one would rebuild the Keyoti iframes again —
   * possibly while focus/caret is being placed in one.
   */
  public static cancelPendingKeyotiRefresh(): void {
    clearTimeout(Utilities.pendingKeyotiRefresh);
    Utilities.pendingKeyotiRefresh = null;
  }

  /**
   * Spell Checker is controlled via a user setting.
   * to enable it when user activates, set ayt_aytEnabled to true
   * to scan and spell check all active text areas use ayt_setupTextBoxes
   */
  public static refreshKeyotiControls() {
    let user = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let anyWindow = window as any;
    if (anyWindow?.rapidSpell) {
      // Drop textboxes left behind by destroyed forms before scanning the page again (AB#1804700).
      Utilities.pruneDetachedKeyotiTextBoxes();
      if (!anyWindow.rs_AYT) {
        anyWindow.rsw_onRSTextBoxesInit();
      }
      if (user?.Preferences?.CheckSpellingAsYouType) {
        timer(200).subscribe(() => {
          anyWindow.rapidSpell.ayt_aytEnabled = true;
          anyWindow.rsw_suppressWarnings = true;
          anyWindow.rsw_logToConsole = false;
          anyWindow.rsw_setMinWidthHeight = true;
          anyWindow.rapidSpell.ayt_setupTextBoxes(true);
        });
      } else {
        if (anyWindow.rapidSpell.ayt_aytEnabled) {
          anyWindow.rapidSpell.ayt_aytEnabled = false;
          anyWindow.rapidSpell.ayt_refreshUnderlines();
        }
      }
    }
  }

  /**
   * Release the given textbox ids from RapidSpell. Call from ngOnDestroy for every textarea a component owns.
   *
   * RapidSpell keeps each textbox it has scanned in page-global registries (rsw_tbs, rsw_scs, rsw_config,
   * rsw_ObjsToInit, rsw_MutationObservers) and never removes them. cm-comment ids are unique per instance, so
   * every form open adds entries, and each one pins its textarea and the whole destroyed form behind it
   * (AB#1804700). The library's own rsw_unregisterTextBox only covers rsw_tbs (and rsw_scs only when the
   * indexes line up), so all registries are cleaned here.
   */
  public static releaseKeyotiTextBoxes(ids: string[]): void {
    const idSet = new Set((ids ?? []).filter((id) => !!id));
    if (idSet.size === 0) {
      return;
    }
    Utilities.removeKeyotiEntries((id) => !!id && idSet.has(id));
  }

  /**
   * Drop ngx-bootstrap BsModalService's cached focus element. `show()` stores `document.activeElement` in the
   * private `_focusEl` so `hide()` can refocus it, but never clears it afterwards. After a form closes, the
   * service still holds that form's button (Add Newborn, Cancel, lookup...), and that detached node keeps the
   * whole destroyed form's DOM and component alive (AB#1804700). Call from ngOnDestroy. It only clears the
   * reference when no modal is open, so a pending focus restore is never lost.
   */
  public static releaseModalFocusElement(modalService: { getModalsCount(): number }): void {
    const service = modalService as unknown as { _focusEl?: Element | null };
    if (service && modalService.getModalsCount() === 0 && '_focusEl' in service) {
      service._focusEl = null;
    }
  }

  /**
   * Once a destroyed view's host has left the page, unlink every node in its subtree.
   *
   * A detached DOM tree is one connected object: any single node in it keeps all the others alive through
   * its parent/child links. Alloy (`@symplr-ux/alloy-components`) keeps the newest instance of each
   * component class reachable after removal (its `WatchAria`/`WatchHtmlEvent` decorators share one
   * `MutationObserver` per class), so a single `sympl-toggle` or `sympl-tab` from a closed screen kept
   * that screen's entire DOM — about 34k nodes for a Form Definition preview — until another instance of
   * the same class was created. Unlinked, such a node keeps only itself.
   *
   * Call from `ngOnDestroy`. The host is usually still attached at that point (Angular removes it after
   * the hook, ngx-bootstrap after its fade), so this waits for it to leave the page and never touches a
   * node that is still connected. If it is still attached after the last retry it is left alone.
   * @param host - the destroyed component's host element
   * @param retries - how many 100 ms waits to allow for the host to be removed
   */
  public static dismantleWhenDetached(host: Node | null | undefined, retries = 10): void {
    if (host) {
      Utilities.scheduleDismantle(host, retries, 0);
    }
  }

  private static scheduleDismantle(host: Node, retriesLeft: number, delay: number): void {
    setTimeout(() => {
      if (!host.isConnected) {
        Utilities.dismantle(host);
      } else if (retriesLeft > 0) {
        Utilities.scheduleDismantle(host, retriesLeft - 1, 100);
      }
    }, delay);
  }

  /** Removes every descendant of `root` from its parent, depth-first, so no two nodes stay linked. */
  private static dismantle(root: Node): void {
    const stack: Node[] = [root];
    while (stack.length) {
      const node = stack.pop();
      let child = node.lastChild;
      while (child) {
        node.removeChild(child);
        stack.push(child);
        child = node.lastChild;
      }
    }
  }

  /** Release every RapidSpell textbox whose element is no longer attached to the page (AB#1804700). */
  public static pruneDetachedKeyotiTextBoxes(): void {
    Utilities.removeKeyotiEntries((id, element) => {
      const node = element instanceof Element ? element : id ? document.getElementById(id) : undefined;
      // An entry with neither id nor element can't be judged, so it's kept.
      if (node === undefined) {
        return false;
      }
      return !node?.isConnected;
    });
  }

  /** Remove RapidSpell registry entries whose textbox matches `isReleased`. No-op when RapidSpell isn't loaded. */
  private static removeKeyotiEntries(isReleased: (id: string, element?: unknown) => boolean): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rs = window as any;
    if (!rs?.rapidSpell) {
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const removeFrom = (list: any[], test: (entry: any) => boolean) => {
      if (!Array.isArray(list)) {
        return;
      }
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i] && test(list[i])) {
          list.splice(i, 1);
        }
      }
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isReleasedTbs = (tbs: any) => !!tbs && isReleased(tbs.shadowTBID, tbs.shadowTB);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isReleasedSc = (sc: any) => !!sc && isReleased(sc.textBoxID, sc.rsw_tbs?.shadowTB);

    removeFrom(rs.rsw_tbs, isReleasedTbs);
    removeFrom(rs.rsw_scs, isReleasedSc);

    // Single-value globals that also hold a textbox wrapper (and so its textarea and the closed form behind it).
    // Each one is checked against its own textbox rather than against what this call removed, so a pointer to an
    // entry dropped by an earlier release/prune is still cleared.
    if (isReleasedTbs(rs.rsw_activeTextbox)) rs.rsw_activeTextbox = null;
    // Set to the old active textbox on every focus change (RapidSpell-AYT.js:2900), i.e. the comment the user was
    // in before the current one — left alone, this kept one detached cm-comment alive after its form closed.
    if (isReleasedTbs(rs.rsw_previouslyActiveTextbox)) rs.rsw_previouslyActiveTextbox = null;
    if (isReleasedTbs(rs.rsw_inProcessTB)) rs.rsw_inProcessTB = null;
    if (isReleasedSc(rs.rsw_inProcessSC)) rs.rsw_inProcessSC = null;
    // The last right-click suggestions menu (RapidSpell-AYT.js:2675) keeps its textbox, and
    // rsw_lastRightClickedError (:2597) keeps the misspelling span inside that textbox's overlay.
    const errorElement = rs.rsw_lastRightClickedError as Element;
    const errorIsStale = !!errorElement && (!errorElement.isConnected || !errorElement.ownerDocument?.defaultView);
    if (isReleasedTbs(rs.rsw_contextMenu?.textBox)) {
      rs.rsw_contextMenu = null;
      rs.rsw_lastRightClickedError = null;
    } else if (errorIsStale) {
      rs.rsw_lastRightClickedError = null;
    }
    removeFrom(rs.rsw_ObjsToInit, (tb) => isReleased(tb.shadowTBID, tb.tbs?.shadowTB ?? tb.shadowTB));
    // rsw_config entries are keyed '<textbox id>_IF'.
    removeFrom(rs.rsw_config, (config) => {
      const key = config.values?.[0];
      return typeof key === 'string' && key.endsWith('_IF') && isReleased(key.slice(0, -3));
    });
    const observers = rs.rsw_MutationObservers;
    if (observers && typeof observers === 'object') {
      for (const id of Object.keys(observers)) {
        if (isReleased(id)) {
          observers[id]?.disconnect?.();
          delete observers[id];
        }
      }
    }
  }
  /** Function to convert the given Array to string
   * @param objArray Array of items
   * @returns  string
   */
  public static convertToCSV(objArray: Array<Object>): string {
    let str = '';
    for (let row of objArray) {
      let line = '';
      for (let property in row) {
        if (row.hasOwnProperty(property)) {
          if (line !== '') {
            line += ',';
          }
          let value = String(row[property] || '');
          // Escape quotes and wrap in quotes if value contains comma, newline, or quote
          if (value.includes(',') || value.includes('\n') || value.includes('"')) {
            value = '"' + value.replace(/"/g, '""') + '"';
          }
          line += value;
        }
      }
      str += line + '\r\n';
    }
    return str;
  }

  /** Function to export the given Array to a csv file
   * @param items Array of the data
   * @param fileTitle is the title of the file
   */

  public static exportCSVFile(items: Array<Object>, fileTitle: string): void {
    let csv = this.convertToCSV(items);
    let exportedFileName = fileTitle || 'export.csv';
    let blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    let link = document.createElement('a');
    if (link.download !== undefined) {
      let url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', exportedFileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  /**
   * Function to export data to Excel file with formatting support (bold headers)
   * @param items Array of data objects
   * @param fileTitle Name of the file
   * @param boldRows Array of row indices that should be bold (0-based)
   * @param customizeFn Optional callback to further customize the worksheet
   * @param forceTextFormat When true, all cell values are kept as text (numeric strings are
   *        NOT converted to numbers and cells are formatted as TEXT). Matches the legacy
   *        Report Data Transfer export where every column is TEXT so data is not altered.
   * @param sheetName Optional worksheet tab name (defaults to "Sheet1"). Excel caps this at 31 chars.
   */
  public static exportToExcelFile(
    items: Array<Object>,
    fileTitle: string,
    boldRows: number[] = [],
    customizeFn?: (worksheet: object) => void,
    forceTextFormat = false,
    sheetName = 'Sheet1'
  ): void {
    // Dynamic import of exceljs to avoid bundle bloat
    import('exceljs').then(ExcelJS => {
      const workbook = new ExcelJS.default.Workbook();
      // Excel worksheet names are limited to 31 chars and cannot contain : \ / ? * [ ]
      const safeSheetName = (sheetName || 'Sheet1').replace(/[:\\/?*[\]]/g, '_').substring(0, 31) || 'Sheet1';
      const worksheet = workbook.addWorksheet(safeSheetName);

      // Convert items to rows, converting numeric strings to numbers
      const rows: (string | number)[][] = items.map(item => {
        const row: (string | number)[] = [];
        for (const key in item) {
          if (item.hasOwnProperty(key)) {
            let value = item[key];

            if (typeof value === 'string') {
              // Remove leading apostrophe if present (used to force text in CSV)
              if (value.startsWith('\'')) {
                value = value.substring(1);
              }
              // Convert numeric strings to numbers unless the caller wants everything
              // kept as text (legacy Report Data Transfer keeps all columns TEXT).
              if (!forceTextFormat) {
                const numValue = Number(value);
                if (!isNaN(numValue) && value.trim() !== '') {
                  value = numValue;
                }
              }
            }

            row.push(value);
          }
        }
        return row;
      });

      // Add rows to worksheet
      rows.forEach((row, rowIndex) => {
        const excelRow = worksheet.addRow(row);

        // Apply formatting to all cells
        excelRow.eachCell((cell) => {
          // Left align all cells
          cell.alignment = { horizontal: 'left', vertical: 'top' };

          // Force TEXT number format so Excel does not reinterpret values (e.g. drop
          // leading zeros or convert to scientific notation) — matches legacy behavior.
          if (forceTextFormat) {
            cell.numFmt = '@';
          }

          // Apply bold formatting to specified rows
          if (boldRows.includes(rowIndex)) {
            cell.font = { bold: true };
          }
        });
      });

      // Auto-fit column widths
      worksheet.columns.forEach(column => {
        let maxLength = 0;
        column.eachCell({ includeEmpty: true }, cell => {
          const cellValue = cell.value ? cell.value.toString() : '';
          maxLength = Math.max(maxLength, cellValue.length);
        });
        column.width = Math.min(maxLength + 2, 50); // Cap at 50 characters
      });

      if (customizeFn) {
        customizeFn(worksheet);
      }

      // Generate Excel file and trigger download
      const exportedFileName = fileTitle || 'export.xlsx';
      workbook.xlsx.writeBuffer().then(buffer => {
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const link = document.createElement('a');
        if (link.download !== undefined) {
          const url = URL.createObjectURL(blob);
          link.setAttribute('href', url);
          link.setAttribute('download', exportedFileName);
          link.style.visibility = 'hidden';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      });
    });
  }

  public static copySvgAsImage(
    svgElement: SVGElement,
    titles: { text: string; font: string; color: string; lineHeight: number }[] = [],
    padding: number = 20
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!svgElement) {
        reject(new Error('No SVG element provided'));
        return;
      }

      const svgData = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      const titleHeight = titles.length > 0
        ? padding + titles.reduce((h, t) => h + t.lineHeight, 0) + padding
        : 0;

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height + titleHeight;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        let yOffset = padding;
        titles.forEach((t) => {
          ctx.font = t.font;
          ctx.fillStyle = t.color;
          ctx.textAlign = 'center';
          yOffset += t.lineHeight;
          ctx.fillText(t.text, canvas.width / 2, yOffset);
        });

        ctx.drawImage(img, 0, titleHeight);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (blob) {
            navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(resolve, reject);
          } else {
            reject(new Error('Failed to create image blob'));
          }
        }, 'image/png');
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load SVG image'));
      };

      img.src = url;
    });
  }

  /** Function to export text-delimited file
   * @param textContent The text content to export
   * @param fileTitle The filename for the export
   */
  public static exportTextDelimitedFile(textContent: string, fileTitle: string): Promise<{ success: boolean; filename?: string }> {
    const exportedFileName = fileTitle || 'export.txt';
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8;' });

    // Use traditional download (automatic download to browser's default location)
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', exportedFileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return Promise.resolve({ success: true, filename: exportedFileName });
  }

  /** Function to filter and array based on a flag
   * @param items Array of the data
   * @param flag Items are filter based on the value of the flag
   * @param propToCheck If flag is false, this prop is used to filter the array
   */
  public static filterArrayWithFlag(items: Array<object>, flag: boolean, propToCheck: string) {
    return items.filter((x) => flag || x[propToCheck]);
  }

  //method to clone FormControl creates new instance of form control
  public static cloningFormControl(control: AbstractControl) {
    if (control instanceof FormControl) {
      return new FormControl(control?.value);
    } else if (control instanceof FormGroup) {
      const formgroupInstanceCopy = new FormGroup({});
      const lengthofObjectControls = Object.keys(control?.controls)?.length;
      for (let i = 0; i < lengthofObjectControls; i++) {
        formgroupInstanceCopy.addControl(
          Object.keys(control?.controls)[i],
          this.cloningFormControl(control?.controls[Object.keys(control?.controls)[i]])
        );
      }
      return formgroupInstanceCopy;
    } else if (control instanceof FormArray) {
      const formarrayInstanceCopy = new FormArray([]);
      const lengthofControls = control?.controls?.length;
      for (let j = 0; j < lengthofControls; j++) {
        formarrayInstanceCopy.push(this.cloningFormControl(control?.controls[j]));
      }
      return formarrayInstanceCopy;
    }
  }
  /** Function to Validate URL passed as parameter
   * @param url can pass the url required for testing
   */
  public static isValidURL(url: string) {
    const urlRegex =
      /^((http|https):\/\/)[-a-zA-Z0-9@:%._\+~#?&//=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%._\+~#?&//=]*)$/;
    return urlRegex.test(url);
  }

  // Names should always arrive as "Lastname,Firstname" but sometimes come back as
  // "Lastname Firstname" instead - turn the separating space into a comma in that case.
  public static formatLastFirst(name: string): string {
    if (!name || name.includes(',')) {
      return name;
    }
    return name.replace(' ', ',');
  }

  /** function to Format a given DOB string to mm-dd-yyyy format */
  public static formatDOBDate(dob: string): string {
    let output: string = '';
    let patDOB: Date = new Date(dob);
    output = patDOB
      .toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
      })
      .replace(/\//g, '-');
    return output;
  }

  public static setupAppVarComboWithSubscription(
    dateControl: AbstractControl,
    timeControl: AbstractControl,
    comboControl: AbstractControl
  ) {
    let array: Subscription[] = [];
    array.push(
      dateControl.valueChanges.subscribe((dateValue) => {
        const comboVal = timeControl?.value ? `${dateValue}#${timeControl.value}` : dateValue;
        comboControl.patchValue(comboVal ?? '');
      })
    );
    array.push(
      timeControl.valueChanges.subscribe((timeValue) => {
        const comboVal = `${dateControl.value}#${timeValue}`;
        /* istanbul ignore next - template literal is always a string, ?? never triggers */
        comboControl.patchValue(comboVal ?? '');
      })
    );
    return array;
  }

  public static customSort(event: SortEvent, itemsFormArray, headerConfig) {
    const field = event.field;
    const order = event.order;
    const column = headerConfig?.find((col) => col.field === field);
    const config = column;

    itemsFormArray.sort((a, b) => {
      let aValue;
      let bValue;

      if (config?.isDictionary) {
        const aDict = a instanceof FormGroup && a.get(field) ? a.get(field)?.value : a;
        const bDict = b instanceof FormGroup && b.get(field) ? b.get(field)?.value : b;
        /* AB#1730xxx (Medications grid sort) - the collapsed cell shows `DisplayValue` ahead of `Name`
         * whenever the column opts into `preferDisplayValue` (see `grid.component.html`'s cell template
         * and `dictionarylocal.component.ts`'s `onSelect`/`writeValue`). Sorting by `Name` alone while
         * the visible text is `DisplayValue` made the sort order look scrambled against what the user
         * actually sees, so this mirrors that same precedence here. */
        aValue = (config?.preferDisplayValue && aDict?.DisplayValue) || aDict?.Name;
        bValue = (config?.preferDisplayValue && bDict?.DisplayValue) || bDict?.Name;
      } else {
        aValue = (a as FormGroup).get(field)?.value;
        bValue = (b as FormGroup).get(field)?.value;
      }

      let result: number;

      switch (config?.dataType) {
        case 'number':
          result = this.compareNumbers(aValue, bValue);
          break;
        case 'date':
          result = this.compareDates(aValue, bValue);
          break;
        case 'string':
        default:
          result = this.compareStrings(aValue, bValue);
          break;
      }

      return order === 1 ? result : -result;
    });
  }

  public static compareNumbers(a: number, b: number): number {
    return a - b;
  }

  public static compareDates(a: Date | null | undefined | string, b: Date | null | undefined | string): number {
    const parseDate = (value: Date | null | undefined | string): number => {
      if (value == null || value === '') {
        return 0; // Treat null, undefined, and empty string as epoch (1970-01-01)
      }
      const date = new Date(value);
      return isNaN(date.getTime()) ? 0 : date.getTime();
    };

    const first = parseDate(a);
    const second = parseDate(b);

    return first - second;
  }

  public static compareStrings(a: string, b: string): number {
    if (a === null)
      // a is null? last
      return 1;
    else if (b === null)
      // b is null? last
      return -1;
    else {
      /* AB#1730xxx (Medications grid sort) - plain lexicographic compare put '10mg' before '2mg' before
       * '5mg' for free-text values like Dose that mix digits with units. `numeric: true` makes
       * `localeCompare` treat embedded digit runs as numbers, so it sorts '2mg' < '5mg' < '10mg' - what
       * a user scanning the column actually expects - while still sorting purely alphabetic values as
       * before. */
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    }
  }

  public static markRequired(formControl: AbstractControl, model, fieldID: string) {
    const hasVal = formControl.hasValidator(Validators.required);
    if (!hasVal && model?.isMandatory?.get(fieldID)) {
      formControl.addValidators(Validators.required);
    } else if (hasVal && !model?.isMandatory?.get(fieldID)) {
      formControl.removeValidators(Validators.required);
    }
    formControl.updateValueAndValidity();
  }

  /**
   * On a freshly-mounted (never-visited) User Fields tab, Save can navigate there before
   * markRequired() has had a chance to attach Validators.required, so formControl.status can
   * still read 'VALID' on the first Save (AB#1727122). model.isMandatory is the same Map
   * markRequired() itself reads - checking it directly here bypasses that attachment race. When
   * the control is still 'VALID', force-flips it invalid once so the wrapper's "This field is
   * required" text (which reads formControl.errors.required) stays in sync with the red border.
   * @param formControl the field's own FormControl
   * @param model the field's model (same reference markRequired() reads model.isMandatory from)
   * @param fieldID the field's FieldID
   * @param inGrid whether the field is inside a grid row (grid fields are excluded, same as markRequired())
   * @param clikedsaveForm whether this field's own save-click subscription has fired
   * @param submitDisplayStatus the validationDisplayStatus$ signal passed in from the template
   * @returns true when the field is mandatory and currently empty
   */
  public static checkMandatoryAndEmpty(
    formControl: AbstractControl,
    model,
    fieldID: string,
    inGrid: boolean,
    clikedsaveForm: boolean,
    submitDisplayStatus: boolean
  ): boolean {
    const isMandatoryAndEmpty = clikedsaveForm && !inGrid && !!model?.isMandatory?.get(fieldID) && !formControl?.value;

    if (submitDisplayStatus && isMandatoryAndEmpty && formControl?.status === 'VALID') {
      formControl.setErrors({ required: true });
    }

    return isMandatoryAndEmpty;
  }
}

/**
 * isEmpty checks if an object is empty
 *
 * @param obj the object being checked
 * @return boolean value true if the object is empty.
 */
export const isEmpty = (obj): boolean => {
  for (const o in obj) {
    if (typeof obj[o] === 'object') {
      // a FormArray is returned when the item's value for a higher level form group is investigated,
      // so need to loop over the FormArray and treat it special.
      if (obj[o] !== null) {
        if (obj[o].controls !== undefined && obj[o].value !== undefined) {
          if (!isEmpty(obj[o].value)) {
            return false;
          }
        } else {
          if (!isEmpty(obj[o])) {
            return false;
          }
        }
      }
    } else {
      if (obj[o] !== undefined) {
        // return false if this isn't null, emptystring, or OID=0
        if (obj[o] !== null && obj[o] !== '' && !(o === 'OID' && obj[o] === 0) && o !== 'FieldID' && o !== 'isNew') {
          return false;
        }
      }
    }
  }
  return true;
};

/**
 * objectHasValue returns a boolean true if a object has a value
 *
 * @param item is the object being checked.
 * @return boolean value true if the item can be deleted, false otherwise
 */
export const objectHasValue = (item): boolean => {
  if (!item) {
    return false;
  }
  if (item) {
    return !isEmpty(item);
  }
  /* istanbul ignore next - unreachable: !item and item branches are exhaustive */
  return false;
};

/**
 * hasValue returns a boolean true if a control has a value
 *
 * @param item is the form field being checked.
 * @return boolean value true if the item can be deleted, false otherwise
 */
export const hasValue = (item): boolean => {
  // return (item.value == null);
  if (!item) {
    return false;
  }
  if (item?.value) {
    return !isEmpty(item.value);
  }
  return false;
};

/**
 * fieldMarkupText returns back the field markup based on a text value.
 *
 * @param value is the value being analyzed
 * @return string with the fixed value.
 */
export const fieldMarkupText = (value: string, padEmpty = true) => {
  if (padEmpty) {
    if (value === undefined || value === null || value === '') {
      value = '--';
    }
  }
  if (value === '<Blocked>') {
    value = '';
  }
  if (value === '<Secured Entry>') {
    value = 'Secured Entry';
  }
  return value;
};

/**
 * removeMarkup strips any trailing non-alphabetic character(s) (e.g. a trailing colon) off a label
 * string returned by the API — the same helper `patheader.component.ts` keeps locally for its own
 * `*Label` fields (`EncLevelIDLabel`, `PatientID1Label`, etc.).
 *
 * @param input the label text to clean up
 * @return the cleaned-up string, or '' when input is falsy
 */
export const removeMarkup = (input: string): string => {
  if (input) {
    return input.replace(/([^a-zA-Z])+$/, '');
  }
  return '';
};

/**
 * updateFormValidity - Angular cannot support full descendant validation, so we must recurse through the form to validate the whole thing on save.
 *
 * @param parentControl - Initially, this is the riskEventForm. However, this is a recursive function,
 *                        and will get continually called as deeply as there are controls in the form.
 */
export const updateFormValidity = (parentControl) => {
  if (parentControl.controls) {
    updateFormValidity(parentControl.controls);
  } else {
    const keyList = Object.keys(parentControl);
    for (let key of keyList) {
      const childControl = parentControl[key];
      if (childControl.controls) {
        updateFormValidity(childControl.controls);
      } else {
        const localControl = childControl as UntypedFormControl;
        localControl.updateValueAndValidity();
      }
    }
  }
};

/**
 * The dotted paths (`Group.Array.0.Control`) of every leaf control that is touched or dirty — the state a field's
 * inline error is gated on — so a pill can store it and {@link markControlPathsTouched} can bring it back.
 * @param skip - leaves (and their subtrees) to leave out, e.g. transient rows not rebuilt on restore.
 */
export const touchedControlPaths = (root: AbstractControl | null, skip?: (control: AbstractControl) => boolean): string[] => {
  const paths: string[] = [];
  const walk = (control: AbstractControl, path: string): void => {
    if (skip?.(control)) {
      return;
    }
    const children = (control as UntypedFormGroup).controls as Record<string, AbstractControl> | AbstractControl[] | undefined;
    if (children && typeof children === 'object') {
      Object.entries(children).forEach(([key, child]) => walk(child, path ? `${path}.${key}` : key));
      return;
    }
    if (path && (control.touched || control.dirty)) {
      paths.push(path);
    }
  };
  if (root) {
    walk(root, '');
  }
  return paths;
};

/** Marks the controls at `paths` (from {@link touchedControlPaths}) as touched; paths that no longer exist are ignored. */
export const markControlPathsTouched = (root: AbstractControl | null, paths: string[] | null | undefined): void => {
  (paths ?? []).forEach((path) => root?.get(path)?.markAsTouched());
};

/** disables an individual control */
export const disableControl = (control: UntypedFormControl, active: boolean) => {
  if (active) {
    if (control?.disabled) {
      control.enable();
    }
  } else {
    if (control?.enabled) {
      control.disable();
    }
  }
};

/**
 * getStyledText - get styled name highlights the typeahead qualifiers in a blue text per the design and returns back HTML for the search fields
 *
 *  @param text - Text to be styled
 * @param dictionaryQuery - Text to be matched
 */
export const getStyledText = (text: string = '', query: string[]) => {
  if (query) {
    if (query.length > 0) {
      const regex = new RegExp(escapeStringRegexp(query[0]), 'gi');
      if (text?.search(regex) >= 0) {
        return (
          text.substr(0, text.search(regex)) +
          '<span class="query-highlight">' +
          text.substr(text.search(regex), query[0].length) +
          '</span>' +
          text.substr(text.search(regex) + query[0].length)
        );
      }
    }
  }
  return text;
};

/** check whether the device is ipad or not */
export const isIOSDevice = (): boolean => {
  return /(iPad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

/**
 * getElapsedDayTimeValue - convert the day and time into date, by adding upon current date time
 * @param dayTime - number of days and hours minutes
 * @returns Date by adding day and time to current date and time
 */
export function getElapsedDayTimeValue(dayTime: string): Date {
  try {
    let resultDate = new Date();
    const dayTimeArr = dayTime.split(' '); // sample dayTime - '22 Days 6:00'
    if (dayTimeArr?.length === 3) {
      const timeArr = dayTimeArr[2].split(':');
      resultDate.setDate(resultDate.getDate() + Number(dayTimeArr[0]));
      resultDate.setHours(resultDate.getHours() + Number(timeArr[0]));
      resultDate.setMinutes(resultDate.getMinutes() + Number(timeArr[1]));
    }
    return resultDate;
  } catch (_error) {
    return undefined;
  }
}

/**
 * htmlStringToElement- convert  htmlString to HTMLElement
 * @param htmlString - html string
 * @returns - HTMLElement the content is wrapped as <template>htmlelement..</template>
 */
export function htmlStringToElement(htmlString: string) {
  let template = document.createElement('template');
  template.innerHTML = htmlString;
  return template;
}

/**
 * checks whether the fieldType is computed
 * @param fieldType - fieldtype
 * @returns - true if the field type is ElapsedCombinedDateTime ,ElapsedDays,ElapsedTime,Computed, Categorical
 */
export function isComputedField(fieldType: string): boolean {
  return (
    fieldType === BaseFieldTypes.ElapsedCombinedDateTime ||
    fieldType === BaseFieldTypes.ElapsedDays ||
    fieldType === BaseFieldTypes.ElapsedTime ||
    fieldType === BaseFieldTypes.Computed ||
    fieldType === BaseFieldTypes.Categorical
  );
}

/**
 * isComputedRuleAction - check whether the ruleAction are of computed type
 * @param ruleAction RuleAction
 * @returns true if ruleactions are computed type
 */
export function isComputedRuleAction(ruleAction: RuleAction) {
  return (
    ruleAction === RuleAction.ComputeElapsedDate ||
    ruleAction === RuleAction.ComputeElapsedCombo ||
    ruleAction === RuleAction.ComputeElapsedTime ||
    ruleAction === RuleAction.ComputeComputed ||
    ruleAction === RuleAction.ComputeCategorical
  );
}

/** checks whether the fieldType uses real-time validation responses (not 'On Save')
 * @param fieldType - fieldtype
 * @returns - true if the field type should display validations in real-time
 */
export function hasRealTimeValidation(fieldType: string): boolean {
  return (
    fieldType === BaseFieldTypes.TextSingle ||
    fieldType === BaseFieldTypes.Numeric ||
    fieldType === BaseFieldTypes.TimeField ||
    fieldType === BaseFieldTypes.DateField
  );
}

export function trackByFn(index: number): number {
  return index;
}
export function trackByFnByItem(index: number, item: unknown): unknown {
  return item;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function deepCloneObj(fromObject: any, toObject?) {
  if (fromObject === null || typeof fromObject !== 'object') {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return fromObject;
  }
  if (fromObject.constructor !== Object && fromObject.constructor !== Array) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return fromObject;
  }
  /* istanbul ignore next - unreachable: prior guard already returns non-Object/Array constructors */
  if (
    fromObject.constructor === Date ||
    fromObject.constructor === RegExp ||
    fromObject.constructor === Function ||
    fromObject.constructor === String ||
    fromObject.constructor === Number ||
    fromObject.constructor === Boolean
  )
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return new fromObject.constructor(fromObject);

  toObject = toObject || new fromObject.constructor();
  // eslint-disable-next-line guard-for-in
  for (let item in fromObject) {
    toObject[item] = typeof toObject[item] === 'undefined' ? deepCloneObj(fromObject[item], null) : toObject[item];
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return toObject;
}

/** $C(4) the secure-comment control prefixes onto a new, unsaved comment (comment.component updateValues). */
const SECURE_COMMENT_MARKER = String.fromCharCode(4);

const hasSecureCommentMarker = (fieldData: UserFormFieldData): boolean =>
  typeof fieldData?.DisplayValue === 'string' && fieldData.DisplayValue.startsWith(SECURE_COMMENT_MARKER);

/**
 * User Fields data as a save request must carry it: the leading $C(4) secure-comment marker removed from every
 * `Data[].DisplayValue` (grid cells included - they are flat `Data` rows). Bug 1737738: posted as-is, it fails the save.
 *
 * Non-mutating on purpose - wrap only the outbound payload, never assign the result back to a module's extScreenData:
 * that object is also the tab's `[formRawData]` and pill snapshot, where comment.component createArray relies on the
 * marker to restore an unsaved comment as *new*.
 * @param screenData User Fields data (a module's extScreenData or `UserFieldsComponent.userFieldsData()`)
 * @returns screenData itself when nothing is marked, otherwise a copy with only the marked rows rewritten
 */
export function withoutSecureCommentMarkers<T extends UserFormForm | null | undefined>(screenData: T): T {
  const data = screenData?.Data;
  if (!data?.some(hasSecureCommentMarker)) {
    return screenData;
  }
  return {
    ...screenData,
    Data: data.map((fieldData) =>
      hasSecureCommentMarker(fieldData)
        ? { ...fieldData, DisplayValue: fieldData.DisplayValue.substring(1) }
        : fieldData
    ),
  };
}
