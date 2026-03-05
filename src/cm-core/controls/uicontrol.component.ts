import { ChangeDetectionStrategy, Component, ElementRef, ViewChild } from '@angular/core';
import { AfterViewInit, EventEmitter, HostBinding, Input, Output } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { CleanUpComponent } from '../classes/clean-up-component';

@Component({
  standalone: false,
  selector: 'common-ui-component',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** common component which allows for reuse of common styling in the CM application */
export abstract class UIControlComponent<T> extends CleanUpComponent implements ControlValueAccessor, AfterViewInit {
  /** Flag indicating that component has been initialized */
  public hasBeenInitialized = false;

  //** Count char passing value from child to parent in text area  */
  @Output() protected inputChange: EventEmitter<T> = new EventEmitter<T>();
  @Output() public cutChange: EventEmitter<T> = new EventEmitter<T>();
  @Output() public touchChange: EventEmitter<T> = new EventEmitter<T>();

  /** cleared event used for handling external events when clicking the X button */
  @Output() protected cleared: EventEmitter<T> = new EventEmitter<T>();

  /** method for focus events */
  @Output() protected onfocus: EventEmitter<void> = new EventEmitter();

  /** method for blur events. */
  @Output() protected onblur: EventEmitter<void> = new EventEmitter();

  /** changed event emitter used to ensure that the control manages changed state events. */
  @Output() protected changed: EventEmitter<T> = new EventEmitter<T>();

  /** Input Element */
  @ViewChild('inp') public inp: ElementRef;

  /** Autofocus allows for the control to automatically have focus when the page is drawn */
  @HostBinding('attr.autofocus') protected _autoFocus: string = null;

  /** Autofocus allows for the control to automatically have focus when the page is drawn */
  @Input()
  public set autofocus(value: string) {
    if (value !== this._autoFocus) {
      this._autoFocus = value;
    }
  }

  /** autofocus getter */
  public get autofocus() {
    return this._autoFocus;
  }

  /** Placeholder allows text to be displayed before any value is added to the textbox. */
  @HostBinding('attr.placeholder') protected _placeHolder: string = '';

  /** Placeholder allows text to be displayed before any value is added to the textbox. */
  @Input()
  public set placeholder(value: string) {
    if (this._placeHolder !== value) {
      this._placeHolder = value ?? '';
    }
  }

  /** Placeholder getter */
  public get placeholder() {
    return this._placeHolder;
  }

  /** cmclass allows for a custom care management class. */
  @HostBinding('attr.cmclass') protected _cmClass: string = null;

  /** cmclass allows for a custom care management class. */
  @Input()
  public set cmclass(value: string) {
    if (this._cmClass !== value) {
      this._cmClass = value;
    }
  }

  /** cmclass getter. */
  public get cmclass(): string {
    return this._cmClass;
  }

  /** Readonly controls the control's read only state. */
  @HostBinding('attr.readonly') protected _readOnly: boolean = null;
  private readOnlySet = true;

  /** Readonly controls the control's read only state. */
  @Input()
  public set readonly(value: boolean) {
    if (this._readOnly !== value || !this.readOnlySet) {
      this._readOnly = value;
      this.readOnlySet = !!this.inp;
      if (this.inp) {
        if (value) {
          setTimeout(() => {
            this.inp.nativeElement.setAttribute('readonly', 'readonly');
          }, 30);
        } else {
          setTimeout(() => {
            if (this.inp.nativeElement.hasAttribute('readonly')) {
              this.inp.nativeElement.removeAttribute('readonly');
            }
          }, 30);
        }
      }
    }
  }

  /** Readonly controls the control's read only state. */
  public get readonly() {
    return this._readOnly;
  }

  /** Disabled controls the control's disabled state. */
  @HostBinding('attr.disabled') protected _disabled: boolean = false;
  private disabledOnlySet = true;

  /** Disabled controls the control's disabled state. */
  @Input()
  public set disabled(value: boolean) {
    if (this._disabled !== value || !this.disabledOnlySet) {
      this._disabled = value;
      this.disabledOnlySet = !!this.inp;
      if (this.inp) {
        if (value) {
          setTimeout(() => {
            this.inp?.nativeElement?.setAttribute('disabled', 'disabled');
          }, 30);
        } else {
          setTimeout(() => {
            if (this.inp?.nativeElement.hasAttribute('disabled')) {
              this.inp?.nativeElement?.removeAttribute('disabled');
            }
          }, 30);
        }
      }
    }
  }

  /** Disabled controls the control's disabled state. */
  public get disabled() {
    return this._disabled;
  }

  /** tab index attribute */
  @HostBinding('attr.tabIDX') protected _tabIndex: number = null;

  /** tab index setter */
  @Input()
  public set tabIDX(value: number) {
    if (this._tabIndex !== value) {
      this._tabIndex = value;
    }
  }

  /** tab index getter */
  public get tabIDX() {
    return this._tabIndex;
  }

  /** id for the control */
  @HostBinding('attr.id') protected _id: string = null;

  /** id for the control */
  @Input()
  public set id(value: string) {
    if (this._id !== value) {
      this._id = value;
    }
  }

  /** id for the control */
  public get id() {
    return this._id;
  }

  /** value declaration used for storing the password's value */
  // eslint-disable-next-line @angular-eslint/no-input-rename, @typescript-eslint/naming-convention, no-underscore-dangle, id-blacklist, id-match
  @Input('value') protected _value: T = null;

  /** value getter */
  public abstract get value(): T;

  /** value setter */
  public abstract set value(val: T);

  private _isFocused: boolean = false;

  /** on after view init function (sets autofocused elements to have focus) */
  public ngAfterViewInit() {
    this.hasBeenInitialized = true;
    if (this.autofocus) {
      setTimeout(() => {
        this.inp.nativeElement.focus();
      }, 20);
    }

    this.readonly = this.readonly;
    this.disabled = this.disabled;
  }

  /** control on change event declaration */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public onChangeFn = (value: T) => {};

  /** control on touched event declaration */
  public onTouchedFn = () => {};

  /** register the on change event for the control */
  public registerOnChange(fn): void {
    this.onChangeFn = fn;
  }

  /** update the value for the control */
  public writeValue(value): void {
    if (value !== undefined) {
      this.value = value;
    }
  }

  /** Register the on touched event */
  public registerOnTouched(fn): void {
    this.onTouchedFn = fn;
  }

  /** Clear the control if not read only */
  public clear(): void {
    if (!this.readonly) {
      this.value = null;
      this.cleared.emit(this.value);
    }
  }

  /** let angular know the value changed
   * @param val the new value.
   */
  public runChange(val: T): void {
    this.onChangeFn(val);
    this.changed.emit(val);
    this.onTouchedFn();
  }

  /** setDisabledState - sets disabled state when using reactive forms
   * @param isDisabled boolean indicating whether to set the state to disabled
   */
  public setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  public get isFocused(): boolean {
    return this._isFocused;
  }

  public set isFocused(focus: boolean) {
    this._isFocused = focus;
  }
}
