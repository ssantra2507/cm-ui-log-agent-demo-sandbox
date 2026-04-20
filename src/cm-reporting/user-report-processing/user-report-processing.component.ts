import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplDropdownOption, ISymplRadioGroupOption, SymplRadioGroupCustomEvent } from '@symplr-ux/alloy-components';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyBootstrapModule } from '@ngx-formly/bootstrap';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { switchMap, filter, tap, catchError, EMPTY } from 'rxjs';
import { MidasFunctions, ReporTrackReport, ReporTrackService, UserReportDefn } from 'projects/cm-midas-api';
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
import { ReportService } from 'src/cm-services/reporting/report.service';
import { ParameterProcessorService } from 'src/cm-services/reporting/parameter-processor.service';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { extReporTrackDocument } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';

enum ReportType {
  Tabular = 0,
  Worksheet = 1,
  WordDocument = 2,
  WordEnvelope = 3,
  WordLabels = 4,
  WordListing = 5,
}

@Component({
  selector: 'cm-app-user-report-process',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, FormlyModule, FormlyBootstrapModule, NgxSpinnerModule, CmCoreModule],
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
  private readonly allOutputOptions: ISymplDropdownOption[] = [
    { key: 'gen', text: 'Generate Document' },
    { key: 'standard', text: 'Standard Window' },
    { key: 'excel', text: 'Export to excel' },
    { key: 'pdf', text: 'Save as PDF' },
    { key: 'text', text: 'Save as text file' },
  ];
  // Filtered output list based on report type
  public outputList: ISymplDropdownOption[] = [...this.allOutputOptions];
  public reportList: ISymplDropdownOption[] = [];
  public delimiterOptions: ISymplRadioGroupOption[] = [
    { key: 'comma', text: 'Comma' },
    { key: 'tab', text: 'Tab' },
    { key: 'space', text: 'Space' },
    { key: 'other', text: 'Other' }
  ];
  public showDelimiterOptions: boolean = false;
  public showCustomDelimiter: boolean = false;

  // Dynamic selection criteria
  public selectionCriteriaFields: FormlyFieldConfig[] = [];
  public selectionCriteriaModel: Record<string, unknown> = {};
  public showSelectionCriteria: boolean = false;

  // Report definition
  private currentReportDefinition: ReporTrackReport | null = null;
  // Report type information fetched from API
  private currentReportTypeInfo: UserReportDefn | null = null;
  private reportTrackService = inject(ReporTrackService);
  private destroyRef = inject(DestroyRef);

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
    private reportService: ReportService,
    private parameterProcessor: ParameterProcessorService,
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

    // Fetch available reports
    this.subSink.sink = this.reportService.getReportList().subscribe({
      next: (reportListData) => {
        if (reportListData?.Reports) {
          this.reportList = reportListData.Reports.map(report => ({
            key: report.OID?.toString(),
            text: report.Name || 'Unknown Report'
          }));
        }
      },
      error: (error) => {
        console.error('Failed to load report list:', error);
        this.toastService.ErrorToast('Failed to load available reports');
      }
    });

    // Subscribe to report changes to load both definition and type information
    this.subSink.sink = this.userReportForm.get('ReportCreteria.report')?.valueChanges
      .pipe(
        tap((reportKey) => {
          if (!reportKey) {
            this.clearSelectionCriteria();
            this.userReportForm.get('ReportCreteria.reportType')?.setValue('');
          }
        }),
        filter((reportKey) => !!reportKey),
        switchMap((reportKey) => {
          this.spinner.show();
          return this.reportService.getReportTypeDefinition(reportKey);
        }),
        switchMap((typeInfo) => {
          this.currentReportTypeInfo = typeInfo;
          if (!typeInfo?.ReporTrackName) {
            this.spinner.hide();
            this.clearSelectionCriteria();
            this.userReportForm.get('ReportCreteria.reportType')?.setValue(typeInfo?.ReportType || '');
            return EMPTY;
          }
          return this.reportTrackService.reporTrackReportGetByName(typeInfo.ReporTrackName, false);
        }),
        catchError((error) => {
          this.spinner.hide();
          this.toastService.ErrorToast('Failed to load report definition');
          console.error('Report definition error:', error);
          this.currentReportTypeInfo = null;
          return EMPTY;
        }),
      )
      .subscribe({
        next: (definition) => {
          this.spinner.hide();

          // Always set ReportType from the type info API response
          const reportTypeName = this.currentReportTypeInfo?.ReportType || '';
          this.userReportForm.get('ReportCreteria.reportType')?.setValue(reportTypeName);
          this.filterOutputOptions(reportTypeName);
          if (definition) {
            this.currentReportDefinition = definition;
            this.loadSelectionCriteria(definition);
          } else {
            this.clearSelectionCriteria();
          }
        },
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
      customDelimiter: [''],
      recordSelection: [false]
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
      componentKey: 'UserReportProcessing|' + parameters.FunctionCode + '|',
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
    this.updateMyFooter({ description: 'User reports' });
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

  public openDocumentDetail(): void {
    if (!this.currentReportDefinition) {
      this.toastService.ErrorToast('No report selected');
      return;
    }

    // Prefer ReportType from API, fallback to derived type name
    const reportTypeName = this.currentReportTypeInfo?.ReportType
      || this.getReportTypeName(this.currentReportDefinition.ReportStyle);

    // Create extended document object with ReportType string
    const documentDetails: extReporTrackDocument = {
      Report: this.currentReportDefinition,
      Functions: [],
      ReportType: reportTypeName,
    };

    // Configure modal options
    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'User Report',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: false, // Set to false to hide "Generate document" button
        functionCode: this.functionCode,
        patientOID: '',
        encounterOID: '',
        episodeOID: '',
      },
      'dictionary-lookup-modal document-details',
      false
    );

    // Open modal
    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);

    // Clean up subscription on modal close
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  private getReportTypeName(reportType: number): string {
    switch (reportType) {
      case ReportType.Tabular:
        return 'Tabular';
      case ReportType.Worksheet:
        return 'Work Sheet';
      case ReportType.WordDocument:
        return 'Word Document';
      case ReportType.WordEnvelope:
        return 'Word Envelope';
      case ReportType.WordLabels:
        return 'Word Labels';
      case ReportType.WordListing:
        return 'Word Listing';
      default:
        return 'ReportTrack Document';
    }
  }
  public loadHelpDocument(): void {
    // Open help documentation for User Reports
    this.helpService.loadHelpDocument('User_Reports');
  }
  public async saveForm(){}
  public compileReport(){
    if (!this.userReportForm.valid) {
      this.toastService.ErrorToast('Please fill all required fields');
      this.userReportForm.markAllAsTouched();
      return;
    }

    const formValue = this.userReportForm.value;
    const compiledData = {
      report: formValue.ReportCreteria.report,
      reportType: formValue.ReportCreteria.reportType,
      output: formValue.ReportCreteria.output,
      delimiter: this.showDelimiterOptions ? formValue.ReportCreteria.delimiter : null,
      customDelimiter: this.showCustomDelimiter ? formValue.ReportCreteria.customDelimiter : null,
      selectionCriteria: this.showSelectionCriteria ? this.selectionCriteriaModel : null,
      recordSelection: formValue.ReportCreteria.recordSelection,
    };

    console.log('Compiling report with data:', compiledData);
    // TODO: Send to backend API
  }

  private loadSelectionCriteria(reportDef: ReporTrackReport): void {
    const parameters = reportDef.Parameters?.filter(param=> !!param.PromptForValues) || [];

    // Check if there are any promptable parameters
    if (!this.parameterProcessor.hasVisibleParameters(parameters)) {
      this.clearSelectionCriteria();
      return;
    }

    // Process parameters into formly field config (async for dictionary API resolution)
    this.parameterProcessor.processParameters(parameters).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (fields) => {
        this.showSelectionCriteria = true;
        this.selectionCriteriaFields = fields;

        // Reset model
        this.selectionCriteriaModel = {};

        // Add dynamic form controls to reactive form
        this.addSelectionCriteriaControls();
      },
      error: (error) => {
        console.error('Failed to process selection criteria:', error);
        this.clearSelectionCriteria();
      }
    });
  }

  private clearSelectionCriteria(): void {
    this.showSelectionCriteria = false;
    this.selectionCriteriaFields = [];
    this.selectionCriteriaModel = {};
    this.currentReportTypeInfo = null; // Clear type info on report deselection
    this.removeSelectionCriteriaControls();
  }

  private addSelectionCriteriaControls(): void {
    const criteriaGroup = this.userReportForm.get('ReportCreteria') as UntypedFormGroup;

    // Remove old criteria controls
    this.removeSelectionCriteriaControls();

    // Add new controls based on fields (including nested fieldGroup children)
    const addControl = (field: FormlyFieldConfig) => {
      if (field.key) {
        const isRequired = field.props?.required || field.templateOptions?.required;
        criteriaGroup?.addControl(
          field.key.toString(),
          this.fb.control(null, isRequired ? [Validators.required] : [])
        );
      }
      if (field.fieldGroup?.length) {
        field.fieldGroup.forEach(child => addControl(child));
      }
    };

    this.selectionCriteriaFields.forEach(field => addControl(field));
  }

  private removeSelectionCriteriaControls(): void {
    const criteriaGroup = this.userReportForm.get('ReportCreteria') as UntypedFormGroup;

    // Remove all parameter controls (keep report, reportType, output, delimiter, customDelimiter, recordSelection)
    const baseControls = ['report', 'reportType', 'output', 'delimiter', 'customDelimiter', 'recordSelection'];
    Object.keys(criteriaGroup?.controls || {}).forEach(key => {
      if (!baseControls.includes(key)) {
        criteriaGroup?.removeControl(key);
      }
    });
  }

  /**
   * Filters output options based on report type
   * @param reportType - The report type string from API (e.g., 'ReportTrack Document', 'ReportTrack Report', 'ReportTrack Group')
   */
  private filterOutputOptions(reportType: string | undefined): void {

    if (!reportType) {
      // No report type, show all options
      this.outputList = [...this.allOutputOptions];
      return;
    }

    // Normalize report type for comparison
    const normalizedType = reportType.trim().toLowerCase();

    // Define which outputs are available for each report type
    const outputMapping: Record<string, string[]> = {
      // ReportTrack variations
      'reportrack document': ['gen', 'pdf'],
      'reportrack group': ['gen'],
      'reportrack report': ['excel', 'pdf', 'text', 'standard']
    };

    // Try exact match first
    let allowedKeys = outputMapping[normalizedType];

    // If no exact match, try partial matching
    if (!allowedKeys) {
      for (const key in outputMapping) {
        if (normalizedType.includes(key) || key.includes(normalizedType)) {
          allowedKeys = outputMapping[key];
          break;
        }
      }
    }

    if (allowedKeys) {
      // Filter output list to only allowed options
      this.outputList = this.allOutputOptions.filter(option =>
        allowedKeys.includes(option.key as string)
      );
    } else {
      // Unknown report type, show all options as fallback
      this.outputList = [...this.allOutputOptions];
    }

    // Clear output selection if current value is no longer valid
    const currentOutput = this.userReportForm.get('ReportCreteria.output')?.value;
    if (currentOutput && !this.outputList.some(opt => opt.key === currentOutput)) {
      this.userReportForm.get('ReportCreteria.output')?.setValue('');
    }
  }
}
