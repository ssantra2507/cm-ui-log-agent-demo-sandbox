import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  ViewChild,
  ViewEncapsulation,
  Renderer2,
} from '@angular/core';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormArray, FormGroup, UntypedFormBuilder, Validators } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, PatientService, CoreService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Table } from 'primeng/table';
import { CMValidators } from 'src/cm-core/classes/validators';
import * as moment from 'moment';
import { SortEvent } from 'primeng/api';
import { CertificationComponent } from '../certification.component';

@Component({
  selector: 'cm-app-certifications-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './certifications-tab.component.html',
  styleUrl: './certifications-tab.component.scss',
})
export class CertificationsTabComponent implements AfterViewInit, OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Output() addNewHistory = new EventEmitter<number>();
  @Input() theFormArray: FormArray;

  @ViewChild('certificationTable') certificationTable: Table;
  private patientData;
  public isTabDevice: boolean;
  asterisksMessage: string;
  isExpanded: boolean = false;
  displayUnits: boolean;
  MandatoryControls: boolean;
  selectedRow: number = -1;
  innerHeight: number = 240;
  constructor(
    private patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private uiControlService: UIControlComponentService,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    public coreService: CoreService,
    protected customValidators: CMValidators,
    private certificationService: CertificationComponent,
    public renderer: Renderer2
  ) {
    this.patientData = this.patientService.getPatient();
    this.isTabDevice = isIOSDevice();
  }

  ngAfterViewInit() {
    this.UnitsSiteParameter();
    this.MandatorySiteParameter();
  }
  ngOnInit(): void {
    //for the cm-comment component to enable add comment template
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.CertificationPayer,
      templateFunction: 'CertificationPayer',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'CertPayerStatus',
    });
    this.asterisksMessage = constantRDE?.asterisksMessage;
    setTimeout(() => {
      this.rowExpand(0);
    }, 0);
  }

  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  scrollToRow(newRow, rowIndex) {
    const selectedRow = this.selectedRow === rowIndex ? rowIndex : this.selectedRow;
    const spanField = this.elementRef?.nativeElement?.querySelector(`#cm_rowId${selectedRow}`);
    spanField?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'center',
    });
  }
  public rowExpand(index) {
    if (!this.theForm?.controls[this.selectedRow]?.invalid) {
      if (this.certificationTable?.value?.length > 0) {
        this.certificationTable.toggleRow(this.certificationTable.value[index]);
      }
      this.selectedRow = index;
    } else {
      const InputField = this.elementRef?.nativeElement?.querySelector(`.p-datatable-tbody .form-icon-field-invalid`);
      if (InputField !== null) {
        this.renderer?.selectRootElement(InputField)?.focus();
      }
      this.scrollToRow(true, index);
    }
  }
  public closeRowExpansion(index): void {
    if (this.certificationTable?.value?.length > 0) {
      this.certificationTable.toggleRow(this.certificationTable.value[index]);
    }
  }

  public onRowExpand(state) {
    this.isExpanded = this.isTabDevice && state === true ? true : false;
    this.innerHeight = state === true ? 640 : 240;
  }

  public MandatorySiteParameter() {
    this.coreService.getSiteParameter('HCM-CERT SET GRID FIELDS AS MANDATORY').subscribe((response) => {
      this.MandatoryControls = response === 'Y' ? true : false;
      const controls = this.theForm.controls as unknown as Array<FormArray>;
      controls.forEach((element, index) => {
        this.setValidatorsForm(index);
      });
    });
  }

  setValidatorsForm(index) {
    const validatorStatus = this.MandatoryControls === true ? 'addValidators' : 'removeValidators';
    const controlsToValidate = ['DateOfCertBegin', 'DateOfCertEnd', 'AuthorizationNo'];
    controlsToValidate.forEach((controlName) => {
      const control = this.theForm.controls[index].get(controlName);
      this.addRequiredValidator(control, validatorStatus);
    });
  }

  addRequiredValidator(control, validatorStatus) {
    if (control) {
      control[validatorStatus](Validators.required);
      control.updateValueAndValidity();
    }
  }

  public UnitsSiteParameter() {
    this.coreService.getSiteParameter('HCM - CERT UNIT FIELDS').subscribe((response) => {
      this.displayUnits = response === 'Y' ? true : false;
    });
  }

  public AddnewRow() {
    const length = this.theForm.controls.length as unknown as number;
    this.addNewHistory.emit(length);
    this.setValidatorsForm(length);
    this.rowExpand(length);
  }

  public onUIControlValueChange(index): void {
    const controls = this.theForm.controls as unknown as FormArray;
    if (controls.at(index)?.get('DateOfCertBegin').value && controls.at(index)?.get('DateOfCertEnd').value) {
      if (controls.at(index)?.get('DateOfCertBegin').value === controls.at(index)?.get('DateOfCertEnd').value) {
        controls.at(index)?.get('CertDays').setValue(1);
      } else {
        const sdt = moment(controls.at(index)?.get('DateOfCertBegin').value, 'MM:DD:YYYY');
        const edt = moment(controls.at(index)?.get('DateOfCertEnd').value, 'MM:DD:YYYY');
        const nofDays = edt.diff(sdt, 'days');
        controls.at(index)?.get('CertDays').setValue(nofDays);
      }
      this.certificationService.theTotalCertDaysCount = this.certificationService.getTotalCertDays(
        this.theForm.controls
      );
    } else {
      controls.at(index)?.get('CertDays').setValue(null);
      this.certificationService.theTotalCertDaysCount = this.certificationService.getTotalCertDays(
        this.theForm.controls
      );
    }
  }

  get itemsFormArray(): FormArray {
    return this.theFormArray.get('CertificationHistory') as FormArray;
  }

  customSort(event: SortEvent) {
    const field = event.field;
    const order = event.order;

    this.itemsFormArray.controls.sort((a, b) => {
      const aValue = a.get(field)?.value;
      const bValue = b.get(field)?.value;

      if (aValue === bValue) {
        return 0;
      }

      if (order === 1) {
        // Ascending
        return aValue > bValue ? 1 : -1;
      } else {
        // Descending
        return aValue < bValue ? 1 : -1;
      }
    });
    this.theForm = this.theFormArray.get('CertificationHistory') as FormGroup;
  }

  // private getControlValue(group: FormGroup, field: string): any {
  //   return group.get(field)?.value;
  // }
}
