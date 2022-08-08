import { AfterViewInit, Component, forwardRef, HostBinding, Input, NgZone, ViewChild } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { UIControlComponent } from '../uicontrol.component';

/** component declaration for the dictionary common control */
@Component({
  selector: 'cm-text',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TextComponent),
      multi: true,
    },
  ],
  templateUrl: './text.component.html',
  styleUrls: ['./text.component.scss'],
})

/** TextComponent is a common component which allows for reuse of common styling in the CM application */
export class TextComponent extends UIControlComponent<string> implements AfterViewInit {
  /** previousValue captures the value on Focus. */
  private previousValue: string;

  /** ReplaceSelect flag when set to true will replace the Ng-Select or ng-Select multiple fields with cm-text fields in disabled or readonly mode */
  @HostBinding('attr.replaceSelect') private _replaceSelect: boolean = null;

  /** Input of replaceSelect property */
  @Input()
  public set replaceSelect(value: boolean) {
    this.replaceSelect = value;
  }

  /** replaceSelect getter */
  public get replaceSelect() {
    return this._replaceSelect;
  }

  /** type allows for setting the input type attribute */
  @HostBinding('attr.type') private _type: string = '';

  /** Input  of text component */
  @Input()
  public set type(value: string) {
    this._type = value;
  }

  /** type getter */
  public get type(): string {
    return this._type;
  }

  /** currency controls the control's currency flag which will turn a text control into a currency control.. */
  @HostBinding('attr.currency') private _currency: boolean = null;

  /**  currency controls the control's currency flag which will turn a text control into a currency control.. */
  @Input()
  public set currency(value: boolean) {
    this._currency = value;
    if (this._currency) {
      this.maxlength = 10;
    }
  }

  /**  currency controls the control's currency flag which will turn a text control into a currency control.. */
  public get currency() {
    return this._currency;
  }
  /** weight controls the control's weight flag which will turn a text control into a weight control.. */
  @HostBinding('attr.weight') private _weight: boolean = null;

  /** weight controls the control's weight flag which will turn a text control into a weight control.. */
  @Input()
  public set weight(value: boolean) {
    this._weight = value;
    if (this._weight) {
      this.maxlength = 5;
    }
  }

  /** weight controls the control's weight flag which will turn a text control into a weight control.. */
  public get weight() {
    return this._weight;
  }
  /** Max length attribute */
  @HostBinding('attr.maxlength') private _maxLength: number = null;
  private maxLengthSet = true;

  /** Max length setter */
  @Input()
  public set maxlength(value: number) {
    if (this._maxLength !== value || !this.maxLengthSet) {
      this.maxLengthSet = !!this.inp;
      this._maxLength = value;

      if (this.inp) {
        if (value) {
          setTimeout(() => {
            this.inp.nativeElement.setAttribute('maxlength', value);
          }, 30);
        } else {
          setTimeout(() => {
            this.inp.nativeElement.removeAttribute('maxlength');
          }, 30);
        }
      }
    }
  }

  /** Max length getter */
  public get maxlength(): number {
    return this._maxLength;
  }

  /** control on change event */
  public onChange(event) {
    this.value = event.srcElement.value;
  }

  /** value getter */
  public get value(): string {
    return this._value;
  }

  /** value setter */
  public set value(val: string) {
    if (this._value !== val) {
      this._value = val;
      if (!this.currency) {
        this.runChange(val);
      }
    }
  }
  @ViewChild(TooltipDirective) toolTip: TooltipDirective;
  /** constructor for the control (does nothing right now) */
  constructor(private readonly zone: NgZone) {
    super();
  }

  public setTooltipFromText() {
    this.toolTip.tooltip = this.inp.nativeElement.value;
    if (this.toolTip.tooltip !== null || this.toolTip.tooltip !== '') {
      this.toolTip.placement = 'top';
      this.toolTip.containerClass = 'tooltipCustom';
      this.toolTip.show();
    }
    setTimeout(() => {
      if (this.toolTip.isOpen) {
        this.toolTip.hide();
      }
    }, 5000);
  }

  public ngAfterViewInit() {
    super.ngAfterViewInit();
    this.maxlength = this.maxlength;

    this.zone.runOutsideAngular(() => {
      this.inp.nativeElement?.addEventListener('mouseenter', () => {
        this.setTooltipFromText();
      });
      this.inp.nativeElement?.addEventListener('mouseleave', () => {
        this.toolTip.hide();
      });
      this.inp.nativeElement?.addEventListener('click', () => {
        this.toolTip.hide();
      });
    });
  }

  /** Clear the control if not read only */
  public clear(): void {
    if (!this.readonly) {
      this.value = '';
      this.updateCurrency();
      this.updateWeight();
      this.cleared.emit('');
    }
  }

  /** event emitter for onFocus event
   * @param event The event emitted
   */
  public onFocus(event): void {
    this.previousValue = this.value;
    this.onfocus.emit(event);
  }

  /** event emitter for onBlur event
   * @param event The event emitted
   */
  public onBlur(event): void {
    if (this.previousValue !== this._value) {
      this.updateCurrency();
      this.updateWeight();
    }
    this.onblur.emit(event);
  }

  /** update control for currency changes */
  private updateCurrency(): void {
    if (this.currency) {
      let val: string | number = this._value;
      if (val === '' || val === null) {
        this.runChange(this.value);
        return;
      }
      val = val.replace(/\$/g, '');
      val = val.replace(/\,/g, '');

      if (val.endsWith('k') || val.endsWith('K')) {
        val = val.replace(/k/g, '');
        val = val.replace(/K/g, '');
        if (isNaN(Number(val))) {
          this.runChange(this.value);
          return;
        }
        val = Number(val) * 1000;
      } else if (val.endsWith('M') || val.endsWith('m')) {
        val = val.replace(/m/g, '');
        val = val.replace(/M/g, '');
        if (isNaN(Number(val))) {
          this.runChange(this.value);
          return;
        }
        val = Number(val) * 1000000;
      } else {
        if (isNaN(Number(val))) {
          this.runChange(this.value);
          return;
        }
        val = Number(val);
      }

      this.value = val.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
      if (this.value !== this.previousValue) {
        this.runChange(this.value);
      }
    }
  }

  /** Weight Validator
   * @returns a JSON object with the validation error ({pattern: true}) or null
   * converts the entered weight to grams and set the value of the control with weight in grms
   */
  updateWeight() {
    if (this.weight) {
      let val: string | number = this._value;
      if (val === '' || val === null) {
        this.runChange(this.value);
        return;
      }
      let lbs: number;
      let ozs: number;
      let grms: number;
      let inpVals: string[];
      inpVals = val?.split(',');
      lbs = Number(inpVals[0]?.toString());
      ozs = Number(inpVals[1]?.toString());
      if (Number.isNaN(lbs) || lbs > 29) {
        this.runChange(this.value);
        return;
      }
      if (Number.isNaN(ozs) || ozs > 15) {
        this.runChange(this.value);
        return;
      }
      grms = Math.round((16 * lbs + ozs) * 28.35);
      this.value = grms.toString();
      this.runChange(this.value);
    }
  }
}
