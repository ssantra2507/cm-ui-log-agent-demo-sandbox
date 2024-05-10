import { CommonModule, formatDate } from '@angular/common';
import { AfterViewInit, CUSTOM_ELEMENTS_SCHEMA, Component, Input, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './general-tab.component.html',
  styleUrl: './general-tab.component.scss',
})
export class GeneralTabComponent implements AfterViewInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() multiSelect;
  @Input() reviewDate: string;
  reviewDateBeforeEncStartDate: boolean = false;
  careDateBeforeEncStartDate: boolean = false;
  reviewDateBeforeCareDate: boolean = false;
  disableDateOfReview: boolean = false;
  currentDate: string = formatDate(new Date(), 'MM/dd/yyyy', 'en');
  currentTime: string = new Date().toLocaleString('en', { hour: '2-digit', minute: '2-digit' });

  constructor(private patientService: PatientService) {}

  ngAfterViewInit() {
    this.updateReviewDateForNewForm();
    this.checkReviewDate();
    this.checkCareDate();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  protected updateReviewDateForNewForm() {
    if (this.theForm?.get('Completed').value === '') {
      this.theForm?.get('DateOfReview').setValue(this.currentDate);
      this.theForm?.get('TimeOfReview').setValue(this.currentTime);
      let latestCurrentDate = !this.reviewDate ? '' : formatDate(this.reviewDate, 'MM/dd/yyyy', 'en');
      this.disableDateOfReview = latestCurrentDate === this.currentDate ? true : false;
    } else {
      this.disableDateOfReview = true;
    }
  }

  protected checkReviewDate() {
    if (this.patientService?.getPatient()?.Info?.EncStartDate) {
      this.theForm.get('DateOfReview').valueChanges.subscribe((value) => {
        this.reviewDateBeforeEncStartDate =
          new Date(value) < new Date(this.patientService.getPatient().Info.EncStartDate) && value ? true : false;
      });
    }
  }

  protected checkCareDate() {
    this.theForm.get('CareDate').valueChanges.subscribe((value) => {
      this.reviewDateBeforeCareDate =
        value && new Date(value) > new Date(this.theForm.get('DateOfReview').value) ? true : false;
      this.careDateBeforeEncStartDate =
        value && new Date(value) < new Date(this.patientService?.getPatient()?.Info?.EncStartDate) ? true : false;
    });
  }
}
