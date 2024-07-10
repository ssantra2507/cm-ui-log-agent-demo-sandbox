import { CUSTOM_ELEMENTS_SCHEMA, Component, ElementRef, Input, OnChanges, ViewEncapsulation } from '@angular/core';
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
export class StatusComponent implements OnChanges {
  public pending: boolean = false;
  public complete: boolean = false;
  public maxlength: Number;
  isTabDevice: boolean;
  public tooltipVar: boolean;
  @Input() theForm: FormGroup;
  @Input() disableFields: boolean;
  @Input() isInquiry: boolean;
  statusFlag: boolean;
  statusonchangeflag:boolean=false;

  constructor(protected fb: FormBuilder, protected customValidators: CMValidators, protected elementRef: ElementRef) {
    this.isTabDevice = isIOSDevice();
  }

  ngOnChanges(): void {
    /** when navigating from review history dropdown, subscribe to changes in form and display pending reason or next review date */
    this.maxlength = 600;

    this.theForm?.valueChanges.subscribe((ctrlValue) => {
      if (ctrlValue?.Completed !== 'New' && ctrlValue?.Completed !== '') {
        this.statusFlag = ctrlValue?.Completed === 'N' ? true : false;
        if(!this.statusonchangeflag)
        {
          this.statusonchangeflag=true;
          this.onStateChange(this.statusFlag);
        }


      }
    });
  }
  onStateChange(status: boolean) {
    if(status)
    {
      //this.theForm?.patchValue({DateOfNextReview: ''});
      this.theForm?.get('DateOfNextReview').setValue(null,{emitEvent:false});
      this.pending =true ;
      this.complete = false;
    }else{
      this.theForm.get('PendingReason').setValue(null,{emitEvent:false});
     // this.theForm.updateValueAndValidity();
      this.pending = false;
      this.complete = true;
    }
    this.theForm.updateValueAndValidity();
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities?.validationError(validate);
  }
  protected disableTooltip(selector: string) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector(selector);
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth ? true : false;
  }
}
