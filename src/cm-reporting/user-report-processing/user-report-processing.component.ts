import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplDropdownOption, ISymplRadioGroupOption, SymplRadioGroupCustomEvent } from '@symplr-ux/alloy-components';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyBootstrapModule } from '@ngx-formly/bootstrap';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { switchMap, filter, tap, catchError, EMPTY, skip, Subscription } from 'rxjs';
import { saveAs } from 'file-saver';
import {
  MidasFunctions,
  ReporTrackReport,
  ReporTrackService,
  UserReportDefn,
  DocumentViewerService,
} from 'projects/cm-midas-api';
import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentListStorageEntity, DocumentListUtility } from 'src/cm-model/document-list-storage-entity';
import { MidasUser } from 'src/cm-model/user';
import { NotificationMessage, NotificationType } from 'src/cm-model/notification-message.model';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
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

interface ReportCriteriaForm {
  report: FormControl<string>;
  reportType: FormControl<string>;
  output: FormControl<string>;
  delimiter: FormControl<string>;
  customDelimiter: FormControl<string>;
  recordSelection: FormControl<boolean>;
}

interface UserReportForm {
  ReportCreteria: FormGroup<ReportCriteriaForm>;
}

@Component({
  selector: 'cm-app-user-report-process',
  imports: [FormsModule, ReactiveFormsModule, FormlyModule, FormlyBootstrapModule, NgxSpinnerModule, CmCoreModule, LoaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-report-processing.component.html',
  styleUrl: './user-report-processing.component.scss',
})
export class UserReportProcessComponent
  extends ModuleComponent<DocumentListUtility, DocumentListStorageEntity>
  implements OnInit, OnDestroy
{
  private midasUser: MidasUser;
  private readonly nonNullableFb = inject(FormBuilder).nonNullable;
  public userReportForm = this.nonNullableFb.group<UserReportForm>({
    ReportCreteria: this.nonNullableFb.group<ReportCriteriaForm>({
      report: this.nonNullableFb.control('', [Validators.required]),
      reportType: this.nonNullableFb.control('', [Validators.required]),
      output: this.nonNullableFb.control('', [Validators.required]),
      delimiter: this.nonNullableFb.control(''),
      customDelimiter: this.nonNullableFb.control(''),
      recordSelection: this.nonNullableFb.control(false),
    }),
  });
  private readonly allOutputOptions: ISymplDropdownOption[] = [
    { key: 'gen', text: 'Generate Document' },
    { key: 'standard', text: 'Standard Window' },
    { key: 'excel', text: 'Export to excel' },
    { key: 'pdf', text: 'Save as PDF' },
    { key: 'text', text: 'Save as text file' },
  ];

  // Signals for reactive state
  public outputList = signal<ISymplDropdownOption[]>([...this.allOutputOptions]);
  public reportList = signal<ISymplDropdownOption[]>([]);
  public delimiterOptions: ISymplRadioGroupOption[] = [
    { key: 'comma', text: 'Comma' },
    { key: 'tab', text: 'Tab' },
    { key: 'space', text: 'Space' },
    { key: 'other', text: 'Other' },
  ];
  public showDelimiterOptions = signal(false);
  public showCustomDelimiter = signal(false);

  // Dynamic selection criteria
  public selectionCriteriaFields = signal<FormlyFieldConfig[]>([]);
  public selectionCriteriaModel: Record<string, unknown> = {};
  public showSelectionCriteria = signal(false);

  // Report definition
  private currentReportDefinition: ReporTrackReport | null = null;
  private currentReportTypeInfo: UserReportDefn | null = null;

  // Compile progress state
  public compiling = signal(false);
  public compileProgress = signal(0);
  public compileStatusMessage = signal('');
  private jobId: string | null = null;
  private compileHandled = false;
  private signalRSubscription: Subscription | null = null;

  private reportTrackService = inject(ReporTrackService);
  private destroyRef = inject(DestroyRef);
  private reportService = inject(ReportService);
  private parameterProcessor = inject(ParameterProcessorService);
  protected modalRef = inject(BsModalRef);
  protected toastService = inject(ToastNotificationService);
  public cdRef = inject(ChangeDetectorRef);
  private signalRService = inject(SignalRNotificationService);
  private envService = inject(EnvironmentService);
  private documentViewerService = inject(DocumentViewerService);

  public copyright = toSignal(this.cptCopyright$ ?? EMPTY, { initialValue: '' });

  constructor() {
    super(
      inject(AuthenticationService),
      inject(PatientService),
      inject(FormBuilder),
      inject(Router),
      inject(ActivatedRoute),
      inject(ToastrService),
      inject(BsModalService),
      inject(OpenitemsService),
      inject(CMValidators),
      inject(LockingService),
      inject(ChangeDetectorRef),
      inject(CoreService),
      inject(AccessLogService),
      inject(FieldRulesService),
      inject(LoaderService),
      inject(RulesService),
      inject(NgxSpinnerService),
      null,
      inject(HelpService),
      inject(ToastNotificationService)
    );
  }

  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.patientService.clearPatient();

    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }

    this.subSink.sink = this.reportService.getReportList().subscribe({
      next: (reportListData) => {
        if (reportListData?.Reports) {
          this.reportList.set(
            reportListData.Reports.map((report) => ({
              key: report.OID?.toString(),
              text: report.Name || 'Unknown Report',
            }))
          );
        }
      },
      error: (error) => {
        console.error('Failed to load report list:', error);
        this.toastService.ErrorToast('Failed to load available reports');
      },
    });

    const criteria = this.userReportForm.controls.ReportCreteria.controls;

    this.subSink.sink = criteria.report.valueChanges
      .pipe(
        tap((reportKey) => {
          if (!reportKey) {
            this.clearSelectionCriteria();
            criteria.reportType.setValue('');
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
            criteria.reportType.setValue(typeInfo?.ReportType || '');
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
        })
      )
      .subscribe({
        next: (definition) => {
          this.spinner.hide();
          const reportTypeName = this.currentReportTypeInfo?.ReportType || '';
          criteria.reportType.setValue(reportTypeName);
          this.filterOutputOptions(reportTypeName);
          if (definition) {
            this.currentReportDefinition = definition;
            this.loadSelectionCriteria(definition);
          } else {
            this.clearSelectionCriteria();
          }
        },
      });

    this.subSink.sink = criteria.output.valueChanges.subscribe((value) => {
      this.showDelimiterOptions.set(value === 'text');

      if (value === 'text') {
        criteria.delimiter.setValidators([Validators.required]);
      } else {
        criteria.delimiter.clearValidators();
        criteria.delimiter.setValue('');
        this.showCustomDelimiter.set(false);
        criteria.customDelimiter.clearValidators();
        criteria.customDelimiter.setValue('');
      }
      criteria.delimiter.updateValueAndValidity();
      criteria.customDelimiter.updateValueAndValidity();
    });

    this.subSink.sink = criteria.delimiter.valueChanges.subscribe((value) => {
      this.showCustomDelimiter.set(value === 'other');

      if (value === 'other') {
        criteria.customDelimiter.setValidators([Validators.required]);
      } else {
        criteria.customDelimiter.clearValidators();
        criteria.customDelimiter.setValue('');
      }
      criteria.customDelimiter.updateValueAndValidity();
    });
  }

  ngOnDestroy() {
    this.cleanupSignalR();
  }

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

  protected cleanUpForm(): void {}

  public onOutputChange(value: string, formControlName: 'report' | 'output' | 'delimiter' | 'customDelimiter'): void {
    this.userReportForm.controls.ReportCreteria.controls[formControlName].setValue(value);
  }

  public onDelimiterChange(event: SymplRadioGroupCustomEvent<string>): void {
    this.userReportForm.controls.ReportCreteria.controls.delimiter.setValue(event.detail);
  }

  public openDocumentDetail(): void {
    if (!this.currentReportDefinition) {
      this.toastService.ErrorToast('No report selected');
      return;
    }

    const reportTypeName =
      this.currentReportTypeInfo?.ReportType || this.getReportTypeName(this.currentReportDefinition.ReportStyle);

    const documentDetails: extReporTrackDocument = {
      Report: this.currentReportDefinition,
      Functions: [],
      ReportType: reportTypeName,
    };

    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'User Report',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: false,
        functionCode: this.functionCode,
        patientOID: '',
        encounterOID: '',
        episodeOID: '',
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);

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
    this.helpService.loadHelpDocument('User_Reports');
  }

  public async saveForm() {}

  /**
   * Compiles the selected report via the WebAPI compile endpoint.
   * Connects to SignalR for real-time progress, then retrieves the output file.
   */
  public compileReport() {
    if (!this.userReportForm.valid) {
      this.toastService.ErrorToast('Please fill all required fields');
      this.userReportForm.markAllAsTouched();
      return;
    }

    if (!this.currentReportTypeInfo?.ReporTrackName) {
      this.toastService.ErrorToast('No ReporTrack report name available for this report');
      return;
    }

    const { output } = this.userReportForm.controls.ReportCreteria.getRawValue();

    // Map UI output key to API OutputDevice string
    const outputDevice = this.mapOutputToDevice(output);
    if (!outputDevice) {
      this.toastService.ErrorToast('Invalid output option selected');
      return;
    }

    // Build user prompts from selection criteria model.
    // Formly keys are param OIDs (or OID_start/OID_end for ranges).
    // The WebAPI matches on param DisplayName, so remap OID → DisplayName here.
    // Dictionary fields return DictTerm objects — extract .Name for the API.
    const userPrompts: { [key: string]: string } = {};
    if (this.showSelectionCriteria() && this.selectionCriteriaModel && this.currentReportDefinition?.Parameters) {
      const paramsByOid = new Map(
        this.currentReportDefinition.Parameters
          .filter(p => p.OID && p.DisplayName)
          .map(p => [p.OID.toString(), p.DisplayName])
      );

      for (const [key, value] of Object.entries(this.selectionCriteriaModel)) {
        if (value == null) continue;

        // Extract string value — dictionary fields return { OID, Name, Code }
        const stringValue = typeof value === 'object' && value !== null
          ? (value as any).Name || (value as any).Code || ''
          : String(value);

        if (!stringValue) continue;

        // Handle range fields: key is "OID_start" or "OID_end"
        const rangeMatch = key.match(/^(.+)_(start|end)$/);
        if (rangeMatch) {
          const baseDisplayName = paramsByOid.get(rangeMatch[1]) || rangeMatch[1];
          userPrompts[`${baseDisplayName}_${rangeMatch[2]}`] = stringValue;
        } else {
          const displayName = paramsByOid.get(key) || key;
          userPrompts[displayName] = stringValue;
        }
      }
    }

    this.compiling.set(true);
    this.compileProgress.set(0);
    this.compileStatusMessage.set('Report generation started...');
    this.compileHandled = false;

    this.reportTrackService
      .apiReporTrackCompileReportPost({
        ReportName: this.currentReportTypeInfo.ReporTrackName,
        OutputDevice: outputDevice,
        userPrompts: Object.keys(userPrompts).length > 0 ? userPrompts : null,
        sessionID: this.midasUser?.SessionID,
        UserName: this.midasUser?.Name || '',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (jobId) => {
          this.jobId = jobId;
          this.connectSignalR(jobId, output);
        },
        error: (error) => {
          console.error('Failed to start report compilation:', error);
          this.toastService.ErrorToast('Failed to start report compilation');
          this.resetCompileState();
        },
      });
  }

  /**
   * Maps the UI dropdown output key to the API OutputDevice string expected by the WebAPI.
   */
  private mapOutputToDevice(outputKey: string): string | null {
    const mapping: Record<string, string> = {
      standard: 'Standard Window',
      excel: 'Excel',
      pdf: 'Printer',
      text: 'File',
    };
    return mapping[outputKey] || null;
  }

  /**
   * Connects to SignalR hub and listens for compilation progress notifications.
   * Same pattern as document-viewer: join group by jobId, listen for broadcastnotification.
   */
  private connectSignalR(jobId: string, outputKey: string): void {
    // Kill previous SignalR subscription so old closures don't fire
    this.signalRSubscription?.unsubscribe();
    this.signalRSubscription = null;

    this.signalRService.startConnection(this.envService.HubURL, jobId);

    this.signalRSubscription = this.signalRService.notifications$
      .pipe(
        skip(1),  // Skip BehaviorSubject replay of previous notification
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((notification: NotificationMessage | null) => {
        if (!notification || this.compileHandled) return;

        // Update progress percentage
        const incomingPercent = Number(notification.percent) || 0;
        if (incomingPercent > 0) {
          this.compileProgress.set(incomingPercent);
        }
        if (notification.message) {
          this.compileStatusMessage.set(notification.message);
        }

        // Handle completion — wait briefly then fetch result files
        if (notification.status === 'Completed') {
          this.compileHandled = true;
          this.compileStatusMessage.set('Report generation completed! Loading document...');
          this.compileProgress.set(100);
          this.cdRef.detectChanges();

          setTimeout(() => {
            this.retrieveCompiledReport(jobId, outputKey);
          }, 1000);
          return;
        }

        // Handle error
        if (notification.type === NotificationType.Error && notification.status === 'Error') {
          this.compileHandled = true;
          this.compileStatusMessage.set(`Report generation failed: ${notification.message}`);
          this.toastService.ErrorToast(notification.message || 'Report compilation failed');
          this.resetCompileState();
          return;
        }

        this.cdRef.detectChanges();
      });
  }

  /**
   * Retrieves the compiled report result files and handles output based on the selected output type.
   * Uses midasUser.OID as userId — matches the Token.UserId set by the WebAPI controller.
   */
  private retrieveCompiledReport(jobId: string, outputKey: string): void {
    const userId = this.midasUser?.OID?.toString() || '';

    this.reportTrackService
      .apiReporTrackGetCompileReportResultGet(userId, jobId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (filePaths: string[]) => {
          if (!filePaths || filePaths.length === 0) {
            this.toastService.ErrorToast('No output files were generated');
            this.resetCompileState();
            return;
          }

          const filePath = filePaths[0];

          if (outputKey === 'excel') {
            this.downloadFile(filePath, this.getReportFileName('xlsx'));
          } else if (outputKey === 'text') {
            this.downloadFile(filePath, this.getReportFileName('txt'));
          } else {
            this.openPdfViewer(filePath);
          }
        },
        error: (error) => {
          console.error('Failed to retrieve compiled report:', error);
          this.toastService.ErrorToast('Failed to retrieve the compiled report');
          this.resetCompileState();
        },
      });
  }

  /**
   * Downloads the file from the server and triggers a browser download via file-saver.
   */
  private downloadFile(filePath: string, fileName: string): void {
    this.compileStatusMessage.set('Downloading file...');

    this.documentViewerService
      .downloadDocumentViewer(filePath)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob: Blob) => {
          saveAs(blob, fileName);
          this.resetCompileState();
        },
        error: (error) => {
          console.error('Failed to download report file:', error);
          this.toastService.ErrorToast('Failed to download report file');
          this.resetCompileState();
        },
      });
  }

  /**
   * Opens the compiled PDF in the pdf-viewer component in a new tab.
   * Uses the same baseHref + hash routing pattern as document-list so the new tab shares the auth session.
   */
  private openPdfViewer(filePath: string): void {
    const reportName = this.currentReportTypeInfo?.ReporTrackName || 'Report';
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const pdfViewerUrl = `${baseHref}#/pdf-viewer?filePath=${encodeURIComponent(filePath)}&name=${encodeURIComponent(reportName)}`;
    window.open(pdfViewerUrl, '_blank');
    this.resetCompileState();
  }

  /**
   * Generates a filename for the downloaded report.
   */
  private getReportFileName(extension: string): string {
    const reportName = this.currentReportTypeInfo?.ReporTrackName || 'Report';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${reportName}_${timestamp}.${extension}`;
  }

  /**
   * Resets compile-related state and hides the spinner.
   */
  private resetCompileState(): void {
    this.compiling.set(false);
    this.compileProgress.set(0);
    this.compileStatusMessage.set('');
    this.cleanupSignalR();
    this.cdRef.detectChanges();
  }

  /**
   * Disconnects SignalR and cleans up the notification subscription.
   */
  private cleanupSignalR(): void {
    this.signalRSubscription?.unsubscribe();
    this.signalRSubscription = null;

    if (this.jobId) {
      try {
        this.signalRService.stopConnection();
      } catch {
        // Ignore cleanup errors — connection may already be closed
      }
      this.jobId = null;
    }
  }

  private loadSelectionCriteria(reportDef: ReporTrackReport): void {
    const parameters = reportDef.Parameters?.filter((param) => !!param.PromptForValues) || [];

    if (!parameters.length) {
      this.clearSelectionCriteria();
      return;
    }

    this.parameterProcessor
      .processParameters(parameters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          this.showSelectionCriteria.set(true);
          this.selectionCriteriaFields.set(fields);
          this.selectionCriteriaModel = {};
          this.addSelectionCriteriaControls();
        },
        error: (error) => {
          console.error('Failed to process selection criteria:', error);
          this.clearSelectionCriteria();
        },
      });
  }

  private clearSelectionCriteria(): void {
    this.showSelectionCriteria.set(false);
    this.selectionCriteriaFields.set([]);
    this.selectionCriteriaModel = {};
    this.removeSelectionCriteriaControls();
  }

  private addSelectionCriteriaControls(): void {
    this.removeSelectionCriteriaControls();

    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;

    const addControl = (field: FormlyFieldConfig) => {
      if (field.key) {
        const isRequired = field.props?.required || field.templateOptions?.required;
        criteriaGroup.addControl(field.key.toString(), new FormControl(null, isRequired ? [Validators.required] : []));
      }
      if (field.fieldGroup?.length) {
        field.fieldGroup.forEach((child) => addControl(child));
      }
    };

    this.selectionCriteriaFields().forEach((field) => addControl(field));
  }

  private removeSelectionCriteriaControls(): void {
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    const baseControls: (keyof ReportCriteriaForm)[] = [
      'report',
      'reportType',
      'output',
      'delimiter',
      'customDelimiter',
      'recordSelection',
    ];

    Object.keys(criteriaGroup.controls).forEach((key) => {
      if (!baseControls.includes(key as keyof ReportCriteriaForm)) {
        criteriaGroup.removeControl(key);
      }
    });
  }

  private filterOutputOptions(reportType: string | undefined): void {
    if (!reportType) {
      this.outputList.set([...this.allOutputOptions]);
      return;
    }

    const normalizedType = reportType.trim().toLowerCase();

    const outputMapping: Record<string, string[]> = {
      'reportrack document': ['gen', 'pdf'],
      'reportrack group': ['gen'],
      'reportrack report': ['excel', 'pdf', 'text', 'standard'],
    };

    let allowedKeys = outputMapping[normalizedType];

    if (!allowedKeys) {
      for (const key in outputMapping) {
        if (normalizedType.includes(key) || key.includes(normalizedType)) {
          allowedKeys = outputMapping[key];
          break;
        }
      }
    }

    if (allowedKeys) {
      this.outputList.set(this.allOutputOptions.filter((option) => allowedKeys.includes(option.key as string)));
    } else {
      this.outputList.set([...this.allOutputOptions]);
    }

    const currentOutput = this.userReportForm.controls.ReportCreteria.controls.output.value;
    if (currentOutput && !this.outputList().some((opt) => opt.key === currentOutput)) {
      this.userReportForm.controls.ReportCreteria.controls.output.setValue('');
    }
  }
}
