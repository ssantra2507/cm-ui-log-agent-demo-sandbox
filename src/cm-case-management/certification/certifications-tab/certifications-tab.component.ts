import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormControl, FormGroup, UntypedFormBuilder, Validators } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, PatientService, CoreService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Table } from 'primeng/table';
import { CMValidators } from 'src/cm-core/classes/validators';
import * as moment from 'moment';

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
  @ViewChild('certificationTable') certificationTable: Table;
  private patientData;
  public isTabDevice: boolean;
  asterisksMessage: string;
  isExpanded: boolean = false;
  isExpanded: boolean = false;
  displayUnits: boolean;
  MendatoryControls: boolean;
  constructor(
    private patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private uiControlService: UIControlComponentService,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    public coreService: CoreService,
    protected customValidators: CMValidators
  ) {
    this.patientData = this.patientService.getPatient();
    this.isTabDevice = isIOSDevice();
  }

  ngAfterViewInit() {}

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

    this.MendatorySiteParameter();
    this.UnitsSiteParameter();
  }

  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public rowExpand(index) {
    if (this.certificationTable?.value?.length > 0) {
      this.certificationTable.toggleRow(this.certificationTable.value[index]);
    }
  }
  public closeRowExpansion(index): void {
    let Btn: string = 'cm_rowId' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
  }

  public onRowExpand(state) {
    this.isExpanded = this.isTabDevice && state === true ? true : false;
  }

  public MendatorySiteParameter() {
    this.coreService.getSiteParameter('HCM-CERT SET GRID FIELDS AS MANDATORY').subscribe((response) => {
      this.MendatoryControls = response === 'Y' ? true : false;
      this.SetValidatorsForm();
    });
  }

  SetValidatorsForm() {
    const validatorStatus = this.MendatoryControls === true ? 'setValidators' : 'removeValidators';
    const controlsToValidate = ['DateOfCertBegin', 'DateOfCertEnd', 'AuthorizationNo'];
    controlsToValidate.forEach((controlName) => {
      const control = this.theForm.get(controlName);
      if (control) {
        control[validatorStatus](Validators.required);
        control.updateValueAndValidity();
      }
    });
    console.log(this.theForm);
  }

  public UnitsSiteParameter() {
    this.coreService.getSiteParameter('HCM - CERT UNIT FIELDS').subscribe((response) => {
      this.displayUnits = response === 'Y' ? true : false;
    });
  }

  public AddnewRow() {
    // this.theForm.controls.push(this.populateCertificateHistoryControls());
  }

  public populateCertificateHistoryControls() {
    return this.fb.group({
      FieldID: [],
      AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
      CertDays: ['', this.customValidators.noInvalidCacheCharacters()],
      CertificationHistoryComments: ['', this.customValidators.noInvalidCacheCharacters()],
      Company: ['', this.customValidators.noInvalidCacheCharacters()],
      DateOfCertBegin: ['', this.customValidators.dateSyntaxValidator()],
      DateOfCertEnd: ['', this.customValidators.dateSyntaxValidator()],
      DateSubmitted: ['', this.customValidators.dateSyntaxValidator()],
      Fax: ['', this.customValidators.noInvalidCacheCharacters()],
      Phone: ['', this.customValidators.noInvalidCacheCharacters()],
      ReferenceNo: ['', this.customValidators.noInvalidCacheCharacters()],
      Service: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Status: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      SubmitTo: ['', this.customValidators.noInvalidCacheCharacters()],
      SubmittedBy: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Time: ['', this.customValidators.noInvalidCacheCharacters()],
      TypeOfDaysCertified: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      UnitsAuthorized: ['', this.customValidators.noInvalidCacheCharacters()],
      UnitsRemaining: ['', this.customValidators.noInvalidCacheCharacters()],
      UnitsUsed: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  protected onUIControlValueChange(index): void {
    console.log(this.theForm.controls);
    const sdt = moment(this.theForm?.controls?.at[index]?.value, 'MM:DD:YYYY');
    const edt = moment(this.theForm?.controls?.at[index]?.value, 'MM:DD:YYYY');
    const nofDays = moment(edt.diff(sdt, 'days'));
    this.theForm.controls.at[index].get('CertDays').setValue(nofDays);
  }
}
