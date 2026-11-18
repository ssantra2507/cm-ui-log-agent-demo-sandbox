import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  forwardRef,
  HostBinding,
  inject,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import { getLocale, updateLocale } from 'ngx-bootstrap/chronos';
import { BsDatepickerConfig, BsDatepickerDirective } from 'ngx-bootstrap/datepicker';
import { DeviceDetectorService } from 'ngx-device-detector';
import { timer } from 'rxjs';
import { UIControlComponent } from '../uicontrol.component';

/** Component declarator for the date component */
@Component({
  standalone: false,
  selector: 'cm-date',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DateComponent),
      multi: true,
    },
  ],
  templateUrl: './date.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./date.component.scss'],
})

/** Export class for the date component */
export class DateComponent extends UIControlComponent<string> implements OnInit, AfterViewInit, OnDestroy {
  /** minDate */
  public minDate = new Date('1800-01-02T00:00:00.000Z');

  /** bsValue - set the bsValue */
  public bsValue: string | Date;

  /** showing */
  public isOpen = false;

  /** previousValue */
  private previousValue = null;

  /** checks if date is coming from calendar */
  public fromCalendar = false;

  @Input()
  public dpConfig: Partial<BsDatepickerConfig> = {};

  private readonly baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date'
  };

  private readonly ngZone = inject(NgZone);

  /** Constructor for new instance */
  constructor(public deviceService: DeviceDetectorService, private cdRef: ChangeDetectorRef) {
    super();
    let defaultLocale = getLocale();
    defaultLocale._config.invalidDate = '';
    updateLocale(defaultLocale._abbr, defaultLocale._config);
  }

  ngOnInit(): void {
    this.dpConfig = {
      ...this.baseDpConfig,
      ...this.dpConfig
    };
    if (this.dpConfig.minDate) {
      this.minDate = this.dpConfig.minDate;
    }
  }

  /** Setup DatePicker placement to top if it is near to page bottom */

  public setDatepickerPlacement(): void {
    let inpTopCord = this.inp.nativeElement.getBoundingClientRect().top;
    let winInnerHeight = window.innerHeight;
    if (winInnerHeight - inpTopCord >= 300) {
      this.datepicker.placement = 'bottom';
    } else {
      this.datepicker.placement = 'top';
    }
  }

  /** Bootstrap date picker instance */
  @ViewChild(BsDatepickerDirective, { static: false }) private datepicker: BsDatepickerDirective;

  /** Host Binding */
  @HostBinding('attr.currentDateError') protected currentDateErrorMessage = '';

  /** Input */
  @Input()
  public set currentDateError(value: string) {
    this.currentDateErrorMessage = value;
  }
  /** getter for has Invalid date */
  public get currentDateError() {
    const current = this.value;
    const parts = current?.split('/');
    const curredate: string = parts[2];

    if (curredate < '1800') {
      this.bsValue = '';
      this.value = '';
    }

    return (this.currentDateErrorMessage = '');
  }

  /** Getter for value
   * @return value
   */
  public get value(): string {
    return this._value;
  }

  /** Setter for value */
  public set value(val) {
    if (this._value !== val) {
      if (this.inp?.nativeElement) {
        this.inp.nativeElement.value = val;
      }
      const pVal = this._value;
      this._value = val;
      if (this.validChange(pVal, val)) {
        if (this.onChangeFn) {
          this.onChangeFn(val);
          if (!this.isFocused) {
            this.cdRef.detectChanges();
          }
        }
        if (this.onTouchedFn) {
          this.onTouchedFn();
        }
        this.emitChange();
      }
    }
  }

  private validChange(val1: string, val2: string): boolean {
    if (!this.hasBeenInitialized) return false;
    if (val1 === val2) return false;
    return !!val1 || !!val2;
  }

  /** ngAfterViewInit - Adds scroll event listener and marks the page as loaded */
  public ngAfterViewInit(): void {
    // Registered outside the zone: every live cm-date gets every scroll/resize in the app, and the
    // handlers only do work when this picker is open, so they re-enter the zone only in that case.
    this.ngZone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.onScroll, true);
      window.addEventListener('resize', this.onscreenResize, true);
    });
    this.hasBeenInitialized = true;
  }

  /** Ng Destory */
  public ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onScroll, true);
    // Was `addEventListener`, so the resize handler was never removed: `window` kept every destroyed
    // cm-date (and, through its view, the whole screen it sat on) alive, one more per destroy.
    window.removeEventListener('resize', this.onscreenResize, true);
  }

  /** Handle Change Event
   */
  public onChange(event): void {
    this.value = event.srcElement.value;
  }

  /** Get the Month's number from its name
   * @param name is the name of the month
   * @returns the number for the month (1-12) or -1 when the name is invalid
   */
  public getMonth(name: string): number {
    const monthNames = [
      'january',
      'february',
      'march',
      'april',
      'may',
      'june',
      'july',
      'august',
      'september',
      'october',
      'november',
      'december',
    ];
    let month = -1;
    const long = name.length;
    for (let ii = 0; ii < 12; ii++) {
      if (name === monthNames[ii].substr(0, long)) {
        month = ii + 1;
        break;
      }
    }
    return month;
  }

  /** Determine how many characters of the name of the month are specified
   * @param name is the tail-end of the string entered
   * @returns the number of characters that identify the month
   */
  public getMonthNameLength(name: string): number {
    name = name + ' ';
    let count = 0;
    for (let ii = 0; ii < name.length; ii++) {
      if (name.charCodeAt(ii) < 97 || name.charCodeAt(ii) > 122) {
        break;
      }
      count++;
    }
    return count;
  }
/** Resolve a typed month-only shortcut (e.g. "jun", "jun25", "june 2025") against a month name and,
   *  when given, a 2- or 4-digit year; a bare month name takes the current year instead.
   * @param typed the lower-cased, trimmed value the user typed
   * @returns the resolved month (1-12) and year, or null when it is not a recognizable month shortcut
   */
  private parseMonthYearShortcut(typed: string): { month: number; year: number } | null {
    const long = this.getMonthNameLength(typed);
    const month = long ? this.getMonth(typed.substr(0, long)) : -1;
    if (month <= 0) {
      return null;
    }
    const rest = typed.substr(long).replace(/[/ .-]/g, '');
    if (rest === '') {
      return { month, year: new Date().getFullYear() };
    }
    if (/^[0-9]{2}$/.test(rest)) {
      return { month, year: Math.floor(new Date().getFullYear() / 100) * 100 + Number(rest) };
    }
    if (/^[0-9]{4}$/.test(rest)) {
      return { month, year: Number(rest) };
    }
    return null;
  }

  /** Find the appropriate year:
   *  current year if the date is up to 275 days ahead(365-90=275)
   *  previous year if it's more
   */
  private findYear(day: number, month: number): number {
    const today = new Date();
    let year = today.getFullYear();
    const other = new Date(year, month - 1, day);
    const diffTime = Math.abs(today.getTime() - other.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 275) {
      year--;
    }
    return year;
  }

  /** Create date format mm/dd/yyyy,
   *  padding with zeroes where needed
   * @param day is the day number in the month
   * @param month is the month number
   * @param year is the year number
   * @returns mm/dd/yyyy formated date
   */
  public zeroPad(day: number, month: number, year: number): string {
    // const maxdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const dayString = day < 10 ? '0' + day : '' + day;
    const monthString = month < 10 ? '0' + month : '' + month;
    return monthString + '/' + dayString + '/' + year;
  }

  /** Format Date */
  private formatDate(event, date: Date): string {
    const day = date.getDate();
    const month = date.getMonth();
    const year = date.getFullYear();
    event.setDate(day);
    event.setMonth(month);
    event.setYear(year);
    return this.zeroPad(day, month + 1, year);
  }

  /** Store the (converted) value
   * Note that both the display value and the internal settings for the object need to be updated.
   * @param event the change event for the date component
   * @param value the display value
   * @day the day of the month
   * @month the number for the month (1-12), note that the internal value is (0-11)
   * @year the numver for the year
   */
  private setIt(event, value: string, day: number, month: number, year: number): void {
    this.value = value;
    event.setFullYear(year);
    event.setMonth(month - 1);
    event.setDate(day);
  }

  /**
   * Sets input from calendar to false when a key is pressed
   */
  public onKeyPress(event): void {
    this.fromCalendar = false;
    if (event?.code) {
      switch (event.code) {
        case 'Tab':
          this.isOpen = false;
          break;
        case 'Backspace': {
          const input = this.inp?.nativeElement;
          const wholeValueSelected =
            input?.value?.length > 0 && input.selectionStart === 0 && input.selectionEnd === input.value.length;
          if (input?.value?.length <= 1 || wholeValueSelected) {
            // Drop the stale typed text and last valid value as well: the timer below calls bsChange('')
            // before keyup refreshes typedValue, and month mode would otherwise treat that leftover text
            // as an invalid entry and restore previousValue.
            this.typedValue = '';
            this.previousValue = '';
            this.value = '';
          }
          break;
        }
      }
    }
    setTimeout(() => {
      if (this.inp.nativeElement.value === '') {
        this.bsChange('');
      }
    }, 10);
  }
  public onclick(){
     if(this._cmClass.includes('sidebarCalendar')){
      this.inp?.nativeElement.click();
     }
  }

  /**
   * Sets input from calendar to true when a calendar is shown
   */
  public onShown(): void {
    /** timer/delay is need to detect the datepickermodal element while it is showing */
    timer(0).subscribe(() => this.preventDatepickerOffScreen());
    this.fromCalendar = true;
    this.isOpen = true;
  }
  onscreenResize = () => {
    /** LandscapeView for tablet */
    if (window.screen.availHeight < window.screen.availWidth && this.deviceService.isTablet()) {
      this.ngZone.run(() => timer(0).subscribe(() => this.preventDatepickerOffScreen()));
    }
  };
  /** onCalendarButtonClick - sets the bsValue to push through onto the calendar */
  public onCalendarButtonClick(): void {
    this.isOpen = !this.isOpen;
    const inputVal = this.inp.nativeElement.value;
    this.setDatepickerPlacement();

    if (inputVal !== '') {
      // account for the patient registration special invalid date messages
      if (
        this.currentDateError.toUpperCase().indexOf('INVALID DATE') > -1 ||
        this.currentDateError.toUpperCase().indexOf('INVALID BIRTH DATE') > -1 ||
        this.currentDateError.toUpperCase().indexOf('INVALID EFFECTIVE DATE') > -1 ||
        this.currentDateError.toUpperCase().indexOf('INVALID TERMINATION DATE') > -1 ||
        this.currentDateError.toUpperCase().indexOf('CANNOT BE IN THE FUTURE') > -1
      ) {
        this.bsValue = '';
        this.value = '';
      } else {
        const newDate = new Date(inputVal);
        if (!isNaN(newDate.getTime())) {
          this.bsValue = newDate;
        }
      }
    } else {
      this.bsValue = '';
      this.value = '';
    }
  }

  /**
   * Sets input from calendar to false when a calendar is hidden
   */
  public onHidden(): void {
    this.fromCalendar = false;
    this.isOpen = false;
  }

  private typedValue: string = '';

  public bsKeyDown(): void {
    this.typedValue = this.inp?.nativeElement?.value;
  }

  /** Handle Change Event */
  public bsChange(event): void {

    if (this.dpConfig?.minMode === 'month') {
      if (event instanceof Date && !isNaN(event.getTime())) {
            const month = (event.getMonth() + 1).toString().padStart(2, '0');
            const year = event.getFullYear();

            this.value = `${month}/${year}`;
            this.bsValue = event;
            this.typedValue = '';
            this.previousValue = this.value;
            return;
          }

       // Typed shortcuts for month-only fields: a bare month name/abbreviation (e.g. "jun") resolves
      // against the current year; one followed by a 2- or 4-digit year (e.g. "jun25", "june 2025")
      // resolves against that year instead. A full day/month/year value has no "day" to anchor to here,
      // so month-mode never falls through to the day-based parsing cascade below.
      const typed = (this.typedValue ?? '').toLowerCase().replace(/^\s+|\s+$/g, '');
      this.typedValue = '';
      if (typed) {
        const shortcut = this.parseMonthYearShortcut(typed);
        if (shortcut) {
          this.value = `${shortcut.month.toString().padStart(2, '0')}/${shortcut.year}`;
        } else {
          this.setPreviousValue();
        }
        this.previousValue = this.value;
      }
      return;
    }
    if (this.inp && this.hasBeenInitialized) {
      if (this.inp.nativeElement.value === '') {
        this.value = '';
      }
    }

    if (event !== null) {
      if (this.hasBeenInitialized && typeof event === 'object') {
        const eventDate = JSON.stringify(event);
        let year = 0;
        let month = 0;
        let day = 0;
        if (eventDate && this.typedValue?.toLowerCase() === '') {
          if (
            RegExp('^[0-9]{2}[/]{1}[0-9]{2}[/]{1}[0-9]{4}$').test(this.inp.nativeElement.value) ||
            this.inp.nativeElement.value === '' ||
            this.fromCalendar
          ) {
            if (eventDate !== 'null') {
              // Datepicker send event year with 4 digit always
              year = event.getFullYear();
              month = event.getMonth() + 1;
              day = event.getDate();
              // if we end in 0000 or 0001 to 0009 then allow standard parsing and the validator to mark as invalid.
              if (RegExp('(0{3}[0-9])').test(this.inp.nativeElement.value)) {
                this.value = this.inp.nativeElement.value;
              } else {
                this.setIt(event, this.zeroPad(day, month, year), day, month, year);
              }
            }
          }
        }
        let current: string = this.typedValue?.toLowerCase();
        // Trim leading and trailing spaces

        current = current?.replace(/^\s+|\s+$/g, '');
        // if Datepicker send null value, it will take typedValue field, convert date format and get full year. whereever use current string value split, can be utilize this value.
        if (year === 0) {
          year = new Date(current).getFullYear();
        }
        if (current) {
          const today = new Date();
          let long = 0;
          if (this.typedValue?.toLowerCase() === '') {
            this.value = this.inp.nativeElement.value;
          }
          if (current === 't') {
            // t/T fills today's date
            this.value = this.formatDate(event, today);
          } else if (RegExp('^[t]?[+-]{1}[0-9]*$').test(current)) {
            // +n is n days after today, -n = n days before today
            current = current.replace(/t/g, '');
            const plusmin = current.substr(0, 1) === '-' ? -1 : 1;
            const days = +current.substr(1);
            const otherDate = new Date();
            otherDate.setDate(today.getDate() + plusmin * days);
            this.value = this.formatDate(event, otherDate);
          } else if (RegExp('^[a-z]{3,9}[/ .-]?[0-9]*$').test(current)) {
            // e.g.: JUN1 or JUN/01
            long = this.getMonthNameLength(current);
            month = this.getMonth(current.substr(0, long));
            if (month > 0) {
              current = current.replace(/\//g, '');
              current = current.replace(/ /g, '');
              current = current.replace(/-/g, '');
              current = current.replace(/\./g, '');
              day = +current.substr(long);
              year = this.findYear(day, month);
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            } else {
              this.setPreviousValue();
            }
          } else if (RegExp('^[0-9]{1,2}[/ .-]?[a-z]{3,9}$').test(current)) {
            // e.g.: 1JUN or 01/JUN
            current = current.replace(/\//g, '');
            current = current.replace(/ /g, '');
            current = current.replace(/-/g, '');
            current = current.replace(/\./g, '');
            const digits = RegExp('^[0-9]{1}[a-z]{3,9}$').test(current) ? 1 : 2;
            day = +current.substr(0, digits);
            long = this.getMonthNameLength(current.substr(digits));
            month = this.getMonth(current.substr(digits, long));
            if (month > 0) {
              year = this.findYear(day, month);
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            } else {
              this.setPreviousValue();
            }
          } else if (RegExp('^[0-9]{4}$').test(current)) {
            // MMDD
            month = +current.substr(0, 2);
            day = +current.substr(2, 2);
            year = this.findYear(day, month);
            this.setIt(event, this.zeroPad(day, month, year), day, month, year);
          } else if (RegExp('^[0-9]{1,2}[/ .-]{1}[0-9]{1,2}$').test(current)) {
            // MM/DD
            current = current.replace(/ /g, '/');
            current = current.replace(/-/g, '/');
            current = current.replace(/\./g, '/');
            const parts = current.split('/');
            month = +parts[0];
            day = +parts[1];
            year = this.findYear(day, month);
            this.setIt(event, this.zeroPad(day, month, year), day, month, year);
          } else if (RegExp('^[0-9]{6,8}$').test(current)) {
            // MMDDYY{YY}
            month = +current.substr(0, 2);
            day = +current.substr(2, 2);
            let currentyear: number = today.getFullYear();
            let enteryear: string = current.substr(4, current.length - 4);
            if (enteryear.length === 2) {
              year = Math.floor(currentyear / 100) * 100 + Number(enteryear);
            } else if (enteryear.length === 4) {
              year = Number(current.substr(4, current.length - 4));
            }
            this.setIt(event, this.zeroPad(day, month, year), day, month, year);
          } else if (RegExp('^[0-9]{1,2}[/ .-]?[a-z]{3,9}[/ .-]?[0-9]{1,4}$').test(current)) {
            // DD/MMM/YY{YY}
            current = current.replace(/\//g, '');
            current = current.replace(/ /g, '');
            current = current.replace(/-/g, '');
            current = current.replace(/\./g, '');
            const digits = RegExp('^[0-9]{1}[a-z]{3,9}[0-9]{1,4}$').test(current) ? 1 : 2;
            day = +current.substr(0, digits);
            long = this.getMonthNameLength(current.substr(digits));
            month = this.getMonth(current.substr(digits, long));
            if (RegExp('(0{3}[0-9])').test(this.inp.nativeElement.value)) {
              this.value = this.inp.nativeElement.value;
            } else if (month > 0) {
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            } else {
              this.setPreviousValue();
            }
          } else if (RegExp('^[a-z]{3,9}[/ .-]{1}[0-9]{1,2}[/ .-]{1}[0-9]{1,4}$').test(current)) {
            // MMM/DD/YY{YY}
            current = current.replace(/ /g, '/');
            current = current.replace(/-/g, '/');
            current = current.replace(/\./g, '/');
            const parts = current.split('/');
            month = this.getMonth(parts[0]);

            if (RegExp('(0{3}[0-9])').test(this.inp.nativeElement.value)) {
              this.value = this.inp.nativeElement.value;
            } else if (month > 0) {
              day = +parts[1];
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            } else {
              this.setPreviousValue();
            }
          } else if (RegExp('^[0-9]{4}[/ .-]{1}[0-9]{1,2}[/ .-]{1}[0-9]{1,2}$').test(current)) {
            // expected format: yyyy/mm/dd
            current = current.replace(/ /g, '/');
            current = current.replace(/-/g, '/');
            current = current.replace(/\./g, '/');
            const parts = current.split('/');
            day = +parts[2];
            month = +parts[1];
            if (RegExp('(0{3}[0-9])').test(this.inp.nativeElement.value)) {
              this.value = this.inp.nativeElement.value;
            } else {
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            }
          } else if (RegExp('^[0-9]{1,2}[/ .-]{1}[0-9]{1,2}[/ .-]{1}[0-9]{1,4}$').test(current)) {
            // expected format: mm/dd/yy{yy}
            current = current.replace(/ /g, '/');
            current = current.replace(/-/g, '/');
            current = current.replace(/\./g, '/');
            const parts = current.split('/');
            day = +parts[1];
            month = +parts[0];
            if (RegExp('(0{3}[0-9])').test(this.inp.nativeElement.value)) {
              this.value = this.inp.nativeElement.value;
            } else {
              this.setIt(event, this.zeroPad(day, month, year), day, month, year);
            }
          } else {
            this.setPreviousValue();
            console.log('Cannot Parse Date');
          }
        }
      }
      // setTimeout fixes a race issue by preventing function from finishing before values are finished setting
      // so that values are all set before validation checks run.
      setTimeout(() => { }, 10);
      this.previousValue = this.value;
    }

    this.typedValue = '';
  }
  /**
   * Sets previous value
   */
  private setPreviousValue() {
    this.value = this.previousValue;
    if (this.previousValue !== this.inp.nativeElement.value) {
      this.inp.nativeElement.value = this.previousValue;
    }
  }

  /** Make change visible */
  private emitChange(): void {
    this.changed.emit(this._value);
  }

  /** event emitter for onFocus event */
  public onFocus(event): void {
    this.onfocus.emit(event);
    this.isFocused = true;
  }

  /** event emitter for onBlur event */
  public onBlur(event): void {
    this.onblur.emit(event);
    this.isFocused = false;
  }

  /** Scroll event for hiding the calender popup */
  private onScroll = (): void => {
    if (this.isOpen && this.datepicker) {
      this.ngZone.run(() => this.datepicker.hide());
    }
  };

  /** on click event for date input element to supress date calender for iPad  */
  public onInputClick(): void {
    if (!this.readonly && !this.deviceService.isTablet()) {
      this.onCalendarButtonClick();
    }
  }

  /**align/avoid datepicker to go off screen especially for left/right side*/
  preventDatepickerOffScreen() {
    const datePickerModalEl = document.querySelector('.theme-default');
    if (datePickerModalEl) {
      const datePickerModalBoundryVal = datePickerModalEl.getBoundingClientRect();
      const leftSideInRange =
        datePickerModalBoundryVal?.left >= 0 && datePickerModalBoundryVal?.left <= window.innerWidth;
      const rightSideInRange =
        datePickerModalBoundryVal?.right >= 0 && datePickerModalBoundryVal?.right <= window.innerWidth;
      if (leftSideInRange === false) {
        datePickerModalEl.setAttribute('style', `left:${Math.round(Math.abs(datePickerModalBoundryVal?.left)) + 20}px;`);
      } else if (rightSideInRange === false) {
        datePickerModalEl.setAttribute(
          'style',
          `right:${Math.round(Math.abs(datePickerModalBoundryVal?.right)) - window.innerWidth + 20}px`
        );
      } else {
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions
        datePickerModalEl.hasAttribute('style') ? datePickerModalEl.removeAttribute('style') : null;
      }
    }
  }
}
