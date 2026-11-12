import { ChangeDetectorRef, Component, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import moment from 'moment';
import { UIControlComponent } from '../uicontrol.component';

/** component declarator for the time field */
@Component({
  standalone: false,
  selector: 'cm-time',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TimeComponent),
      multi: true,
    },
  ],
  templateUrl: './time.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./time.component.scss'],
})

/** TimeComponent is a common component which allows for reuse of common styling in the CM application */
export class TimeComponent extends UIControlComponent<string> {
  /** previousValue */
  private previousValue = null;

  /** value getter */
  public get value(): string {
    return this._value;
  }

  /** value setter */
  public set value(val: string) {
    const pVal = this._value;
    this._value = val;
    if (this.validChange(pVal, val) && (!this.validateTime() || this._value === '')) {
      // an external value set will retrigger the time validation.
      this.runChange(val);
      if (!this.isFocused) {
        this.cdRef.detectChanges();
      }
    }
  }

  private validChange(val1: string, val2: string): boolean {
    if (!this.hasBeenInitialized) return false;
    if (val1 === val2) return false;
    return !!val1 || !!val2;
  }

  /** constructor for the control */
  constructor(private cdRef: ChangeDetectorRef) {
    super();
  }

  /** control on change event */
  public onChange(event) {
    const val = event?.srcElement?.value;
    this._value = val;
    this.runChange(val);
  }

  /** event emitter for onFocus event
   * @param event The event emitted
   */
  public onFocus(event) {
    this.previousValue = this.value;
    this.onfocus.emit(event);
    this.isFocused = true;
  }

  /** event emitter for onBlur event
   * @param event The event emitted
   */
  public onBlur(event) {
    this.validateTime();
    this.onblur.emit(event);
    this.isFocused = false;
  }

  /** validateTime - time validator
   * @return boolean - indicating if time is valid
   */
  public validateTime(): boolean {
    // method will determine if the time entered in the control is a valid time,
    // and if it is not we'll clear the value and display a toast message.
    if (this.value === this.previousValue) return true;
    if (!this.value) {
      this.runChange(this.value);
      return true;
    } else {
      let hours = '';
      let minutes = '';
      let ampm = '';
      let minnum: number = null;
      let hournum: number = null;
      let thevalue = this.value.replace(/ /g, '').toUpperCase();

      if (thevalue === 'N') {
        this._value = moment().format('h:mm A');
        this.runChange(this.value);
        return true;
      }

      if (Number(thevalue) === 0) {
        this._value = '12:00 AM';
        this.runChange(this.value);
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
            return false;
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
        return false;
      }
      if (ampm !== 'AM' && ampm !== 'PM') {
        return false;
      }
      if (minnum === null || minnum < 0 || minnum > 59) {
        return false;
      }
      if (hournum === 0 && ampm === 'PM') {
        return false;
      }

      const mom = moment('01012019 ' + hours + ':' + minutes + ' ' + ampm, 'MMDDYYYY hh:mm A');
      thevalue = mom.format('h:mm A');
      if (thevalue === 'Invalid date') {
        return false;
      } else {
        this._value = thevalue;
        if (this.previousValue !== thevalue) {
          this.runChange(thevalue);
        }
      }
    }
    return true;
  }
}
