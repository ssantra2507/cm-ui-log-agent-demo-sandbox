import { CommonModule } from '@angular/common';
import { AfterViewInit, CUSTOM_ELEMENTS_SCHEMA, Component, Input, OnChanges, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { PatientService, WorklistService } from 'src/app/cm-services/public-api';

@Component({
  selector: 'cm-shipping-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './shipping-tab.component.html',
  styleUrl: './shipping-tab.component.scss',
})
export class ShippingTabComponent implements AfterViewInit, OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  private patientData;

  constructor(private patientService: PatientService, private worklistService: WorklistService) {
    this.patientData = this.patientService.getPatient();
  }

  ngAfterViewInit() {}

  ngOnChanges() {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
}
