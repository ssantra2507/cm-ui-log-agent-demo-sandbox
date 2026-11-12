import { formatDate } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientService, WorklistService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './general-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './general-tab.component.scss',
})
export class GeneralTabComponent implements AfterViewInit, OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() multiSelect;
  @Input() reviewDate: string;
  @Input() formStatus: string;
  @Input() disableFields: boolean;
  @Input() submittedInvalid: boolean = false;
  @Output() public validateDate: EventEmitter<void> = new EventEmitter<void>();
  protected reviewDateBeforeEncStartDate: boolean = false;
  protected careDateBeforeEncStartDate: boolean = false;
  protected reviewDateBeforeCareDate: boolean = false;
  protected disableDateOfReview: boolean = false;
  private currentDate: string = formatDate(new Date(), 'MM/dd/yyyy', 'en');
  private currentTime: string = new Date().toLocaleString('en', { hour: '2-digit', minute: '2-digit' });
  private patientData;
  public asterisksMessage = constantRDE?.asterisksMessage;

  constructor(private patientService: PatientService, private worklistService: WorklistService) {
    this.patientData = this.patientService.getPatient();
  }
  ngAfterViewInit() {
    this.updateReviewDateForNewForm();
    this.updateCareDateForWorklist();
    this.checkReviewDate();
    this.checkCareDate();
  }

  ngOnChanges() {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
    //Added because while navigating from review history dropdown, ngonchanges is triggered
    this.updateReviewDateForNewForm();
    this.updateCareDateForWorklist();
    this.checkReviewDate();
    this.checkCareDate();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  protected updateCareDateForWorklist(): void {
    if (this.worklistService.loadHCMFromWorklist && this.theForm?.get('CareDate').value === '') {
      this.worklistService.loadHCMFromWorklist = false;
      if (
        this.patientData?.Info?.EncEndDate === '' ||
        (this.patientData?.Info?.EncEndDate &&
          new Date(this.currentDate) < new Date(this.patientData?.Info?.EncEndDate))
      ) {
        this.theForm?.get('CareDate').setValue(this.currentDate);
      }
    }
  }

  protected updateReviewDateForNewForm(): void {
    if (
      this.formStatus === 'New' &&
      !this.theForm?.get('TimeOfReview').value &&
      !this.theForm?.get('DateOfReview').value
    ) {
      this.theForm?.get('DateOfReview').setValue(this.currentDate);
      this.theForm?.get('TimeOfReview').setValue(this.currentTime);
      let latestCurrentDate = !this.reviewDate ? '' : formatDate(this.reviewDate, 'MM/dd/yyyy', 'en');
      this.disableDateOfReview = latestCurrentDate === this.currentDate ? true : false;
    } else if (
      this.formStatus === 'Pending' ||
      this.formStatus === 'Complete' ||
      (this.formStatus === 'New' &&
        this.theForm?.get('DateOfReview').value &&
        this.theForm?.get('DateOfReview').value !== this.currentDate)
    ) {
      this.disableDateOfReview = true;
    }
  }

  protected checkReviewDate(): void {
    if (this.patientData?.Info?.EncStartDate) {
      this.theForm?.get('DateOfReview').valueChanges.subscribe((value) => {
        this.reviewDateBeforeEncStartDate =
          new Date(value) < new Date(this.patientData?.Info?.EncStartDate) && value ? true : false;
      });
    }
  }

  protected checkCareDate(): void {
    this.theForm?.get('CareDate').valueChanges.subscribe((value) => {
      this.reviewDateBeforeCareDate =
        value && new Date(value) > new Date(this.theForm?.get('DateOfReview').value) ? true : false;
      this.careDateBeforeEncStartDate =
        value && new Date(value) < new Date(this.patientData?.Info?.EncStartDate) ? true : false;
    });
  }

  onUichange() {
    this.validateDate.emit();
  }
}
