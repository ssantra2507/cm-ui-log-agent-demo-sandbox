import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { FormBuilder, FormsModule, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplDropdownOption, ISymplRadioGroupOption, SymplRadioGroupCustomEvent } from '@symplr-ux/alloy-components';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentListStorageEntity, DocumentListUtility } from 'src/cm-model/document-list-storage-entity';
import { MidasUser } from 'src/cm-model/user';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-app-user-report-process',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxSpinnerModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-report-processing.component.html',
  styleUrl: './user-report-processing.component.scss',
})
export class UserReportProcessComponent
  extends ModuleComponent<DocumentListUtility, DocumentListStorageEntity>
  implements OnInit
{
  private midasUser: MidasUser;
  public userReportForm: UntypedFormGroup;
  public fb: FormBuilder = new FormBuilder();
  public outputList:ISymplDropdownOption[] = [
      { key: 'tab', text: 'Open in new Tab' },
      { key: 'excel', text: 'Export to excel' },
      { key: 'pdf', text: 'Save as PDF' },
      { key: 'text', text: 'Save as text file' },
    ];
  public reportList:ISymplDropdownOption[] = [
      { key: 'p', text: 'Patient Report' },
      { key: 'r', text: 'Register Report' },
      { key: 'd', text: 'Discharge Report' },
      { key: 'q', text: 'Quality Report' },
    ];  
  public delimiterOptions: ISymplRadioGroupOption[] = [
    { key: 'comma', text: 'Comma' },
    { key: 'tab', text: 'Tab' },
    { key: 'space', text: 'Space' },
    { key: 'other', text: 'Other' }
  ];
  public showDelimiterOptions: boolean = false;
  public showCustomDelimiter: boolean = false;
  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    protected modalRef: BsModalRef,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    protected toastService: ToastNotificationService,
    public cdRef: ChangeDetectorRef,
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService
    );
  }
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
    this.userReportForm = this.getDefaultForm();
    this.userReportForm.get('ReportCreteria.report')?.valueChanges.subscribe(()=>{
      this.userReportForm.get('ReportCreteria.reportType')?.setValue('ReportTRack Document');
    });

    // Subscribe to output changes to show/hide delimiter options
    this.subSink.sink = this.userReportForm.get('ReportCreteria.output')?.valueChanges.subscribe((value) => {
      this.showDelimiterOptions = value === 'text';

      if (this.showDelimiterOptions) {
        // Add required validator when shown
        this.userReportForm.get('ReportCreteria.delimiter')?.setValidators([Validators.required]);
      } else {
        // Clear validators and value when hidden
        this.userReportForm.get('ReportCreteria.delimiter')?.clearValidators();
        this.userReportForm.get('ReportCreteria.delimiter')?.setValue('');
        this.showCustomDelimiter = false;
        this.userReportForm.get('ReportCreteria.customDelimiter')?.clearValidators();
        this.userReportForm.get('ReportCreteria.customDelimiter')?.setValue('');
      }
      this.userReportForm.get('ReportCreteria.delimiter')?.updateValueAndValidity();
      this.userReportForm.get('ReportCreteria.customDelimiter')?.updateValueAndValidity();
    });

    // Subscribe to delimiter changes to show/hide custom delimiter input
    this.subSink.sink = this.userReportForm.get('ReportCreteria.delimiter')?.valueChanges.subscribe((value) => {
      this.showCustomDelimiter = value === 'other';

      if (this.showCustomDelimiter) {
        // Add required validator when shown
        this.userReportForm.get('ReportCreteria.customDelimiter')?.setValidators([Validators.required]);
      } else {
        // Clear validators and value when hidden
        this.userReportForm.get('ReportCreteria.customDelimiter')?.clearValidators();
        this.userReportForm.get('ReportCreteria.customDelimiter')?.setValue('');
      }
      this.userReportForm.get('ReportCreteria.customDelimiter')?.updateValueAndValidity();
    });
  }
  getDefaultForm(): UntypedFormGroup {
    const reportCreteria = this.fb.group({
      report: ['', [Validators.required]],
      reportType: ['', [Validators.required]],
      output: ['', [Validators.required]],
      delimiter: [''],
      customDelimiter: ['']
    });

    return this.fb.group({
      ReportCreteria: reportCreteria,
    });
  }
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
  * @params parameters - JSON object of parameters from URL. */
  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Reports',
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'User Reports' });
  }
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }
  protected getDataToStore(): DocumentListStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
    };
  }
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: null };
  }
  /** clean up form data before save. */
  protected cleanUpForm(): void {}
  public onOutputChange(value,formControlName): void {
    this.userReportForm.get('ReportCreteria.' + formControlName)?.setValue(value);
  }
  public onDelimiterChange(event: SymplRadioGroupCustomEvent<string>): void {
    this.userReportForm.get('ReportCreteria.delimiter')?.setValue(event.detail);
  }
  public openDocumentDetail(){}
  public async saveForm(){}
  public compileReport(){
    console.log(this.userReportForm);
  }
}
