import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { switchMap, tap, catchError, map } from 'rxjs/operators';
import { of, EMPTY, Observable, timer } from 'rxjs';
import { saveAs } from 'file-saver';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenitemsService, closePillEventData } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { ReportDataTransferService, PreCheckRequest, PreCheckResponse, FacilityDto } from 'src/cm-services/reporting/report-data-transfer.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { AccessLog, AccessLogAction, CoreService as ApiCoreService, MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DatavisionNode, DatavisionNavigatorState } from 'src/cm-model/datavision-navigator';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { GetTabularReportRequest } from 'projects/cm-midas-api/model/getTabularReportRequest';
import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';

/** Warning messages and dialog titles for Report Data Transfer */
const REPORT_DATA_TRANSFER_CONSTANTS = {
  /** Warning message for DVN (Report Tool Pack) mode */
  DVN_WARNING_MESSAGE: '<div style="text-align: left !important;"><strong>Please note:</strong><br>Excel will warn you that the file\'s format and extension don\'t match — that\'s expected here, so click <strong>Yes</strong> to open it.<br><br>Then click <strong>"Click here to download Macro"</strong> in the workbook\'s first row to finish setup. The macro can take a few minutes to install, so leave Excel open until it completes.</div>',

  /** Warning message for standard Report Data Transfer mode */
  STANDARD_WARNING_MESSAGE: '<div style="text-align: left !important;"><strong>Please note:</strong><br>Excel will warn you that the file\'s format and extension don\'t match — that\'s expected here, so click <strong>Yes</strong> to open it.</div>',

  /** Dialog title for DVN mode */
  DVN_DIALOG_TITLE: 'Confirm Report Tool Pack Excel download',

  /** Dialog title for standard mode */
  STANDARD_DIALOG_TITLE: 'Confirm Report Data Transfer',
};

interface ReportDataTransferState extends DatavisionNavigatorState {
  formData?: unknown;
  selectedNode?: DatavisionNode;
  isMacroMode?: boolean;
  isIndicatorReadonly?: boolean;
  startMonth?: string;
  endMonth?: string;
  indicator?: { OID: number; Name: string };
  allFacilitiesCheckBox?: boolean;
  facilities?: Array<{ facility: number[]; facilityName: string }>;
}

@Component({
  selector: 'cm-app-report-data-transfer',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, LoaderComponent],
  templateUrl: './report-data-transfer.component.html',
  styleUrl: './report-data-transfer.component.scss'
})
export class ReportDataTransferComponent extends OpenComponent<ReportDataTransferState> implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private navRouter = inject(Router);
  private fb = inject(FormBuilder);
  private validators = inject(CMValidators);
  private service = inject(ReportDataTransferService);
  private toastService = inject(ToastNotificationService);
  private authService = inject(AuthenticationService);
  private patientService = inject(PatientService);
  private apiCoreService = inject(ApiCoreService);
  private helpService = inject(HelpService);
  private accessLogService = inject(AccessLogService);
  private commonPropertiesService = inject(CommonPropertiesService);

  /** CPT copyright notice shown at the bottom of the standalone Report Tool Pack page. */
  cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  protected subSink = new SubSink();

  /** When true, this component is embedded as a tab (Indicator Landing) and must not manage its own footer pill. */
  @Input() embedded = false;
  /** DataVision node used to pre-fill/lock the indicator when embedded (host persists this across pill switches). */
  @Input() selectedNode?: DatavisionNode;

  functionCode: string = 'QIND';
  pageTitle = signal<string>('Report Data Transfer');
  isIndicatorReadonly = signal(false);
  isMacroMode = signal(false);
  isCompiling = signal(false);
  progress = signal(0);
  hasAllFacilitiesPermission = signal(true);
  submittedForm = signal(false);
  /** IND-SINGLE FACILITY? site parameter — when 'Y', only a single facility may be selected. */
  isSingleFacilityMode = signal(false);

  reportForm!: FormGroup;
  monthYearConfig: Partial<BsDatepickerConfig> = {
    dateInputFormat: 'MM/YYYY',
    minMode: 'month',
  };

  multiSelectData = {
    facilities: []
  };


  userOID = 0;
  sessionID = 0;
  lookupID = '';
  userName = '';

  // For embedded mode: session storage key (since embedded doesn't use pill system)
  private readonly EMBEDDED_STORAGE_KEY = 'ReportDataTransferEmbedded';
  private isClosing = false;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    if (!this.embedded) {
      this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as string || 'QIND';
      // Clear any patient context carried over from a prior page (e.g. Risk Event) so its
      // patient banner does not bleed into this standalone reporting page.
      this.patientService.clearPatient();
    }

    const user = this.authService.getUser();
    this.userOID = user?.OID || 0;
    this.sessionID = this.authService.getSessionId() || 0;
    this.lookupID = this.sessionID ? `${this.sessionID}` : '';
    this.userName = user?.Name || '';

    this.initializeForm();
    this.loadSingleFacilitySiteParameter();

    if (this.embedded) {
      // Embedded as the Report Data Transfer tab in Indicator Landing.
      this.isMacroMode.set(false);
      this.pageTitle.set('Report Data Transfer');

      // Check if parent signalled a fresh DataVision redirect (not a tab switch)
      const isFreshRedirect = sessionStorage.getItem('ReportDataTransferFreshRedirect') === '1';
      if (isFreshRedirect) {
        // Consume the flag immediately so it doesn't affect future tab switches
        sessionStorage.removeItem('ReportDataTransferFreshRedirect');
        // AB#1805991: this counts as the first load too - without it, returning via the pill (which carries no
        // router state, so no fresh-redirect flag) hit the direct-open branch below and wiped the saved state.
        sessionStorage.setItem('ReportDataTransferDirectOpen', '0');
        // Clear any previously saved embedded state
        sessionStorage.removeItem(this.EMBEDDED_STORAGE_KEY);

        if (this.selectedNode?.Indicator?.OID) {
          // DataVision redirect with indicator — show blank form with locked indicator
          this.reportForm.reset({ indicator: { OID: 0, Name: '' }, allFacilitiesCheckBox: false });
          this.facilitiesArray.clear();
          this.multiSelectData.facilities = [];
          this.prefillIndicator(this.selectedNode);
          this.isIndicatorReadonly.set(true);
        } else {
          // Direct open or no indicator — show blank form with editable indicator
          this.reportForm.reset({ indicator: { OID: 0, Name: '' }, allFacilitiesCheckBox: false });
          this.facilitiesArray.clear();
          this.multiSelectData.facilities = [];
          this.isIndicatorReadonly.set(false);
        }
        return;
      }

      // Check if this is a direct open (no pill close flag, first time opening)
      const isDirectOpen = sessionStorage.getItem('ReportDataTransferDirectOpen') !== '0';
      if (isDirectOpen) {
        // Mark that we've done first load so next time is a tab switch
        sessionStorage.setItem('ReportDataTransferDirectOpen', '0');
        // Clear any previously saved embedded state for fresh start
        sessionStorage.removeItem(this.EMBEDDED_STORAGE_KEY);
        // Show blank form with editable indicator
        this.reportForm.reset({ indicator: { OID: 0, Name: '' }, allFacilitiesCheckBox: false });
        this.facilitiesArray.clear();
        this.multiSelectData.facilities = [];
        this.isIndicatorReadonly.set(false);
        return;
      }

      // Tab switch — restore from storage
      this.restoreEmbeddedState();
      return;
    }

    // Standalone route (/reporting/report-data-transfer/:FunctionCode) - only reached for Report Toolpack.
    const selectedNode = history.state?.selectedNode as DatavisionNode;
    const isMacroFromRouter = history.state?.isMacro ?? true;
    const hasRouterState = 'isMacro' in (history.state || {});

    this.isMacroMode.set(isMacroFromRouter);
    this.pageTitle.set(isMacroFromRouter ? 'Report Tool Pack' : 'Report Data Transfer');

    // footerItemIndex (needed by getStoredData) is only set once initializePill() runs
    this.initializePill();

    // Subscribe to pill close event to clean up when user closes the pill
    this.subscribeToPillClose();

    if (hasRouterState) {
      // Fresh navigation from DataVision — reset form and only prefill indicator
      this.reportForm.reset({ indicator: { OID: 0, Name: '' }, allFacilitiesCheckBox: false });
      this.facilitiesArray.clear();
      this.multiSelectData.facilities = [];
      this.prefillIndicator(selectedNode);
      this.isIndicatorReadonly.set(true);
      return;
    }

    // Returning to an existing pill (e.g. clicked its footer tab) - restore saved state
    const stored = this.getStoredData();
    if (stored && stored.isMacroMode !== undefined && stored.isMacroMode !== null) {
      this.isMacroMode.set(stored.isMacroMode);
      this.pageTitle.set(stored.isMacroMode ? 'Report Tool Pack' : 'Report Data Transfer');
    }
    if (stored?.formData) {
      this.reportForm.patchValue(stored.formData);
    }
    // Explicitly restore individual form fields to ensure they persist across pill switches
    if (stored?.startMonth) {
      this.reportForm.get('startMonth')?.setValue(stored.startMonth, { emitEvent: false });
    }
    if (stored?.endMonth) {
      this.reportForm.get('endMonth')?.setValue(stored.endMonth, { emitEvent: false });
    }
    if (stored?.indicator) {
      this.reportForm.get('indicator')?.setValue(stored.indicator, { emitEvent: false });
    }
    if (stored?.allFacilitiesCheckBox !== undefined) {
      this.reportForm.get('allFacilitiesCheckBox')?.setValue(stored.allFacilitiesCheckBox, { emitEvent: false });
    }
    if (stored?.facilities && Array.isArray(stored.facilities)) {
      const facilitiesArray = this.reportForm.get('facilities') as FormArray;
      if (facilitiesArray) {
        facilitiesArray.clear();
        stored.facilities.forEach(facility => {
          facilitiesArray.push(this.fb.group(facility));
        });
        // Sync multiSelectData with restored facilities so cm-dictionarymultr displays them
        this.multiSelectData.facilities = stored.facilities;
      }
    }
    // Keep the indicator locked when it was pre-filled from a DataVision node
    if (stored?.isIndicatorReadonly) {
      this.isIndicatorReadonly.set(true);
    }
  }

  private initializeForm(): void {
    this.reportForm = this.fb.group({
      indicator: [{ OID: 0, Name: '' }, [this.validators.dictionaryRequiredValidator()]],
      startMonth: ['', [Validators.required, this.validators.monthYearSyntaxValidator('Start Month')]],
      endMonth: ['', [Validators.required, this.validators.monthYearSyntaxValidator('End Month')]],
      allFacilitiesCheckBox: [false],
      facilities: this.fb.array([], [
        this.validators.multiDictionaryRequiredValidator('facility'),
        this.validators.noDuplicateValidator('facility'),
      ])
    }, { validators: [this.validators.monthRangeValidator] });
  }

  private prefillIndicator(selectedNode: DatavisionNode | undefined): void {
    if (!this.reportForm) {
      return;
    }
    // Levels that carry a concrete indicator (matches DatavisionActionVisibilityService where the report buttons appear)
    const indicatorLevels = ['RATE', 'R', 'INDICATOR', 'I', 'USERSELECTABLE', 'USER SELECTABLE', 'U', 'INTERMEDIATE'];
    const level = selectedNode?.Level?.toUpperCase()?.trim() || '';
    if (selectedNode && indicatorLevels.includes(level) && selectedNode.Indicator?.OID) {
      this.reportForm.patchValue({
        indicator: { OID: selectedNode.Indicator?.OID || 0, Name: selectedNode.Description || '' }
      });
      this.isIndicatorReadonly.set(true);
    }
  }

  private initializePill(): void {
    const isMacro = this.isMacroMode();
    const pillMode = isMacro ? 'RTK' : 'RDT';
    // Report Tool Pack is launched from DataVision, so its pill reads "DataVision / Report Toolpack"
    // (matching the DataVision Navigator pill). Report Data Transfer keeps its single-title pill.
    const pillName = isMacro ? 'DataVision' : 'Report Data Transfer';
    const pillDescription = isMacro ? 'Report Tool Pack' : 'Report Data Transfer';
    this.getOrInitializePill({
      Name: pillName,
      Description: pillDescription,
      Route: `/reporting/report-data-transfer/${this.functionCode}`,
      componentKey: `${pillMode}|${this.functionCode}|0|0`
    });
  }

  get facilitiesArray(): FormArray {
    return this.reportForm.get('facilities') as FormArray;
  }

  onSelectAllChange(event: Event): void {
    const isChecked = (event.target as HTMLInputElement)?.checked;
    this.applyAllFacilitiesState(isChecked);
  }

  /** Enforces mutual exclusivity between the "Select all facilities" checkbox and the
   * individual facility picker. When "all" is on, the facility list is cleared and
   * disabled and its validators are dropped; when off, the required/duplicate validators
   * are restored. */
  private applyAllFacilitiesState(isChecked: boolean): void {
    const facilitiesControl = this.reportForm.get('facilities') as FormArray;

    if (isChecked) {
      this.facilitiesArray.clear();
      this.multiSelectData.facilities = [];
      facilitiesControl?.clearValidators();
      facilitiesControl?.setErrors(null);
      facilitiesControl?.disable({ emitEvent: false });
    } else {
      facilitiesControl?.enable({ emitEvent: false });
      facilitiesControl?.setValidators([
        this.validators.multiDictionaryRequiredValidator('facility'),
        this.validators.noDuplicateValidator('facility'),
      ]);
    }
    facilitiesControl?.updateValueAndValidity();
  }

  /** Loads the IND-SINGLE FACILITY? site parameter. When 'Y', only a single facility can be
   * selected, so the "Select all facilities" checkbox is checked by default and locked. */
  private loadSingleFacilitySiteParameter(): void {
    this.subSink.sink = this.apiCoreService.getSiteParameter('IND-SINGLE FACILITY?').subscribe((parameter) => {
      if (parameter === 'Y') {
        this.isSingleFacilityMode.set(true);
        this.reportForm.get('allFacilitiesCheckBox')?.setValue(true);
        this.applyAllFacilitiesState(true);
      }
    });
  }

  onCompile(): void {
    this.submittedForm.set(true);

    if (this.reportForm.invalid) {
      // Show inline field errors only — no toast (bug: toaster appearing on compile).
      this.reportForm.markAllAsTouched();
      return;
    }

    const isDvn = this.route.snapshot.paramMap.get('FunctionCode') === 'DVN';
    const warningMessage = isDvn
      ? REPORT_DATA_TRANSFER_CONSTANTS.DVN_WARNING_MESSAGE
      : REPORT_DATA_TRANSFER_CONSTANTS.STANDARD_WARNING_MESSAGE;

    const confirmRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: isDvn ? REPORT_DATA_TRANSFER_CONSTANTS.DVN_DIALOG_TITLE : REPORT_DATA_TRANSFER_CONSTANTS.STANDARD_DIALOG_TITLE,
          message: warningMessage,
          icon: MessageIcon.warning,
          iconDisplay: true,
          responseButtons: [
            {
              text: 'Cancel',
              value: 'Cancel',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
            {
              text: 'Confirm',
              value: 'Confirm',
              buttonType: MessageButtonType.primary,
              action: MessageAction.save,
            },
          ],
        },
        'message-dialog'
      )
    );

    const sub = confirmRef.onHidden.subscribe(() => {
      sub.unsubscribe();
      if (confirmRef.content?.value === 'Confirm') {
        this.logCompileClick();
        this.isCompiling.set(true);
        this.progress.set(0);
        this.subSink.sink = this.performCompileFlow().subscribe();
      }
    });
  }

  private performCompileFlow(): Observable<unknown> {
    const request = this.buildPreCheckRequest();
    const isDvn = this.route.snapshot.paramMap.get('FunctionCode') === 'DVN';

    return this.service.preCheckReport(request).pipe(
      tap((result: PreCheckResponse) => this.handlePreCheckResponse(result)),
      switchMap(() => isDvn ? this.service.reportDataTsfrWithRflag(request) : this.service.reportDataTsfr(request)),
      tap((result) => this.validateTsfrResponse(result)),
      switchMap((tsfResult) => this.checkReportStatus(tsfResult)),
      switchMap((tsfResult) => this.performStandardFlow(tsfResult)),
      catchError((error) => this.handleError(error))
    );
  }

  private performStandardFlow(tsfResult: unknown): Observable<unknown> {
    return this.getFileFromDiskAsBlob(tsfResult as { Filename?: string, Name?: string }).pipe(
      switchMap(({ blob, filename, name }) => this.downloadReport(blob, filename, name))
    );
  }

  private downloadReport(response: Blob, dataFileName: string, name: string): Observable<unknown> {
    const baseName = this.buildLegacyFileBaseName(name);
    const fileName = `${baseName}.xls`;
    saveAs(response, fileName);
    this.progress.set(100);
    this.isCompiling.set(false);
    this.toastService.genericToast('Success', 'Report downloaded successfully', 'success');
    return of(null);
  }

  private handlePreCheckResponse(result: PreCheckResponse): void {
    if (result?.MessageError) {
      throw new Error(result.MessageError);
    }
    if (result?.MessageAsk) {
      this.toastService.genericToast('Confirm', result.MessageAsk, 'warning');
    }
    this.progress.set(20);
  }

  private validateTsfrResponse(result: { Filename?: string; ReportID?: number; MessageError?: string; MessageWarning?: string }): void {
    if (result?.MessageError) {
      throw new Error(result.MessageError);
    }
    if (!result?.Filename) {
      throw new Error('No filename returned from ReportDataTsfr');
    }
    this.progress.set(40);
  }

  /**
   * Legacy starts the compile then polls (`Report_ReportDataTsfr.vb:262-280`, `ReportDataTransferThread`): every
   * 1.5s, call ReportCheckStatus; `""` means still compiling, any non-empty value ends the poll, and the file is
   * only transferred when that value is exactly `"DONE"`. The WebAPI's `ReportCheckStatus` action returns that
   * same raw string (`IndicatorProfileController.cs:258-262`) — not an object — so a one-shot `.MessageError`
   * check here was always a no-op, and calling FileGetFromDiskAsBlob immediately after a single check raced the
   * still-running server-side compile job, downloading whatever rows had been written so far (AB#1778032-area:
   * Report Toolpack compile returning only a handful of rows).
   */
  private checkReportStatus(tsfResult: { ReportID?: number; Filename?: string, FilenameNoPath?: string }): Observable<{ ReportID?: number; Filename?: string, FilenameNoPath?: string }> {
    if (!tsfResult.ReportID) {
      return of(tsfResult);
    }

    return this.pollReportStatus(tsfResult.ReportID).pipe(map(() => tsfResult));
  }

  /** 1.5s poll cadence matches legacy's `Thread.Sleep(1500)` in `ReportDataTransferThread`. */
  private pollReportStatus(reportID: number): Observable<string> {
    return this.service.reportCheckStatus(reportID).pipe(
      switchMap((result) => {
        const status = typeof result === 'string' ? result : '';
        if (status === '') {
          return timer(1500).pipe(switchMap(() => this.pollReportStatus(reportID)));
        }
        if (status !== 'DONE') {
          throw new Error('Error in compiling report.');
        }
        return of(status);
      })
    );
  }

  private getFileFromDiskAsBlob(tsfResult: { Filename?: string, FilenameNoPath?: string }): Observable<{ blob: Blob; filename: string, name: string }> {
    if (!tsfResult.Filename) {
      throw new Error('No filename available');
    }
    const filename = tsfResult.Filename;
    const name = tsfResult.FilenameNoPath ;
    return this.service.fileGetFromDiskAsBlob(filename).pipe(
      tap(() => this.progress.set(60)),
      map((blob) => ({ blob, filename, name }))
    );
  }

  /**
   * Builds the legacy export base name (no extension): "{prefix}.{server filename without .FIL}".
   * Legacy names both the workbook and the worksheet tab this way, e.g. "sxgfamie.TRANS124588",
   * where the part before the dot is always a random 8-character alphanumeric string - it has no
   * relation to the logged-in user, so a fresh one is generated for every export.
   */
  private buildLegacyFileBaseName(dataFileName: string): string {
    const rawName = dataFileName || `Report_${this.sessionID || ''}`;
    const withoutExt = rawName.toUpperCase().endsWith('.FIL')
      ? rawName.substring(0, rawName.length - 4)
      : rawName;

    return `${this.generateRandomAlphanumericPrefix()}.${withoutExt}`;
  }

  /**
   * Generates a random 8-character prefix mixing lowercase letters and digits, with digits
   * allowed at any position (not just a fixed suffix) - e.g. "a1b2cd3e", "sxg9am1e".
   */
  private generateRandomAlphanumericPrefix(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  private handleError(error: Error): Observable<never> {
    console.error('Error in performCompileFlow:', error);
    this.isCompiling.set(false);
    this.progress.set(0);
    this.toastService.genericToast('Error', `Report generation failed: ${error.message}`, 'error');
    return EMPTY;
  }

  private buildPreCheckRequest(): PreCheckRequest {
    const formValue = this.reportForm.value;
    const facilities = this.extractFacilities(formValue);

    return {
      Facilities: facilities,
      AllFacilities: formValue.allFacilitiesCheckBox,
      IndicatorOID: formValue.indicator.OID,
      StartMonth: formValue.startMonth,
      EndMonth: formValue.endMonth,
      SessionID: this.sessionID
    };
  }

  private extractFacilities(formValue: { allFacilitiesCheckBox?: boolean; facilities?: unknown[] }): FacilityDto[] {
    if (formValue.allFacilitiesCheckBox) {
      return [];
    }

    const facilityData = this.multiSelectData.facilities?.length > 0
      ? this.multiSelectData.facilities
      : formValue.facilities;

    if (!Array.isArray(facilityData) || facilityData.length === 0) {
      return [];
    }

    return facilityData
      .map((f: unknown) => {
        const facility = f as { facility?: number[] | { OID?: string; Name?: string; Code?: string }; facilityName?: string; OID?: number; Name?: string };
        if (!facility || !facility.facility) return null;

        const facilityOID = Array.isArray(facility.facility)
          ? facility.facility[0]
          : (typeof facility.facility === 'object' && facility.facility.OID ? parseInt(facility.facility.OID) : facility.OID);

        const facilityName = facility.facilityName
          || (typeof facility.facility === 'object' && !Array.isArray(facility.facility) ? facility.facility.Name : undefined)
          || facility.Name
          || '';

        const facilityCode = typeof facility.facility === 'object' && !Array.isArray(facility.facility) ? facility.facility.Code || '' : '';

        if (!facilityOID || !facilityName) return null;

        const result: FacilityDto = { OID: facilityOID, Name: facilityName };
        if (facilityCode) {
          result.Code = facilityCode;
        }
        return result;
      })
      .filter((f): f is FacilityDto => f !== null);
  }

  private buildCompileRequest(): GetTabularReportRequest {
    const formValue = this.reportForm.value;

    return {
      ReportName: 'QIND',
      OutputDevice: 'Excel',
      delimiter: '\t',
      sessionID: this.sessionID,
      UserName: this.userName,
      SelectionCriteria: {
        Parameters: [
          {
            DisplayName: 'Indicator',
            PredicateValues: [{ OID: formValue.indicator.OID, Name: formValue.indicator.Name }]
          },
          {
            DisplayName: 'Start Month',
            PredicateValues: [{ Name: formValue.startMonth }]
          },
          {
            DisplayName: 'End Month',
            PredicateValues: [{ Name: formValue.endMonth }]
          },
          {
            DisplayName: 'Facilities',
            PredicateValues: formValue.allFacilitiesCheckBox
              ? [{ OID: 0, Name: 'All Facilities' }]
              : formValue.facilities.map((f: { facility: number[]; facilityName: string }) => ({ OID: f.facility[0], Name: f.facilityName }))
          }
        ]
      }
    };
  }

  /** Opens Help documentation for the Report Tool Pack page. */
  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('Report_Tool_Pack');
  }

  /** logCompileClick - fires an Access audit-log entry each time the Compile button is clicked,
   * matching DataVision Navigator's per-action-button audit logging. */
  private logCompileClick(): void {
    const compileLog: AccessLog = this.accessLogService.setAccessLogAction(
      AccessLogAction.Access,
      undefined,
      GetDefaultAccessLog()
    );
    const patientInfo = this.patientService.getPatient()?.Info;
    const selectedIndicator = this.reportForm.get('indicator')?.value as { OID?: number; Name?: string } | undefined;
    compileLog.GenericID = selectedIndicator?.OID ? String(selectedIndicator.OID) : '0';
    compileLog.EncounterOID = patientInfo?.EncounterOID || 0;
    compileLog.PatientOID = patientInfo?.PatientOID || 0;
    compileLog.FunctionCode = this.functionCode as MidasFunctions;
    compileLog.ReportName = selectedIndicator?.Name || '';

    // AB#1778958: close the compile row as soon as it is written, or it kept a blank Date/Time Out
    this.accessLogService.addAuditLog(compileLog).subscribe((logID: number) => {
      if (logID > 0) {
        this.accessLogService.addAuditLog({ ...compileLog, EntryLog: false, OID: logID }).subscribe();
      }
    });
  }

  /** Clears all form fields in place (both the embedded Report Data Transfer tab and the
   * standalone Report Toolpack page use this - neither navigates away on Clear). */
  onClear(): void {
    this.submittedForm.set(false);

    // Preserve indicator if it's readonly (pre-filled from DataVision); otherwise clear it
    const indicatorValue = this.isIndicatorReadonly()
      ? this.reportForm.get('indicator')?.value
      : { OID: 0, Name: '' };

    this.reportForm.reset({ indicator: indicatorValue, allFacilitiesCheckBox: false });
    this.facilitiesArray.clear();
    // Reassign to a new array reference so cm-dictionarymultr's [parentArray] input change
    // fires ngOnChanges -> buildControl(), which re-adds the mandatory empty row. Without
    // this, the FormArray stays at 0 controls and the whole Facility field disappears.
    this.multiSelectData.facilities = [];
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        // Set flag to prevent saving to storage during destroy
        this.isClosing = true;
        // Clear embedded storage and flags for Report Data Transfer
        if (this.embedded) {
          sessionStorage.removeItem(this.EMBEDDED_STORAGE_KEY);
          sessionStorage.removeItem('ReportDataTransferDirectOpen');
        }
        this.purgeSelf();
        this.navRouter.navigate([this.getReturnRoute()]);
      }
    });
  }

  protected getDataToStore(): ReportDataTransferState {
    const formValue = this.reportForm.value;
    return {
      formData: formValue,
      isMacroMode: this.isMacroMode(),
      isIndicatorReadonly: this.isIndicatorReadonly(),
      // Explicitly capture each form field for persistence across pill switches
      startMonth: formValue.startMonth,
      endMonth: formValue.endMonth,
      indicator: formValue.indicator,
      allFacilitiesCheckBox: formValue.allFacilitiesCheckBox,
      facilities: formValue.facilities
    };
  }

  /** Restores embedded form state from session storage (used for tab switches). */
  private restoreEmbeddedState(): void {
    try {
      const stored = sessionStorage.getItem(this.EMBEDDED_STORAGE_KEY);
      if (!stored) {
        return;
      }
      const state: ReportDataTransferState = JSON.parse(stored);
      if (state?.formData) {
        this.reportForm.patchValue(state.formData, { emitEvent: false });
      }
      // Explicitly restore individual form fields
      if (state?.startMonth) {
        this.reportForm.get('startMonth')?.setValue(state.startMonth, { emitEvent: false });
      }
      if (state?.endMonth) {
        this.reportForm.get('endMonth')?.setValue(state.endMonth, { emitEvent: false });
      }
      if (state?.indicator) {
        this.reportForm.get('indicator')?.setValue(state.indicator, { emitEvent: false });
      }
      if (state?.allFacilitiesCheckBox !== undefined) {
        this.reportForm.get('allFacilitiesCheckBox')?.setValue(state.allFacilitiesCheckBox, { emitEvent: false });
      }
      if (state?.facilities && Array.isArray(state.facilities)) {
        const facilitiesArray = this.reportForm.get('facilities') as FormArray;
        if (facilitiesArray) {
          facilitiesArray.clear();
          state.facilities.forEach(facility => {
            facilitiesArray.push(this.fb.group(facility));
          });
          this.multiSelectData.facilities = state.facilities;
        }
      }
      if (state?.isIndicatorReadonly) {
        this.isIndicatorReadonly.set(true);
      }
    } catch (error) {
      console.error('Error restoring embedded state:', error);
    }
  }

  /** Saves embedded form state to session storage (used for tab switches). */
  private saveEmbeddedState(): void {
    if (!this.embedded || !this.reportForm) {
      return;
    }
    const formValue = this.reportForm.value;
    const state: ReportDataTransferState = {
      startMonth: formValue.startMonth,
      endMonth: formValue.endMonth,
      indicator: formValue.indicator,
      allFacilitiesCheckBox: formValue.allFacilitiesCheckBox,
      facilities: formValue.facilities,
      isIndicatorReadonly: this.isIndicatorReadonly(),
      formData: formValue
    };
    sessionStorage.setItem(this.EMBEDDED_STORAGE_KEY, JSON.stringify(state));
  }

  override ngOnDestroy(): void {
    // Don't save state if pill is closing (parent signals via storage flag)
    const pillClosing = sessionStorage.getItem('ReportDataTransferPillClosing') === '1';
    if (!this.isClosing && !pillClosing) {
      // Save embedded state when switching tabs, or use pill system for standalone
      if (this.embedded) {
        this.saveEmbeddedState();
      } else {
        this.saveDataToSessionStorage();
      }
    }
    // Clear the closing flag when done
    if (pillClosing) {
      sessionStorage.removeItem('ReportDataTransferPillClosing');
    }
    super.ngOnDestroy();
  }
}
