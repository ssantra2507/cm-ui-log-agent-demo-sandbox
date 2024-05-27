import { CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, Input, OnInit, ViewEncapsulation } from '@angular/core';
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
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StatusComponent implements OnInit {
  public pending: boolean = false;
  public complete: boolean = false;
  public maxlength: Number;
  isTabDevice: boolean;
  public tooltipVar: boolean;
  @Input() theForm: FormGroup;
  @Input() disableFields: boolean;
  @Input() isInquiry: boolean;
  statusFlag: boolean;

  constructor(protected fb: FormBuilder, protected customValidators: CMValidators, protected elementRef: ElementRef) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit() {
    this.maxlength = 600;
    if (this.theForm?.get('Completed').value !== 'New' && this.theForm?.get('Completed').value !== '') {
      this.statusFlag = this.theForm?.get('Completed').value === 'Pending' ? true : false;
      this.onStateChange(this.statusFlag);
    }
  }
  onStateChange(status: boolean) {
    this.pending = status ? true : false;
    this.complete = status ? false : true;
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }
  protected disableTooltip(selector: string) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector(selector);
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth ? true : false;
  }
}
