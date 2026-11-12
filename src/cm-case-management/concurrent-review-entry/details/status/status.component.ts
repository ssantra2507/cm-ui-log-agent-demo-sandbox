import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CommonModule } from '@angular/common';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-app-status',
  standalone: true,
  templateUrl: './status.component.html',
  styleUrl: './status.component.scss',
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, TooltipModule, ReactiveFormsModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StatusComponent implements OnChanges {
  public pending: boolean = false;
  public complete: boolean = false;
  public maxlength: Number;
  isTabDevice: boolean;
  public tooltipVar: boolean;
  private _formStatus: boolean;

  @Input()
  set formStatus(value: boolean) {
    this._formStatus = value;
    this.onInputValueChange(value);
  }

  get formStatus(): boolean {
    return this._formStatus;
  }

  onInputValueChange(value) {
    if (value !== 'New' && value !== '') {
      const status = value === 'Complete' || value === 'Y' ? false : true;
      this.onStateChange(status);
    }
  }
  @Input() theForm: FormGroup;
  @Input() disableFields: boolean;
  @Input() isInquiry: boolean;
  @Output() public validateDate: EventEmitter<void> = new EventEmitter<void>();
  statusFlag: boolean;

  constructor(protected fb: FormBuilder, protected customValidators: CMValidators, protected elementRef: ElementRef) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnChanges(): void {
    /** when navigating from review history dropdown, subscribe to changes in form and display pending reason or next review date */
    this.maxlength = 600;
  }
  onStateChange(status: boolean) {
    if (status) {
      this.theForm?.get('DateOfNextReview').setValue('', { emitEvent: false, onlySelf: true });
      this.pending = true;
      this.complete = false;
    } else {
      this.theForm.get('PendingReason').setValue('', { emitEvent: false, onlySelf: true });
      this.pending = false;
      this.complete = true;
    }
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }
  protected disableTooltip(selector: string) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector(selector);
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth ? true : false;
  }

  onDatechange() {
    this.validateDate.emit();
  }
}
